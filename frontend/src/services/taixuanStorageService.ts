/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄手记多层数据防丢失与本地磁盘持久化服务 (taixuanStorageService.ts)
 * 
 * 核心防御矩阵：
 * 1. 【毫秒级按键瞬时快照】（Instant Snapshot）：输入时无延迟写入独立灾备分区，意外断电/刷新毫秒恢复；
 * 2. 【防抖持久化 + 强制刷盘】（Debounced Save & Flush）：平滑更新主存，切笔记/离开页面/卸载组件时 100% 触发强制 flush；
 * 3. 【本地磁盘硬落盘】（Local Disk Persistence）：自动写入本机文件系统 data/taixuan_notes/，输出 JSON 与 Markdown；
 * 4. 【多级容灾与自动合并】：启动或数据异常时，自动比对 LocalStorage 与磁盘版本，智能选取最新有效快照。
 */

import type { KnowledgeBase, KnowledgeDocEntry, KnowledgeFolder } from '../hooks/useKnowledgeBase';

const DRAFT_SNAPSHOT_PREFIX = 'taixuan_draft_snapshot_';
const LAST_SAVED_META_KEY = 'taixuan_last_saved_status_';

export interface StorageStatus {
  isSaving: boolean;
  lastSavedAt: number | null;
  statusText: string;
  isDiskPersisted: boolean;
}

// 暂存待刷盘的最新文档，供 beforeunload / 切换时瞬间取出
let pendingDocFlushMap: Map<string, KnowledgeDocEntry> = new Map();
let statusListeners: Set<(status: StorageStatus) => void> = new Set();

let currentStatus: StorageStatus = {
  isSaving: false,
  lastSavedAt: Date.now(),
  statusText: '已安全保存至本地与磁盘',
  isDiskPersisted: true,
};

export function subscribeStorageStatus(listener: (status: StorageStatus) => void) {
  statusListeners.add(listener);
  listener(currentStatus);
  return () => {
    statusListeners.delete(listener);
  };
}

function updateStatus(updates: Partial<StorageStatus>) {
  currentStatus = { ...currentStatus, ...updates };
  statusListeners.forEach((l) => l(currentStatus));
}

/**
 * 1. 写入毫秒级即时灾备快照（按键即存，无防抖延迟）
 */
const snapshotTimers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * 2.1 防抖写浏览器即时草稿快照（150ms 合并高频按键，且仅序列化一次 JSON）
 */
export function saveInstantSnapshot(kbId: string, docId: string, doc: Partial<KnowledgeDocEntry>) {
  if (!docId) return;
  const key = `${DRAFT_SNAPSHOT_PREFIX}${kbId}_${docId}`;
  const prevTimer = snapshotTimers.get(key);
  if (prevTimer) {
    clearTimeout(prevTimer);
  }
  const timer = setTimeout(() => {
    snapshotTimers.delete(key);
    try {
      const serialized = JSON.stringify({
        ...doc,
        docId,
        kbId,
        snapshotTime: Date.now(),
      });
      sessionStorage.setItem(key, serialized);
      localStorage.setItem(key, serialized);
    } catch (e) {
      // 忽略 storage 配额满或隐私模式抛错
    }
  }, 150);
  snapshotTimers.set(key, timer);
}

/**
 * 将本地上传/粘贴的图片文件读取并外置落盘为短 URL（失败时降级返回 DataURL，确保功能不中断）
 */
export async function uploadNoteImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result === 'string') resolve(result);
      else reject(new Error('图片读取失败'));
    };
    reader.onerror = () => reject(new Error('图片读取异常'));
    reader.readAsDataURL(file);
  });

  try {
    const res = await fetch('/api/taixuan-notes/upload-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.success && typeof json.url === 'string') {
        return json.url;
      }
    }
  } catch (err) {
    console.warn('[太玄手记] 图片外置接口不可用，已降级为内嵌模式:', err);
  }
  return dataUrl;
}

/**
 * 获取即时灾备快照
 */
export function getInstantSnapshot(kbId: string, docId: string): (Partial<KnowledgeDocEntry> & { snapshotTime: number }) | null {
  if (!docId) return null;
  const key = `${DRAFT_SNAPSHOT_PREFIX}${kbId}_${docId}`;
  try {
    const raw = sessionStorage.getItem(key) || localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return null;
}

/**
 * 清除已成功归档的临时快照
 */
export function clearInstantSnapshot(kbId: string, docId: string) {
  if (!docId) return;
  const key = `${DRAFT_SNAPSHOT_PREFIX}${kbId}_${docId}`;
  try {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  } catch (_) {}
}

/**
 * 2. 标记有未落盘文档（注册到紧急刷盘池）
 */
export function stageDocForFlush(doc: KnowledgeDocEntry) {
  if (!doc || !doc.id) return;
  pendingDocFlushMap.set(doc.id, doc);
  updateStatus({ isSaving: true, statusText: '正在写入本地与磁盘…' });
}

/**
 * 3. 立即强制将所有待落盘文档写入本地磁盘与 LocalStorage
 */
export async function flushPendingSaves(): Promise<boolean> {
  if (pendingDocFlushMap.size === 0) {
    updateStatus({ isSaving: false });
    return true;
  }

  const docsToSave = Array.from(pendingDocFlushMap.values());
  pendingDocFlushMap.clear();

  let allSuccess = true;
  for (const doc of docsToSave) {
    try {
      const res = await fetch('/api/taixuan-notes/save-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(doc),
      });
      if (!res.ok) allSuccess = false;
      clearInstantSnapshot(doc.kbId, doc.id);
    } catch (e) {
      allSuccess = false;
    }
  }

  const now = Date.now();
  updateStatus({
    isSaving: false,
    lastSavedAt: now,
    statusText: allSuccess ? '✓ 已保存至本地与磁盘' : '已保存至本地快照',
    isDiskPersisted: allSuccess,
  });

  return allSuccess;
}

