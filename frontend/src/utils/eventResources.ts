/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 平台资源读取与跳转工具 (eventResources.ts)
 * 职责：
 * 1. 读取「太玄手记」各知识库中的文档列表
 * 2. 读取「太玄演阵」中的自由画布列表
 * 3. 提供一键打开/跳转到对应平台资源页面的能力
 */

import type { EventResource } from '../types/eventFlow';

export interface PlatformJournalDocOption {
  id: string;
  kbId: string;
  kbName: string;
  title: string;
  date?: string;
}

export interface PlatformCanvasOption {
  id: string;
  title: string;
  updatedAt?: number;
  itemCount?: number;
}

const DEFAULT_KBS = [
  { id: 'kb-work', name: '工作复盘与日志' },
  { id: 'kb-collect', name: '知识收集与剪藏' },
];

/** 读取平台「太玄手记」中的所有未删除文档 */
export function loadPlatformJournalDocs(): PlatformJournalDocOption[] {
  const results: PlatformJournalDocOption[] = [];
  const seen = new Set<string>();

  try {
    let kbs = DEFAULT_KBS;
    const kbListRaw = localStorage.getItem('starmap_custom_kb_list_v1');
    if (kbListRaw) {
      const parsed = JSON.parse(kbListRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        kbs = parsed.map((k: any) => ({ id: k.id, name: k.name || k.id }));
      }
    }

    for (const kb of kbs) {
      const docsRaw = localStorage.getItem(`starmap_kb_docs_${kb.id}`);
      if (!docsRaw) continue;
      const docs = JSON.parse(docsRaw);
      if (!Array.isArray(docs)) continue;

      for (const doc of docs) {
        if (!doc || doc.isDeleted) continue;
        const uniqueKey = `${kb.id}:${doc.id}`;
        if (seen.has(uniqueKey)) continue;
        seen.add(uniqueKey);
        results.push({
          id: doc.id,
          kbId: kb.id,
          kbName: kb.name,
          title: doc.title || '未命名文档',
          date: doc.date,
        });
      }
    }

    // 兼容旧版日记存储
    const legacyRaw = localStorage.getItem('hk_personal_journal_v1');
    if (legacyRaw) {
      const legacyDocs = JSON.parse(legacyRaw);
      if (Array.isArray(legacyDocs)) {
        for (const doc of legacyDocs) {
          if (!doc || doc.isDeleted) continue;
          const uniqueKey = `kb-work:${doc.id}`;
          if (seen.has(uniqueKey)) continue;
          seen.add(uniqueKey);
          results.push({
            id: doc.id,
            kbId: 'kb-work',
            kbName: '太玄手记',
            title: doc.title || '未命名文档',
            date: doc.date,
          });
        }
      }
    }
  } catch (e) {
    console.error('读取太玄手记文档失败:', e);
  }

  return results;
}

/** 读取平台「太玄演阵」中的自由画布列表 */
export function loadPlatformCanvases(): PlatformCanvasOption[] {
  try {
    const raw = localStorage.getItem('hk_free_canvases_documents_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((c: any) => ({
      id: c.id,
      title: c.title || '未命名画布',
      updatedAt: c.updatedAt,
      itemCount: Array.isArray(c.state?.items) ? c.state.items.length : 0,
    }));
  } catch (e) {
    console.error('读取太玄演阵画布失败:', e);
    return [];
  }
}

/** 一键打开关联资源（跳转太玄手记/太玄演阵，或打开链接/下载附件） */
export function openEventResource(
  resource: EventResource,
  onNavigate?: (tab: string) => void,
  showToast?: (msg: string) => void
) {
  if (resource.type === 'journal_doc') {
    const kbId = resource.kbId || 'kb-work';
    try {
      localStorage.setItem('starmap_active_kb_id_v1', kbId);
      if (resource.sourceId) {
        localStorage.setItem(`taixuan_last_active_doc_${kbId}`, resource.sourceId);
      }
    } catch {
      // 忽略存储异常
    }
    if (onNavigate) {
      onNavigate('personal-knowledge');
      showToast?.(`正在打开太玄手记《${resource.title}》`);
    } else {
      showToast?.(`已定位文档《${resource.title}》，请切换到太玄手记查看`);
    }
    return;
  }

  if (resource.type === 'canvas') {
    try {
      if (resource.sourceId) {
        localStorage.setItem('hk_active_free_canvas_id_v1', resource.sourceId);
      }
    } catch {
      // 忽略存储异常
    }
    if (onNavigate) {
      onNavigate('free-canvas');
      showToast?.(`正在打开太玄演阵画布《${resource.title}》`);
    } else {
      showToast?.(`已定位画布《${resource.title}》，请切换到太玄演阵查看`);
    }
    return;
  }

  if (resource.type === 'link' && resource.url) {
    window.open(resource.url, '_blank', 'noopener,noreferrer');
    return;
  }

  if (resource.type === 'file' && resource.url) {
    const a = document.createElement('a');
    a.href = resource.url;
    a.download = resource.title || '附件';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}
