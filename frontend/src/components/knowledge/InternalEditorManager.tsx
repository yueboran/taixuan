/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 知识库通用内部编辑管理器组件 (InternalEditorManager)
 * 供所有知识库统一复用的高规格工作台架构：
 * 1. 左侧：UniversalTreeSidebar 多级目录树形侧边栏（新建文档、搜索过滤、多级目录管理、拖拽归档、条目统计）
 * 2. 右侧：KnowledgeCardWorkspace + CardBlockEditor 卡片块级工作台（大标题行内编辑、标签系统、AI复盘、附件管理、导出、删除）
 * 3. 待确认 AI 草稿横幅与一键入库流
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  BookOpen,
  Sparkles,
  Check,
  Trash2,
  Tag,
  Plus,
  GitBranch,
  ChevronDown,
  Download,
  Edit2,
  MoreVertical,
  PenLine,
  BookmarkPlus,
  Code2,
  Brain,
  TrendingUp,
  Layers,
  FolderTree,
  Lightbulb,
  ListTree,
  Scroll,
  Compass,
} from 'lucide-react';
import {
  useKnowledgeBaseData,
  type KnowledgeBase,
  type KnowledgeDocEntry,
} from '../../hooks/useKnowledgeBase';
import { FONT_SIZE_CONFIG, type FontSizeLevel, type GenericCardEntity, type CardBlock } from '../../types/cardBlock';
import { CardBlockEditor } from '../journal/CardBlockEditor';
import {
  InternalDocLinkContext,
  registerDocCitationRelationInCanvas,
} from '../journal/docLinkContext';
import { UniversalTreeSidebar } from '../common/UniversalTreeSidebar';
import { KnowledgeSpaceSwitcher } from './KnowledgeSpaceSwitcher';
import { KnowledgeCardWorkspace } from '../common/KnowledgeCardWorkspace';
import { KnowledgeTrashBinWorkspace } from './KnowledgeTrashBinWorkspace';
import { AiVisualStudioPanel } from '../../features/html-generation';
import { KnowledgeRelationsCanvas } from './KnowledgeRelationsCanvas';
import { DocOutlineWorkspace } from './DocOutlineWorkspace';
import { exportToMarkdown, exportToPdf } from '../../utils/exportHelpers';
import { Modal } from '../ui/Modal';
import {
  getPendingAiDraft,
  clearPendingAiDraft,
  type PendingAiDraft,
} from '../../services/smartRouterService';

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  PenLine,
  BookOpen,
  BookmarkPlus,
  Code2,
  Brain,
  Sparkles,
  TrendingUp,
  Layers,
  FolderTree,
  Lightbulb,
  Scroll,
  Compass,
  FileText,
};

interface InternalEditorManagerProps {
  knowledgeBase: KnowledgeBase;
  allKnowledgeBases?: KnowledgeBase[];
  onSelectKnowledgeBase?: (kbId: string) => void;
  onCreateKnowledgeBase?: () => void;
  onEditKnowledgeBase?: (kb: KnowledgeBase) => void;
  onDeleteKnowledgeBase?: (kb: KnowledgeBase) => void;
  onToast?: (message: string) => void;
}