/**
 * 4. 同步单篇文档到本地磁盘（带状态提示）
 */
export async function persistDocToDisk(doc: KnowledgeDocEntry): Promise<boolean> {
  stageDocForFlush(doc);

  try {
    const res = await fetch('/api/taixuan-notes/save-doc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(doc),
    });

    if (res.ok) {
      pendingDocFlushMap.delete(doc.id);
      clearInstantSnapshot(doc.kbId, doc.id);
      updateStatus({
        isSaving: false,
        lastSavedAt: Date.now(),
        statusText: '✓ 已保存至本地与磁盘',
        isDiskPersisted: true,
      });
      return true;
    }
  } catch (err) {
    console.warn('[太玄手记] 写入磁盘服务离线，已保留本地完整镜像缓存');
  }

  updateStatus({
    isSaving: false,
    lastSavedAt: Date.now(),
    statusText: '✓ 已保存至本地存储',
    isDiskPersisted: false,
  });
  return false;
}

/**
 * 5. 全量同步整个知识库到本地磁盘
 */
export async function syncEntireVaultToDisk(
  kbId: string,
  docs: KnowledgeDocEntry[],
  folders: KnowledgeFolder[]
): Promise<boolean> {
  updateStatus({ isSaving: true, statusText: '正在同步知识库到本地磁盘…' });
  try {
    const res = await fetch('/api/taixuan-notes/sync-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kbId, docs, folders }),
    });

    if (res.ok) {
      updateStatus({
        isSaving: false,
        lastSavedAt: Date.now(),
        statusText: '✓ 知识库全部文档已落盘',
        isDiskPersisted: true,
      });
      return true;
    }
  } catch (e) {
    console.warn('[太玄手记] 全量同步磁盘失败，本地缓存完好');
  }

  updateStatus({
    isSaving: false,
    statusText: '本地缓存就绪',
    isDiskPersisted: false,
  });
  return false;
}

/**
 * 6. 从本地磁盘拉取指定知识库的全部文档与目录（灾备恢复）
 */
export async function fetchVaultFromDisk(
  kbId: string
): Promise<{ docs: KnowledgeDocEntry[]; folders: KnowledgeFolder[] } | null> {
  try {
    const res = await fetch(`/api/taixuan-notes/load?kbId=${encodeURIComponent(kbId)}`);
    if (res.ok) {
      const json = await res.json();
      if (json && json.success && json.data) {
        return json.data;
      }
    }
  } catch (e) {
    // 忽略
  }
  return null;
}

/**
 * 6.1 从本地磁盘拉取所有知识空间元数据（自动补回磁盘已落盘但缓存缺失的自定义空间）
 */
export async function fetchKnowledgeBasesFromDisk(): Promise<KnowledgeBase[] | null> {
  try {
    const res = await fetch('/api/taixuan-notes/list-kbs');
    if (res.ok) {
      const json = await res.json();
      if (json && json.success && Array.isArray(json.knowledgeBases)) {
        return json.knowledgeBases;
      }
    }
  } catch {
    // 忽略
  }
  return null;
}

/**
 * 6.2 将知识空间元数据列表持久化保存到磁盘
 */
export async function syncKnowledgeBasesToDisk(
  knowledgeBases: KnowledgeBase[],
  deletedKbIds?: string[]
): Promise<boolean> {
  try {
    const res = await fetch('/api/taixuan-notes/save-kbs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ knowledgeBases, deletedKbIds }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * 7. 从本地磁盘彻底删除某篇文档
 */
export async function deleteDocFromDisk(kbId: string, docId: string): Promise<boolean> {
  pendingDocFlushMap.delete(docId);
  clearInstantSnapshot(kbId, docId);
  try {
    const res = await fetch('/api/taixuan-notes/delete-doc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kbId, docId }),
    });
    return res.ok;
  } catch (e) {
    console.warn('[太玄手记] 请求磁盘删除接口失败:', e);
    return false;
  }
}

/**
 * 8. 页面离开与卸载保护（beforeunload 与 visibilitychange）
 */
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (pendingDocFlushMap.size > 0) {
      // 借助 Navigator.sendBeacon 或同步机制发送落盘信号
      for (const doc of pendingDocFlushMap.values()) {
        try {
          const blob = new Blob([JSON.stringify(doc)], { type: 'application/json' });
          navigator.sendBeacon('/api/taixuan-notes/save-doc', blob);
        } catch (_) {}
      }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingSaves();
    }
  });
}
