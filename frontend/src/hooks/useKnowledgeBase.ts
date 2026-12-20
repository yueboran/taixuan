/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 知识库统一状态管理与数据持久化 Hook (useKnowledgeBase)
 * 支持自定义知识库创建/切换，以及知识库内部文档与多级目录的增删改查
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { CardBlock } from '../types/cardBlock';
import type { KnowledgeAttachment } from '../types/knowledgeClip';
import {
  persistDocToDisk,
  syncEntireVaultToDisk,
  fetchVaultFromDisk,
  fetchKnowledgeBasesFromDisk,
  syncKnowledgeBasesToDisk,
  deleteDocFromDisk,
  saveInstantSnapshot,
  getInstantSnapshot,
  flushPendingSaves,
  subscribeStorageStatus,
  type StorageStatus,
} from '../services/taixuanStorageService';

// 知识库元数据定义
export interface KnowledgeBase {
  id: string;
  name: string;
  iconName: string; // 图标标识名称，如 BookOpen, BookmarkPlus, Brain, Code2 等
  description: string;
  badge?: string; // 仅兼容历史数据，界面不再提供徽标。
  createdAt: number;
  updatedAt: number;
}

// 文档大纲单个节点定义（对应分页大纲的每一页）
export interface DocOutlineNode {
  id: string;
  title: string;
  notes?: string; // 每页核心内容
  goal?: string; // 阶段二生成的讲解目标
  boundBlockIds: string[];
  boundCustomText?: string;
}

// 文档编制大纲定义（每篇文档可创建多份大纲，支持两阶段生成与审核）
export interface DocOutline {
  id: string;
  title: string;
  description?: string;
  explanationPlan?: string; // 阶段一生成的完整讲解方案（可人工审核修改）
  nodes: DocOutlineNode[];
  createdAt: number;
  updatedAt: number;
}

// 知识库文档条目定义
export interface KnowledgeDocEntry {
  id: string;
  kbId: string;
  title: string;
  content: string;
  date: string;
  tags: string[];
  isPinned?: boolean; // 仅兼容历史数据，不参与界面和排序。
  folderId?: string | null;
  attachments?: KnowledgeAttachment[];
  attachmentPosition?: 'top' | 'bottom';
  blocks?: CardBlock[];
  outlines?: DocOutline[];
  globalFontSize?: string;
  aiReflection?: string;
  createdAt: number;
  updatedAt: number;
  // 垃圾箱软删除与自动清理属性
  isDeleted?: boolean; // 是否已移入垃圾箱
  deletedAt?: number;  // 移入垃圾箱的毫秒时间戳
}

// 垃圾箱默认保留天数与毫秒数（超过14天定期自动清理）
export const TRASH_RETENTION_DAYS = 14;
export const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

/**
 * 过滤出有效文档并筛选出已超过14天需物理清除的垃圾箱文档ID
 */
export function filterExpiredTrashDocs(docs: KnowledgeDocEntry[]): {
  validDocs: KnowledgeDocEntry[];
  expiredDocIds: string[];
} {
  const now = Date.now();
  const validDocs: KnowledgeDocEntry[] = [];
  const expiredDocIds: string[] = [];

  for (const d of docs) {
    if (d.isDeleted && d.deletedAt && now - d.deletedAt > TRASH_RETENTION_MS) {
      expiredDocIds.push(d.id);
    } else {
      validDocs.push(d);
    }
  }

  return { validDocs, expiredDocIds };
}

// 知识库多级目录定义
export interface KnowledgeFolder {
  id: string;
  kbId: string;
  name: string;
  parentId?: string | null;
  createdAt: number;
  isExpanded?: boolean;
}

// 本地存储键定义
export const KB_LIST_STORAGE_KEY = 'starmap_custom_kb_list_v1';
export const ACTIVE_KB_STORAGE_KEY = 'starmap_active_kb_id_v1';
const KB_DOCS_PREFIX = 'starmap_kb_docs_';
const KB_FOLDERS_PREFIX = 'starmap_kb_folders_';

