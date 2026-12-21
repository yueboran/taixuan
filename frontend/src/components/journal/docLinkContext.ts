import React, { useContext } from 'react';

/** 可供内部链接引用的文档条目 */
export interface DocLinkTargetItem {
  id: string;
  title: string;
  date: string;
  folderId?: string | null;
  folderName?: string;
}

export interface InternalDocLinkContextValue {
  currentDocId?: string;
  availableDocs: DocLinkTargetItem[];
  onNavigateToDoc?: (docId: string) => void;
  onLinkDocCreated?: (targetDocId: string) => void;
}

export const InternalDocLinkContext = React.createContext<InternalDocLinkContextValue>({
  availableDocs: [],
});

export const useInternalDocLink = () => useContext(InternalDocLinkContext);

/** 内部文档链接的专属协议前缀 */
export const INTERNAL_DOC_LINK_PREFIX = 'taixuan-doc://';

/**
 * 在知识图谱与时间线画布的 localStorage 中自动添加关联：
 * A 文档中引用了 B 文档 -> 生成 B 指向 A 的有向边，箭头上标注「在「xxx」目录下出现」
 */
export function registerDocCitationRelationInCanvas(params: {
  knowledgeBaseId: string;
  sourceDocA: { id: string; title: string; date: string; tags?: string[]; folderId?: string | null };
  targetDocB: { id: string; title: string; date: string; tags?: string[]; folderId?: string | null };
  allDocs: Array<{ id: string; title: string; date: string; tags?: string[]; folderId?: string | null }>;
  folders: Array<{ id: string; name: string }>;
}) {
  const { knowledgeBaseId, sourceDocA, targetDocB, allDocs, folders } = params;
  if (!knowledgeBaseId || !sourceDocA?.id || !targetDocB?.id || sourceDocA.id === targetDocB.id) {
    return;
  }

  const getFolderName = (folderId?: string | null) => {
    if (!folderId) return '未归档';
    return folders.find((f) => f.id === folderId)?.name || '未归档';
  };

  const folderAName = getFolderName(sourceDocA.folderId);
  const edgeLabel = `在「${folderAName}」目录下出现`;

  // 需要同步写入的画布作用域：A 文档所在目录；若 B 在不同目录，也同步写入 B 所在目录
  const scopesToUpdate: Array<string | null> = [sourceDocA.folderId || null];
  if ((targetDocB.folderId || null) !== (sourceDocA.folderId || null)) {
    scopesToUpdate.push(targetDocB.folderId || null);
  }

  scopesToUpdate.forEach((scopeFolderId) => {
    const folderScopeKey = scopeFolderId ? `folder-${scopeFolderId}` : 'unfiled';
    const storageKey = `taixuan-kb-canvas-relations-${knowledgeBaseId}-${folderScopeKey}`;

    let nodes: any[] = [];
    let edges: any[] = [];
    let viewMode = 'graph';

    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.nodes)) {
          nodes = parsed.nodes;
          edges = Array.isArray(parsed.edges) ? parsed.edges : [];
          if (parsed.viewMode) viewMode = parsed.viewMode;
        }
      } else {
        // 若该目录画布尚未初始化过，先按画布默认规则初始化前 3 篇同目录笔记
        const folderDocs = allDocs.filter((d) => (d.folderId || null) === scopeFolderId);
        folderDocs.slice(0, 3).forEach((d, idx) => {
          nodes.push({
            id: d.id,
            title: d.title,
            date: d.date,
            tags: d.tags || [],
            x: 80 + idx * 340,
            y: 120 + (idx % 2 === 1 ? 50 : 0),
            width: 250,
            height: 125,
            isExternal: false,
            sourceFolderId: scopeFolderId,
          });
        });
      }

      // 确保节点 B 与节点 A 均存在于当前画布中
      const ensureNode = (
        doc: { id: string; title: string; date: string; tags?: string[]; folderId?: string | null },
        offsetIndex: number
      ) => {
        if (nodes.some((n) => n.id === doc.id)) return;
        const isExternal = (doc.folderId || null) !== scopeFolderId;
        const maxX = nodes.reduce((m, n) => Math.max(m, n.x || 0), 40);
        nodes.push({
          id: doc.id,
          title: doc.title,
          date: doc.date,
          tags: doc.tags || [],
          x: nodes.length === 0 ? 80 + offsetIndex * 340 : maxX + 320,
          y: 140 + (nodes.length % 2) * 60,
          width: 250,
          height: 125,
          isExternal,
          sourceFolderId: doc.folderId || null,
          sourceFolderName: isExternal ? getFolderName(doc.folderId) : undefined,
        });
      };

      ensureNode(targetDocB, 0);
      ensureNode(sourceDocA, 1);

      // 创建 B 指向 A 的关联边，箭头上标注「在「xxx」目录下出现」
      const alreadyExists = edges.some(
        (e) =>
          e.fromId === targetDocB.id &&
          e.toId === sourceDocA.id &&
          e.direction === 'forward' &&
          e.label === edgeLabel
      );

      if (!alreadyExists) {
        edges.push({
          id: `edge-ref-${targetDocB.id}-${sourceDocA.id}-${Date.now()}`,
          fromId: targetDocB.id,
          toId: sourceDocA.id,
          direction: 'forward',
          label: edgeLabel,
          style: 'solid',
          color: '#0131CD',
        });
      }

      localStorage.setItem(
        storageKey,
        JSON.stringify({
          nodes,
          edges,
          viewMode,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // 忽略存储异常
    }
  });
}
