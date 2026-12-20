/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 个人知识库统一工作台卡片底座 (KnowledgeCardWorkspace)
 * 严格以「工作日记」为基准标准架构：
 * 1. 一体化圆角白底大卡片与滚动容器
 * 2. 顶部统一工具栏（左侧业务Badges，右侧AI复盘/追加附件/导出PDF/导出MD/删除）
 * 3. 原生无缝大标题行内编辑
 * 4. 图1标准四要素核心指标条 (📅 日期、正文字数、配套附件、更新时间)
 * 5. 前置场景插槽 (beforeContent：名言金句、商业结论战略框、外链卡片)
 * 6. 通用 CardBlockEditor 块编辑器 (所见即所得改色标注、表格组件增删复制粘贴、Markdown等)
 * 7. 后置场景插槽 (afterContent：传记生平纪年时间轴、深度复盘分析等)
 * 8. 底部配套附件清单网格与管理
 */

import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Paperclip,
  Trash2,
  Image as ImageIcon,
  FileText,
  X,
  ExternalLink,
  Plus,
  Pin,
  Tag as TagIcon,
  ChevronDown,
  ChevronUp,
  Download,
  Check,
  Type,
} from 'lucide-react';
import { CardBlockEditor } from '../journal/CardBlockEditor';
import { ExportActionButtons } from './ExportActionButtons';
import { exportToMarkdown, exportToPdf } from '../../utils/exportHelpers';
import { countWords, countBlocksWords } from '../../utils/textUtils';
import { Modal } from '../ui/Modal';
import type { GenericCardEntity } from '../../types/cardBlock';
import type { ExportCardOptions } from '../../utils/exportHelpers';

export interface KnowledgeCardWorkspaceProps {
  // 基础信息
  title: string;
  onUpdateTitle: (title: string) => void;
  checkTitleDuplicate?: (candidateTitle: string) => boolean;
  titlePlaceholder?: string;
  layout?: 'standard' | 'notebook';
  date?: string;
  updatedAt?: number | string;
  wordCount?: number;

  // 统一标签与分类系统
  tags?: string[];
  onUpdateTags?: (newTags: string[]) => void;
  categoryBadge?: React.ReactNode;
  pinBadge?: {
    isPinned: boolean;
    onTogglePin?: () => void;
  };

  // 块编辑器统一适配对象
  genericCard: GenericCardEntity;
  onUpdateCard: (updated: Partial<GenericCardEntity>) => void;

  // 顶部插槽
  headerBadges?: React.ReactNode;
  headerCustomActions?: React.ReactNode;

  // 附件操作
  attachments?: any[];
  onUploadAttachment?: (file: File) => void;
  onDeleteAttachment?: (attachmentId: string) => void;

  // 导出与删除
  exportOptions?: ExportCardOptions;
  onDelete?: () => void;
  deleteConfirmTitle?: string;
  showToast?: (msg: string) => void;

  // 场景扩展插槽
  beforeContent?: React.ReactNode;
  afterContent?: React.ReactNode;

  // 数据持久化与防丢失状态
  storageStatus?: {
    isSaving: boolean;
    lastSavedAt: number | null;
    statusText: string;
    isDiskPersisted?: boolean;
  };
  onSave?: () => void;
  hideHeaderToolbar?: boolean;
}