// 历史日记与收集存储键（用于向后兼容与无缝迁移）
const LEGACY_JOURNAL_KEY = 'hk_personal_journal_v1';
const LEGACY_JOURNAL_FOLDERS_KEY = 'hk_journal_folders_v1';

const getTodayString = () => new Date().toISOString().slice(0, 10);

function reorderSiblings<T extends { id: string }>(
  nodes: T[], sourceId: string, targetId: string,
  parentOf: (node: T) => string | null | undefined,
  position: 'before' | 'after',
): T[] {
  const source = nodes.find(node => node.id === sourceId);
  const target = nodes.find(node => node.id === targetId);
  if (!source || !target || sourceId === targetId ||
      (parentOf(source) || null) !== (parentOf(target) || null)) return nodes;
  const next = nodes.filter(node => node.id !== sourceId);
  const index = next.findIndex(node => node.id === targetId);
  next.splice(index + (position === 'after' ? 1 : 0), 0, source);
  return next;
}

// 默认内置的知识库配置
export const DEFAULT_KNOWLEDGE_BASES: KnowledgeBase[] = [
  {
    id: 'kb-work',
    name: '工作复盘与日志',
    iconName: 'PenLine',
    description: '日常工作日志、工程实践复盘与即时灵感',
    createdAt: Date.now() - 86400000 * 7,
    updatedAt: Date.now(),
  },
  {
    id: 'kb-collect',
    name: '知识收集与剪藏',
    iconName: 'BookmarkPlus',
    description: '深度文章、技术文献、方法论与结构化卡片库',
    createdAt: Date.now() - 86400000 * 5,
    updatedAt: Date.now(),
  },
];

// 默认初始目录（工作复盘）
const INITIAL_WORK_FOLDERS: KnowledgeFolder[] = [
  {
    id: 'jfolder-work',
    kbId: 'kb-work',
    name: '工作复盘与工程实践',
    parentId: null,
    createdAt: Date.now() - 3600000 * 48,
    isExpanded: true,
  },
  {
    id: 'jfolder-thought',
    kbId: 'kb-work',
    name: '思考顿悟与前沿研读',
    parentId: null,
    createdAt: Date.now() - 3600000 * 24,
    isExpanded: true,
  },
];

// 默认初始文档（工作复盘，仅首次初始化时使用）
const INITIAL_WORK_DOCS: KnowledgeDocEntry[] = [
  {
    id: 'journal-strategy-commercial',
    kbId: 'kb-work',
    title: '个人与小团队的商业发展策略：从发现机会，到形成自己的事业',
    content: '',
    date: '2026-11-01',
    tags: ['商业策略', '小团队发展', '机会挖掘'],
    isPinned: false,
    folderId: 'jfolder-work',
    createdAt: 1793545555000,
    updatedAt: 1793545555000,
  },
  {
    id: 'journal-2',
    kbId: 'kb-work',
    title: '关于大模型 Agent 底座与知识图谱融合的思考',
    content: `上午研究了 OpenCode 与 Dify 在复杂业务场景下的协同模式。
- 纯 LLM 容易产生幻觉，缺乏精准的结构化事实。
- 太玄的知识图谱实体穿透能力恰好可以作为 RAG 的黄金约束。
- 明天计划进一步梳理多跳推理的数据通路。`,
    date: new Date(Date.now() - 3600000 * 24).toISOString().slice(0, 10),
    tags: ['AI架构', '知识图谱', 'Dify'],
    isPinned: false,
    folderId: 'jfolder-thought',
    createdAt: Date.now() - 3600000 * 26,
    updatedAt: Date.now() - 3600000 * 26,
  },
];

/**
 * 知识库集合管理器 Hook（用于顶层获取、创建、更新、删除知识库）
 */