export const InternalEditorManager: React.FC<InternalEditorManagerProps> = ({
  knowledgeBase,
  allKnowledgeBases = [],
  onSelectKnowledgeBase,
  onCreateKnowledgeBase,
  onEditKnowledgeBase,
  onDeleteKnowledgeBase,
  onToast,
}) => {
  const {
    docs,
    activeDocs,
    trashDocs,
    trashCount,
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
    restoreFromTrash,
    permanentlyDeleteDoc,
    clearTrash,
    removeAttachmentFromDoc,
    storageStatus,
    flushSave,
  } = useKnowledgeBaseData(knowledgeBase.id);

  // 垃圾箱专属视图激活状态
  const [isTrashActive, setIsTrashActive] = useState(false);

  // 侧边栏折叠状态、可拖拽宽度（默认 328px）与局部 Toast
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('starmap_notebook_sidebar_width'));
      if (!Number.isNaN(saved) && saved >= 260 && saved <= 480) {
        return saved;
      }
    } catch {
      /* 忽略读取失败 */
    }
    return 328;
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [localToast, setLocalToast] = useState<string | null>(null);

  // 拖拽调整左侧笔记目录栏宽度
  const handleStartResizeSidebar = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isSidebarOpen) return;
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = sidebarWidth;
      let latestWidth = startWidth;
      setIsResizingSidebar(true);

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        const clamped = Math.min(480, Math.max(260, startWidth + delta));
        latestWidth = clamped;
        setSidebarWidth(clamped);
      };

      const handleMouseUp = () => {
        setIsResizingSidebar(false);
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        try {
          localStorage.setItem('starmap_notebook_sidebar_width', String(latestWidth));
        } catch {
          /* 忽略存储失败 */
        }
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    },
    [isSidebarOpen, sidebarWidth]
  );

  // 导出菜单状态
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const [headerPortal, setHeaderPortal] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHeaderPortal(document.getElementById('taixuan-header-portal'));
  }, []);

  // 监听外部点击关闭导出下拉菜单
  useEffect(() => {
    const handleCloseMenus = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleCloseMenus);
    return () => {
      window.removeEventListener('mousedown', handleCloseMenus);
    };
  }, []);

  // 画布模式所属文件夹空间（默认联动当前激活笔记所属文件夹，支持自由切换独立空间）
  const [canvasFolderId, setCanvasFolderId] = useState<string | null>(() => activeDoc?.folderId || null);

  // 当外部选中文档变化时，同步更新默认画布文件夹
  useEffect(() => {
    if (activeDoc) {
      setCanvasFolderId(activeDoc.folderId || null);
    }
  }, [activeDoc?.id, activeDoc?.folderId]);

  const notify = useCallback(
    (msg: string) => {
      if (onToast) {
        onToast(msg);
      } else {
        setLocalToast(msg);
        setTimeout(() => setLocalToast((cur) => (cur === msg ? null : cur)), 2500);
      }
    },
    [onToast]
  );

  // 手动保存与快捷键触发
  const handleManualSave = useCallback(async () => {
    if (activeDoc) {
      await forceSaveDoc(activeDoc.id);
      notify(`✓ 文档《${activeDoc.title}》已安全保存至本地与磁盘`);
    } else {
      await flushSave();
      notify('✓ 知识库数据已落盘');
    }
  }, [activeDoc, forceSaveDoc, flushSave, notify]);

  // 全局 Ctrl+S / Cmd+S 快捷键保存监听
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleManualSave();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleManualSave]);

  // 图片附件全屏预览弹窗
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);

  // AI 待审阅草稿状态与人工确认模式
  const [pendingDraft, setPendingDraft] = useState<PendingAiDraft | null>(() => getPendingAiDraft());
  const [isReviewingDraft, setIsReviewingDraft] = useState<boolean>(false);

  // 草稿就地编辑副本
  const [draftTitle, setDraftTitle] = useState(() => pendingDraft?.title || '');
  const [draftBlocks, setDraftBlocks] = useState<CardBlock[]>(() => pendingDraft?.blocks || []);
  const [draftTags, setDraftTags] = useState<string[]>(() => pendingDraft?.tags || []);

  // 监听待审阅 AI 草稿事件
  useEffect(() => {
    const syncDraft = () => {
      const d = getPendingAiDraft();
      setPendingDraft(d);
      if (d) {
        setDraftTitle(d.title);
        setDraftBlocks(d.blocks || []);
        setDraftTags(d.tags || []);
      }
    };
    syncDraft();
    window.addEventListener('hk-pending-draft-change', syncDraft);
    window.addEventListener('storage', syncDraft);
    return () => {
      window.removeEventListener('hk-pending-draft-change', syncDraft);
      window.removeEventListener('storage', syncDraft);
    };
  }, []);

  // 确认 AI 草稿入库（正式保存至当前知识库）
  const handleConfirmDraftToLibrary = () => {
    if (!pendingDraft) return;
    const newDoc = addDoc({
      title: draftTitle.trim() || pendingDraft.title,
      content: pendingDraft.content || pendingDraft.summary,
      date: new Date().toISOString().slice(0, 10),
      tags: draftTags,
      blocks: draftBlocks,
      aiReflection: pendingDraft.aiReflection || pendingDraft.summary,
    });

    clearPendingAiDraft();
    setIsReviewingDraft(false);
    setActiveDocId(newDoc.id);
    notify(`🎉 恭喜！文档《${newDoc.title}》已确认并保存至「${knowledgeBase.name}」！`);
  };

  // 放弃当前草稿
  const handleDiscardDraft = () => {
    clearPendingAiDraft();
    setIsReviewingDraft(false);
    notify('已放弃当前 AI 草稿');
  };

  // 新建文档手动输入标题弹窗状态
  const [createDocModal, setCreateDocModal] = useState<{ folderId: string | null } | null>(null);
  const [newDocTitleInput, setNewDocTitleInput] = useState('');

  // 一键触发新建文档（弹窗要求手动输入唯一标题，不再自动命名）
  const handleDirectCreateDoc = useCallback((folderId: string | null = null) => {
    setNewDocTitleInput('');
    setCreateDocModal({ folderId: folderId || null });
  }, []);

  const newDocTitleTrimmed = newDocTitleInput.trim();
  const isNewDocTitleDuplicate = useMemo(
    () =>
      Boolean(
        newDocTitleTrimmed &&
          docs.some((d) => !d.isDeleted && d.title.trim() === newDocTitleTrimmed)
      ),
    [docs, newDocTitleTrimmed]
  );

  const handleConfirmCreateDoc = useCallback(() => {
    if (!createDocModal) return;
    if (!newDocTitleTrimmed) {
      notify('请输入文档标题');
      return;
    }
    if (isNewDocTitleDuplicate) {
      notify(`已存在名为《${newDocTitleTrimmed}》的文档，名称不能重复`);
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const created = addDoc({
      title: newDocTitleTrimmed,
      content: '',
      date: today,
      folderId: createDocModal.folderId,
      tags: [],
    });
    setCreateDocModal(null);
    setNewDocTitleInput('');
    setIsReviewingDraft(false);
    setActiveDocId(created.id);
    notify(`已创建新文档《${newDocTitleTrimmed}》`);
  }, [addDoc, createDocModal, isNewDocTitleDuplicate, newDocTitleTrimmed, notify, setActiveDocId]);

  // 跳转到指定文档并自动展开其所属的各级折叠目录
  const navigateToDocAndExpandFolders = useCallback(
    (docId: string) => {
      flushSave();
      setIsTrashActive(false);
      setIsReviewingDraft(false);
      setActiveViewTab('doc');
      setActiveDocId(docId);

      const targetDoc = docs.find((d) => d.id === docId);
      if (targetDoc?.folderId) {
        let curFolderId: string | null | undefined = targetDoc.folderId;
        const visited = new Set<string>();
        while (curFolderId && !visited.has(curFolderId)) {
          visited.add(curFolderId);
          const folder = folders.find((f) => f.id === curFolderId);
          if (folder) {
            if (!folder.isExpanded) {
              toggleFolderExpand(folder.id);
            }
            curFolderId = folder.parentId;
          } else {
            break;
          }
        }
      }
    },
    [docs, flushSave, folders, setActiveDocId, toggleFolderExpand]
  );

  // 当前右侧工作区视图模式：正文 / 大纲编制 / 关系图谱与时间线 / AI 可视化生成
  const [activeViewTab, setActiveViewTab] = useState<'doc' | 'outline' | 'canvas' | 'ai-visual'>('doc');
  const [preferredOutlineId, setPreferredOutlineId] = useState<string>('');

  const activeDocAsGenericCard: GenericCardEntity = useMemo(() => {
    if (!activeDoc) return { id: '', title: '' };
    return {
      id: activeDoc.id,
      title: activeDoc.title,
      summary: activeDoc.content,
      blocks: activeDoc.blocks,
      globalFontSize: (Object.keys(FONT_SIZE_CONFIG) as FontSizeLevel[]).find(size => size === activeDoc.globalFontSize) ?? '16',
    };
  }, [activeDoc]);

  // 更新卡片块内容
  const handleUpdateCard = useCallback(
    (updated: Partial<GenericCardEntity>) => {
      if (!activeDoc) return;
      updateDoc(activeDoc.id, {
        title: updated.title !== undefined ? updated.title : activeDoc.title,
        content: updated.summary !== undefined ? updated.summary : activeDoc.content,
        blocks: updated.blocks,
        globalFontSize: updated.globalFontSize,
        updatedAt: Date.now(),
      });
    },
    [activeDoc, updateDoc]
  );

  // 草稿实体的通用卡片包装
  const draftGenericCard: GenericCardEntity = useMemo(() => {
    if (!pendingDraft) return { id: '', title: '' };
    return {
      id: 'pending-ai-draft-card',
      title: draftTitle,
      summary: pendingDraft.summary,
      blocks: draftBlocks,
      globalFontSize: '16',
    };
  }, [pendingDraft, draftTitle, draftBlocks]);

  const handleUpdateDraftCard = useCallback((updated: Partial<GenericCardEntity>) => {
    if (updated.title !== undefined) setDraftTitle(updated.title);
    if (updated.blocks !== undefined) setDraftBlocks(updated.blocks);
  }, []);

  const KbIcon = ICON_MAP[knowledgeBase.iconName] || BookOpen;

  // 顶部蓝色标题栏融合视图：知识库空间选择 + 嵌入式 Tab + 右侧动态操作
  const portalHeaderBar = (
    <>
      <div className="flex items-center gap-3 min-w-0 flex-1 h-full">
        {/* 知识库空间选择器 */}
        <div className="w-[195px] sm:w-[225px] shrink-0">
          <KnowledgeSpaceSwitcher
            variant="header"
            currentSpace={knowledgeBase}
            spaces={allKnowledgeBases}
            iconMap={ICON_MAP}
            collapsed={false}
            activeDocCount={activeDocs.length}
            onSelectSpace={onSelectKnowledgeBase}
            onCreateSpace={onCreateKnowledgeBase}
            onEditSpace={onEditKnowledgeBase}
            onDeleteSpace={onDeleteKnowledgeBase}
          />
        </div>

        <span className="h-5 w-[1px] bg-white/20 shrink-0 hidden md:block" aria-hidden="true" />

        {/* 直接嵌入深蓝背景的 Tab 导航（无白色圆角容器，选中态半透明白底+底部高亮线） */}
        <nav className="flex items-center gap-1 h-full overflow-x-auto no-scrollbar" role="tablist" aria-label="太玄手记视图切换">
          {(
            [
              { key: 'doc', label: '正文', icon: FileText, title: '编辑正文' },
              { key: 'outline', label: '大纲编制', icon: ListTree, title: '为当前文档创建和编制多份大纲并绑定正文内容' },
              { key: 'canvas', label: '关系图谱与时间线', icon: GitBranch, title: '切换为关系图谱与时间线画布' },
              { key: 'ai-visual', label: 'AI 可视化生成', icon: Sparkles, title: '使用已有文档进行 AI 可视化生成与任务管理' },
            ] as const
          ).map((item) => {
            const active = activeViewTab === item.key;
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                title={item.title}
                onClick={() => {
                  setIsTrashActive(false);
                  setActiveViewTab(item.key);
                }}
                className={`relative h-[38px] px-3.5 rounded-lg text-[13.5px] transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white/18 text-white font-bold shadow-2xs'
                    : 'text-white/75 hover:text-white hover:bg-white/10 font-medium'
                }`}
              >
                <Icon size={14} className={active ? 'text-[#B9FC01]' : ''} />
                <span>{item.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-2.5 right-2.5 -bottom-[11px] h-[2.5px] rounded-full bg-gradient-to-r from-[#38BDF8] to-[#B9FC01]"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* 右侧：数据落盘状态 + 根据当前页面动态变化的操作组 */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          className="hidden 2xl:flex items-center gap-1.5 text-[12px] text-white/80 mr-1"
          title={storageStatus?.isSaving ? '正在落盘到本地磁盘…' : storageStatus?.statusText || '知识库全部文档已落盘'}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              storageStatus?.isSaving ? 'bg-[#C9C5FF] animate-ping' : 'bg-[#B9FC01]'
            }`}
          />
          <span className="max-w-[140px] truncate">
            {storageStatus?.isSaving ? '正在落盘…' : storageStatus?.statusText || '已落盘'}
          </span>
        </div>

        {activeDoc && activeViewTab === 'doc' ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleManualSave}
              className="h-[34px] px-3 text-[13px] rounded-xl bg-white/18 hover:bg-white/28 border border-white/25 text-white transition-all flex items-center gap-1.5 font-semibold cursor-pointer active:scale-[0.98]"
              title="立即强制保存至本地与本地磁盘 (Ctrl+S)"
            >
              <Check size={14} strokeWidth={2.8} className="text-[#B9FC01] shrink-0" />
              <span>保存</span>
              <kbd className="hidden lg:inline-block ml-0.5 text-[10.5px] bg-white/20 px-1 py-0.2 rounded font-mono font-normal">
                Ctrl+S
              </kbd>
            </button>

            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
                className="h-[34px] px-2.5 text-[12.5px] rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-white transition-all flex items-center gap-1 font-medium cursor-pointer"
                title="导出笔记"
              >
                <Download size={13.5} className="shrink-0" />
                <span>导出</span>
                <ChevronDown
                  size={12}
                  className={`text-white/75 transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isExportMenuOpen && (
                <div className="absolute right-0 top-full mt-2 z-50 w-40 bg-white rounded-xl border border-[#E8EFFF] shadow-xl py-1 animate-in fade-in zoom-in-95 duration-150">
                  <button
                    type="button"
                    onClick={() => {
                      exportToPdf({
                        title: activeDoc.title,
                        date: activeDoc.date,
                        updatedAt: activeDoc.updatedAt,
                        tags: activeDoc.tags,
                        content: activeDoc.content,
                        blocks: activeDoc.blocks,
                      });
                      setIsExportMenuOpen(false);
                      notify('已调起 PDF 导出与打印窗口');
                    }}
                    className="w-full px-3 py-2 text-xs text-left text-[#080F35] hover:bg-[#E8EFFF] hover:text-[#0131CD] flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Download size={13} className="text-slate-400" />
                    <span>导出为 PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setIsExportMenuOpen(false);
                      await exportToMarkdown({
                        title: activeDoc.title,
                        date: activeDoc.date,
                        updatedAt: activeDoc.updatedAt,
                        tags: activeDoc.tags,
                        content: activeDoc.content,
                        blocks: activeDoc.blocks,
                        attachments: activeDoc.attachments,
                      });
                      notify(`已导出 Markdown 资源压缩包《${activeDoc.title || '文档'}.zip》`);
                    }}
                    className="w-full px-3 py-2 text-xs text-left text-[#080F35] hover:bg-[#E8EFFF] hover:text-[#0131CD] flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <FileText size={13} className="text-slate-400" />
                    <span>导出为 Markdown (.zip)</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (confirm(`确定要将笔记【${activeDoc.title}】移入垃圾箱吗？\n（系统将保留14天，超期自动彻底清理，期间可随时恢复）`)) {
                  deleteDoc(activeDoc.id);
                  notify(`已将笔记《${activeDoc.title}》移入垃圾箱（保留14天）`);
                }
              }}
              className="h-[34px] w-[34px] flex items-center justify-center rounded-xl border border-white/20 bg-white/10 hover:bg-[#080F35]/80 hover:border-[#080F35]/60 text-white/85 hover:text-white transition-all cursor-pointer active:scale-[0.98]"
              title="移入垃圾箱（14天自动清理保护）"
            >
              <Trash2 size={14} className="shrink-0" />
            </button>
          </div>
        ) : activeViewTab === 'canvas' || activeViewTab === 'ai-visual' ? (
          <button
            type="button"
            onClick={() => setActiveViewTab('doc')}
            className="h-[34px] px-3 rounded-xl border border-white/25 bg-white/12 hover:bg-white/22 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            返回正文
          </button>
        ) : null}
      </div>
    </>
  );

  return (
    <div className="notebook-workbench h-full flex flex-col overflow-hidden rounded-2xl border border-[var(--notebook-border,#E8EFFF)] bg-[var(--notebook-subtle,#E8EFFF)] shadow-xs relative">
      {/* 局部轻量 Toast 提示 */}
      {localToast && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-slate-900/90 text-white text-xs font-medium rounded-full shadow-lg backdrop-blur-sm flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <span>{localToast}</span>
        </div>
      )}

      {/* 将空间选择与 Tab 导航直接融入顶部蓝色标题栏；无 Portal 容器（如独立单测）时回退内部顶栏 */}
      {headerPortal ? createPortal(portalHeaderBar, headerPortal) : (
      <div className="shrink-0 h-[52px] min-h-[52px] flex items-center bg-white border-b border-[var(--border,#E8EFFF)] select-none z-20">
        {/* 左侧：一级知识空间切换器（与左侧目录栏严格同宽，保持紧凑与边界感） */}
        <div
          style={isSidebarOpen ? { width: `${sidebarWidth}px` } : undefined}
          className={`${
            isSidebarOpen ? 'shrink-0 max-w-[55vw] px-2.5' : 'w-14 px-1.5 shrink-0'
          } h-full flex items-center justify-between border-r border-[var(--border,#E8EFFF)] bg-white relative ${
            isResizingSidebar ? 'select-none' : 'transition-[width] duration-200'
          }`}
        >
          <KnowledgeSpaceSwitcher
            currentSpace={knowledgeBase}
            spaces={allKnowledgeBases}
            iconMap={ICON_MAP}
            collapsed={!isSidebarOpen}
            activeDocCount={activeDocs.length}
            onSelectSpace={onSelectKnowledgeBase}
            onCreateSpace={onCreateKnowledgeBase}
            onEditSpace={onEditKnowledgeBase}
            onDeleteSpace={onDeleteKnowledgeBase}
          />
        </div>

        {/* 右侧：图 2 操作工具栏内容 */}
        <div className="flex-1 min-w-0 h-full flex items-center justify-between gap-3 px-4 lg:px-6 bg-white overflow-hidden">
          {/* 左侧操作组：视图切换 + AI可视化 + 落盘指示 */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
            {/* 语义化视图切换：正文 / 关系图谱与时间线 / AI 可视化生成 */}
            <div className="flex items-center p-0.5 rounded-lg bg-[#E8EFFF] border border-[#C9C5FF]/45 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsTrashActive(false);
                  setActiveViewTab('doc');
                }}
                className={`px-3 py-1.5 rounded-md text-[14px] transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeViewTab === 'doc'
                    ? 'bg-[#0131CD] text-white font-semibold shadow-2xs'
                    : 'text-[#080F35] hover:text-[#0131CD] font-medium'
                }`}
              >
                <FileText size={14} className={activeViewTab === 'doc' ? 'text-[#B9FC01]' : ''} />
                <span>正文</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsTrashActive(false);
                  setActiveViewTab('outline');
                }}
                className={`px-3 py-1.5 rounded-md text-[14px] transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeViewTab === 'outline'
                    ? 'bg-[#0131CD] text-white font-semibold shadow-2xs'
                    : 'text-[#080F35] hover:text-[#0131CD] font-medium'
                }`}
                title="为当前文档创建和编制多份大纲并绑定正文内容"
              >
                <ListTree size={14} className={activeViewTab === 'outline' ? 'text-[#B9FC01]' : ''} />
                <span>大纲编制</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsTrashActive(false);
                  setActiveViewTab('canvas');
                }}
                className={`px-3 py-1.5 rounded-md text-[14px] transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeViewTab === 'canvas'
                    ? 'bg-[#0131CD] text-white font-semibold shadow-2xs'
                    : 'text-[#080F35] hover:text-[#0131CD] font-medium'
                }`}
                title="切换为关系图谱与时间线画布"
              >
                <GitBranch size={14} className={activeViewTab === 'canvas' ? 'text-[#B9FC01]' : ''} />
                <span>关系图谱与时间线</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsTrashActive(false);
                  setActiveViewTab('ai-visual');
                }}
                className={`px-3 py-1.5 rounded-md text-[14px] transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeViewTab === 'ai-visual'
                    ? 'bg-[#0131CD] text-white font-semibold shadow-2xs'
                    : 'text-[#080F35] hover:text-[#0131CD] font-medium'
                }`}
                title="使用已有文档进行 AI 可视化生成与任务管理"
              >
                <Sparkles size={14} className={activeViewTab === 'ai-visual' ? 'text-[#B9FC01]' : ''} />
                <span>AI 可视化生成</span>
              </button>
            </div>

            {/* 数据落盘状态指示 */}
            <div className="hidden xl:flex items-center gap-2 text-[13px] text-[#080F35]/70 pl-2.5 border-l border-[#E8EFFF] min-w-0 overflow-hidden">
              {storageStatus?.isSaving ? (
                <span className="flex items-center gap-1.5 text-[#0131CD] font-medium truncate">
                  <span className="w-2 h-2 rounded-full bg-[#0131CD] animate-ping shrink-0"></span>
                  <span className="truncate">正在落盘到本地磁盘…</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 font-medium min-w-0" title="已双写至本地浏览器存储与本机磁盘">
                  <span className="w-2 h-2 rounded-full bg-[#0131CD] ring-2 ring-[#C9C5FF] shrink-0"></span>
                  <span className="text-[#080F35] font-semibold truncate">
                    {storageStatus?.statusText || '知识库全部文档已落盘'}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* 右侧操作组：保存 / 导出 / 删除 */}
          {activeDoc && activeViewTab === 'doc' ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleManualSave}
                className="h-[34px] px-3.5 text-[14px] rounded-xl bg-gradient-to-r from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#080F35] text-white transition-all flex items-center gap-1.5 shadow-[0_4px_12px_rgba(8,15,53,0.22)] font-semibold cursor-pointer active:scale-[0.98]"
                title="立即强制保存至本地与本地磁盘 (Ctrl+S)"
              >
                <Check size={14} strokeWidth={2.8} className="text-[#B9FC01] shrink-0" />
                <span>保存</span>
                <kbd className="hidden sm:inline-block ml-0.5 text-[11px] bg-white/20 px-1 py-0.2 rounded font-mono font-normal">
                  Ctrl+S
                </kbd>
              </button>

              {/* 导出下拉菜单 */}
              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
                  className="h-[34px] px-3 text-[13px] rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 hover:text-[#080F35] hover:border-[#C9C5FF] transition-all flex items-center gap-1.5 shadow-2xs hover:shadow-xs font-medium cursor-pointer"
                  title="导出笔记"
                >
                  <Download size={14} className="text-[#080F35]/58 shrink-0" />
                  <span>导出</span>
                  <ChevronDown
                    size={12}
                    className={`text-slate-400 transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {isExportMenuOpen && (
                  <div className="absolute right-0 top-full mt-1.5 z-50 w-36 bg-white rounded-xl border border-[#E8EFFF] shadow-lg py-1 animate-in fade-in zoom-in-95 duration-150">
                    <button
                      type="button"
                      onClick={() => {
                        exportToPdf({
                          title: activeDoc.title,
                          date: activeDoc.date,
                          updatedAt: activeDoc.updatedAt,
                          tags: activeDoc.tags,
                          content: activeDoc.content,
                          blocks: activeDoc.blocks,
                        });
                        setIsExportMenuOpen(false);
                        notify('已调起 PDF 导出与打印窗口');
                      }}
                      className="w-full px-3 py-2 text-xs text-left text-[#080F35] hover:bg-[#E8EFFF] hover:text-[#0131CD] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Download size={13} className="text-slate-400" />
                      <span>导出为 PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setIsExportMenuOpen(false);
                        await exportToMarkdown({
                          title: activeDoc.title,
                          date: activeDoc.date,
                          updatedAt: activeDoc.updatedAt,
                          tags: activeDoc.tags,
                          content: activeDoc.content,
                          blocks: activeDoc.blocks,
                          attachments: activeDoc.attachments,
                        });
                        notify(`已导出 Markdown 资源压缩包《${activeDoc.title || '文档'}.zip》`);
                      }}
                      className="w-full px-3 py-2 text-xs text-left text-[#080F35] hover:bg-[#E8EFFF] hover:text-[#0131CD] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <FileText size={13} className="text-slate-400" />
                      <span>导出为 Markdown (.zip)</span>
                    </button>
                  </div>
                )}
              </div>

              {/* 删除笔记按钮（移入垃圾箱，软删除14天保护） */}
              <button
                type="button"
                onClick={() => {
                  if (confirm(`确定要将笔记【${activeDoc.title}】移入垃圾箱吗？\n（系统将保留14天，超期自动彻底清理，期间可随时恢复）`)) {
                    deleteDoc(activeDoc.id);
                    notify(`已将笔记《${activeDoc.title}》移入垃圾箱（保留14天）`);
                  }
                }}
                className="h-[34px] w-[34px] flex items-center justify-center rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF]/70 hover:border-[#080F35] text-slate-400 hover:text-[#080F35] transition-all shadow-2xs hover:shadow-xs cursor-pointer active:scale-[0.98]"
                title="移入垃圾箱（14天自动清理保护）"
              >
                <Trash2 size={14} className="shrink-0" />
              </button>
            </div>
          ) : activeViewTab === 'canvas' || activeViewTab === 'ai-visual' ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveViewTab('doc')}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                返回正文
              </button>
            </div>
          ) : null}
        </div>
      </div>
      )}

      {/* 主体分栏：左侧多级目录树形侧边栏 + 右侧卡片式编辑工作台 */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* 左侧侧边栏：默认 328px，支持拖拽调整宽度（260px - 480px） */}
        <div
          data-sidebar-open={isSidebarOpen}
          style={isSidebarOpen ? { width: `${sidebarWidth}px` } : undefined}
          className={`${
            isSidebarOpen ? 'shrink-0 max-w-[55vw]' : 'w-14 shrink-0'
          } notebook-tree-pane relative h-full flex flex-col ${
            isResizingSidebar ? 'select-none' : 'transition-[width] duration-200'
          }`}
        >
          {/* AI 待审阅草稿浮层提示卡片 */}
          {isSidebarOpen && pendingDraft && (
            <div className="p-3 border-b border-[#C9C5FF] bg-linear-to-r from-[#E8EFFF]/90 to-[#C9C5FF]/60 shrink-0">
              <div
                onClick={() => setIsReviewingDraft(true)}
                className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                  isReviewingDraft
                    ? 'bg-white border-[var(--notebook-accent,#0131CD)] shadow-xs ring-2 ring-[var(--notebook-accent,#0131CD)]/15'
                    : 'bg-white/80 border-[#C9C5FF]/60 hover:bg-white hover:border-[var(--notebook-accent,#0131CD)]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-[11px] font-semibold text-[var(--notebook-action,#0131CD)] flex items-center gap-1">
                    <Sparkles size={12} className="animate-pulse" />
                    <span>AI 待审阅草稿</span>
                  </span>
                  <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-[#E8EFFF] text-[#080F35] font-medium border border-[#080F35] animate-pulse">
                    待确认
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {draftTitle || pendingDraft.title}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                  点击在右侧查看并在当前知识库沉淀
                </p>
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-hidden">
            <UniversalTreeSidebar<KnowledgeDocEntry>
              items={activeDocs}
              folders={folders}
              activeId={isReviewingDraft || isTrashActive ? null : (activeDocId || undefined)}
              trashCount={trashCount}
              isTrashActive={isTrashActive}
              onOpenTrash={() => {
                flushSave();
                setIsTrashActive(true);
                setIsReviewingDraft(false);
                setActiveViewTab('doc');
              }}
              isOpen={isSidebarOpen}
              onToggleOpen={() => setIsSidebarOpen(!isSidebarOpen)}
              onSelectItem={(id) => {
                flushSave();
                setIsTrashActive(false);
                setIsReviewingDraft(false);
                setActiveDocId(id);
              }}
              onCreateNewItem={(folderId) => {
                setIsTrashActive(false);
                handleDirectCreateDoc(folderId || null);
              }}
              onDeleteItem={(id) => {
                deleteDoc(id);
                notify('已将笔记移入垃圾箱（保留14天）');
              }}
              onCreateFolder={createFolder}
              onRenameFolder={renameFolder}
              onDeleteFolder={deleteFolder}
              onToggleFolderExpand={toggleFolderExpand}
              onMoveItemToFolder={moveDocToFolder}
              otherSpaces={allKnowledgeBases
                .filter((kb) => kb.id !== knowledgeBase.id)
                .map((kb) => ({ id: kb.id, name: kb.name }))}
              onMoveItemToSpace={async (docId, targetKbId) => {
                flushSave();
                const targetDoc = activeDocs.find((d) => d.id === docId);
                const targetSpace = allKnowledgeBases.find((kb) => kb.id === targetKbId);
                const ok = await moveDocToKnowledgeBase(docId, targetKbId);
                if (ok) {
                  notify(
                    `已将《${targetDoc?.title || '文档'}》移至「${targetSpace?.name || '目标空间'}」的未归档`
                  );
                } else {
                  notify('移动文档失败，请重试');
                }
              }}
              onReorderItem={reorderDocs}
              onReorderFolder={reorderFolders}
              showToast={notify}
              createBtnText="新建笔记"
              itemNoun="篇笔记"
              searchPlaceholder="搜索主题、正文或标签..."
              renderItemIcon={() => (
                <FileText size={14} strokeWidth={1.75} className="shrink-0" />
              )}
              renderItemTrailing={(item) => (
                <span title={`更新日期: ${item.date}`}>
                  {item.date && item.date.length >= 10 ? item.date.slice(5) : item.date}
                </span>
              )}
            />
          </div>

          {/* 侧边栏右侧拖拽调整宽度手柄 */}
          {isSidebarOpen && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="拖拽调整目录栏宽度"
              title="拖拽调整目录栏宽度"
              onMouseDown={handleStartResizeSidebar}
              className={`absolute top-0 -right-0.5 bottom-0 w-1.5 cursor-col-resize z-20 transition-colors ${
                isResizingSidebar ? 'bg-[#0131CD]/60' : 'hover:bg-[#0131CD]/30'
              }`}
            />
          )}
        </div>

        {/* 右侧：深度查看与 CardBlockEditor 块编辑工作台 / 关系图谱与时间线画布 / 垃圾箱工作台 */}
        <div className="notebook-editor-pane flex-1 min-w-0 h-full overflow-hidden relative">
          {isTrashActive ? (
            <KnowledgeTrashBinWorkspace
              trashDocs={trashDocs}
              folders={folders}
              onRestore={(id) => {
                restoreFromTrash(id);
                setIsTrashActive(false);
              }}
              onPermanentlyDelete={(id) => {
                permanentlyDeleteDoc(id);
              }}
              onClearAll={clearTrash}
              onClose={() => setIsTrashActive(false)}
              onToast={notify}
            />
          ) : activeViewTab === 'canvas' ? (
            <div className="h-full flex flex-col overflow-hidden bg-white">
              <div className="flex-1 min-h-0">
                <KnowledgeRelationsCanvas
                  activeDocId={activeDocId || ''}
                  knowledgeBase={knowledgeBase}
                  allDocs={docs}
                  folders={folders}
                  currentFolderId={canvasFolderId}
                  onSelectFolder={(folderId) => setCanvasFolderId(folderId)}
                  onSelectDoc={(id) => navigateToDocAndExpandFolders(id)}
                  onCloseCanvas={() => setActiveViewTab('doc')}
                  onToast={notify}
                />
              </div>
            </div>
          ) : activeViewTab === 'outline' ? (
            <DocOutlineWorkspace
              doc={activeDoc || null}
              onUpdateOutlines={(docId, nextOutlines) =>
                updateDoc(docId, { outlines: nextOutlines, updatedAt: Date.now() })
              }
              onGoToAiVisual={(outlineId) => {
                setPreferredOutlineId(outlineId);
                setActiveViewTab('ai-visual');
              }}
              onToast={notify}
            />
          ) : activeViewTab === 'ai-visual' ? (
            <AiVisualStudioPanel
              activeDocId={activeDocId || undefined}
              initialOutlineId={preferredOutlineId || undefined}
              docs={docs}
              folders={folders}
              onToast={notify}
            />
          ) : isReviewingDraft && pendingDraft ? (
            <div className="h-full overflow-y-auto p-4 md:p-6 no-scrollbar bg-[var(--canvas,#E8EFFF)]">
              <div className="max-w-[920px] mx-auto bg-white rounded-2xl border border-[#C9C5FF] shadow-sm overflow-hidden divide-y divide-[#C9C5FF] animate-in fade-in duration-200">
                <div className="p-5 md:p-6 bg-gradient-to-r from-[var(--notebook-action,#080F35)] via-slate-800 to-[var(--notebook-action-hover,#080F35)] text-white">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-xs font-semibold backdrop-blur-sm flex items-center gap-1">
                          <Sparkles size={12} className="animate-spin" />
                          AI 智能生成草稿 · 待确认保存
                        </span>
                        <span className="text-xs text-slate-300">
                          当前库：{knowledgeBase.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                        💡 AI 已根据输入提炼了主题与结构。确认无误后点击「确认入库」即可保存至「{knowledgeBase.name}」。
                      </p>
                    </div>

                    {/* 核心操作按钮组 */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleConfirmDraftToLibrary}
                        className="px-4 py-2 rounded-xl bg-white text-[#080F35] hover:bg-slate-100 font-semibold text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer hover:scale-102 active:scale-98"
                      >
                        <Check size={14} strokeWidth={2.5} />
                        <span>✨ 确认入库</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDiscardDraft}
                        className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Trash2 size={13} />
                        <span>放弃草稿</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 草稿标题与编辑 */}
                <div className="px-6 md:px-8 pt-5 md:pt-6 pb-2.5 space-y-3 bg-gradient-to-b from-slate-50/50 to-white">
                  <div className="w-full pt-3 pb-1">
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="文档标题..."
                      className="w-full text-xl md:text-2xl font-[650] text-[#080F35] tracking-tight leading-snug bg-transparent border-none outline-none rounded-xl px-2 py-1 cursor-text placeholder:text-stone-300"
                    />
                  </div>
                </div>

                <div className="px-6 md:px-8 pt-1 pb-6 md:pb-8 bg-white space-y-4">
                  <CardBlockEditor
                    key={`draft-${pendingDraft.id}-${draftBlocks.length}`}
                    card={draftGenericCard}
                    onUpdateCard={handleUpdateDraftCard}
                    hideTitle={true}
                  />
                </div>
              </div>
            </div>
          ) : activeDoc ? (
            <InternalDocLinkContext.Provider
              value={{
                currentDocId: activeDoc.id,
                availableDocs: docs
                  .filter((d) => !d.isDeleted && d.id !== activeDoc.id)
                  .map((d) => ({
                    id: d.id,
                    title: d.title,
                    date: d.date,
                    folderId: d.folderId || null,
                    folderName: d.folderId
                      ? folders.find((f) => f.id === d.folderId)?.name || '未归档'
                      : '未归档',
                  })),
                onNavigateToDoc: (docId) => navigateToDocAndExpandFolders(docId),
                onLinkDocCreated: (targetDocId) => {
                  const targetDocB = docs.find((d) => d.id === targetDocId);
                  if (!targetDocB) return;
                  registerDocCitationRelationInCanvas({
                    knowledgeBaseId: knowledgeBase.id,
                    sourceDocA: activeDoc,
                    targetDocB,
                    allDocs: docs,
                    folders,
                  });
                  const aFolderName = activeDoc.folderId
                    ? folders.find((f) => f.id === activeDoc.folderId)?.name || '未归档'
                    : '未归档';
                  notify(
                    `已插入《${targetDocB.title}》链接，并在关系图谱添加关联（在「${aFolderName}」目录下出现）`
                  );
                },
              }}
            >
            <KnowledgeCardWorkspace
              layout="notebook"
              hideHeaderToolbar={true}
              title={activeDoc.title}
              onUpdateTitle={(title) => {
                const trimmed = title.trim();
                if (!trimmed) return;
                if (docs.some((d) => !d.isDeleted && d.id !== activeDoc.id && d.title.trim() === trimmed)) {
                  notify(`已存在名为《${trimmed}》的文档，名称不能重复`);
                  return;
                }
                updateDoc(activeDoc.id, { title, updatedAt: Date.now() });
              }}
              checkTitleDuplicate={(candidate) =>
                docs.some((d) => !d.isDeleted && d.id !== activeDoc.id && d.title.trim() === candidate.trim())
              }
              titlePlaceholder="输入笔记标题..."
              date={activeDoc.date}
              updatedAt={activeDoc.updatedAt || activeDoc.createdAt}
              genericCard={activeDocAsGenericCard}
              onUpdateCard={handleUpdateCard}
              tags={activeDoc.tags || []}
              onUpdateTags={(newTags) => updateDoc(activeDoc.id, { tags: newTags, updatedAt: Date.now() })}
              storageStatus={storageStatus}
              onSave={handleManualSave}
              headerCustomActions={
                <div className="flex items-center gap-2">
                  {/* 语义化视图切换：正文 / 关系图谱与时间线 / AI 可视化生成 */}
                  <div className="flex items-center p-0.5 rounded-lg bg-slate-100/90 border border-slate-200/80 text-xs">
                    <button
                      type="button"
                      onClick={() => setActiveViewTab('doc')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                        activeViewTab === 'doc'
                          ? 'bg-white text-[#080F35] font-semibold shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <FileText size={12.5} />
                      <span>正文</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveViewTab('outline')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                        (activeViewTab as string) === 'outline'
                          ? 'bg-white text-[#0131CD] font-semibold shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                      title="编制多份文档大纲并绑定内容"
                    >
                      <ListTree size={12.5} />
                      <span>大纲编制</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveViewTab('canvas')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                        (activeViewTab as string) === 'canvas'
                          ? 'bg-white text-[#0131CD] font-semibold shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                      title="切换为关系图谱与时间线画布"
                    >
                      <GitBranch size={12.5} />
                      <span>关系图谱与时间线</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveViewTab('ai-visual')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                        (activeViewTab as string) === 'ai-visual'
                          ? 'bg-white text-[#0131CD] font-semibold shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                      title="使用已有文档进行 AI 可视化生成与任务管理"
                    >
                      <Sparkles size={12.5} />
                      <span>AI 可视化生成</span>
                    </button>
                  </div>
                </div>
              }
              attachments={activeDoc.attachments || []}
              onDeleteAttachment={(attachmentId) => {
                removeAttachmentFromDoc(activeDoc.id, attachmentId);
                notify('已移除附件');
              }}
              exportOptions={{
                title: activeDoc.title,
                date: activeDoc.date,
                updatedAt: activeDoc.updatedAt,
                tags: activeDoc.tags,
                content: activeDoc.content,
                blocks: activeDoc.blocks,
              }}
              onDelete={() => {
                deleteDoc(activeDoc.id);
                notify(`已将笔记《${activeDoc.title}》移入垃圾箱（保留14天）`);
              }}
              deleteConfirmTitle={`确定要将笔记【${activeDoc.title}】移入垃圾箱吗？\n（系统将保留14天，超期自动彻底清理，期间可随时恢复）`}
              showToast={notify}
            />
            </InternalDocLinkContext.Provider>
          ) : (
            <div className="h-full flex flex-col items-center justify-center bg-white rounded-2xl border border-stone-200/80 p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-[#E8EFFF] border border-[#C9C5FF] flex items-center justify-center text-[var(--notebook-action,#0131CD)] mb-4">
                <BookOpen size={28} />
              </div>
              <h3 className="text-base font-semibold text-slate-800 mb-1">
                「{knowledgeBase.name}」暂无文档
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mb-6 leading-relaxed">
                {knowledgeBase.description || '开始沉淀您的思维碎片、技术笔记与实践复盘。'}
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDirectCreateDoc(null)}
                  className="px-4 py-2 bg-[var(--notebook-action,#0131CD)] hover:bg-[var(--notebook-action-hover,#0131CD)] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                >
                  <Plus size={14} />
                  <span>立即新建第一篇笔记</span>
                </button>
                {trashCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsTrashActive(true)}
                    className="px-3.5 py-2 bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35] text-xs font-medium rounded-xl flex items-center gap-1.5 border border-[#080F35] transition-all cursor-pointer"
                  >
                    <Trash2 size={14} className="text-[#080F35]" />
                    <span>查看垃圾箱 ({trashCount})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveViewTab('canvas')}
                  className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 text-xs font-medium rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <GitBranch size={14} className="text-slate-500" />
                  <span>打开关系图谱与时间线</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 附件图片全屏放大预览弹窗 */}
      {previewImage && (
        <Modal
          isOpen={true}
          onClose={() => setPreviewImage(null)}
          title={previewImage.title}
          maxWidth="max-w-3xl"
        >
          <div className="p-2 flex items-center justify-center bg-black/5 rounded-xl">
            <img src={previewImage.url} alt={previewImage.title} className="max-h-[70vh] rounded-lg object-contain" />
          </div>
        </Modal>
      )}

      {/* 新建文档：手动输入唯一标题弹窗 */}
      {createDocModal && (
        <Modal
          isOpen={true}
          onClose={() => setCreateDocModal(null)}
          title="新建文档"
          maxWidth="max-w-md"
        >
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                文档标题 <span className="text-[#080F35]">*</span>
              </label>
              <input
                type="text"
                value={newDocTitleInput}
                onChange={(e) => setNewDocTitleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    handleConfirmCreateDoc();
                  }
                }}
                placeholder="请输入新文档标题（所有文档名称不可重复）..."
                autoFocus
                className={`w-full px-3 py-2 rounded-xl border text-sm text-slate-900 outline-none transition-all ${
                  isNewDocTitleDuplicate
                    ? 'border-[#080F35] bg-[#E8EFFF]/40 focus:ring-2 focus:ring-[#080F35]'
                    : 'border-slate-200 focus:border-[#0131CD] focus:ring-2 focus:ring-[#C9C5FF]'
                }`}
              />
              {isNewDocTitleDuplicate && (
                <p className="mt-1.5 text-xs text-[#080F35] font-medium">
                  ⚠️ 已存在名为《{newDocTitleTrimmed}》的文档，请更换其他名称
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCreateDocModal(null)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmCreateDoc}
                disabled={!newDocTitleTrimmed || isNewDocTitleDuplicate}
                className="px-4 py-1.5 rounded-xl bg-[#080F35] hover:bg-[#080F35] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs cursor-pointer transition-all"
              >
                确认创建
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