export const KnowledgeCardWorkspace: React.FC<KnowledgeCardWorkspaceProps> = ({
  title,
  onUpdateTitle,
  checkTitleDuplicate,
  titlePlaceholder = '输入标题...',
  layout = 'standard',
  date,
  updatedAt,
  wordCount,
  tags,
  onUpdateTags,
  categoryBadge,
  pinBadge,
  genericCard,
  onUpdateCard,
  headerBadges,
  headerCustomActions,
  attachments = [],
  onUploadAttachment,
  onDeleteAttachment,
  exportOptions,
  onDelete,
  deleteConfirmTitle,
  showToast,
  beforeContent,
  afterContent,
  storageStatus,
  onSave,
  hideHeaderToolbar = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const [previewImage, setPreviewImage] = React.useState<{ url: string; title: string } | null>(null);

  // 标签创建/输入交互状态
  const [isAddingTag, setIsAddingTag] = React.useState(false);
  const [newTagInput, setNewTagInput] = React.useState('');

  // 导出下拉菜单状态
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  // 阅读字号调节 Popover 状态
  const [isFontSizeMenuOpen, setIsFontSizeMenuOpen] = useState(false);
  // 标题本地受控与重名实时校验状态
  const [localTitle, setLocalTitle] = useState(title);
  const [titleError, setTitleError] = useState<string | null>(null);

  useEffect(() => {
    setLocalTitle(title);
    setTitleError(null);
  }, [title]);

  const handleTitleChange = (val: string) => {
    setLocalTitle(val);
    const trimmed = val.trim();
    if (!trimmed) {
      setTitleError('文档标题不能为空');
      return;
    }
    if (checkTitleDuplicate?.(trimmed)) {
      setTitleError(`已存在同名文档《${trimmed}》，请更换标题`);
      return;
    }
    setTitleError(null);
    onUpdateTitle(val);
  };

  const handleTitleBlur = () => {
    const trimmed = localTitle.trim();
    if (!trimmed) {
      setLocalTitle(title);
      setTitleError(null);
      showToast?.('文档标题不能为空，已恢复原标题');
      return;
    }
    if (checkTitleDuplicate?.(trimmed)) {
      showToast?.(`已存在同名文档《${trimmed}》，文档名称不能重复`);
      setLocalTitle(title);
      setTitleError(null);
    }
  };

  // 监听点击外部关闭浮层
  useEffect(() => {
    const handleClosePopovers = () => {
      setIsExportMenuOpen(false);
      setIsFontSizeMenuOpen(false);
    };
    if (isExportMenuOpen || isFontSizeMenuOpen) {
      window.addEventListener('click', handleClosePopovers);
      return () => window.removeEventListener('click', handleClosePopovers);
    }
  }, [isExportMenuOpen, isFontSizeMenuOpen]);

  const handleCommitNewTag = () => {
    const raw = newTagInput.trim().replace(/^#+/, '');
    if (!raw) {
      setIsAddingTag(false);
      setNewTagInput('');
      return;
    }

    // 支持逗号或空格分隔批量添加
    const toAdd = raw
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const currentTags = tags || [];
    const merged = Array.from(new Set([...currentTags, ...toAdd]));

    if (onUpdateTags) {
      onUpdateTags(merged);
      if (showToast) {
        showToast(toAdd.length > 1 ? `已添加 ${toAdd.length} 个新标签` : `已添加标签 #${toAdd[0]}`);
      }
    }

    setNewTagInput('');
    setIsAddingTag(false);
  };

  const handleDeleteTag = (tagToDelete: string) => {
    if (!onUpdateTags) return;
    const currentTags = tags || [];
    const nextTags = currentTags.filter((t) => t !== tagToDelete);
    onUpdateTags(nextTags);
    if (showToast) {
      showToast(`已移除标签 #${tagToDelete}`);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onUploadAttachment) {
      onUploadAttachment(file);
      e.target.value = '';
    }
  };

  const formattedDate = date || new Date().toISOString().slice(0, 10);
  const formattedUpdateTime = updatedAt
    ? typeof updatedAt === 'number'
      ? new Date(updatedAt).toLocaleString('zh-CN', { hour12: false })
      : updatedAt
    : new Date().toLocaleString('zh-CN', { hour12: false });

  // 计算真实正文字数（严格剔除 HTML 标签、Base64 图片数据与原子块属性）
  const calculatedWordCount = useMemo(() => {
    if (wordCount !== undefined) return wordCount;
    if (genericCard.content) {
      return countWords(genericCard.content);
    }
    if (genericCard.blocks && genericCard.blocks.length > 0) {
      return countBlocksWords(genericCard.blocks as any);
    }
    return 0;
  }, [wordCount, genericCard.content, genericCard.blocks]);

  // 标题与标签元信息区域收起状态（默认向上收起，为下方编辑器留出更大空间）
  const [isHeaderCollapsed, setIsHeaderCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_notebook_header_collapsed');
      if (saved !== null) return saved === 'true';
    } catch {
      /* ignore */
    }
    return true; // 默认向上收起
  });

  const handleToggleHeaderCollapsed = (collapsed: boolean) => {
    setIsHeaderCollapsed(collapsed);
    try {
      localStorage.setItem('bailieluobu_notebook_header_collapsed', String(collapsed));
    } catch {
      /* ignore */
    }
  };

  const isNotebookLayout = layout === 'notebook';

  if (isNotebookLayout) {
    return (
      <div className="flex flex-col h-full min-h-0 overflow-hidden bg-[var(--canvas,#E8EFFF)]">
        {/* 1. 顶部主操作工具栏：单行 54px，底分割线，操作语义化重组 */}
        {!hideHeaderToolbar && (
          <div className="notebook-main-toolbar h-[54px] min-h-[54px] shrink-0 flex items-center justify-between px-6 bg-white border-b border-[var(--border,#E8EFFF)] select-none">
          {/* 左侧：专属操作插槽（视图切换等）与多重持久化保存状态 */}
          <div className="flex items-center gap-3 min-w-0">
            {headerCustomActions}
            <div className="flex items-center gap-2 text-xs text-[#080F35]/58 pl-2 border-l border-slate-200/80">
              {storageStatus?.isSaving ? (
                <span className="flex items-center gap-1.5 text-[#0131CD] font-medium">
                  <span className="w-2 h-2 rounded-full bg-[#0131CD] animate-ping"></span>
                  <span>正在落盘到本地磁盘…</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-slate-500 font-medium" title="已双写至本地浏览器存储与本机磁盘">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B9FC01] shadow-[0_0_6px_#B9FC01]"></span>
                  <span className="text-[#080F35] font-medium">
                    {storageStatus?.statusText || '已安全保存至本地与磁盘'}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* 右侧：手动保存按钮、追加附件、合并导出下拉、危险删除 */}
          <div className="flex items-center gap-2">
            {/* 手动即时保存按钮 (Ctrl+S) */}
            {onSave && (
              <button
                type="button"
                onClick={onSave}
                className="h-[34px] px-3.5 text-xs rounded-xl bg-[#0131CD] hover:bg-[#0131CD] text-white transition-all flex items-center gap-1.5 shadow-xs font-semibold cursor-pointer active:scale-[0.98]"
                title="立即强制保存至本地与本地磁盘 (Ctrl+S)"
              >
                <Check size={13.5} strokeWidth={2.5} className="shrink-0" />
                <span>保存</span>
                <kbd className="hidden sm:inline-block ml-0.5 text-[10px] bg-white/20 px-1 py-0.2 rounded font-mono font-normal">
                  Ctrl+S
                </kbd>
              </button>
            )}
            {/* 追加附件按钮 */}
            {onUploadAttachment && (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-[34px] px-3 text-xs rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 hover:text-[#080F35] hover:border-[#C9C5FF] transition-all flex items-center gap-1.5 shadow-2xs hover:shadow-xs font-semibold cursor-pointer active:scale-[0.98]"
                  title="上传图文附件"
                >
                  <Paperclip size={13.5} className="text-[#080F35]/58 shrink-0" />
                  <span className="tracking-tight">追加附件</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleFileChange}
                  accept="image/*,.pdf,.txt,.md,.json"
                />
              </>
            )}

            {/* 统一导出下拉菜单 */}
            {exportOptions && (
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
                  className="h-[34px] px-3 text-xs rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 hover:text-[#080F35] hover:border-[#C9C5FF] transition-all flex items-center gap-1.5 shadow-2xs hover:shadow-xs font-semibold cursor-pointer active:scale-[0.98]"
                  title="导出笔记"
                >
                  <Download size={13.5} className="text-[#080F35]/58 shrink-0" />
                  <span>导出</span>
                  <ChevronDown size={12} className={`text-slate-400 transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isExportMenuOpen && (
                  <div className="absolute right-0 top-full mt-1.5 z-50 w-36 bg-white rounded-xl border border-[#E8EFFF] shadow-lg py-1 animate-in fade-in zoom-in-95 duration-150">
                    <button
                      type="button"
                      onClick={() => {
                        const effectiveOptions: ExportCardOptions = {
                          ...exportOptions,
                          title: genericCard.title || exportOptions.title,
                          tags: genericCard.tags || exportOptions.tags,
                          blocks: genericCard.blocks || exportOptions.blocks,
                          content: genericCard.content || exportOptions.content,
                          date: genericCard.date || exportOptions.date,
                          updatedAt: genericCard.updatedAt || exportOptions.updatedAt,
                        };
                        exportToPdf(effectiveOptions);
                        setIsExportMenuOpen(false);
                        showToast?.('已调起 PDF 导出与打印窗口');
                      }}
                      className="w-full px-3 py-2 text-xs text-left text-slate-700 hover:bg-[#E8EFFF] hover:text-[#0131CD] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Download size={13} className="text-slate-400" />
                      <span>导出为 PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const effectiveOptions: ExportCardOptions = {
                          ...exportOptions,
                          title: genericCard.title || exportOptions.title,
                          tags: genericCard.tags || exportOptions.tags,
                          blocks: genericCard.blocks || exportOptions.blocks,
                          content: genericCard.content || exportOptions.content,
                          attachments: genericCard.attachments || exportOptions.attachments,
                          date: genericCard.date || exportOptions.date,
                          updatedAt: genericCard.updatedAt || exportOptions.updatedAt,
                        };
                        setIsExportMenuOpen(false);
                        await exportToMarkdown(effectiveOptions);
                        showToast?.(`已导出 Markdown 资源压缩包《${effectiveOptions.title || '文档'}.zip》`);
                      }}
                      className="w-full px-3 py-2 text-xs text-left text-slate-700 hover:bg-[#E8EFFF] hover:text-[#0131CD] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <FileText size={13} className="text-slate-400" />
                      <span>导出为 Markdown (.zip)</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 危险操作：删除按钮 */}
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  const tip = deleteConfirmTitle || `确定要删除【${title}】吗？`;
                  if (confirm(tip)) {
                    onDelete();
                  }
                }}
                className="h-[34px] w-[34px] flex items-center justify-center rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF]/70 hover:border-[#080F35] text-slate-400 hover:text-[#080F35] transition-all shadow-2xs hover:shadow-xs cursor-pointer active:scale-[0.98]"
                title="删除此项目"
              >
                <Trash2 size={14} className="shrink-0" />
              </button>
            )}
          </div>
        </div>
        )}

        {/* 2. 连续正文编辑画布滚动视口：宽屏舒适排版 max-w: 1360px */}
        <div className="notebook-editor-scroll flex-1 min-h-0 overflow-y-auto px-2 md:px-4 py-3.5 no-scrollbar">
          <div
            className={`notebook-continuous-canvas w-full max-w-[1360px] mx-auto bg-white rounded-2xl border border-[var(--border,#E8EFFF)] shadow-[0_4px_18px_rgba(8, 15, 53,0.035)] ${
              isHeaderCollapsed ? 'pt-3 pb-8 px-4 md:px-6 space-y-2' : 'p-6 md:p-8 space-y-4'
            } min-h-full flex flex-col transition-all duration-200`}
          >
            {/* 1. 精致微浮雕标题胶囊栏 (Collapsed Dock Header - 六色极简体系) */}
            {isHeaderCollapsed && (
              <div
                onClick={() => handleToggleHeaderCollapsed(false)}
                className="group/collapsed-bar flex items-center justify-between gap-3 py-2 px-3.5 rounded-xl bg-gradient-to-r from-[#E8EFFF]/80 via-white to-[#E8EFFF]/65 hover:from-[#E8EFFF] hover:via-white hover:to-[#C9C5FF]/25 border border-[#C9C5FF]/70 hover:border-[#0131CD] shadow-[0_2px_10px_-3px_rgba(8,15,53,0.06)] hover:shadow-[0_6px_18px_-4px_rgba(1,49,205,0.14)] transition-all duration-200 select-none cursor-pointer"
                title="点击展开完整文档标题与标签"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {/* 文档 Logo 徽章：亮宝蓝 #0131CD 实底 + 酸橙绿 #B9FC01 图标 */}
                  <div className="w-7 h-7 rounded-lg bg-[#0131CD] border border-[#0131CD] flex items-center justify-center text-[#B9FC01] shadow-[0_2px_8px_rgba(1,49,205,0.22)] group-hover/collapsed-bar:scale-105 transition-all shrink-0">
                    <FileText size={15} strokeWidth={2.2} />
                  </div>

                  {/* 核心文档标题 */}
                  <span className="notebook-doc-title font-semibold text-[#080F35] truncate text-[16px] md:text-[17px] tracking-tight group-hover/collapsed-bar:text-[#0131CD] transition-colors">
                    {title || titlePlaceholder || '无标题笔记'}
                  </span>

                  {/* 标签微药丸 */}
                  {tags && tags.length > 0 && (
                    <div className="hidden sm:inline-flex items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#080F35] bg-[#E8EFFF] px-2 py-0.5 rounded-md border border-[#C9C5FF] shadow-2xs">
                        <span className="text-[#0131CD] font-mono">#</span>
                        <span className="max-w-[90px] truncate">{tags[0]}</span>
                      </span>
                      {tags.length > 1 && (
                        <span className="text-[10px] font-semibold text-[#080F35] bg-[#C9C5FF]/45 px-1.5 py-0.5 rounded-md border border-[#C9C5FF]">
                          +{tags.length - 1}
                        </span>
                      )}
                    </div>
                  )}

                  {/* 字数与落盘状态指示 */}
                  <div className="hidden md:inline-flex items-center gap-2 text-[12px] text-slate-400 font-mono shrink-0 pl-1">
                    <span>·</span>
                    <span className="text-slate-500 font-medium">{calculatedWordCount} 字</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[#0131CD] font-sans text-[11px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0131CD]"></span>
                      <span>已落盘</span>
                    </span>
                  </div>
                </div>

                {/* 展开交互按钮 */}
                <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => handleToggleHeaderCollapsed(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#080F35] hover:text-[#0131CD] bg-white hover:bg-[#E8EFFF] rounded-lg border border-[#E8EFFF] hover:border-[#C9C5FF] shadow-2xs hover:shadow-xs transition-all cursor-pointer group/expand-btn"
                    title="展开文档标题与标签"
                  >
                    <span>展开标题</span>
                    <ChevronDown size={13} className="text-slate-400 group-hover/expand-btn:text-[#0131CD] group-hover/expand-btn:translate-y-0.5 transition-transform" />
                  </button>
                </div>
              </div>
            )}

            {/* 2. 展开状态：完整大标题 + 标签 + 权威元信息头部面板 */}
            {!isHeaderCollapsed && (
              <div className="space-y-3.5 pb-2.5 border-b border-slate-100/90 animate-in fade-in slide-in-from-top-1 duration-150">
                {/* 画布第 1 层：大标题行内原生编辑 + 优雅收起按钮 */}
                <div className="flex items-start justify-between gap-4 w-full">
                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      value={localTitle}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      onBlur={handleTitleBlur}
                      placeholder={titlePlaceholder}
                      className={`notebook-doc-title-input w-full text-[26px] md:text-[26px] font-bold tracking-tight leading-[1.35] bg-transparent border-none outline-none p-0 cursor-text placeholder:text-stone-300 focus:placeholder:text-stone-200 transition-colors ${
                        titleError ? 'text-[#080F35]' : 'text-[#080F35]'
                      }`}
                      title="可直接点击编辑标题"
                    />
                    {titleError && (
                      <p className="mt-1 text-xs text-[#080F35] font-medium">{titleError}</p>
                    )}
                  </div>
                  
                  {/* 收起标题按钮：轻盈质感小药丸 */}
                  <button
                    type="button"
                    onClick={() => handleToggleHeaderCollapsed(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 mt-1 text-xs font-semibold text-[#080F35] hover:text-white bg-[#E8EFFF] hover:bg-[#0131CD] rounded-full border border-[#C9C5FF] hover:border-[#0131CD] transition-all cursor-pointer shrink-0 shadow-2xs group/collapse-btn"
                    title="收起标题与标签，留出更大正文写作空间"
                  >
                    <span>收起标题</span>
                    <ChevronUp size={13} className="text-[#0131CD] group-hover/collapse-btn:text-[#B9FC01] group-hover/collapse-btn:-translate-y-0.5 transition-transform" />
                  </button>
                </div>

                {/* 画布第 2 层：轻量胶囊标签行 (淡薰衣草紫 #C9C5FF & 冰川浅蓝 #E8EFFF) */}
                <div className="flex items-center gap-2 flex-wrap pt-0.5">
                  {tags &&
                    tags.map((tag, idx) => (
                      <span
                        key={tag}
                        className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs font-semibold border transition-all group select-none shadow-2xs ${
                          idx % 2 === 0
                            ? 'bg-[#E8EFFF] text-[#080F35] border-[#C9C5FF] hover:border-[#0131CD]'
                            : 'bg-[#C9C5FF]/45 text-[#080F35] border-[#C9C5FF] hover:border-[#0131CD]'
                        }`}
                      >
                        <span className="text-[#0131CD] font-mono text-[11px] font-bold">#</span>
                        <span>{tag}</span>
                        {onUpdateTags && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTag(tag);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-0.5 -mr-1 text-[#080F35]/60 hover:text-white hover:bg-[#080F35] rounded-full transition-all cursor-pointer"
                            title={`删除标签 #${tag}`}
                          >
                            <X size={10} />
                          </button>
                        )}
                      </span>
                    ))}

                  {/* 统一添加标签入口 */}
                  {onUpdateTags &&
                    (isAddingTag ? (
                      <div className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-xs border-2 border-[#0131CD] bg-white shadow-xs">
                        <span className="text-[#0131CD] font-mono text-[11px] font-bold">#</span>
                        <input
                          ref={tagInputRef}
                          type="text"
                          value={newTagInput}
                          onChange={(e) => setNewTagInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleCommitNewTag();
                            } else if (e.key === 'Escape') {
                              setIsAddingTag(false);
                              setNewTagInput('');
                            }
                          }}
                          onBlur={() => {
                            if (newTagInput.trim()) {
                              handleCommitNewTag();
                            } else {
                              setIsAddingTag(false);
                            }
                          }}
                          placeholder="标签名，按回车..."
                          className="w-24 text-xs text-[#080F35] outline-none bg-transparent placeholder:text-[#080F35]/45"
                          autoFocus
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingTag(true);
                          setTimeout(() => tagInputRef.current?.focus(), 60);
                        }}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-xs font-semibold text-[#0131CD] hover:text-[#080F35] bg-white hover:bg-[#E8EFFF] border border-dashed border-[#C9C5FF] hover:border-[#0131CD] transition-all cursor-pointer group"
                        title="为该卡片添加标签"
                      >
                        <Plus size={11} className="text-[#0131CD]" />
                        <span>添加标签</span>
                      </button>
                    ))}
                </div>

                {/* 画布第 3 层：降权单行元数据与字号 Aa 菜单 */}
                <div className="flex items-center justify-between text-xs text-[#080F35]/60 pt-1.5 select-none">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span>{formattedDate}</span>
                    <span>·</span>
                    <span>{formattedUpdateTime.slice(-8)} 更新</span>
                    <span>·</span>
                    {storageStatus?.isSaving ? (
                      <span className="text-[#0131CD] font-medium">正在落盘…</span>
                    ) : (
                      <span className="text-[#0131CD] font-semibold flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0131CD]"></span>
                        <span>已安全落盘</span>
                      </span>
                    )}
                    <span>·</span>
                    <span>{calculatedWordCount} 字</span>
                    {attachments.length > 0 && (
                      <>
                        <span>·</span>
                        <span>{attachments.length} 份附件</span>
                      </>
                    )}
                  </div>

                  {/* 收纳的阅读字号切换器 Aa 图标 */}
                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setIsFontSizeMenuOpen(!isFontSizeMenuOpen)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[#080F35]/70 hover:text-[#0131CD] hover:bg-[#E8EFFF] border border-transparent hover:border-[#C9C5FF] transition-all cursor-pointer font-medium"
                      title="调整正文阅读字号"
                    >
                      <Type size={13} />
                      <span>Aa</span>
                    </button>
                    {isFontSizeMenuOpen && (
                      <div className="absolute right-0 top-full mt-1.5 z-50 bg-white rounded-xl border border-[#E8EFFF] shadow-lg p-1.5 flex items-center gap-1 animate-in fade-in zoom-in-95 duration-150">
                        {(['16', '18', '20', '22'] as const).map((fs) => (
                          <button
                            key={fs}
                            type="button"
                            onClick={() => {
                              onUpdateCard({ globalFontSize: fs });
                              setIsFontSizeMenuOpen(false);
                            }}
                            className={`px-2 py-1 rounded-md text-xs font-mono transition-all cursor-pointer ${
                              (genericCard.globalFontSize || '16') === fs
                                ? 'bg-[#E8EFFF] text-[#0131CD] font-bold shadow-2xs'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {fs}px
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 画布第 4 层：连续正文内容编辑区 */}
            <div className="flex-1 min-h-[360px] pt-2 space-y-4 flex flex-col">
              <CardBlockEditor
                key={genericCard?.id ? `card-editor-${genericCard.id}` : 'card-editor-default'}
                card={genericCard}
                onUpdateCard={onUpdateCard}
                hideTitle={true}
                isExpanded={true}
              />

              {afterContent}

              {/* 配套附件清单 */}
              {attachments.length > 0 && (
                <div className="pt-6 border-t border-slate-100 space-y-2.5">
                  <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Paperclip size={13} /> 配套附件 ({attachments.length})
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {attachments.map((att: any) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-[#E8EFFF] border border-[#C9C5FF] text-xs hover:border-[#0131CD] transition-colors"
                      >
                        <div
                          className={`flex items-center gap-2 truncate flex-1 ${
                            att.type === 'image' && att.url ? 'cursor-pointer hover:text-[#0131CD]' : ''
                          }`}
                          onClick={() => {
                            if (att.type === 'image' && att.url) {
                              setPreviewImage({ url: att.url, title: att.name || '图片预览' });
                            }
                          }}
                          title={att.type === 'image' && att.url ? '点击查看大图预览' : undefined}
                        >
                          {att.type === 'image' ? (
                            <ImageIcon size={14} className="text-[#0131CD] shrink-0" />
                          ) : (
                            <FileText size={14} className="text-slate-400 shrink-0" />
                          )}
                          <span className="truncate font-medium text-slate-700">
                            {att.name || '未命名附件'}
                          </span>
                        </div>
                        {onDeleteAttachment && (
                          <button
                            type="button"
                            onClick={() => onDeleteAttachment(att.id)}
                            className="p-1 text-slate-400 hover:text-[#080F35] rounded cursor-pointer transition-colors shrink-0 ml-1"
                            title="移除附件"
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 附件大图预览弹窗 */}
        {previewImage && (
          <Modal
            isOpen={true}
            onClose={() => setPreviewImage(null)}
            title={previewImage.title}
            maxWidth="max-w-3xl"
          >
            <div className="p-2 flex items-center justify-center bg-black/5 rounded-xl">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[70vh] rounded-lg object-contain shadow-sm"
              />
            </div>
          </Modal>
        )}
      </div>
    );
  }
  const documentActions = (
    <div className="knowledge-card-actions shrink-0 flex items-center gap-2 self-start ml-auto">
      {/* 页面专属操作（如 AI 复盘/推演、置顶/收藏等） */}
      {headerCustomActions}

      {/* 追加附件按钮 */}
      {onUploadAttachment && (
        <>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-[34px] px-3 text-xs rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 hover:text-[#080F35] hover:border-[#C9C5FF] transition-all flex items-center gap-1.5 shadow-2xs hover:shadow-xs font-semibold cursor-pointer active:scale-[0.98]"
            title="上传图文附件"
          >
            <Paperclip size={13.5} className="text-[#080F35]/58 shrink-0" />
            <span className="tracking-tight">追加附件</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={handleFileChange}
            accept="image/*,.pdf,.txt,.md,.json"
          />
        </>
      )}

      {/* 统一导出为 PDF 与 导出为 MD */}
      {exportOptions && (
        <ExportActionButtons
          options={exportOptions}
          showToast={showToast}
        />
      )}

      {/* 删除按钮 */}
      {onDelete && (
        <button
          type="button"
          onClick={() => {
            const tip = deleteConfirmTitle || `确定要删除【${title}】吗？`;
            if (confirm(tip)) {
              onDelete();
            }
          }}
          className="h-[34px] w-[34px] flex items-center justify-center rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF]/70 hover:border-[#080F35] text-slate-400 hover:text-[#080F35] transition-all shadow-2xs hover:shadow-xs cursor-pointer active:scale-[0.98]"
          title="删除此项目"
        >
          <Trash2 size={14} className="shrink-0" />
        </button>
      )}
    </div>
  );
  const titleField = (
    <div className="knowledge-card-title-row w-full pt-3 pb-1">
      <input
        type="text"
        value={localTitle}
        onChange={(e) => handleTitleChange(e.target.value)}
        onBlur={handleTitleBlur}
        placeholder={titlePlaceholder}
        className={`knowledge-card-title w-full text-xl md:text-2xl font-bold tracking-tight leading-snug bg-transparent border-t-0 border-x-0 border-b-2 border-transparent hover:border-slate-300 focus:border-[var(--notebook-accent,#0131CD)] focus:bg-[#E8EFFF]/20 outline-none rounded-xl px-3 py-2 -ml-3 transition-all cursor-text placeholder:text-stone-300 ${
          titleError ? 'text-[#080F35] border-[#080F35]' : 'text-stone-900'
        }`}
        title="点击直接编辑标题"
      />
      {titleError && (
        <p className="text-xs text-[#080F35] font-medium -mt-2">{titleError}</p>
      )}
    </div>
  );

  return (
    <>
      {isNotebookLayout && (
        <div className="notebook-document-actions" role="group" aria-label="笔记操作">
          {documentActions}
        </div>
      )}
      <div className="knowledge-card-workspace bg-white rounded-2xl border border-stone-200/90 shadow-sm">
        {/* 1. 卡片主视区头部栏（背景渐变、工具操作与核心指标条） */}
        <div data-layout={layout} className="knowledge-card-header px-6 md:px-8 pt-5 md:pt-6 pb-2.5 space-y-3 bg-gradient-to-b from-stone-50/50 to-white rounded-t-2xl">
          {isNotebookLayout && titleField}
          <div className="knowledge-card-toolbar flex items-start justify-between gap-3">
            {/* 左侧业务 Badges 与统一标签管理区（多标签自适应向内换行，绝不挤压右侧按钮） */}
            <div className="knowledge-card-tags flex-1 min-w-0 flex items-center gap-1.5 flex-wrap pt-0.5">
              {/* 置顶指示 Badge */}
              {pinBadge?.isPinned && (
                <span
                  onClick={pinBadge.onTogglePin}
                  className="knowledge-card-pin-badge text-xs px-2.5 py-0.5 rounded-full bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]/90 flex items-center gap-1 font-semibold shadow-2xs select-none"
                  title="已置顶（点击取消）"
                >
                  <Pin size={10} className="fill-[#0131CD] text-[#080F35]" />
                  <span>置顶</span>
                </span>
              )}

              {/* 页面专属拓展 Badges 插槽 */}
              {headerBadges}

              {/* 统一规范的标签 Chips 列表 */}
              {tags &&
                tags.map((tag) => (
                  <span
                    key={tag}
                    className="knowledge-card-tag inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100/90 hover:bg-slate-200/80 text-slate-700 border border-slate-200/90 transition-all group shadow-2xs select-none"
                  >
                    <span className="text-slate-400 font-mono text-[11px]">#</span>
                    <span>{tag}</span>
                    {onUpdateTags && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTag(tag);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-0.5 -mr-1 text-slate-400 hover:text-[#080F35] hover:bg-[#E8EFFF] rounded-full transition-all cursor-pointer"
                        title={`删除标签 #${tag}`}
                      >
                        <X size={10} />
                      </button>
                    )}
                  </span>
                ))}

              {/* 统一的创建/添加标签入口 */}
              {onUpdateTags &&
                (isAddingTag ? (
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs border border-[#0131CD] bg-white shadow-xs ring-2 ring-[#0131CD]/15 animate-in fade-in duration-150">
                    <span className="text-[#0131CD] font-mono text-[11px]">#</span>
                    <input
                      ref={tagInputRef}
                      type="text"
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCommitNewTag();
                        } else if (e.key === 'Escape') {
                          setIsAddingTag(false);
                          setNewTagInput('');
                        }
                      }}
                      onBlur={() => {
                        if (newTagInput.trim()) {
                          handleCommitNewTag();
                        } else {
                          setIsAddingTag(false);
                        }
                      }}
                      placeholder="标签名，按回车..."
                      className="w-24 text-xs text-slate-800 outline-none bg-transparent placeholder:text-slate-400"
                      autoFocus
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingTag(true);
                      setTimeout(() => tagInputRef.current?.focus(), 60);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium text-slate-500 hover:text-[#0131CD] hover:bg-[#E8EFFF]/80 border border-dashed border-slate-300 hover:border-[#C9C5FF] transition-colors shadow-2xs cursor-pointer group"
                    title="为该卡片添加标签"
                  >
                    <Plus size={11} className="text-slate-400 group-hover:text-[#0131CD]" />
                    <span>添加标签</span>
                  </button>
                ))}
            </div>

            {!isNotebookLayout && documentActions}
          </div>

          {!isNotebookLayout && titleField}

          {/* 3. 标准四要素核心指标条（严格对齐图1规范） */}
          <div className="knowledge-card-metadata flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-stone-500 pt-2 border-t border-stone-100">
            <span className="flex items-center gap-1">
              <Calendar size={12} className="text-[#0131CD]" />
              <span>
                日期：<strong className="text-stone-700">{formattedDate}</strong>
              </span>
            </span>
            <span>
              正文字数：
              <strong className="text-stone-800 font-semibold">
                {calculatedWordCount} 字
              </strong>
            </span>
            <span>
              配套附件：
              <strong className="text-stone-800 font-semibold">
                {attachments.length} 份
              </strong>
            </span>
            <span>
              更新时间：
              <span className="text-stone-500">{formattedUpdateTime}</span>
            </span>
          </div>
        </div>

        {/* 4. 正文内容区 */}
        <div className="px-6 md:px-8 pt-1 pb-6 md:pb-8 bg-white space-y-4 rounded-b-2xl">
          {/* 前置场景专属插槽（如：名言金句、核心商业结论、来源链接卡片） */}
          {beforeContent}

          {/* 统一通用 CardBlockEditor 块编辑器（所见即所得富文本、文字改色、荧光标注、表格组件等） */}
          <CardBlockEditor
            card={genericCard}
            onUpdateCard={onUpdateCard}
            hideTitle={true}
            isExpanded={true}
          />

          {/* 后置场景专属插槽（如：传记纪年时间轴、深度洞察等） */}
          {afterContent}

          {/* 5. 配套附件网格清单展示区 */}
          {attachments.length > 0 && (
            <div className="pt-4 border-t border-stone-100 space-y-2">
              <span className="text-xs font-semibold text-stone-700 flex items-center gap-1">
                <Paperclip size={13} /> 配套附件清单 ({attachments.length})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {attachments.map((att: any) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-stone-50 border border-stone-200 text-xs hover:border-[#C9C5FF] transition-colors"
                  >
                    <div
                      className={`flex items-center gap-2 truncate flex-1 ${
                        att.type === 'image' && att.url ? 'cursor-pointer hover:text-[#0131CD]' : ''
                      }`}
                      onClick={() => {
                        if (att.type === 'image' && att.url) {
                          setPreviewImage({ url: att.url, title: att.name || '图片预览' });
                        }
                      }}
                      title={att.type === 'image' && att.url ? '点击查看大图预览' : undefined}
                    >
                      {att.type === 'image' ? (
                        <ImageIcon size={14} className="text-[#0131CD] shrink-0" />
                      ) : (
                        <FileText size={14} className="text-stone-500 shrink-0" />
                      )}
                      <span className="truncate font-medium text-stone-700">
                        {att.name || '未命名附件'}
                      </span>
                      {att.size && (
                        <span className="text-[10px] text-stone-400 shrink-0 font-mono">
                          {typeof att.size === 'number' ? `${(att.size / 1024).toFixed(1)} KB` : att.size}
                        </span>
                      )}
                    </div>
                    {onDeleteAttachment && (
                      <button
                        type="button"
                        onClick={() => onDeleteAttachment(att.id)}
                        className="p-1 text-stone-400 hover:text-[#080F35] rounded cursor-pointer transition-colors shrink-0 ml-1"
                        title="移除附件"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 附件大图预览弹窗 */}
        {previewImage && (
          <Modal
            isOpen={true}
            onClose={() => setPreviewImage(null)}
            title={previewImage.title}
            maxWidth="max-w-3xl"
          >
            <div className="p-2 flex items-center justify-center bg-black/5 rounded-xl">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[70vh] rounded-lg object-contain shadow-sm"
              />
            </div>
          </Modal>
        )}
      </div>
    </>
  );
};