export function useKnowledgeBaseManager() {
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>(() => {
    try {
      const stored = localStorage.getItem(KB_LIST_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to parse knowledge bases:', e);
    }
    return DEFAULT_KNOWLEDGE_BASES;
  });

  const [activeKbId, setActiveKbId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_KB_STORAGE_KEY);
      if (saved && knowledgeBases.some((kb) => kb.id === saved)) {
        return saved;
      }
    } catch (e) {
      console.error('Failed to parse active kb id:', e);
    }
    return knowledgeBases[0]?.id || 'kb-work';
  });

  // 挂载时从磁盘补回缺失的自定义知识空间
  useEffect(() => {
    let isCancelled = false;
    fetchKnowledgeBasesFromDisk().then((diskKbs) => {
      if (isCancelled || !diskKbs || diskKbs.length === 0) return;
      setKnowledgeBases((prev) => {
        const existingIds = new Set(prev.map((kb) => kb.id));
        const missing = diskKbs.filter((kb) => kb && kb.id && !existingIds.has(kb.id));
        if (missing.length === 0) return prev;
        return [...prev, ...missing];
      });
    });
    return () => {
      isCancelled = true;
    };
  }, []);

  // 保存知识库列表（本地缓存 + 磁盘持久化）
  useEffect(() => {
    try {
      localStorage.setItem(KB_LIST_STORAGE_KEY, JSON.stringify(knowledgeBases));
    } catch (e) {
      console.error('Failed to save knowledge bases:', e);
    }
    const timer = setTimeout(() => {
      void syncKnowledgeBasesToDisk(knowledgeBases);
    }, 500);
    return () => clearTimeout(timer);
  }, [knowledgeBases]);

  // 切换并持久化当前选中的知识库
  const selectKnowledgeBase = useCallback((kbId: string) => {
    setActiveKbId(kbId);
    try {
      localStorage.setItem(ACTIVE_KB_STORAGE_KEY, kbId);
    } catch (e) {
      console.error('Failed to save active kb id:', e);
    }
  }, []);

  // 创建新知识库
  const createKnowledgeBase = useCallback(
    (params: { name: string; iconName?: string; description?: string }) => {
      const trimmedName = params.name.trim();
      if (!trimmedName) return null;

      const newKb: KnowledgeBase = {
        id: `kb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmedName,
        iconName: params.iconName || 'BookOpen',
        description: params.description?.trim() || '自定义知识库与文档沉淀空间',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      setKnowledgeBases((prev) => [...prev, newKb]);
      selectKnowledgeBase(newKb.id);
      return newKb;
    },
    [selectKnowledgeBase]
  );

  // 更新知识库信息
  const updateKnowledgeBase = useCallback(
    (id: string, updates: Partial<Omit<KnowledgeBase, 'id' | 'createdAt'>>) => {
      setKnowledgeBases((prev) =>
        prev.map((kb) => (kb.id === id ? { ...kb, ...updates, updatedAt: Date.now() } : kb))
      );
    },
    []
  );

  // 删除知识库
  const deleteKnowledgeBase = useCallback(
    (id: string) => {
      setKnowledgeBases((prev) => {
        if (prev.length <= 1) {
          // 至少保留一个知识库
          return prev;
        }
        const filtered = prev.filter((kb) => kb.id !== id);
        if (activeKbId === id) {
          selectKnowledgeBase(filtered[0]?.id || 'kb-work');
        }
        void syncKnowledgeBasesToDisk(filtered, [id]);
        return filtered;
      });

      // 清理对应的文档与目录存储
      try {
        localStorage.removeItem(`${KB_DOCS_PREFIX}${id}`);
        localStorage.removeItem(`${KB_FOLDERS_PREFIX}${id}`);
      } catch (e) {
        console.error('Failed to clean kb storage:', e);
      }
    },
    [activeKbId, selectKnowledgeBase]
  );

  // 当前知识库对象
  const activeKb = useMemo(() => {
    return knowledgeBases.find((kb) => kb.id === activeKbId) || knowledgeBases[0];
  }, [knowledgeBases, activeKbId]);

  return {
    knowledgeBases,
    activeKbId,
    activeKb,
    selectKnowledgeBase,
    createKnowledgeBase,
    updateKnowledgeBase,
    deleteKnowledgeBase,
  };
}

/**
 * 单个知识库内部数据与文档管理 Hook (useKnowledgeBaseData)
 */
export function useKnowledgeBaseData(kbId: string) {
  const docsStorageKey = `${KB_DOCS_PREFIX}${kbId}`;
  const foldersStorageKey = `${KB_FOLDERS_PREFIX}${kbId}`;

  // 文档列表
  const [docs, setDocs] = useState<KnowledgeDocEntry[]>(() => {
    try {
      const stored = localStorage.getItem(docsStorageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const { validDocs, expiredDocIds } = filterExpiredTrashDocs(parsed);
          if (expiredDocIds.length > 0) {
            expiredDocIds.forEach((id) => deleteDocFromDisk(kbId, id));
          }
          return validDocs;
        }
      }
      // 如果是 kb-work 且未单独存储过，尝试从旧版日记存储中迁移
      if (kbId === 'kb-work') {
        const legacyStored = localStorage.getItem(LEGACY_JOURNAL_KEY);
        if (legacyStored) {
          const parsed = JSON.parse(legacyStored);
          if (Array.isArray(parsed)) {
            return parsed.map((item: any) => ({ ...item, kbId: 'kb-work' }));
          }
        }
        return INITIAL_WORK_DOCS;
      }
    } catch (e) {
      console.error(`Failed to parse docs for kb ${kbId}:`, e);
    }
    return [];
  });

  // 目录列表
  const [folders, setFolders] = useState<KnowledgeFolder[]>(() => {
    try {
      const stored = localStorage.getItem(foldersStorageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
      if (kbId === 'kb-work') {
        const legacyFolders = localStorage.getItem(LEGACY_JOURNAL_FOLDERS_KEY);
        if (legacyFolders) {
          const parsed = JSON.parse(legacyFolders);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.map((f: any) => ({ ...f, kbId: 'kb-work' }));
          }
        }
        return INITIAL_WORK_FOLDERS;
      }
    } catch (e) {
      console.error(`Failed to parse folders for kb ${kbId}:`, e);
    }
    return [];
  });

  // 当前激活的文档 ID (优先恢复上次点击记忆的笔记)
  const [activeDocId, setActiveDocIdState] = useState<string | null>(() => {
    try {
      const savedId = localStorage.getItem(`taixuan_last_active_doc_${kbId}`);
      if (savedId && docs.some((d) => d.id === savedId && !d.isDeleted)) {
        return savedId;
      }
    } catch {
      /* ignore */
    }
    const firstActive = docs.find((d) => !d.isDeleted);
    return firstActive?.id || docs[0]?.id || null;
  });

  // 包装 setActiveDocId，自动持久化记忆最后一次选中的笔记 ID
  const setActiveDocId = useCallback(
    (id: string | null) => {
      setActiveDocIdState(id);
      try {
        const key = `taixuan_last_active_doc_${kbId}`;
        if (id) {
          localStorage.setItem(key, id);
        } else {
          localStorage.removeItem(key);
        }
      } catch {
        /* ignore */
      }
    },
    [kbId]
  );

  // 全局持久化状态监听
  const [storageStatus, setStorageStatus] = useState<StorageStatus>({
    isSaving: false,
    lastSavedAt: Date.now(),
    statusText: '已安全保存至本地与磁盘',
    isDiskPersisted: true,
  });

  useEffect(() => {
    return subscribeStorageStatus(setStorageStatus);
  }, []);

  // 挂载时尝试从本地磁盘拉取并合并最新备份（灾备防护）
  useEffect(() => {
    let isCancelled = false;
    fetchVaultFromDisk(kbId).then((diskData) => {
      if (isCancelled || !diskData || !diskData.docs || diskData.docs.length === 0) return;

      setDocs((prevDocs) => {
        // 合并策略：以各文档更新时间最新为准，缺失的条目补全
        const docMap = new Map<string, KnowledgeDocEntry>();
        prevDocs.forEach((d) => docMap.set(d.id, d));

        let hasNewer = false;
        diskData.docs.forEach((diskDoc) => {
          const localDoc = docMap.get(diskDoc.id);
          if (!localDoc) {
            docMap.set(diskDoc.id, diskDoc);
            hasNewer = true;
          } else if ((diskDoc.updatedAt || 0) > (localDoc.updatedAt || 0)) {
            docMap.set(diskDoc.id, diskDoc);
            hasNewer = true;
          }
        });

        if (hasNewer) {
          const merged = Array.from(docMap.values()).sort(
            (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
          );
          return merged;
        }
        return prevDocs;
      });

      if (diskData.folders && diskData.folders.length > 0) {
        setFolders((prevFolders) => {
          if (prevFolders.length === 0) return diskData.folders;
          return prevFolders;
        });
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [kbId]);

  // 当 kbId 改变时重新载入数据
  useEffect(() => {
    try {
      const stored = localStorage.getItem(docsStorageKey);
      let loadedDocs: KnowledgeDocEntry[] = [];
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const { validDocs, expiredDocIds } = filterExpiredTrashDocs(parsed);
          if (expiredDocIds.length > 0) {
            expiredDocIds.forEach((id) => deleteDocFromDisk(kbId, id));
          }
          loadedDocs = validDocs;
        }
      } else if (kbId === 'kb-work') {
        const legacyStored = localStorage.getItem(LEGACY_JOURNAL_KEY);
        if (legacyStored) {
          const parsed = JSON.parse(legacyStored);
          if (Array.isArray(parsed)) {
            loadedDocs = parsed.map((item: any) => ({ ...item, kbId: 'kb-work' }));
          }
        } else {
          loadedDocs = INITIAL_WORK_DOCS;
        }
      }
      setDocs(loadedDocs);
      let targetDocId: string | null = null;
      try {
        const savedId = localStorage.getItem(`taixuan_last_active_doc_${kbId}`);
        if (savedId && loadedDocs.some((d) => d.id === savedId && !d.isDeleted)) {
          targetDocId = savedId;
        }
      } catch {
        /* ignore */
      }
      if (!targetDocId) {
        const firstActive = loadedDocs.find((d) => !d.isDeleted);
        targetDocId = firstActive?.id || loadedDocs[0]?.id || null;
      }
      setActiveDocId(targetDocId);

      const storedFolders = localStorage.getItem(foldersStorageKey);
      let loadedFolders: KnowledgeFolder[] = [];
      if (storedFolders) {
        const parsed = JSON.parse(storedFolders);
        if (Array.isArray(parsed)) loadedFolders = parsed;
      } else if (kbId === 'kb-work') {
        const legacyFolders = localStorage.getItem(LEGACY_JOURNAL_FOLDERS_KEY);
        if (legacyFolders) {
          const parsed = JSON.parse(legacyFolders);
          if (Array.isArray(parsed) && parsed.length > 0) {
            loadedFolders = parsed.map((f: any) => ({ ...f, kbId: 'kb-work' }));
          }
        } else {
          loadedFolders = INITIAL_WORK_FOLDERS;
        }
      }
      setFolders(loadedFolders);
    } catch (e) {
      console.error('Error switching kb data:', e);
    }
  }, [kbId, docsStorageKey, foldersStorageKey]);

  // 本地持久化文档列表与防抖落盘至本地磁盘
  useEffect(() => {
    try {
      localStorage.setItem(docsStorageKey, JSON.stringify(docs));
    } catch (e) {
      console.warn(`LocalStorage 写入异常（可能超出配额），将通过磁盘兜底保障:`, e);
    }

    // 防抖同步全量文档到本地硬盘 data/taixuan_notes/
    const diskSyncTimer = setTimeout(() => {
      if (docs.length > 0 || folders.length > 0) {
        syncEntireVaultToDisk(kbId, docs, folders);
      }
    }, 1000);

    return () => clearTimeout(diskSyncTimer);
  }, [docs, folders, docsStorageKey, kbId]);

  // 本地持久化多级目录列表
  useEffect(() => {
    try {
      localStorage.setItem(foldersStorageKey, JSON.stringify(folders));
    } catch (e) {
      console.error(`Failed to save folders for kb ${kbId}:`, e);
    }
  }, [folders, foldersStorageKey, kbId]);

  // 定期检测并清理超过 14 天的垃圾箱文档（每分钟检查一次）
  useEffect(() => {
    const checkAndPurgeExpired = () => {
      setDocs((prev) => {
        const { validDocs, expiredDocIds } = filterExpiredTrashDocs(prev);
        if (expiredDocIds.length > 0) {
          expiredDocIds.forEach((id) => deleteDocFromDisk(kbId, id));
          return validDocs;
        }
        return prev;
      });
    };
    checkAndPurgeExpired();
    const timer = setInterval(checkAndPurgeExpired, 60 * 1000);
    return () => clearInterval(timer);
  }, [kbId]);

  // 正常未删除活动文档与垃圾箱文档
  const activeDocs = useMemo(() => docs.filter((d) => !d.isDeleted), [docs]);
  const trashDocs = useMemo(() => docs.filter((d) => Boolean(d.isDeleted)), [docs]);

  // 当前激活文档实体（优先匹配 activeDocId，若无则取活动文档首篇）
  const activeDoc = useMemo(() => {
    return docs.find((d) => d.id === activeDocId) || activeDocs[0] || null;
  }, [docs, activeDocs, activeDocId]);

  // 创建目录
  const createFolder = useCallback(
    (name: string, parentId?: string | null) => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const newFolder: KnowledgeFolder = {
        id: `kfolder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kbId,
        name: trimmed,
        parentId: parentId || null,
        createdAt: Date.now(),
        isExpanded: true,
      };
      setFolders((prev) => [...prev, newFolder]);
      return newFolder;
    },
    [kbId]
  );

  // 重命名目录
  const renameFolder = useCallback((folderId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f))
    );
  }, []);

  // 删除目录
  const deleteFolder = useCallback((folderId: string) => {
    setFolders((prev) => {
      const target = prev.find((f) => f.id === folderId);
      const parentId = target?.parentId || null;
      return prev
        .filter((f) => f.id !== folderId)
        .map((f) => (f.parentId === folderId ? { ...f, parentId } : f));
    });
    setDocs((prev) =>
      prev.map((d) =>
        d.folderId === folderId ? { ...d, folderId: null, updatedAt: Date.now() } : d
      )
    );
  }, []);

  // 展开/折叠目录
  const toggleFolderExpand = useCallback((folderId: string) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, isExpanded: !f.isExpanded } : f))
    );
  }, []);

  // 拖拽移动文档到文件夹
  const moveDocToFolder = useCallback((docId: string, folderId: string | null) => {
    setDocs((prev) =>
      prev.map((d) =>
        d.id === docId
          ? { ...d, folderId: folderId || null, updatedAt: Date.now() }
          : d
      )
    );
  }, []);

  // 将文档移动到另一个知识空间的未归档中
  const moveDocToKnowledgeBase = useCallback(
    async (docId: string, targetKbId: string): Promise<boolean> => {
      if (!targetKbId || targetKbId === kbId) return false;
      const sourceDoc = docs.find((d) => d.id === docId);
      if (!sourceDoc) return false;

      const movedDoc: KnowledgeDocEntry = {
        ...sourceDoc,
        kbId: targetKbId,
        folderId: null,
        updatedAt: Date.now(),
      };

      const targetKey = `${KB_DOCS_PREFIX}${targetKbId}`;
      let targetDocs: KnowledgeDocEntry[] = [];
      let loadedFromStorage = false;
      try {
        const stored = localStorage.getItem(targetKey);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            targetDocs = parsed;
            loadedFromStorage = true;
          }
        }
      } catch (e) {
        console.error(`Failed to read target kb docs (${targetKbId}):`, e);
      }

      if (!loadedFromStorage) {
        try {
          const diskData = await fetchVaultFromDisk(targetKbId);
          if (diskData && Array.isArray(diskData.docs)) {
            targetDocs = diskData.docs;
          }
        } catch (e) {
          console.warn(`Failed to fetch target kb disk docs (${targetKbId}):`, e);
        }
      }

      const nextTargetDocs = [
        movedDoc,
        ...targetDocs.filter((d) => d.id !== movedDoc.id),
      ];

      try {
        localStorage.setItem(targetKey, JSON.stringify(nextTargetDocs));
      } catch (e) {
        console.warn(`Failed to save target kb docs (${targetKbId}):`, e);
      }

      // 立即落盘至目标知识空间，并清理原知识空间磁盘文件
      persistDocToDisk(movedDoc);
      deleteDocFromDisk(kbId, docId);

      setDocs((prev) => {
        const remaining = prev.filter((d) => d.id !== docId);
        if (activeDocId === docId) {
          const nextActive = remaining.find((d) => !d.isDeleted);
          setActiveDocId(nextActive?.id || null);
        }
        return remaining;
      });

      return true;
    },
    [kbId, docs, activeDocId, setActiveDocId]
  );

  const reorderDocs = useCallback((sourceId: string, targetId: string, position: 'before' | 'after') => {
    setDocs(prev => reorderSiblings(prev, sourceId, targetId, node => node.folderId, position));
  }, []);

  const reorderFolders = useCallback((sourceId: string, targetId: string, position: 'before' | 'after') => {
    setFolders(prev => reorderSiblings(prev, sourceId, targetId, node => node.parentId, position));
  }, []);

  // 新建文档
  const addDoc = useCallback(
    (params: {
      title?: string;
      content?: string;
      date?: string;
      tags?: string[];
      folderId?: string | null;
      blocks?: CardBlock[];
      attachments?: KnowledgeAttachment[];
      aiReflection?: string;
    }) => {
      const newDoc: KnowledgeDocEntry = {
        id: `kdoc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kbId,
        title: params.title?.trim() || `${getTodayString()} 新建笔记`,
        content: params.content?.trim() || '',
        date: params.date || getTodayString(),
        tags: params.tags || [],
        folderId: params.folderId || null,
        attachments: params.attachments || [],
        blocks: params.blocks,
        aiReflection: params.aiReflection,
        isPinned: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      setDocs((prev) => [newDoc, ...prev]);
      setActiveDocId(newDoc.id);
      return newDoc;
    },
    [kbId]
  );

  // 更新文档（内存 + 毫秒快照 + 本地磁盘双向落盘）
  const updateDoc = useCallback(
    (docId: string, updates: Partial<KnowledgeDocEntry>) => {
      saveInstantSnapshot(kbId, docId, updates);
      setDocs((prev) => {
        let updatedDoc: KnowledgeDocEntry | null = null;
        const next = prev.map((d) => {
          if (d.id === docId) {
            updatedDoc = {
              ...d,
              ...updates,
              updatedAt: Date.now(),
            };
            return updatedDoc;
          }
          return d;
        });

        if (updatedDoc) {
          persistDocToDisk(updatedDoc);
        }
        return next;
      });
    },
    [kbId]
  );

  // 强制立即刷盘某篇文档（跳过防抖，直通本地文件与存储）
  const forceSaveDoc = useCallback(
    async (docId: string, updates?: Partial<KnowledgeDocEntry>) => {
      let targetDoc: KnowledgeDocEntry | undefined = docs.find((d) => d.id === docId);
      if (updates && targetDoc) {
        targetDoc = { ...targetDoc, ...updates, updatedAt: Date.now() };
        updateDoc(docId, updates);
      }
      if (targetDoc) {
        await persistDocToDisk(targetDoc);
        await flushPendingSaves();
      }
    },
    [docs, updateDoc]
  );

  // 将文档移入垃圾箱（软删除，超过14天定期自动清理）
  const moveToTrash = useCallback(
    (docId: string) => {
      const now = Date.now();
      let docToPersist: KnowledgeDocEntry | undefined;
      setDocs((prev) => {
        const next = prev.map((d) => {
          if (d.id === docId) {
            docToPersist = {
              ...d,
              isDeleted: true,
              deletedAt: now,
              updatedAt: now,
            };
            return docToPersist;
          }
          return d;
        });

        if (docToPersist) {
          persistDocToDisk(docToPersist);
        }
        return next;
      });

      // 如果当前正在编辑被删除的文档，自动切换到下一个可用活动文档
      if (activeDocId === docId) {
        const nextActive = docs.find((d) => !d.isDeleted && d.id !== docId);
        setActiveDocId(nextActive?.id || null);
      }
    },
    [activeDocId, docs]
  );

  // 从垃圾箱一键恢复文档
  const restoreFromTrash = useCallback(
    (docId: string) => {
      const now = Date.now();
      let docToPersist: KnowledgeDocEntry | undefined;
      setDocs((prev) => {
        const next = prev.map((d) => {
          if (d.id === docId) {
            docToPersist = {
              ...d,
              isDeleted: false,
              deletedAt: undefined,
              updatedAt: now,
            };
            return docToPersist;
          }
          return d;
        });

        if (docToPersist) {
          persistDocToDisk(docToPersist);
        }
        return next;
      });
      setActiveDocId(docId);
    },
    []
  );

  // 彻底永久删除文档（物理抹除，同步清理磁盘文件与快照）
  const permanentlyDeleteDoc = useCallback(
    (docId: string) => {
      setDocs((prev) => {
        const filtered = prev.filter((d) => d.id !== docId);
        if (activeDocId === docId) {
          const nextActive = filtered.find((d) => !d.isDeleted);
          setActiveDocId(nextActive?.id || null);
        }
        return filtered;
      });
      deleteDocFromDisk(kbId, docId);
    },
    [activeDocId, kbId]
  );

  // 一键清空垃圾箱
  const clearTrash = useCallback(() => {
    setDocs((prev) => {
      const toDelete = prev.filter((d) => d.isDeleted);
      toDelete.forEach((d) => deleteDocFromDisk(kbId, d.id));
      const remaining = prev.filter((d) => !d.isDeleted);
      if (activeDocId && toDelete.some((d) => d.id === activeDocId)) {
        setActiveDocId(remaining[0]?.id || null);
      }
      return remaining;
    });
  }, [activeDocId, kbId]);

  // 删除文档（默认移入垃圾箱，满足软删除与14天保护需求）
  const deleteDoc = useCallback(
    (docId: string) => {
      moveToTrash(docId);
    },
    [moveToTrash]
  );

  // 追加附件
  const addAttachmentToDoc = useCallback((docId: string, attachment: KnowledgeAttachment) => {
    setDocs((prev) =>
      prev.map((d) => {
        if (d.id !== docId) return d;
        const currentAtts = d.attachments || [];
        return {
          ...d,
          attachments: [...currentAtts, attachment],
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  // 移除附件
  const removeAttachmentFromDoc = useCallback((docId: string, attachmentId: string) => {
    setDocs((prev) =>
      prev.map((d) => {
        if (d.id !== docId) return d;
        return {
          ...d,
          attachments: (d.attachments || []).filter((a) => a.id !== attachmentId),
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  return {
    docs,
    activeDocs,
    trashDocs,
    trashCount: trashDocs.length,
    folders,
    activeDocId,
    activeDoc,
    setActiveDocId,
    createFolder,
    renameFolder,
    deleteFolder,
    toggleFolderExpand,
    moveDocToFolder,
    moveDocToKnowledgeBase,
    reorderDocs,
    reorderFolders,
    addDoc,
    updateDoc,
    forceSaveDoc,
    deleteDoc,
    moveToTrash,
    restoreFromTrash,
    permanentlyDeleteDoc,
    clearTrash,
    addAttachmentToDoc,
    removeAttachmentFromDoc,
    storageStatus,
    flushSave: flushPendingSaves,
  };
}
