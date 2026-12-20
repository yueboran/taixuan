import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Link2,
  ListTree,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  Trash2,
  UserCheck,
  Wand2,
} from 'lucide-react';
import type {
  DocOutline,
  DocOutlineNode,
  KnowledgeDocEntry,
} from '../../hooks/useKnowledgeBase';
import {
  autoGenerateOutlineNodes,
  extractBindableUnits,
  type BindableContentUnit,
} from '../../utils/docOutlineUtils';
import {
  generationApi,
  sourceSnapshot,
  type Catalog,
} from '../../features/html-generation/client';
import { CascadeModelSelector } from '../common/CascadeModelSelector';
import {
  buildModelHierarchy,
  pickDefaultHierarchyModel,
} from '../../utils/modelCatalog';

/**
 * 右侧文档资源分配台的单条资源卡片：使用 React.memo 隔离渲染，避免大纲编辑时重复渲染大量资源与图片缩略图
 */
const ResourceUnitCard = React.memo<{
  unit: BindableContentUnit;
  nodes: DocOutlineNode[];
  activeNodeId: string | null;
  onToggleUnit: (nodeId: string, unitId: string) => void;
}>(({ unit, nodes, activeNodeId, onToggleUnit }) => {
  const assignedPages = useMemo(
    () =>
      nodes
        .map((n, idx) => ({ node: n, idx }))
        .filter(({ node }) => node.boundBlockIds.includes(unit.id)),
    [nodes, unit.id]
  );
  const isAssignedToActive = activeNodeId
    ? nodes.some((n) => n.id === activeNodeId && n.boundBlockIds.includes(unit.id))
    : false;

  return (
    <div
      className={`p-2.5 rounded-xl border transition-colors space-y-2 ${
        isAssignedToActive
          ? 'bg-[#E8EFFF]/60 border-[#C9C5FF]'
          : assignedPages.length > 0
          ? 'bg-[#E8EFFF] border-[#080F35]/25/80'
          : 'bg-white border-slate-200/80'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold shrink-0">
            {unit.typeLabel}
          </span>
          <span
            className={`text-[10px] font-medium ${
              assignedPages.length > 0 ? 'text-[#080F35]' : 'text-slate-400'
            }`}
          >
            {assignedPages.length > 0 ? `已分配 ${assignedPages.length} 页` : '未分配'}
          </span>
        </div>
        {activeNodeId && (
          <button
            type="button"
            onClick={() => onToggleUnit(activeNodeId, unit.id)}
            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer transition-colors shrink-0 ${
              isAssignedToActive
                ? 'bg-[#0131CD] text-white hover:bg-[#0131CD]'
                : 'bg-slate-100 text-slate-700 hover:bg-[#E8EFFF] hover:text-[#0131CD]'
            }`}
          >
            {isAssignedToActive ? '已分配当前页 ✓' : '+ 分配给当前页'}
          </button>
        )}
      </div>

      <div className="flex items-start gap-2.5">
        {unit.thumbnail && (
          <img
            src={unit.thumbnail}
            alt={unit.displayTitle || '图片预览'}
            loading="lazy"
            decoding="async"
            className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-50"
          />
        )}
        <div className="min-w-0 flex-1">
          {unit.displayTitle ? (
            <>
              <div className="text-xs font-semibold text-slate-800 truncate">
                {unit.displayTitle}
              </div>
              {unit.type !== 'image' && (
                <p className="text-[11px] text-slate-500 leading-relaxed break-words mt-0.5">
                  {unit.preview}
                </p>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-700 leading-relaxed break-words">{unit.preview}</p>
          )}
        </div>
      </div>

      {nodes.length > 0 && (
        <div className="pt-1.5 border-t border-slate-100 flex items-center gap-1 flex-wrap">
          <span className="text-[10px] text-slate-400 mr-0.5">分配到页：</span>
          {nodes.map((pNode, pIdx) => {
            const bound = pNode.boundBlockIds.includes(unit.id);
            const isCurrent = pNode.id === activeNodeId;
            return (
              <button
                key={pNode.id}
                type="button"
                onClick={() => onToggleUnit(pNode.id, unit.id)}
                title={`点击${bound ? '取消' : ''}分配到 P${pIdx + 1}: ${pNode.title}`}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border cursor-pointer transition-all ${
                  bound
                    ? 'bg-[#0131CD] text-white border-[#0131CD] shadow-2xs'
                    : isCurrent
                    ? 'bg-white text-[#0131CD] border-[#C9C5FF] hover:bg-[#E8EFFF]'
                    : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                P{pIdx + 1}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

export interface DocOutlineWorkspaceProps {
  /** 当前选中的文档 */
  doc: KnowledgeDocEntry | null;
  /** 更新文档的大纲列表 */
  onUpdateOutlines: (docId: string, outlines: DocOutline[]) => void;
  /** 一键带大纲跳转到 AI 可视化生成 Tab */
  onGoToAiVisual?: (outlineId: string) => void;
  /** 提示回调 */
  onToast?: (msg: string) => void;
}

/**
 * 文档大纲编制工作台：
 * 支持每篇文档创建多份大纲，并支持「两阶段 AI 生成 + 人工审核调整」：
 * 01 讲解方案生成 -> 用户审核与手动调整 -> 02 分页大纲生成 -> 用户审核与手动调整。
 */
export const DocOutlineWorkspace: React.FC<DocOutlineWorkspaceProps> = ({
  doc,
  onUpdateOutlines,
  onGoToAiVisual,
  onToast,
}) => {
  // 编辑态局部草稿状态：打字时即时响应局部 state，停顿 400ms 后再批量同步到知识库与磁盘
  const [outlines, setDraftOutlines] = useState<DocOutline[]>(() => doc?.outlines || []);
  const pendingSyncRef = useRef<{ docId: string; next: DocOutline[] } | null>(null);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDocIdRef = useRef<string | undefined>(doc?.id);

  // 文档切换时先 flush 旧文档未同步的草稿，再加载新文档大纲
  useEffect(() => {
    if (lastDocIdRef.current !== doc?.id) {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      if (pendingSyncRef.current) {
        onUpdateOutlines(pendingSyncRef.current.docId, pendingSyncRef.current.next);
        pendingSyncRef.current = null;
      }
      lastDocIdRef.current = doc?.id;
      setDraftOutlines(doc?.outlines || []);
      return;
    }
    // 若本地没有待提交防抖草稿，保持与外部 doc.outlines 同步
    if (!pendingSyncRef.current) {
      setDraftOutlines(doc?.outlines || []);
    }
  }, [doc?.id, doc?.outlines, onUpdateOutlines]);

  // 组件卸载前强制落盘未提交的防抖草稿
  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      if (pendingSyncRef.current) {
        onUpdateOutlines(pendingSyncRef.current.docId, pendingSyncRef.current.next);
        pendingSyncRef.current = null;
      }
    };
  }, [onUpdateOutlines]);

  const contentUnits = useMemo(() => extractBindableUnits(doc), [doc]);

  const [selectedOutlineId, setSelectedOutlineId] = useState<string>('');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');
  const [unitSearch, setUnitSearch] = useState('');
  const [unitTypeFilter, setUnitTypeFilter] = useState<'all' | 'text' | 'table' | 'image' | 'math'>('all');

  // 两阶段 AI 生成大纲与单页资源分配状态
  const [showAiWizard, setShowAiWizard] = useState(true);
  const [showBindingPanel, setShowBindingPanel] = useState(true);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [aiProviderId, setAiProviderId] = useState('');
  const [aiModelId, setAiModelId] = useState('');
  const [aiInstructions, setAiInstructions] = useState('');
  const [generatingStage, setGeneratingStage] = useState<null | 'plan' | 'pages'>(null);
  const [assigningNodeId, setAssigningNodeId] = useState<string | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);
  const [aiError, setAiError] = useState('');

  // 加载模型目录
  const loadModelCatalog = useCallback(async () => {
    setLoadingModels(true);
    try {
      const c = await generationApi<Catalog>('/catalog');
      setCatalog(c);
      setAiError('');
      const hierarchy = buildModelHierarchy({
        providers: c.providers,
        groups: c.groups,
        scenePolicies: c.scenePolicies,
        sceneId: 'html-studio',
      });
      const picked = pickDefaultHierarchyModel(hierarchy);
      if (picked) {
        setAiProviderId((prev) => prev || picked.providerId);
        setAiModelId((prev) => prev || picked.modelId);
      }
    } catch (e) {
      setAiError(e instanceof Error ? e.message : '加载模型列表失败，请检查后端服务状态');
    } finally {
      setLoadingModels(false);
    }
  }, []);

  useEffect(() => {
    void loadModelCatalog();
  }, [loadModelCatalog]);

  const modelHierarchy = useMemo(
    () =>
      buildModelHierarchy({
        providers: catalog?.providers,
        groups: catalog?.groups,
        scenePolicies: catalog?.scenePolicies,
        sceneId: 'html-studio',
      }),
    [catalog]
  );

  // 文档切换或大纲列表变化时，自动保持有效的选中项
  useEffect(() => {
    if (outlines.length === 0) {
      setSelectedOutlineId('');
      setSelectedNodeId('');
      return;
    }
    const curOutline = outlines.find((o) => o.id === selectedOutlineId) || outlines[0];
    if (curOutline.id !== selectedOutlineId) {
      setSelectedOutlineId(curOutline.id);
    }
    const curNode =
      curOutline.nodes.find((n) => n.id === selectedNodeId) || curOutline.nodes[0];
    if ((curNode?.id || '') !== selectedNodeId) {
      setSelectedNodeId(curNode?.id || '');
    }
  }, [outlines, selectedOutlineId, selectedNodeId]);

  const activeOutline = useMemo(
    () => outlines.find((o) => o.id === selectedOutlineId) || null,
    [outlines, selectedOutlineId]
  );

  const activeNode = useMemo(
    () => activeOutline?.nodes.find((n) => n.id === selectedNodeId) || null,
    [activeOutline, selectedNodeId]
  );

  const filteredUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    return contentUnits.filter((u) => {
      if (unitTypeFilter === 'table' && u.type !== 'table') return false;
      if (unitTypeFilter === 'image' && u.type !== 'image') return false;
      if (unitTypeFilter === 'math' && u.type !== 'math') return false;
      if (
        unitTypeFilter === 'text' &&
        (u.type === 'table' || u.type === 'image' || u.type === 'math')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (u.displayTitle || '').toLowerCase().includes(q) ||
        u.fullText.toLowerCase().includes(q) ||
        u.typeLabel.toLowerCase().includes(q)
      );
    });
  }, [contentUnits, unitSearch, unitTypeFilter]);

  if (!doc) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-white p-10 text-center">
        <ListTree size={36} className="text-slate-300 mb-3" />
        <p className="text-sm font-medium text-slate-700">请先在左侧选择一篇文档</p>
        <p className="text-xs text-slate-400 mt-1">选中文档后即可为其创建和编制多份大纲。</p>
      </div>
    );
  }

  const commitOutlines = useCallback(
    (next: DocOutline[], immediate = true) => {
      setDraftOutlines(next);
      if (!doc?.id) return;
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      if (immediate) {
        pendingSyncRef.current = null;
        onUpdateOutlines(doc.id, next);
      } else {
        const targetDocId = doc.id;
        pendingSyncRef.current = { docId: targetDocId, next };
        syncTimerRef.current = setTimeout(() => {
          syncTimerRef.current = null;
          if (pendingSyncRef.current && pendingSyncRef.current.docId === targetDocId) {
            const payload = pendingSyncRef.current;
            pendingSyncRef.current = null;
            onUpdateOutlines(payload.docId, payload.next);
          }
        }, 400);
      }
    },
    [doc?.id, onUpdateOutlines]
  );

  const handleCreateOutline = (fromDocStructure = false) => {
    const now = Date.now();
    const index = outlines.length + 1;
    const nodes: DocOutlineNode[] = fromDocStructure
      ? autoGenerateOutlineNodes(doc)
      : [];
    const newOutline: DocOutline = {
      id: `outline-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: fromDocStructure ? `结构化大纲 ${index}` : `大纲方案 ${index}`,
      description: '',
      explanationPlan: '',
      nodes,
      createdAt: now,
      updatedAt: now,
    };
    commitOutlines([newOutline, ...outlines]);
    setSelectedOutlineId(newOutline.id);
    setSelectedNodeId(nodes[0]?.id || '');
    onToast?.(
      fromDocStructure
        ? `已根据《${doc.title}》正文结构自动生成大纲`
        : `已新建大纲「${newOutline.title}」`
    );
  };

  const handleDuplicateOutline = (outline: DocOutline) => {
    const now = Date.now();
    const copied: DocOutline = {
      ...outline,
      id: `outline-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${outline.title}（副本）`,
      nodes: outline.nodes.map((n, idx) => ({
        ...n,
        id: `onode-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        boundBlockIds: [...n.boundBlockIds],
      })),
      createdAt: now,
      updatedAt: now,
    };
    commitOutlines([copied, ...outlines]);
    setSelectedOutlineId(copied.id);
    setSelectedNodeId(copied.nodes[0]?.id || '');
    onToast?.(`已复制大纲「${copied.title}」`);
  };

  const handleDeleteOutline = (outlineId: string) => {
    const target = outlines.find((o) => o.id === outlineId);
    const next = outlines.filter((o) => o.id !== outlineId);
    commitOutlines(next);
    if (selectedOutlineId === outlineId) {
      setSelectedOutlineId(next[0]?.id || '');
      setSelectedNodeId(next[0]?.nodes[0]?.id || '');
    }
    onToast?.(`已删除大纲${target ? `「${target.title}」` : ''}`);
  };

  const updateActiveOutline = useCallback(
    (updater: (o: DocOutline) => DocOutline, immediate = false) => {
      setDraftOutlines((prev) => {
        const cur = prev.find((o) => o.id === selectedOutlineId);
        if (!cur) return prev;
        const now = Date.now();
        const next = prev.map((o) =>
          o.id === cur.id ? { ...updater(o), updatedAt: now } : o
        );
        if (doc?.id) {
          if (syncTimerRef.current) {
            clearTimeout(syncTimerRef.current);
            syncTimerRef.current = null;
          }
          if (immediate) {
            pendingSyncRef.current = null;
            onUpdateOutlines(doc.id, next);
          } else {
            const targetDocId = doc.id;
            pendingSyncRef.current = { docId: targetDocId, next };
            syncTimerRef.current = setTimeout(() => {
              syncTimerRef.current = null;
              if (pendingSyncRef.current && pendingSyncRef.current.docId === targetDocId) {
                const payload = pendingSyncRef.current;
                pendingSyncRef.current = null;
                onUpdateOutlines(payload.docId, payload.next);
              }
            }, 400);
          }
        }
        return next;
      });
    },
    [doc?.id, onUpdateOutlines, selectedOutlineId]
  );

  /** 阶段 01：AI 生成完整讲解方案（需先存在当前大纲） */
  const handleGeneratePlan = async () => {
    if (!activeOutline) {
      setAiError('请先新建一份大纲，再进行 AI 讲解方案编制');
      return;
    }
    if (!aiProviderId || !aiModelId) {
      setAiError('请先选择用于生成大纲的 AI 模型');
      return;
    }
    const content = sourceSnapshot(doc);
    if (!content.trim()) {
      setAiError('当前文档内容为空，无法生成讲解方案');
      return;
    }
    setAiError('');
    setGeneratingStage('plan');
    try {
      const res = await generationApi<{
        outline_title: string;
        description: string;
        explanation_plan: string;
      }>('/outline/plan', {
        method: 'POST',
        body: JSON.stringify({
          title: (doc.title || '未命名文档').slice(0, 160),
          content: content.slice(0, 80000),
          provider_id: aiProviderId,
          model_id: aiModelId,
          instructions: aiInstructions.trim(),
        }),
      });

      const now = Date.now();
      if (!activeOutline) {
        const newOutline: DocOutline = {
          id: `outline-${now}-${Math.random().toString(36).slice(2, 6)}`,
          title: res.outline_title || `AI 大纲 ${outlines.length + 1}`,
          description: res.description || '',
          explanationPlan: res.explanation_plan,
          nodes: [],
          createdAt: now,
          updatedAt: now,
        };
        commitOutlines([newOutline, ...outlines]);
        setSelectedOutlineId(newOutline.id);
        setSelectedNodeId('');
      } else {
        updateActiveOutline((o) => ({
          ...o,
          title: o.title.startsWith('大纲方案') || !o.title.trim() ? res.outline_title : o.title,
          description: o.description || res.description,
          explanationPlan: res.explanation_plan,
        }));
      }
      setShowAiWizard(true);
      onToast?.('阶段 01「讲解方案」已生成，请审核并按需手动调整后生成分页大纲');
    } catch (e) {
      const msg = e instanceof Error ? e.message : '生成讲解方案失败';
      setAiError(msg);
      onToast?.(msg);
    } finally {
      setGeneratingStage(null);
    }
  };

  /** 阶段 02：根据用户审核后的讲解方案生成可编辑的分页大纲并绑定文档内容 */
  const handleGeneratePages = async () => {
    if (!activeOutline?.explanationPlan?.trim()) {
      setAiError('请先完成「阶段 01：讲解方案生成」（或手动填写讲解方案）');
      return;
    }
    if (!aiProviderId || !aiModelId) {
      setAiError('请先选择用于生成分页大纲的 AI 模型');
      return;
    }
    setAiError('');
    setGeneratingStage('pages');
    try {
      const res = await generationApi<{
        pages: Array<{
          title: string;
          content: string;
          goal: string;
          bound_unit_ids: string[];
        }>;
      }>('/outline/pages', {
        method: 'POST',
        body: JSON.stringify({
          title: (doc.title || '未命名文档').slice(0, 160),
          content: sourceSnapshot(doc).slice(0, 80000),
          explanation_plan: activeOutline.explanationPlan.slice(0, 20000),
          units: contentUnits.slice(0, 300).map((u) => ({
            id: u.id,
            type_label: u.typeLabel.slice(0, 40),
            preview: u.preview.slice(0, 500),
          })),
          provider_id: aiProviderId,
          model_id: aiModelId,
          instructions: aiInstructions.trim(),
        }),
      });

      const now = Date.now();
      const nextNodes: DocOutlineNode[] = res.pages.map((p, idx) => ({
        id: `onode-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        title: p.title || `第 ${idx + 1} 页`,
        notes: p.content || '',
        goal: p.goal || '',
        boundBlockIds: Array.isArray(p.bound_unit_ids) ? p.bound_unit_ids : [],
      }));

      updateActiveOutline((o) => ({
        ...o,
        nodes: nextNodes,
      }));
      setSelectedNodeId(nextNodes[0]?.id || '');
      onToast?.(`阶段 02「分页大纲」已生成（共 ${nextNodes.length} 页），可继续审核与微调绑定内容`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '生成分页大纲失败';
      setAiError(msg);
      onToast?.(msg);
    } finally {
      setGeneratingStage(null);
    }
  };

  const handleAddNode = () => {
    if (!activeOutline) return;
    const newNode: DocOutlineNode = {
      id: `onode-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `新页面 ${activeOutline.nodes.length + 1}`,
      notes: '',
      goal: '',
      boundBlockIds: [],
    };
    updateActiveOutline((o) => ({ ...o, nodes: [...o.nodes, newNode] }));
    setSelectedNodeId(newNode.id);
  };

  const handleUpdateNode = useCallback(
    (nodeId: string, patch: Partial<DocOutlineNode>, immediate = false) => {
      updateActiveOutline(
        (o) => ({
          ...o,
          nodes: o.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
        }),
        immediate
      );
    },
    [updateActiveOutline]
  );

  const handleMoveNode = (index: number, delta: -1 | 1) => {
    if (!activeOutline) return;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= activeOutline.nodes.length) return;
    const nextNodes = [...activeOutline.nodes];
    const [moved] = nextNodes.splice(index, 1);
    nextNodes.splice(targetIdx, 0, moved);
    updateActiveOutline((o) => ({ ...o, nodes: nextNodes }));
  };

  const handleDeleteNode = (nodeId: string) => {
    if (!activeOutline) return;
    const nextNodes = activeOutline.nodes.filter((n) => n.id !== nodeId);
    updateActiveOutline((o) => ({ ...o, nodes: nextNodes }));
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(nextNodes[0]?.id || '');
    }
  };

  const handleToggleUnitForNode = useCallback(
    (nodeId: string, unitId: string) => {
      updateActiveOutline(
        (o) => ({
          ...o,
          nodes: o.nodes.map((n) => {
            if (n.id !== nodeId) return n;
            const exists = n.boundBlockIds.includes(unitId);
            return {
              ...n,
              boundBlockIds: exists
                ? n.boundBlockIds.filter((id) => id !== unitId)
                : [...n.boundBlockIds, unitId],
            };
          }),
        }),
        true
      );
    },
    [updateActiveOutline]
  );

  /** 单页 AI 自动资源分配：根据该页标题、目标、内容要点自动匹配并分配文档资源（支持跨页复用） */
  const handleAiAssignPage = async (node: DocOutlineNode, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!activeOutline) return;
    if (!aiProviderId || !aiModelId) {
      setAiError('请先在上方选择用于 AI 分配资源的模型');
      return;
    }
    if (contentUnits.length === 0) {
      onToast?.('当前文档暂无可分配的资源');
      return;
    }
    setAiError('');
    setAssigningNodeId(node.id);
    setSelectedNodeId(node.id);
    try {
      const res = await generationApi<{
        bound_unit_ids: string[];
        reason?: string;
      }>('/outline/assign-page', {
        method: 'POST',
        body: JSON.stringify({
          doc_title: (doc.title || '未命名文档').slice(0, 160),
          explanation_plan: (activeOutline.explanationPlan || '').slice(0, 20000),
          page_title: (node.title || '未命名页面').slice(0, 200),
          page_content: (node.notes || '').slice(0, 4000),
          page_goal: (node.goal || '').slice(0, 1000),
          units: contentUnits.slice(0, 300).map((u) => ({
            id: u.id,
            type_label: u.typeLabel.slice(0, 40),
            preview: u.preview.slice(0, 500),
          })),
          provider_id: aiProviderId,
          model_id: aiModelId,
        }),
      });
      const nextIds = Array.isArray(res.bound_unit_ids) ? res.bound_unit_ids : [];
      handleUpdateNode(node.id, { boundBlockIds: nextIds });
      onToast?.(
        `已为「${node.title}」自动分配 ${nextIds.length} 项资源${res.reason ? `：${res.reason}` : ''}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI 自动分配资源失败';
      setAiError(msg);
      onToast?.(msg);
    } finally {
      setAssigningNodeId(null);
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#E8EFFF] overflow-hidden">
      {/* 顶部工具条 */}
      <div className="px-5 py-3 bg-white border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]/70 flex items-center justify-center shrink-0">
            <ListTree size={16} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                《{doc.title || '未命名文档'}》大纲编制
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium shrink-0">
                共 {outlines.length} 份大纲
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              支持「01 讲解方案生成 → 人工审核 → 02 分页大纲生成 → 人工审核」两阶段 AI 编制，并绑定正文内容供可视化生成。
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {activeOutline && (
            <button
              type="button"
              onClick={() => setShowAiWizard((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                showAiWizard
                  ? 'border-[#C9C5FF] bg-[#E8EFFF] text-[#0131CD]'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Sparkles size={13} />
              <span>AI 两阶段生成</span>
              {showAiWizard ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          )}
          {activeOutline && (
            <button
              type="button"
              onClick={() => setShowBindingPanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                showBindingPanel
                  ? 'border-[#C9C5FF] bg-[#E8EFFF] text-[#0131CD]'
                  : 'border-[#E8EFFF] bg-white hover:bg-[#E8EFFF]/60 text-[#080F35]'
              }`}
              title="展开或收起右侧「绑定正文块」面板"
            >
              <Link2 size={13} />
              <span>{showBindingPanel ? '收起正文绑定' : '展开正文绑定'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleCreateOutline(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] hover:bg-[#C9C5FF]/40 text-[#0131CD] text-xs font-semibold cursor-pointer transition-colors"
            title="根据当前文档的标题与正文块快速提取一份大纲"
          >
            <Wand2 size={13} />
            <span>从正文提取</span>
          </button>
          <button
            type="button"
            onClick={() => handleCreateOutline(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#080F35] text-white text-xs font-semibold cursor-pointer transition-all"
          >
            <Plus size={13} className="text-[#B9FC01]" />
            <span>新建空白大纲</span>
          </button>
          {activeOutline && activeOutline.nodes.length > 0 && onGoToAiVisual && (
            <button
              type="button"
              onClick={() => onGoToAiVisual(activeOutline.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#B9FC01] hover:bg-[#080F35] text-[#080F35] text-xs font-bold shadow-2xs cursor-pointer transition-colors"
            >
              <Sparkles size={13} />
              <span>使用此大纲去生成</span>
            </button>
          )}
        </div>
      </div>

      {/* 主体区域：大纲列表 | 两阶段AI工作区 + 分页大纲编排 | 可折叠的文档内容绑定 */}
      <div
        className={`flex-1 min-h-0 grid grid-cols-1 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 overflow-hidden ${
          activeOutline && showBindingPanel
            ? 'lg:grid-cols-[230px_minmax(0,1.25fr)_minmax(0,1fr)]'
            : 'lg:grid-cols-[230px_minmax(0,1fr)]'
        }`}
      >
        {/* 左栏：当前文档的大纲列表 */}
        <aside className="bg-white p-3 overflow-y-auto space-y-1.5">
          <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            文档大纲列表 ({outlines.length})
          </div>
          {outlines.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-[11px] text-slate-400 leading-relaxed">
              暂无大纲，点击上方「01 生成讲解方案」或「新建空白大纲」开始。
            </div>
          ) : (
            outlines.map((o) => {
              const isSelected = o.id === activeOutline?.id;
              const boundCount = o.nodes.reduce(
                (acc, n) => acc + (n.boundBlockIds?.length || 0),
                0
              );
              return (
                <div
                  key={o.id}
                  onClick={() => {
                    setSelectedOutlineId(o.id);
                    setSelectedNodeId(o.nodes[0]?.id || '');
                  }}
                  className={`group p-2.5 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-[#E8EFFF]/90 border-[#C9C5FF] shadow-2xs'
                      : 'bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`text-xs font-semibold truncate ${
                        isSelected ? 'text-[#0131CD]' : 'text-slate-800'
                      }`}
                    >
                      {o.title || '未命名大纲'}
                    </span>
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicateOutline(o);
                        }}
                        title="复制此大纲"
                        className="p-1 rounded hover:bg-white text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <Copy size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteOutline(o.id);
                        }}
                        title="删除此大纲"
                        className="p-1 rounded hover:bg-white text-slate-400 hover:text-[#080F35] cursor-pointer"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
                    <span>{o.nodes.length} 页</span>
                    <span>·</span>
                    <span>已绑 {boundCount} 块</span>
                    {o.explanationPlan?.trim() && (
                      <>
                        <span>·</span>
                        <span className="text-[#0131CD]">含方案</span>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </aside>

        {/* 中栏：未创建大纲时先引导创建；已有大纲时展示两阶段 AI 生成向导 + 分页大纲编排 */}
        <section className="bg-white/70 flex flex-col min-h-0 overflow-y-auto p-4 space-y-4">
          {!activeOutline ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#C9C5FF] bg-white p-10 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#E8EFFF] border border-[#C9C5FF] text-[#0131CD] flex items-center justify-center mb-3">
                <ListTree size={24} />
              </div>
              <h4 className="text-sm font-semibold text-[#080F35]">请先为当前文档创建一份大纲</h4>
              <p className="text-xs text-[#080F35]/65 max-w-md mt-1 mb-5 leading-relaxed">
                你可以为同一篇文档创建多份不同受众与视角的大纲；创建大纲后，即可使用「两阶段 AI 编制」生成讲解方案与分页大纲。
              </p>
              <div className="flex items-center gap-2.5 flex-wrap justify-center">
                <button
                  type="button"
                  onClick={() => handleCreateOutline(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#080F35] text-white text-xs font-semibold cursor-pointer shadow-[0_4px_12px_rgba(8,15,53,0.22)] transition-all"
                >
                  <Plus size={14} className="text-[#B9FC01]" />
                  <span>新建空白大纲</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateOutline(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] hover:bg-[#C9C5FF]/40 text-[#0131CD] text-xs font-semibold cursor-pointer transition-colors"
                >
                  <Wand2 size={14} />
                  <span>从正文结构快速提取</span>
                </button>
              </div>
            </div>
          ) : (
            <>
          {/* 两阶段 AI 生成大纲向导卡片 */}
          {showAiWizard && (
            <div className="rounded-2xl border border-[#E8EFFF] bg-white p-4 shadow-2xs space-y-3.5 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E8EFFF]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-md bg-[#080F35] text-white text-[11px] font-bold shrink-0">
                    两阶段 AI 编制
                  </span>
                  <span className="text-xs font-semibold text-[#080F35] truncate">
                    01 讲解方案生成 → 审核 → 02 分页大纲生成 → 审核
                  </span>
                </div>
                <div className="flex items-center gap-1.5 w-full sm:w-64 min-w-0">
                  <div className="flex-1 min-w-0">
                    <CascadeModelSelector
                      hierarchy={modelHierarchy}
                      providerId={aiProviderId}
                      modelId={aiModelId}
                      onChange={(pid, mid) => {
                        setAiProviderId(pid);
                        setAiModelId(mid);
                      }}
                      compact
                      className="w-full"
                      placeholder={loadingModels ? '加载模型中...' : '选择模型...'}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadModelCatalog()}
                    disabled={loadingModels}
                    title="刷新可用模型列表"
                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-800 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <RefreshCw size={12} className={loadingModels ? 'animate-spin' : ''} />
                  </button>
                </div>
              </div>

              <div>
                <input
                  type="text"
                  value={aiInstructions}
                  onChange={(e) => setAiInstructions(e.target.value)}
                  placeholder="补充编制要求（可选，如：面向管理层汇报、突出数据对比与落地方案；页数将由 AI 结合内容自主确定）"
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#0131CD]"
                />
              </div>

              {aiError && (
                <div className="px-3 py-2 rounded-lg bg-[#E8EFFF] border border-[#080F35] text-xs text-[#080F35]">
                  {aiError}
                </div>
              )}

              {/* 阶段 01：讲解方案生成 + 用户审核与手动调整 */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-slate-200/80 text-slate-800 text-xs font-bold flex items-center justify-center">
                      01
                    </span>
                    <div>
                      <div className="text-xs font-bold text-slate-900">讲解方案生成</div>
                      <div className="text-[11px] text-slate-500">
                        只生成五部分：讲解目标 · 讲解主线 · 必讲内容 · 逻辑结构 · 讲解顺序与衔接
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={generatingStage !== null}
                    onClick={() => void handleGeneratePlan()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-medium cursor-pointer transition-colors"
                  >
                    {generatingStage === 'plan' ? (
                      <>
                        <Loader2 size={12} className="animate-spin" />
                        <span>生成讲解方案中...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={12} />
                        <span>
                          {activeOutline?.explanationPlan?.trim()
                            ? '重新生成讲解方案'
                            : '01 生成讲解方案'}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                {activeOutline && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#0131CD]">
                      <UserCheck size={12} />
                      <span>用户审核与手动调整（可直接修改下方完整讲解方案）</span>
                    </div>
                    <textarea
                      rows={8}
                      value={activeOutline.explanationPlan || ''}
                      onChange={(e) =>
                        updateActiveOutline((o) => ({ ...o, explanationPlan: e.target.value }))
                      }
                      placeholder="点击「01 生成讲解方案」后，AI 将生成五部分完整方案（1.讲解目标、2.讲解主线、3.必须讲清楚的内容、4.逻辑结构、5.讲解顺序与衔接）；你也可以直接在此审核与手动修改..."
                      className="w-full px-3 py-2 text-xs text-slate-700 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0131CD] leading-relaxed resize-y"
                    />
                  </div>
                )}
              </div>

              {/* 阶段 02：分页大纲生成 + 用户审核与手动调整 */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-[#E8EFFF] text-[#0131CD] text-xs font-bold flex items-center justify-center">
                    02
                  </span>
                  <div>
                    <div className="text-xs font-bold text-slate-900">分页大纲生成</div>
                    <div className="text-[11px] text-slate-500">
                      同时结合审核后的讲解方案与原始文档全文，确定页数、标题、内容细节、讲解目标并绑定正文块
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={
                    generatingStage !== null || !activeOutline?.explanationPlan?.trim()
                  }
                  onClick={() => void handleGeneratePages()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] disabled:bg-slate-300 text-white text-xs font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  {generatingStage === 'pages' ? (
                    <>
                      <Loader2 size={12} className="animate-spin" />
                      <span>生成分页大纲中...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 size={12} />
                      <span>02 生成分页大纲</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* 当前大纲信息与可编辑的分页大纲节点列表 */}
          {activeOutline ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={activeOutline.title}
                    onChange={(e) =>
                      updateActiveOutline((o) => ({ ...o, title: e.target.value }))
                    }
                    placeholder="输入大纲名称（例如：高管汇报版大纲）"
                    className="flex-1 px-3 py-1.5 text-sm font-bold text-slate-900 rounded-lg border border-slate-200 focus:outline-none focus:border-[#0131CD] bg-slate-50/40 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddNode}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer shrink-0"
                  >
                    <Plus size={13} />
                    <span>添加页面</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={activeOutline.description || ''}
                  onChange={(e) =>
                    updateActiveOutline((o) => ({ ...o, description: e.target.value }))
                  }
                  placeholder="大纲定位/受众说明（可选）"
                  className="w-full px-3 py-1.5 text-xs text-slate-600 rounded-lg border border-slate-200/80 focus:outline-none focus:border-[#0131CD] bg-slate-50/30 focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-[#0131CD]">
                <UserCheck size={12} />
                <span>分页大纲用户审核与手动调整（共 {activeOutline.nodes.length} 页）</span>
              </div>

              {activeOutline.nodes.length === 0 ? (
                <div className="py-10 rounded-2xl bg-white border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  暂无分页大纲，请先执行「02 生成分页大纲」或点击上方「添加页面」。
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeOutline.nodes.map((node, idx) => {
                    const isNodeSelected = node.id === activeNode?.id;
                    const boundCount =
                      (node.boundBlockIds?.length || 0) +
                      (node.boundCustomText?.trim() ? 1 : 0);
                    return (
                      <div
                        key={node.id}
                        onClick={() => setSelectedNodeId(node.id)}
                        className={`rounded-xl border p-3 transition-all cursor-pointer ${
                          isNodeSelected
                            ? 'bg-white border-[#0131CD] ring-2 ring-[#C9C5FF] shadow-xs'
                            : 'bg-white border-slate-200/90 hover:border-slate-300'
                        }`}
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold flex items-center justify-center shrink-0">
                              P{idx + 1}
                            </span>
                            <input
                              type="text"
                              value={node.title}
                              onChange={(e) =>
                                handleUpdateNode(node.id, { title: e.target.value })
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedNodeId(node.id);
                              }}
                              placeholder="页面标题..."
                              className="flex-1 min-w-0 text-xs font-semibold text-slate-900 bg-transparent border-b border-transparent focus:border-[#C9C5FF] focus:outline-none py-0.5"
                            />
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveNode(idx, -1);
                                }}
                                className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                title="上移"
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button
                                type="button"
                                disabled={idx === activeOutline.nodes.length - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveNode(idx, 1);
                                }}
                                className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                title="下移"
                              >
                                <ArrowDown size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteNode(node.id);
                                }}
                                className="p-1 rounded hover:bg-[#E8EFFF] text-slate-400 hover:text-[#080F35] cursor-pointer"
                                title="删除此页"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap pl-7">
                            <button
                              type="button"
                              disabled={assigningNodeId !== null || generatingStage !== null}
                              onClick={(e) => void handleAiAssignPage(node, e)}
                              title="AI 根据本页标题与目标自动匹配文档资源（段落/表格/图片等）"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[#C9C5FF] bg-[#E8EFFF]/80 hover:bg-[#E8EFFF] text-[#0131CD] text-[10px] font-medium cursor-pointer disabled:opacity-50 shrink-0 transition-colors"
                            >
                              {assigningNodeId === node.id ? (
                                <Loader2 size={10} className="animate-spin" />
                              ) : (
                                <Wand2 size={10} />
                              )}
                              <span>{assigningNodeId === node.id ? '分配中...' : 'AI 分配资源'}</span>
                            </button>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                                boundCount > 0
                                  ? 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {boundCount > 0 ? `已绑 ${boundCount} 项` : '未绑内容'}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E8EFFF]/60 border border-[#C9C5FF]">
                          <Target size={11} className="text-[#0131CD] shrink-0" />
                          <input
                            type="text"
                            value={node.goal || ''}
                            onChange={(e) =>
                              handleUpdateNode(node.id, { goal: e.target.value })
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedNodeId(node.id);
                            }}
                            placeholder="本页讲解目标（例如：让听众理解核心收益与降本路径）"
                            className="w-full text-[11px] text-[#0131CD] bg-transparent focus:outline-none placeholder:text-[#0131CD]"
                          />
                        </div>

                        <textarea
                          rows={2}
                          value={node.notes || ''}
                          onChange={(e) =>
                            handleUpdateNode(node.id, { notes: e.target.value })
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedNodeId(node.id);
                          }}
                          placeholder="每页核心内容与展示要点..."
                          className="mt-2 w-full px-2.5 py-1.5 text-[11px] text-slate-600 rounded-lg border border-slate-200/70 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-[#C9C5FF] resize-none"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">
              请点击上方「01 生成讲解方案」或「新建空白大纲」开始编制。
            </div>
          )}
            </>
          )}
        </section>

        {/* 右栏：文档资源分配台（支持跨页复用与分配给多页，可按需收起/展开） */}
        {activeOutline && showBindingPanel && (
        <aside className="bg-white flex flex-col min-h-0 overflow-hidden">
          <div className="p-3.5 border-b border-slate-200/80 space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Link2 size={14} className="text-[#0131CD] shrink-0" />
                <span className="text-xs font-bold text-slate-800 truncate">
                  文档资源分配台
                </span>
              </div>
              <span className="text-[11px] text-slate-500 shrink-0">
                共 {contentUnits.length} 项 · 可跨页复用
              </span>
            </div>

            {/* 资源类型筛选 */}
            <div className="flex items-center gap-1 flex-wrap">
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'text', label: '正文' },
                  { id: 'table', label: '表格' },
                  { id: 'image', label: '图片' },
                  { id: 'math', label: '公式' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setUnitTypeFilter(tab.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                    unitTypeFilter === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={unitSearch}
              onChange={(e) => setUnitSearch(e.target.value)}
              placeholder="搜索段落、表格、图片或公式内容..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:border-[#0131CD]"
            />
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {filteredUnits.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                <BookOpen size={20} className="mx-auto mb-1.5 text-slate-300" />
                <span>当前筛选条件下暂无文档资源</span>
              </div>
            ) : (
              filteredUnits.map((unit) => (
                <ResourceUnitCard
                  key={unit.id}
                  unit={unit}
                  nodes={activeOutline.nodes}
                  activeNodeId={activeNode?.id || null}
                  onToggleUnit={handleToggleUnitForNode}
                />
              ))
            )}
          </div>

          {/* 当前选中页额外补充绑定文本 */}
          {activeNode && (
            <div className="p-3 border-t border-slate-200/80 bg-slate-50/60 shrink-0 space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <FileText size={12} />
                <span>P{activeOutline.nodes.findIndex((n) => n.id === activeNode.id) + 1} 补充素材（可选）</span>
              </label>
              <textarea
                rows={2}
                value={activeNode.boundCustomText || ''}
                onChange={(e) =>
                  handleUpdateNode(activeNode.id, { boundCustomText: e.target.value })
                }
                placeholder="除上方分配的文档资源外，可在此补充该页专属数据、结论或引用..."
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0131CD] resize-none"
              />
            </div>
          )}
        </aside>
        )}
      </div>
    </div>
  );
};
