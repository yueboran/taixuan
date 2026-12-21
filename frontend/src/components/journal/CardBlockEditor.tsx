/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 卡片内嵌式块编辑器 (Block-based Editor) + 所见即所得编辑 (WYSIWYG)
 * 特性：
 * 1. 默认轻量只读阅读态（极速流畅）
 * 2. 点击文字即原地激活编辑（无需弹窗或跳页）
 * 3. Notion 风格块拖拽排序（⠿ 六点手柄 / 上下移动）
 * 4. 插入组件弹窗（/ 或 + 按钮：文字、图片、AI提炼、代码块、引用、提示框、待办、外链）
 * 5. 图片自由缩放（100% / 75% / 50%）与粘贴截图捕获
 * 6. AI 提炼核心原地自由编辑与多色调切换
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  GripVertical,
  GripHorizontal,
  Move,
  Pin,
  PinOff,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Image as ImageIcon,
  Code2,
  Quote,
  CheckSquare,
  ExternalLink,
  Info,
  Type,
  Heading2,
  Check,
  X,
  Upload,
  Maximize2,
  Minimize2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Copy,
  Edit2,
  Table as TableIcon,
  Palette,
  Highlighter,
  Bold,
  Underline as UnderlineIcon,
  Eraser,
  Globe,
  Link2,
  IndentIncrease,
  List,
  ListOrdered,
  Lock,
  Unlock,
  Sigma,
  ListTree,
} from 'lucide-react';
import { DocDockExtraButtons } from '../common/DocDockExtraButtons';
import { MermaidDiagram, isMermaidCode } from '../common/MermaidDiagram';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import type { JournalEntry } from '../../types/journal';
import {
  type CardBlock,
  type CardBlockType,
  type GenericCardEntity,
  type FontSizeLevel,
  type TitleFontSizeLevel,
  AVAILABLE_FONT_SIZES,
  FONT_SIZE_CONFIG,
  HEADING_FONT_SIZE_CONFIG,
  cardToBlocks,
  blocksToContent,
  extractAiReflectionFromBlocks,
  createDefaultTableData,
  stringifyTableContent,
  parseUniversalTable,
} from '../../types/cardBlock';
import { TableBlockComponent } from './TableBlockComponent';
import { uploadNoteImageFile } from '../../services/taixuanStorageService';
import { useEditor, useEditorState, EditorContent } from '@tiptap/react';
import { BODY_FONT_OPTIONS, createParagraphExtensions, normalizeParagraphContent } from './paragraphFormatting';
import { UnifiedDocEditor } from './UnifiedDocEditor';
import { useInternalDocLink, INTERNAL_DOC_LINK_PREFIX } from './docLinkContext';
import { blocksToUnifiedHtml, unifiedHtmlToBlocks } from './unifiedDocAdapter';
import { navigateToCrossReferenceTarget } from './crossReferenceExtension';

// =========================================================================
// 文本颜色与高亮标注预设常量与辅助函数
// =========================================================================

export const PRESET_TEXT_COLORS = [
  { name: '默认深灰', value: 'rgba(8, 15, 53, 0.86)' },
  { name: '烈焰红', value: '#080F35' },
  { name: '活力橙', value: '#C9C5FF' },
  { name: '琥珀黄', value: '#080F35' },
  { name: '翡翠绿', value: '#B9FC01' },
  { name: '天空蓝', value: '#0131CD' },
  { name: '罗兰紫', value: '#0131CD' },
  { name: '玫瑰粉', value: '#080F35' },
  { name: '中性灰', value: 'rgba(8, 15, 53, 0.58)' },
];

export const PRESET_HIGHLIGHT_COLORS = [
  { name: '经典荧光黄', value: '#C9C5FF', textColor: '#080F35' },
  { name: '荧光浅绿', value: '#B9FC01', textColor: '#080F35' },
  { name: '冰川浅蓝', value: '#C9C5FF', textColor: '#080F35' },
  { name: '樱花淡粉', value: '#E8EFFF', textColor: '#080F35' },
  { name: '薰衣草紫', value: '#C9C5FF', textColor: '#0131CD' },
  { name: '暖阳淡橙', value: '#C9C5FF', textColor: '#080F35' },
];

/**
 * 将文本中的 HTML、Markdown 标注与加粗下划线安全渲染为带样式的 HTML
 */
export function renderRichContentHtml(rawContent: string): string {
  if (!rawContent) return '';

  let html = rawContent;

  // 0. 解析内嵌在段落或列表内的数学公式节点 <div data-node-type="math-block" data-latex="..."></div>
  html = html.replace(
    /<div[^>]*data-node-type="math-block"[^>]*data-latex="([^"]*)"[^>]*>[\s\S]*?<\/div>/gi,
    (_, rawLatex) => {
      const decodedLatex = rawLatex.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      try {
        const katexHtml = katex.renderToString(decodedLatex || '', {
          displayMode: true,
          throwOnError: false,
        });
        return `<div class="my-3 py-3 px-4 rounded-xl bg-stone-50/70 border border-stone-200/60 text-center overflow-x-auto select-text"><div class="inline-block text-stone-900 leading-normal">${katexHtml}</div></div>`;
      } catch (e: any) {
        return `<div class="my-2 p-2 rounded bg-[#E8EFFF] text-[#080F35] font-mono text-xs">公式解析错误: ${decodedLatex}</div>`;
      }
    }
  );

  // 解析 Markdown/LaTeX 行间公式语法 $$ ... $$ 或 \[ ... \]
  html = html.replace(/(?:\$\$|\\\[)([\s\S]+?)(?:\$\$|\\\])/g, (_, formula) => {
    try {
      const katexHtml = katex.renderToString(formula.trim(), {
        displayMode: true,
        throwOnError: false,
      });
      return `<div class="my-3 py-3 px-4 rounded-xl bg-stone-50/70 border border-stone-200/60 text-center overflow-x-auto select-text"><div class="inline-block text-stone-900 leading-normal">${katexHtml}</div></div>`;
    } catch (_) {
      return formula;
    }
  });

  // 1. Markdown 经典标注语法 ==高亮内容==
  html = html.replace(
    /==([\s\S]+?)==/g,
    '<mark style="background-color: #C9C5FF; color: #080F35; padding: 1px 4px; border-radius: 4px; box-decoration-break: clone; -webkit-box-decoration-break: clone;">$1</mark>'
  );

  // 2. Markdown 加粗 **内容**
  html = html.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');

  // 3. 增强已有 mark 标签样式
  html = html.replace(
    /<mark(?![^>]*style)([^>]*)>/g,
    '<mark$1 style="background-color: #C9C5FF; color: #080F35; padding: 1px 4px; border-radius: 4px; box-decoration-break: clone; -webkit-box-decoration-break: clone;">'
  );

  // 4. 自动识别未包裹在 <a> 中的 http/https 纯文本 URL 并转换为专属智能超链接样式
  html = html.replace(
    /(https?:\/\/[^\s<>'"]+)/g,
    '<a class="doc-smart-link" href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
  );

  // 5. 仅在纯文本时将换行转换为 <br />（已有 <p> 或 <div> 标签时保持原有排版）
  if (!/<(?:p|div|ol|ul|blockquote)(?:\s|>)/i.test(html)) {
    html = html.replace(/\n/g, '<br />');
  }

  return html;
}

/**
 * 所见即所得 (WYSIWYG) 段落就地编辑组件
 * 特性：零底层代码暴露、零多余预览框，选区即改即显，原汁原味现代富文本体验
 */
const InlineParagraphEditor: React.FC<{
  block: CardBlock;
  getParagraphClass: (b?: CardBlock) => string;
  updateBlock: (id: string, partial: Partial<CardBlock>) => void;
}> = ({ block, getParagraphClass, updateBlock }) => {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');

  // 初始化内容：兼容已有的 HTML 或纯文本换行
  const initialContent = React.useMemo(() => normalizeParagraphContent(block.content || ''), []);

  const editor = useEditor({
    extensions: createParagraphExtensions(),
    content: initialContent,
    editorProps: {
      attributes: {
        class: `tiptap-wysiwyg-content outline-hidden focus:outline-hidden min-h-[44px] leading-relaxed text-stone-800 ${getParagraphClass(block)}`,
      },
    },
    onUpdate: ({ editor: e }) => {
      const html = e.getHTML();
      updateBlock(block.id, { content: html });
    },
  });

  const formatting = useEditorState({
    editor,
    selector: ({ editor: current }) => current ? {
      fontFamily: current.getAttributes('textStyle').fontFamily || '',
      indented: current.isActive('paragraph', { firstLineIndent: '2em' }),
      numbered: current.isActive('orderedList'),
      bulleted: current.isActive('bulletList'),
    } : null,
  });

  // 改选区颜色（直接所见即所得）
  const handleColorSelect = (colorValue: string) => {
    if (!editor) return;
    if (colorValue) {
      editor.chain().focus().setColor(colorValue).run();
    } else {
      editor.chain().focus().unsetColor().run();
    }
    setShowColorPicker(false);
  };

  // 改选区高亮标注（直接所见即所得）
  const handleHighlightSelect = (hlValue: string) => {
    if (!editor) return;
    if (hlValue) {
      editor.chain().focus().toggleHighlight({ color: hlValue }).run();
    } else {
      editor.chain().focus().unsetHighlight().run();
    }
    setShowHighlightPicker(false);
  };

  // 粗体
  const handleBold = () => {
    if (!editor) return;
    editor.chain().focus().toggleBold().run();
  };

  // 下划线
  const handleUnderline = () => {
    if (!editor) return;
    editor.chain().focus().toggleUnderline().run();
  };

  // 清除选区格式
  const handleClear = () => {
    if (!editor) return;
    editor.chain().focus().unsetAllMarks().unsetColor().unsetHighlight()
      .resetAttributes('paragraph', 'firstLineIndent').run();
  };

  // 打开插入链接对话框
  const handleOpenLinkDialog = () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const selected = editor.state.doc.textBetween(from, to, ' ');
    setLinkText(selected || '');
    setLinkUrl('');
    setShowLinkDialog(true);
    setShowColorPicker(false);
    setShowHighlightPicker(false);
  };

  // 确认插入外部链接
  const handleInsertLink = () => {
    if (!editor || !linkUrl.trim()) {
      setShowLinkDialog(false);
      return;
    }
    const finalUrl = linkUrl.trim().startsWith('http') ? linkUrl.trim() : `https://${linkUrl.trim()}`;
    const display = linkText.trim() || finalUrl;
    editor
      .chain()
      .focus()
      .insertContent(
        `<a href="${finalUrl}" target="_blank" rel="noopener noreferrer" class="text-[#0131CD] underline font-medium hover:text-[#0131CD]">${display}</a> `
      )
      .run();
    setShowLinkDialog(false);
    setLinkUrl('');
    setLinkText('');
  };

  if (!editor) return null;

  return (
    <div className="space-y-1.5 group/inline-wysiwyg">
      {/* 极简快捷格式工具条 */}
      <div
        className="paragraph-format-toolbar flex items-center flex-wrap gap-1 py-1 px-2 bg-stone-50/90 border border-stone-200/70 rounded-lg text-xs"
        onMouseDown={(event) => {
          if ((event.target as HTMLElement).closest('button')) event.preventDefault();
        }}
      >
        <label className="inline-flex items-center gap-1 text-stone-600">
          <Type size={14} aria-hidden="true" />
          <select
            aria-label="正文字体"
            value={formatting?.fontFamily || ''}
            onChange={(event) => {
              const font = event.target.value;
              if (font) editor.chain().focus().setFontFamily(font).run();
              else editor.chain().focus().unsetFontFamily().run();
            }}
            className="rounded border border-stone-200 bg-white px-2 py-1 text-sm text-stone-700 cursor-pointer"
          >
            {BODY_FONT_OPTIONS.map(font => <option key={font.value} value={font.value}>{font.label}</option>)}
          </select>
        </label>
        <button
          type="button"
          aria-pressed={!!formatting?.indented}
          title="选中段落首行缩进两个汉字，再次点击取消"
          onClick={() => editor.chain().focus().updateAttributes('paragraph', {
            firstLineIndent: formatting?.indented ? null : '2em',
          }).run()}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-stone-600 hover:bg-stone-200/60 aria-pressed:bg-[#E8EFFF] aria-pressed:text-[#0131CD] cursor-pointer"
        >
          <IndentIncrease size={14} /><span>首行缩进</span>
        </button>
        <button
          type="button"
          aria-pressed={!!formatting?.bulleted}
          title="项目符号列表（• 圆点列表），再次点击取消"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-stone-600 hover:bg-stone-200/60 aria-pressed:bg-[#E8EFFF] aria-pressed:text-[#0131CD] cursor-pointer"
        >
          <List size={14} /><span>列表</span>
        </button>
        <button
          type="button"
          aria-pressed={!!formatting?.numbered}
          title="自动编号（1、2、3），再次点击取消"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-stone-600 hover:bg-stone-200/60 aria-pressed:bg-[#E8EFFF] aria-pressed:text-[#0131CD] cursor-pointer"
        >
          <ListOrdered size={14} /><span>编号</span>
        </button>
        {/* 文字颜色 */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowColorPicker(!showColorPicker);
              setShowHighlightPicker(false);
              setShowLinkDialog(false);
            }}
            className="px-2 py-0.5 rounded flex items-center gap-1 font-medium transition-colors text-stone-600 hover:bg-stone-200/60 cursor-pointer"
            title="选中文本修改字体颜色"
          >
            <Palette size={12} className="text-[#0131CD]" />
            <span>文字颜色</span>
          </button>

          {showColorPicker && (
            <div
              className="absolute left-0 top-full mt-1.5 z-40 p-2.5 bg-white rounded-xl shadow-xl border border-stone-200 w-48 space-y-2 animate-in fade-in zoom-in-95 duration-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-[10px] text-stone-400 font-medium px-1">选择文字颜色：</div>
              <div className="grid grid-cols-3 gap-1">
                {PRESET_TEXT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => handleColorSelect(c.value)}
                    className="flex items-center gap-1 p-1 rounded hover:bg-stone-100 text-left text-[11px] cursor-pointer"
                    title={c.name}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                      style={{ backgroundColor: c.value }}
                    />
                    <span className="truncate">{c.name.slice(0, 2)}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => handleColorSelect('')}
                className="w-full text-center py-1 text-[11px] text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded border-t border-stone-100 cursor-pointer"
              >
                重置默认颜色
              </button>
            </div>
          )}
        </div>

        {/* 文字标注高亮 */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowHighlightPicker(!showHighlightPicker);
              setShowColorPicker(false);
            }}
            className="px-2 py-0.5 rounded flex items-center gap-1 font-medium transition-colors text-stone-600 hover:bg-stone-200/60 cursor-pointer"
            title="选中文本添加荧光笔标注"
          >
            <Highlighter size={12} className="text-[#0131CD]" />
            <span>文字标注</span>
          </button>

          {showHighlightPicker && (
            <div
              className="absolute left-0 top-full mt-1.5 z-40 p-2.5 bg-white rounded-xl shadow-xl border border-stone-200 w-52 space-y-2 animate-in fade-in zoom-in-95 duration-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-[10px] text-stone-400 font-medium px-1">荧光笔标注色彩：</div>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_HIGHLIGHT_COLORS.map((h) => (
                  <button
                    key={h.value}
                    type="button"
                    onClick={() => handleHighlightSelect(h.value)}
                    className="flex items-center gap-1.5 p-1.5 rounded hover:bg-stone-100 text-left text-[11px] cursor-pointer"
                    title={h.name}
                  >
                    <span
                      className="w-4 h-4 rounded-md border border-black/10 shrink-0"
                      style={{ backgroundColor: h.value }}
                    />
                    <span className="truncate font-medium">{h.name}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => handleHighlightSelect('')}
                className="w-full text-center py-1 text-[11px] text-stone-500 hover:text-[#080F35] hover:bg-stone-100 rounded border-t border-stone-100 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Eraser size={11} /> 擦除高亮标注
              </button>
            </div>
          )}
        </div>

        {/* 粗体与下划线 */}
        <button
          type="button"
          onClick={handleBold}
          className={`p-1 rounded cursor-pointer ${
            editor.isActive('bold')
              ? 'bg-stone-200 text-[#0131CD] font-bold'
              : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
          }`}
          title="加粗 (Ctrl+B)"
        >
          <Bold size={12} />
        </button>

        <button
          type="button"
          onClick={handleUnderline}
          className={`p-1 rounded cursor-pointer ${
            editor.isActive('underline')
              ? 'bg-stone-200 text-[#0131CD]'
              : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
          }`}
          title="下划线 (Ctrl+U)"
        >
          <UnderlineIcon size={12} />
        </button>

        {/* 插入外部超链接 */}
        <div className="relative">
          <button
            type="button"
            onClick={handleOpenLinkDialog}
            className="px-1.5 py-0.5 rounded flex items-center gap-1 font-medium transition-colors text-stone-600 hover:text-[#0131CD] hover:bg-stone-200/60 cursor-pointer"
            title="划选文字插入外部超链接"
          >
            <Link2 size={12} className="text-[#0131CD]" />
            <span>插入链接</span>
          </button>

          {showLinkDialog && (
            <div
              className="absolute left-0 top-full mt-1.5 z-40 p-3 bg-white rounded-xl shadow-xl border border-stone-200 w-64 space-y-2 animate-in fade-in zoom-in-95 duration-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-[11px] font-semibold text-slate-700 flex items-center gap-1">
                <Link2 size={12} className="text-[#0131CD]" />
                <span>插入外部超链接</span>
              </div>
              <div>
                <input
                  type="text"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  placeholder="链接显示文本（可选）..."
                  className="w-full text-xs px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0131CD] outline-none"
                />
              </div>
              <div>
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full text-xs px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#0131CD] outline-none font-mono text-[#0131CD]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleInsertLink();
                    }
                  }}
                />
              </div>
              <div className="flex items-center justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowLinkDialog(false)}
                  className="px-2 py-1 text-xs text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleInsertLink}
                  className="px-2.5 py-1 text-xs bg-[#0131CD] hover:bg-[#0131CD] text-white font-medium rounded-lg shadow-2xs cursor-pointer"
                >
                  确认插入
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="p-1 text-stone-400 hover:text-[#080F35] hover:bg-stone-200/60 rounded cursor-pointer"
          title="清除所选文字格式"
        >
          <Eraser size={12} />
        </button>

        <span className="text-[10px] text-stone-400 ml-auto hidden sm:inline">
          💡 划选文字直接变色或高亮标注
        </span>
      </div>

      {/* 原生所见即所得输入区：文字直接就地呈现排版与高亮，绝无代码，绝无多余预览框 */}
      <div className="py-2 px-2.5 rounded-xl border border-transparent hover:border-stone-200 focus-within:border-[#C9C5FF] focus-within:bg-[#E8EFFF]/10 transition-all bg-transparent">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
};

interface CardBlockEditorProps {
  card?: GenericCardEntity;
  entry?: any; // 兼容原有日记调用
  onUpdateCard?: (updated: Partial<GenericCardEntity>) => void;
  onUpdateEntry?: (updated: any) => void;
  isEditingInitially?: boolean;
  isExpanded?: boolean;
  onFinishEdit?: () => void;
  hideTitle?: boolean; // 隐藏内部主标题设置（当外部已设置主标题时使用）
  readingLayoutMode?: 'vertical' | 'horizontal';
  onToggleReadingLayout?: () => void;
  onExportPdf?: () => void;
  onExportMarkdown?: () => void | Promise<void>;
}

export const CardBlockEditor: React.FC<CardBlockEditorProps> = ({
  card,
  entry,
  onUpdateCard,
  onUpdateEntry,
  isEditingInitially = false,
  onFinishEdit,
  hideTitle = false,
  readingLayoutMode,
  onToggleReadingLayout,
  onExportPdf,
  onExportMarkdown,
}) => {
  const { onNavigateToDoc } = useInternalDocLink();
  const currentCard = (card || entry) as GenericCardEntity;

  // 编辑态开关（按需初始化）
  const [isEditing, setIsEditing] = useState(isEditingInitially);
  const [showReadToc, setShowReadToc] = useState(false);
  const [activeBlockIdOnEnter, setActiveBlockIdOnEnter] = useState<string | null>(null);
  const [title, setTitle] = useState(currentCard?.title || '');
  const [blocks, setBlocks] = useState<CardBlock[]>(() => cardToBlocks(currentCard));
  const readTocItems = useMemo(
    () => blocks.filter((b) => b.type === 'heading' && b.content.trim() !== ''),
    [blocks]
  );

  // 编辑器主容器引用（用于失焦/外部点击自动退出编辑态）
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const isInitialMount = useRef(true);

  // 主标题字号等级 ('18' | '24' | '30'，默认 '24' 或读取已有设置)
  const [titleFontSize, setTitleFontSize] = useState<TitleFontSizeLevel>(() => {
    return currentCard?.titleFontSize || '24';
  });

  // 全局基准正文字号等级 (16 / 18 / 20 / 22，默认 16px)
  const [globalFontSize, setGlobalFontSize] = useState<FontSizeLevel>(() => {
    return currentCard?.globalFontSize || '16';
  });

  // 智能判定内容是否在视觉上实质为空（如数组为空、或者所有块均为无字空段落/空标签）
  const isContentVisuallyEmpty = useMemo(() => {
    if (!blocks || blocks.length === 0) return true;
    return blocks.every((b) => {
      if (b.type !== 'paragraph' && b.type !== 'heading') return false;
      const stripped = (b.content || '')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .trim();
      return stripped === '';
    });
  }, [blocks]);

  // 辅助获取主标题字号样式 (支持 18px、24px、30px)
  const getTitleClass = useCallback((sizeLevel?: TitleFontSizeLevel) => {
    const lvl = sizeLevel || titleFontSize || '24';
    if (lvl === '30') return 'text-[30px] font-bold tracking-tight leading-tight';
    if (lvl === '18') return 'text-[18px] font-bold leading-normal';
    return 'text-[24px] font-bold tracking-tight leading-snug';
  }, [titleFontSize]);

  // 辅助获取正文段落及所有除标题外的非标题组件字号样式 (默认 16px)
  const getParagraphClass = useCallback(
    (block?: CardBlock) => {
      const fs = block?.meta?.fontSize || globalFontSize || '16';
      return FONT_SIZE_CONFIG[fs]?.textClass || 'text-[16px] leading-[1.75] text-[#080F35]/86';
    },
    [globalFontSize]
  );

  // 辅助获取标题样式：H1 (30px) · H2 (24px) · H3 (18px)
  const getHeadingClass = useCallback((block: CardBlock) => {
    const level = block.meta?.level || 2;
    if (block.meta?.fontSize) {
      if (block.meta.fontSize === '22' || block.meta.fontSize === 'xl') return 'text-[30px] font-bold tracking-tight text-stone-900 leading-tight';
      if (block.meta.fontSize === '20' || block.meta.fontSize === 'lg') return 'text-[24px] font-bold tracking-tight text-stone-900 leading-snug';
      if (block.meta.fontSize === '18' || block.meta.fontSize === 'base') return 'text-[18px] font-bold text-stone-800 leading-normal';
      return FONT_SIZE_CONFIG[block.meta.fontSize]?.headingClass || 'text-[24px] font-bold text-stone-900 leading-snug';
    }
    // H1、H2、H3 标题分别对应 30px、24px、18px
    if (level === 1) return 'text-[30px] font-bold tracking-tight text-stone-900 leading-tight';
    if (level === 2) return 'text-[24px] font-bold tracking-tight text-stone-900 leading-snug';
    return 'text-[18px] font-bold text-stone-800 leading-normal';
  }, []);

  // 当前拖拽的块 ID、放置目标、以及仅通过左侧六点手柄激活拖拽的块 ID（防止拖动选取文字时误触发块拖拽）
  const [draggingBlockId, setDraggingBlockId] = useState<string | null>(null);
  const [dragOverBlockId, setDragOverBlockId] = useState<string | null>(null);
  const [dragHandleActiveId, setDragHandleActiveId] = useState<string | null>(null);

  // 全局松开鼠标时重置拖拽手柄激活态，确保文本划选永远不受干扰
  useEffect(() => {
    if (!dragHandleActiveId) return;
    const resetHandle = () => setDragHandleActiveId(null);
    window.addEventListener('mouseup', resetHandle);
    return () => window.removeEventListener('mouseup', resetHandle);
  }, [dragHandleActiveId]);

  // 插入组件选择菜单状态（包含插入目标位置索引：-1 表示在首部插入，0~N-1 表示在该块之后插入）
  const [insertMenuIndex, setInsertMenuIndex] = useState<number | null>(null);

  // 浮动插入菜单的拖拽位移状态 { x, y } (用户可拖拽自定义位置)
  const [menuOffset, setMenuOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingMenu, setIsDraggingMenu] = useState(false);
  const menuDragStartRef = useRef<{ startX: number; startY: number; initialOffsetX: number; initialOffsetY: number }>({
    startX: 0,
    startY: 0,
    initialOffsetX: 0,
    initialOffsetY: 0,
  });

  // 悬停在两块之间的分割指示线索状态
  const [hoverDividerIndex, setHoverDividerIndex] = useState<number | null>(null);

  // 拖动浮动菜单处理
  const handleMenuDragMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingMenu(true);
    menuDragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialOffsetX: menuOffset.x,
      initialOffsetY: menuOffset.y,
    };
  };

  useEffect(() => {
    if (!isDraggingMenu) return;

    const handleMouseMove = (e: MouseEvent) => {
      const deltaX = e.clientX - menuDragStartRef.current.startX;
      const deltaY = e.clientY - menuDragStartRef.current.startY;
      setMenuOffset({
        x: menuDragStartRef.current.initialOffsetX + deltaX,
        y: menuDragStartRef.current.initialOffsetY + deltaY,
      });
    };

    const handleMouseUp = () => {
      setIsDraggingMenu(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingMenu]);

  // 当从阅读态点击指定块进入编辑态时，精准平滑滚动定位到该块并激活，避免回到开头
  useEffect(() => {
    if (isEditing && activeBlockIdOnEnter) {
      // 延迟一帧等待编辑态 DOM 树渲染完成
      const timer = setTimeout(() => {
        const targetElement = editorContainerRef.current?.querySelector(`[data-block-id="${activeBlockIdOnEnter}"]`) as HTMLElement | null;
        if (targetElement) {
          targetElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          // 若内部包含输入框或可编辑节点，自动将焦点置入该块
          const focusable = targetElement.querySelector<HTMLElement>('input, textarea, [contenteditable="true"]');
          if (focusable) {
            focusable.focus();
          }
        }
        setActiveBlockIdOnEnter(null);
      }, 60);

      return () => clearTimeout(timer);
    }
  }, [isEditing, activeBlockIdOnEnter]);

  // 当切换插入目标位置时，如果未被用户手动拖动远离，则平滑跟随插入位置（清零微调偏移）
  const handleOpenInsertMenuAt = (targetIdx: number) => {
    setInsertMenuIndex((prev) => (prev === targetIdx ? null : targetIdx));
    // 菜单重新展开在对应块下方时重置居中微调，实现自然的就近跟随
    setMenuOffset({ x: 0, y: 0 });
  };

  // 隐藏的本地图片上传输入框
  const fileInputRef = useRef<HTMLInputElement>(null);
  const insertTargetIndexRef = useRef<number>(0);
  // 记录最近一次粘贴处理时间，防止多重事件/格式抖动导致的重复插入
  const lastCardPasteTimeRef = useRef<number>(0);

  // 固定使用单一大文档流模式
  const editorMode: 'unified' | 'blocks' = 'unified';

  // 当外部 card/entry 更新且未处于编辑态时同步状态
  useEffect(() => {
    if (!isEditing && currentCard) {
      setTitle(currentCard.title || '');
      setBlocks(cardToBlocks(currentCard));
      if (currentCard.globalFontSize) {
        setGlobalFontSize(currentCard.globalFontSize);
      }
      if (currentCard.titleFontSize) {
        setTitleFontSize(currentCard.titleFontSize);
      }
    }
  }, [currentCard, isEditing]);

  // 构造当前的保存 Payload
  const getSavePayload = useCallback(() => {
    const updatedContent = blocksToContent(blocks);
    const updatedAi = extractAiReflectionFromBlocks(blocks);
    const linkBlock = blocks.find((b) => b.type === 'link');
    const updatedSourceUrl = linkBlock ? linkBlock.content : currentCard?.sourceUrl;

    // 提取图片块同步回 attachments
    const imageBlocks = blocks.filter((b) => b.type === 'image' && b.content);
    const existingNonImageAtts = (currentCard?.attachments || []).filter(
      (a: any) => a.type !== 'image' && !imageBlocks.some((b) => b.id === a.id)
    );

    const newImageAttachments = imageBlocks.map((b, idx) => {
      const orig = (currentCard?.attachments || []).find((a: any) => a.id === b.id || a.name === b.meta?.fileName);
      return {
        id: b.id,
        name: b.meta?.fileName || b.meta?.caption || `图片附件-${idx + 1}.png`,
        size: orig?.size || 1024 * 50,
        type: 'image' as const,
        url: b.content,
        uploadedAt: orig?.uploadedAt || orig?.createdAt || new Date().toISOString(),
      };
    });

    const newAttachments = [...newImageAttachments, ...existingNonImageAtts];

    return {
      ...(hideTitle ? {} : { title, titleFontSize }),
      content: updatedContent,
      aiReflection: updatedAi,
      aiSummary: updatedAi,
      sourceUrl: updatedSourceUrl,
      attachments: newAttachments,
      blocks,
      globalFontSize,
    };
  }, [blocks, title, titleFontSize, globalFontSize, currentCard?.sourceUrl, currentCard?.attachments, hideTitle]);

  // 1. 随着编辑自动保存（实时防抖静默同步至数据源，并在组件卸载/切换前强制立即刷盘）
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (!isEditing) return;

    const timer = setTimeout(() => {
      const payload = getSavePayload();
      if (onUpdateCard) onUpdateCard(payload);
      if (onUpdateEntry) onUpdateEntry(payload);
    }, 400);

    return () => {
      clearTimeout(timer);
      // 卸载/切换卡片前强制立即刷盘，彻底杜绝防抖窗口期丢字
      const payload = getSavePayload();
      if (onUpdateCard) onUpdateCard(payload);
      if (onUpdateEntry) onUpdateEntry(payload);
    };
  }, [blocks, title, titleFontSize, globalFontSize, isEditing, getSavePayload, onUpdateCard, onUpdateEntry]);

  // 页面离开与刷新保护 (beforeunload)
  useEffect(() => {
    if (!isEditing) return;
    const handleBeforeUnload = () => {
      const payload = getSavePayload();
      if (onUpdateCard) onUpdateCard(payload);
      if (onUpdateEntry) onUpdateEntry(payload);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isEditing, getSavePayload, onUpdateCard, onUpdateEntry]);

  // 快捷键保存 (Ctrl+S / Cmd+S)
  useEffect(() => {
    if (!isEditing) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const payload = getSavePayload();
        if (onUpdateCard) onUpdateCard(payload);
        if (onUpdateEntry) onUpdateEntry(payload);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isEditing, getSavePayload, onUpdateCard, onUpdateEntry]);

  // 保存并退出编辑模式
  const handleSave = useCallback(() => {
    const payload = getSavePayload();
    if (onUpdateCard) onUpdateCard(payload);
    if (onUpdateEntry) onUpdateEntry(payload);
    setIsEditing(false);
    if (onFinishEdit) onFinishEdit();
  }, [getSavePayload, onUpdateCard, onUpdateEntry, onFinishEdit]);

  // 2. 点击编辑器外部区域自动退出编辑模式并保存
  useEffect(() => {
    if (!isEditing) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // 如果点击的是编辑器主容器内部，不退出
      if (editorContainerRef.current && editorContainerRef.current.contains(target)) {
        return;
      }

      // 如果点击的是弹窗、全屏遮罩、下拉选择器等内部组件，不触发外部退出
      if (
        target.closest('.tiptap-modal') ||
        target.closest('.color-picker-portal') ||
        target.closest('.color-picker-dropdown') ||
        target.closest('.block-insert-menu') ||
        target.closest('[role="dialog"]') ||
        target.closest('.modal-backdrop') ||
        target.closest('.fixed.z-50')
      ) {
        return;
      }

      // 判定为点击编辑器外部：立即退出编辑模式并保存最新内容
      handleSave();
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isEditing, handleSave]);

  // 一键调整主标题字号 (18px / 24px / 30px)
  const handleSetTitleFontSize = (size: TitleFontSizeLevel) => {
    setTitleFontSize(size);
    const payload = { titleFontSize: size, blocks };
    if (onUpdateCard) onUpdateCard(payload);
    if (onUpdateEntry) onUpdateEntry(payload);
  };

  // 一键调整整篇卡片/研报的基准正文字号
  const handleSetGlobalFontSize = (size: FontSizeLevel) => {
    setGlobalFontSize(size);
    const payload = { globalFontSize: size, blocks };
    if (onUpdateCard) onUpdateCard(payload);
    if (onUpdateEntry) onUpdateEntry(payload);
  };

  // 更新单个块的内容或元数据
  const updateBlock = (id: string, updates: Partial<CardBlock>) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...updates, meta: { ...b.meta, ...updates.meta } } : b))
    );
  };

  // 删除单个块
  const deleteBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  // 块上移 / 下移
  const moveBlock = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= blocks.length) return;

    setBlocks((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy;
    });
  };

  // 插入新块
  const insertBlockAt = (index: number, type: CardBlockType, initialContent = '', initialMeta: any = {}) => {
    const newBlock: CardBlock = {
      id: `block-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      content: initialContent,
      meta: initialMeta,
    };

    setBlocks((prev) => {
      const copy = [...prev];
      copy.splice(index + 1, 0, newBlock);
      return copy;
    });

    setInsertMenuIndex(null);
  };

  // 复制/克隆组件块
  const duplicateBlock = (index: number) => {
    const blockToClone = blocks[index];
    if (!blockToClone) return;
    const newBlock: CardBlock = {
      ...blockToClone,
      id: `block-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setBlocks((prev) => {
      const copy = [...prev];
      copy.splice(index + 1, 0, newBlock);
      return copy;
    });
  };

  // 粘贴截图捕获图片块
  const handlePaste = (e: React.ClipboardEvent) => {
    if (!isEditing) return;

    // 核心保护：若处于大文档流模式(unified)，正文所有粘贴(图片/表格/公式/文本)统一由内部的 UnifiedDocEditor 在当前光标处精确处理并管理
    // 外部容器坚决不处理、不重复捕获，防止一次粘贴同时在编辑器与外部列表末尾生成双份重复图片！
    if (editorMode === 'unified') {
      return;
    }

    // 经典块模式下的防重防抖（400ms 内不重复处理相同的粘贴操作）
    const now = Date.now();
    if (now - lastCardPasteTimeRef.current < 400) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          lastCardPasteTimeRef.current = now;
          e.preventDefault();
          e.stopPropagation();
          void uploadNoteImageFile(file).then((imageUrl) => {
            if (imageUrl) {
              insertBlockAt(blocks.length - 1, 'image', imageUrl, {
                widthPercent: 100,
                align: 'center',
                fileName: `粘贴截图-${new Date().toLocaleTimeString()}.png`,
              });
            }
          });
          // 处理了第一项有效的图片文件后立即退出循环，避免剪贴板同时提供多种图片格式导致重复创建
          break;
        }
      }
    }
  };

  // 本地图片选择上传
  const triggerImageUpload = (targetIndex: number) => {
    insertTargetIndexRef.current = targetIndex;
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files[0]) {
      const file = files[0];
      const targetIdx = insertTargetIndexRef.current;
      void uploadNoteImageFile(file).then((imageUrl) => {
        if (imageUrl) {
          insertBlockAt(targetIdx, 'image', imageUrl, {
            widthPercent: 100,
            align: 'center',
            fileName: file.name,
            fileSize: `${Math.round(file.size / 1024)} KB`,
          });
        }
      });
      e.target.value = '';
    }
  };

  // 拖拽排序逻辑 (HTML5 Drag & Drop — 仅在按住左侧六点手柄时激活，防止划选文字时误触发块拖拽)
  const handleDragStart = (e: React.DragEvent, id: string) => {
    if (dragHandleActiveId !== id) {
      e.preventDefault();
      return;
    }
    setDraggingBlockId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    if (draggingBlockId !== id) {
      setDragOverBlockId(id);
    }
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggingBlockId || draggingBlockId === targetId) return;

    setBlocks((prev) => {
      const copy = [...prev];
      const fromIndex = copy.findIndex((b) => b.id === draggingBlockId);
      const toIndex = copy.findIndex((b) => b.id === targetId);
      if (fromIndex === -1 || toIndex === -1) return prev;

      const [removed] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, removed);
      return copy;
    });

    setDraggingBlockId(null);
    setDragOverBlockId(null);
  };

  // 渲染可拖动、就近跟随插入位置的组件挑选菜单
  const renderInsertMenu = (targetIndex: number) => {
    return (
      <div
        style={{
          transform: `translate(${menuOffset.x}px, ${menuOffset.y}px)`,
        }}
        onClick={(e) => e.stopPropagation()}
        className="block-insert-menu my-2 p-3 rounded-2xl bg-white border border-stone-200/90 shadow-2xl z-30 transition-shadow animate-in fade-in zoom-in-95"
      >
        {/* 顶部菜单手柄与位置提示行：支持鼠标按住拖动自由移动位置 */}
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-stone-100 select-none">
          <div
            onMouseDown={handleMenuDragMouseDown}
            className="flex items-center gap-1.5 text-xs font-bold text-stone-700 cursor-move hover:text-[#0131CD] transition-colors"
            title="按住鼠标拖动可自由改变插入菜单的位置"
          >
            <Move size={13} className="text-[#0131CD]" />
            <span>插入组件菜单</span>
            <span className="text-[10px] text-stone-400 font-normal">
              (插入到 {targetIndex === -1 ? '文档开头' : `第 ${targetIndex + 1} 个组件后`} · 按住此处可自由拖动)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {(menuOffset.x !== 0 || menuOffset.y !== 0) && (
              <button
                type="button"
                onClick={() => setMenuOffset({ x: 0, y: 0 })}
                className="text-[10px] text-stone-400 hover:text-stone-700 px-1.5 py-0.5 rounded hover:bg-stone-100 cursor-pointer"
                title="复位至跟随就近位置"
              >
                重置位置
              </button>
            )}
            <button
              type="button"
              onClick={() => setInsertMenuIndex(null)}
              className="p-1 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              title="关闭菜单"
            >
              <X size={13} />
            </button>
          </div>
        </div>

        {/* 9 款组件网格列表 */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => insertBlockAt(targetIndex, 'paragraph', '新段落文本...')}
            className="p-2 rounded-xl hover:bg-stone-50 border border-stone-100 flex items-center gap-1.5 text-xs text-stone-700 text-left transition-colors cursor-pointer"
          >
            <Type size={14} className="text-stone-500" />
            <span>正文段落</span>
          </button>

          <button
            type="button"
            onClick={() => insertBlockAt(targetIndex, 'heading', '二级标题')}
            className="p-2 rounded-xl hover:bg-stone-50 border border-stone-100 flex items-center gap-1.5 text-xs text-stone-700 text-left transition-colors cursor-pointer"
          >
            <Heading2 size={14} className="text-stone-500" />
            <span>小标题</span>
          </button>

          <button
            type="button"
            onClick={() =>
              insertBlockAt(
                targetIndex,
                'table',
                stringifyTableContent(createDefaultTableData(3, 3))
              )
            }
            className="p-2 rounded-xl hover:bg-[#E8EFFF] border border-[#C9C5FF]/70 bg-[#E8EFFF]/45 flex items-center gap-1.5 text-xs text-[#080F35] text-left transition-colors cursor-pointer"
          >
            <TableIcon size={14} className="text-[#0131CD]" />
            <span className="font-semibold">表格</span>
          </button>

          <button
            type="button"
            onClick={() =>
              insertBlockAt(targetIndex, 'ai-insight', 'AI 总结洞察与复盘要点...', {
                colorTheme: 'indigo',
              })
            }
            className="p-2 rounded-xl hover:bg-[#E8EFFF] border border-[#C9C5FF]/70 flex items-center gap-1.5 text-xs text-[#080F35] text-left transition-colors cursor-pointer"
          >
            <Sparkles size={14} className="text-[#0131CD]" />
            <span>摘要</span>
          </button>

          <button
            type="button"
            onClick={() => triggerImageUpload(targetIndex)}
            className="p-2 rounded-xl hover:bg-[#E8EFFF] border border-[#E8EFFF] flex items-center gap-1.5 text-xs text-[#080F35] text-left transition-colors cursor-pointer"
          >
            <ImageIcon size={14} className="text-[#0131CD]" />
            <span>插入图片</span>
          </button>

          <button
            type="button"
            onClick={() => insertBlockAt(targetIndex, 'code', 'print("Hello World")')}
            className="p-2 rounded-xl hover:bg-[#E8EFFF] border border-[#E8EFFF] flex items-center gap-1.5 text-xs text-[#080F35] text-left transition-colors cursor-pointer"
          >
            <Code2 size={14} className="text-[#080F35]" />
            <span>代码块</span>
          </button>

          <button
            type="button"
            onClick={() => insertBlockAt(targetIndex, 'quote', '重要引言或备忘...')}
            className="p-2 rounded-xl hover:bg-[#E8EFFF] border border-[#C9C5FF]/70 flex items-center gap-1.5 text-xs text-[#080F35] text-left transition-colors cursor-pointer"
          >
            <Quote size={14} className="text-[#0131CD]" />
            <span>引用块</span>
          </button>

          <button
            type="button"
            onClick={() => insertBlockAt(targetIndex, 'todo', '待完成事项...')}
            className="p-2 rounded-xl hover:bg-[#E8EFFF] border border-[#E8EFFF] flex items-center gap-1.5 text-xs text-[#080F35] text-left transition-colors cursor-pointer"
          >
            <CheckSquare size={14} className="text-[#0131CD]" />
            <span>待办事项</span>
          </button>

          <button
            type="button"
            onClick={() =>
              insertBlockAt(targetIndex, 'link', 'https://example.com', {
                title: '外部参考来源',
              })
            }
            className="p-2 rounded-xl hover:bg-[#E8EFFF] border border-[#C9C5FF] bg-[#E8EFFF]/40 flex items-center gap-1.5 text-xs text-[#0131CD] text-left transition-colors cursor-pointer"
          >
            <Globe size={14} className="text-[#0131CD]" />
            <span className="font-semibold">外部链接卡片</span>
          </button>

          <button
            type="button"
            onClick={() =>
              insertBlockAt(
                targetIndex,
                'math',
                '\\operatorname{Attention}(Q,K,V) = \\operatorname{softmax}\\left(\\frac{QK^T}{\\sqrt{d}}\\right)V',
                {
                  latex: '\\operatorname{Attention}(Q,K,V) = \\operatorname{softmax}\\left(\\frac{QK^T}{\\sqrt{d}}\\right)V',
                }
              )
            }
            className="p-2 rounded-xl hover:bg-[#E8EFFF] border border-[#C9C5FF] bg-[#E8EFFF]/40 flex items-center gap-1.5 text-xs text-[#0131CD] text-left transition-colors cursor-pointer"
          >
            <Sigma size={14} className="text-[#0131CD]" />
            <span className="font-semibold">数学公式</span>
          </button>
        </div>
      </div>
    );
  };

  // =========================================================================
  // 1. 阅读态渲染 (Read Mode: 轻量极速高质感卡片 · 点击即进入原地编辑)
  // =========================================================================
  if (!isEditing) {
    return (
      <div
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a, button, input, select, textarea, [data-cross-ref-id]')) return;
          setIsEditing(true);
        }}
        onWheel={(e) => e.stopPropagation()}
        className="space-y-3 cursor-pointer group/card select-text overscroll-contain flex-1 min-h-[360px] w-full flex flex-col"
        title="点击卡片任意文字或空白即可就地编辑"
      >
        {/* 顶部标题与全局字号调节器：当 hideTitle 时由外层统一 Aa 入口管理，避免浮动打扰 */}
        {!hideTitle && (
          <div className="journal-read-toolbar flex items-center justify-between pb-1 border-b border-stone-100">
            <h3 className={`${getTitleClass()} text-stone-900 group-hover/card:text-[#0131CD] transition-colors flex items-center gap-2`}>
              <span>{title}</span>
            </h3>

            <div className="flex items-center gap-2">
              {/* 全局正文字号快捷调节 */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-0.5 bg-stone-100/90 rounded-lg p-0.5 text-xs shadow-2xs"
              >
                <span className="text-[11px] text-stone-400 px-1 font-mono flex items-center gap-0.5" title="调整正文字号">
                  <Type size={11} />
                </span>
                {AVAILABLE_FONT_SIZES.map((size) => {
                  const isCurrentSize =
                    globalFontSize === size ||
                    (size === '18' && (!globalFontSize || globalFontSize === 'sm' || globalFontSize === 'base'));
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handleSetGlobalFontSize(size)}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                        isCurrentSize
                          ? 'bg-white text-[#0131CD] shadow-2xs font-bold'
                          : 'text-stone-500 hover:text-stone-800'
                      }`}
                      title={`整篇正文字号：${FONT_SIZE_CONFIG[size]?.label || size}`}
                    >
                      {FONT_SIZE_CONFIG[size]?.shortLabel || size}
                    </button>
                  );
                })}
              </div>

              <span className="opacity-0 group-hover/card:opacity-100 text-[11px] font-medium text-[#0131CD] bg-[#E8EFFF] border border-[#C9C5FF]/60 px-2 py-0.5 rounded-full flex items-center gap-1 transition-opacity">
                <Edit2 size={11} />
                <span>点击就地编辑</span>
              </span>
            </div>
          </div>
        )}

        {/* 块列表只读渲染：当实质无内容或空段落时，呈现高级轻盈空白指引面板 */}
        {isContentVisuallyEmpty ? (
          <div
            onClick={(e) => {
              e.stopPropagation();
              if (blocks.length === 0) {
                const emptyId = `block-${Date.now()}`;
                setBlocks([{ id: emptyId, type: 'paragraph', content: '' }]);
                setActiveBlockIdOnEnter(emptyId);
              } else {
                setActiveBlockIdOnEnter(blocks[0].id);
              }
              setIsEditing(true);
            }}
            className="flex-1 min-h-[300px] flex flex-col items-center justify-center py-16 px-6 rounded-2xl border border-dashed border-slate-200/90 hover:border-[#0131CD]/50 bg-gradient-to-b from-slate-50/50 via-white to-slate-50/30 hover:bg-[#E8EFFF]/20 transition-all duration-200 cursor-pointer text-center group/empty select-none my-2"
            title="点击开始输入正文文字"
          >
            <div className="w-11 h-11 rounded-xl bg-slate-100/90 group-hover/empty:bg-[#E8EFFF] text-slate-400 group-hover/empty:text-[#0131CD] group-hover/empty:scale-105 flex items-center justify-center mb-3.5 transition-all shadow-2xs border border-transparent group-hover/empty:border-[#C9C5FF]/60">
              <Edit2 size={19} strokeWidth={2} />
            </div>
            <p className="notebook-empty-prompt-primary text-[15px] font-semibold text-[#080F35]/86 group-hover/empty:text-[#0131CD] transition-colors">
              从这里开始记录、编辑和组织笔记内容…
            </p>
            <p className="notebook-empty-prompt-secondary text-[13px] text-[#080F35]/45 font-normal mt-1.5 max-w-sm">
              点击开始输入正文文字，或通过快捷方式插入清单、表格与图片
            </p>
          </div>
        ) : (
          <div
            className="space-y-3 flex-1 min-h-[220px]"
            onClick={(e) => {
              const target = (e.target as HTMLElement).closest('.doc-cross-ref, [data-cross-ref-id]');
              if (target) {
                const refId = target.getAttribute('data-cross-ref-id');
                if (refId) {
                  e.preventDefault();
                  e.stopPropagation();
                  navigateToCrossReferenceTarget(refId);
                }
              }
            }}
          >
          {(() => {
            let imgCount = 0;
            let tblCount = 0;
            let mathCount = 0;

            return blocks.map((block) => {
              let currentNumberLabel = '';
              let currentNumberIndex = 0;
              if (block.type === 'image') {
                imgCount++;
                currentNumberIndex = imgCount;
                currentNumberLabel = `图 ${imgCount}`;
              } else if (block.type === 'table') {
                tblCount++;
                currentNumberIndex = tblCount;
                currentNumberLabel = `表 ${tblCount}`;
              } else if (block.type === 'math') {
                mathCount++;
                currentNumberIndex = mathCount;
                currentNumberLabel = `式 ${mathCount}`;
              }

              const handleBlockClick = (e: React.MouseEvent) => {
                // 优先拦截内部文档引用链接，直接跳转到目标文档
                const linkEl = (e.target as HTMLElement).closest('a, .doc-smart-link') as HTMLAnchorElement | null;
                if (linkEl) {
                  const href = linkEl.getAttribute('href') || '';
                  if (href.startsWith(INTERNAL_DOC_LINK_PREFIX)) {
                    e.preventDefault();
                    e.stopPropagation();
                    const targetId = href.slice(INTERNAL_DOC_LINK_PREFIX.length);
                    if (targetId) onNavigateToDoc?.(targetId);
                    return;
                  }
                }
                e.stopPropagation();
                setActiveBlockIdOnEnter(block.id);
                setIsEditing(true);
              };

            // 段落文本
            if (block.type === 'paragraph') {
              const customStyle: React.CSSProperties = {};
              if (block.meta?.textColor) customStyle.color = block.meta.textColor;
              if (block.meta?.highlightBg) customStyle.backgroundColor = block.meta.highlightBg;

              const contentHtml = renderRichContentHtml(block.content);

              return (
                <div
                  key={block.id}
                  data-read-block-id={block.id}
                  onClick={handleBlockClick}
                  style={customStyle}
                  className={`journal-rich-text ${getParagraphClass(block)} ${
                    block.meta?.highlightBg ? 'p-2.5 rounded-xl' : ''
                  } text-stone-700 font-serif leading-relaxed hover:bg-stone-50/70 rounded-lg p-1 -m-1 transition-colors min-h-[1.5em]`}
                  dangerouslySetInnerHTML={{ __html: contentHtml || '<br class="ProseMirror-trailingBreak">' }}
                />
              );
            }

            // 标题
            if (block.type === 'heading') {
              const customStyle: React.CSSProperties = {};
              if (block.meta?.textColor) customStyle.color = block.meta.textColor;
              return (
                <div key={block.id} data-read-block-id={block.id} onClick={handleBlockClick} className="pt-2 hover:bg-stone-50/70 rounded-lg p-1 -m-1 transition-colors">
                  <h4
                    style={customStyle}
                    className={`${getHeadingClass(block)} text-stone-900 tracking-tight`}
                    dangerouslySetInnerHTML={{ __html: renderRichContentHtml(block.content) }}
                  />
                </div>
              );
            }

            // AI 提炼核心
            if (block.type === 'ai-insight') {
              const theme = block.meta?.colorTheme || 'emerald';
              const themeStyles = {
                emerald: 'bg-[#E8EFFF] border-[#080F35]/25/90 text-[#080F35]',
                sky: 'bg-[#E8EFFF]/80 border-[#C9C5FF]/90 text-[#080F35]',
                indigo: 'bg-[#E8EFFF]/80 border-[#C9C5FF]/90 text-[#080F35]',
                amber: 'bg-[#C9C5FF]/80 border-[#C9C5FF]/90 text-[#080F35]',
                purple: 'bg-[#C9C5FF]/80 border-[#C9C5FF]/90 text-[#080F35]',
              }[theme];

              return (
                <div
                  key={block.id}
                  data-read-block-id={block.id}
                  onClick={handleBlockClick}
                  className={`p-3.5 rounded-2xl border font-serif leading-relaxed hover:brightness-95 transition-all ${themeStyles}`}
                >
                  <span className="font-semibold flex items-center gap-1.5 mb-1.5 text-xs text-[#0131CD]">
                    <Sparkles size={13} className="text-[#0131CD]" />
                    {block.meta?.title || '摘要：'}
                  </span>
                  <p className={`whitespace-pre-line ${getParagraphClass(block)}`}>{block.content}</p>
                </div>
              );
            }

            // 图片/附件块（只读展示态：零外边框、零灰底、自然透明呈现）
            if (block.type === 'image') {
              const alignClass = {
                left: 'mr-auto ml-0 text-left',
                center: 'mx-auto text-center',
                right: 'ml-auto mr-0 text-right',
              }[block.meta?.align as 'left' | 'center' | 'right'] || 'mx-auto text-center';

              const widthStyle = block.meta?.width
                ? String(block.meta.width)
                : {
                    100: '100%',
                    75: '75%',
                    50: '50%',
                  }[block.meta?.widthPercent || 100] || '100%';

              const heightStyle = block.meta?.height && block.meta.height !== 'auto'
                ? String(block.meta.height)
                : 'auto';

              return (
                <div
                  key={block.id}
                  data-read-block-id={block.id}
                  data-block-ref-id={block.id}
                  onClick={handleBlockClick}
                  className={`my-2 space-y-1 hover:opacity-95 transition-opacity ${alignClass}`}
                >
                  <div className="inline-block relative bg-transparent leading-none">
                    <img
                      src={block.content}
                      alt={block.meta?.caption || '图片'}
                      loading="lazy"
                      decoding="async"
                      style={{
                        width: widthStyle,
                        height: heightStyle,
                        maxWidth: '100%',
                        display: 'inline-block',
                      }}
                      className="rounded-lg object-contain bg-transparent block"
                    />
                  </div>
                  {block.meta?.caption && block.meta.caption.trim() && (
                    <div className="mt-1 text-center text-[15px] text-stone-700 font-serif select-text">
                      <span className="px-1.5 py-0.5 rounded bg-[#E8EFFF] text-[#0131CD] font-bold text-xs font-sans mr-2">
                        {currentNumberLabel}
                      </span>
                      <span className="font-medium text-stone-700">
                        {block.meta.caption.trim()}
                      </span>
                    </div>
                  )}
                </div>
              );
            }

            // 代码块（若为 Mermaid 流程图则直接渲染可视化图表；否则保留暗色代码块与悬停复制）
            if (block.type === 'code') {
              if (isMermaidCode(block.content, block.meta?.language)) {
                return (
                  <div
                    key={block.id}
                    data-read-block-id={block.id}
                    onClick={handleBlockClick}
                    className="cursor-pointer"
                  >
                    <MermaidDiagram code={block.content} />
                  </div>
                );
              }
              return (
                <div
                  key={block.id}
                  data-read-block-id={block.id}
                  onClick={handleBlockClick}
                  className="group/code relative my-3 px-4 py-3 rounded-xl bg-slate-900 !text-slate-100 font-mono text-sm overflow-x-auto hover:ring-2 hover:ring-[#0131CD]/50 transition-all shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigator.clipboard?.writeText(block.content || '');
                    }}
                    className="absolute right-2.5 top-2.5 opacity-0 group-hover/code:opacity-100 px-2 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-sans flex items-center gap-1 border border-slate-700/80 transition-all cursor-pointer"
                    title="复制代码"
                  >
                    <Copy size={11} />
                    <span>复制</span>
                  </button>
                  <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-relaxed !text-slate-100 m-0">
                    {block.content}
                  </pre>
                </div>
              );
            }

            // 引用块
            if (block.type === 'quote') {
              return (
                <blockquote
                  key={block.id}
                  data-read-block-id={block.id}
                  onClick={handleBlockClick}
                  className={`pl-3 border-l-2 border-[#0131CD] italic text-stone-600 my-1 font-serif hover:bg-stone-50/70 p-1 rounded transition-colors ${getParagraphClass(block)}`}
                  dangerouslySetInnerHTML={{ __html: renderRichContentHtml(block.content) }}
                />
              );
            }

            // 待办清单
            if (block.type === 'todo') {
              return (
                <div key={block.id} data-read-block-id={block.id} onClick={handleBlockClick} className={`flex items-center gap-2 text-stone-700 hover:bg-stone-50/70 p-1 rounded transition-colors ${getParagraphClass(block)}`}>
                  <input
                    type="checkbox"
                    checked={block.meta?.checked || false}
                    readOnly
                    className="w-4 h-4 rounded text-[#0131CD]"
                  />
                  <span className={block.meta?.checked ? 'line-through text-stone-400' : ''}>
                    {block.content}
                  </span>
                </div>
              );
            }

            // 外部链接书签卡片 (Web Bookmark Block)
            if (block.type === 'link') {
              const rawUrl = block.meta?.url || block.content || '';
              const finalUrl = rawUrl.startsWith('http') ? rawUrl : rawUrl ? `https://${rawUrl}` : '#';
              const title = block.meta?.title || rawUrl || '外部参考链接';
              let displayDomain = '';
              try {
                if (finalUrl.startsWith('http')) {
                  displayDomain = new URL(finalUrl).hostname;
                }
              } catch (_) {}

              return (
                <div key={block.id} data-read-block-id={block.id} className="my-2" onClick={handleBlockClick}>
                  <a
                    href={finalUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100/90 border border-slate-200/90 transition-all group shadow-2xs hover:border-[#C9C5FF]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#E8EFFF] border border-[#C9C5FF] text-[#0131CD] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Globe size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-800 truncate group-hover:text-[#0131CD] transition-colors">
                          {title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate font-mono mt-0.5">
                          {displayDomain || rawUrl}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-[#0131CD] shrink-0 font-medium px-2.5 py-1 rounded-lg bg-white border border-slate-200/80 group-hover:bg-[#E8EFFF] group-hover:border-[#C9C5FF] transition-colors shadow-2xs">
                      <span>访问原文</span>
                      <ExternalLink size={12} />
                    </div>
                  </a>
                </div>
              );
            }

            // 数据表格
            if (block.type === 'table') {
              const tableAlignClass =
                block.meta?.align === 'left'
                  ? 'justify-start'
                  : block.meta?.align === 'right'
                  ? 'justify-end'
                  : 'justify-center';
              const tableWidthStyle = block.meta?.width ? String(block.meta.width) : '100%';
              const tableScale = block.meta?.scale;

              return (
                <div
                  key={block.id}
                  data-read-block-id={block.id}
                  data-block-ref-id={block.id}
                  onClick={handleBlockClick}
                  className={`w-full flex ${tableAlignClass}`}
                >
                  <div
                    style={{
                      width: tableWidthStyle,
                      maxWidth: '100%',
                      zoom: tableScale && tableScale !== 1 ? tableScale : undefined,
                    }}
                  >
                    <TableBlockComponent
                      content={block.content}
                      isEditing={false}
                      numberLabel={currentNumberLabel}
                      caption={block.meta?.caption || ''}
                      fontSizeClass={getParagraphClass(block)}
                      onUpdateContent={(newContent) => updateBlock(block.id, { content: newContent })}
                    />
                  </div>
                </div>
              );
            }

            // 数学公式块 (LaTeX / KaTeX)
            if (block.type === 'math') {
              const latex = block.meta?.latex || block.content || '';
              let mathHtml = '';
              try {
                mathHtml = katex.renderToString(latex || 'g = 1 + 2 + 3 + 4 = 10', {
                  displayMode: true,
                  throwOnError: false,
                });
              } catch (e: any) {
                mathHtml = `<span class="text-[#080F35] font-mono text-xs">公式解析错误: ${latex}</span>`;
              }

              return (
                <div
                  key={block.id}
                  data-read-block-id={block.id}
                  data-block-ref-id={block.id}
                  onClick={handleBlockClick}
                  className="my-3 py-3 px-4 rounded-xl bg-stone-50/70 hover:bg-stone-100/80 border border-stone-200/60 hover:border-[#C9C5FF] transition-all select-text cursor-pointer group/math-read relative"
                  title="点击编辑公式"
                >
                  <div className="relative flex items-center justify-center">
                    <div
                      className="inline-block text-stone-900 leading-normal overflow-x-auto max-w-[85%]"
                      dangerouslySetInnerHTML={{ __html: mathHtml }}
                    />
                    <span className="absolute right-1 text-stone-400 font-serif text-sm font-semibold select-none">
                      ({currentNumberIndex})
                    </span>
                  </div>
                  <div className="mt-1.5 text-center text-[15px] text-stone-700 font-serif select-text">
                    <span className="px-1.5 py-0.5 rounded bg-[#E8EFFF] text-[#0131CD] font-bold text-xs font-sans mr-2">
                      {currentNumberLabel}
                    </span>
                    <span className="font-medium text-stone-700">
                      {block.meta?.caption || '数学公式'}
                    </span>
                  </div>
                  <div className="absolute top-2 right-2 opacity-0 group-hover/math-read:opacity-100 transition-opacity bg-white/90 border border-stone-200 rounded-md px-2 py-0.5 text-[10px] text-stone-500 font-medium shadow-2xs flex items-center gap-1">
                    <Sigma size={11} className="text-[#0131CD]" />
                    <span>LaTeX 公式</span>
                  </div>
                </div>
              );
            }

            return null;
          });
        })()}
        </div>
      )}

      {/* 退出编辑模式（阅读态）右侧悬浮工具栏：显示 文档目录 / 切换阅读模式 / 导出 三个按钮 */}
      <aside
        aria-label="阅读快捷工具胶囊"
        onClick={(e) => e.stopPropagation()}
        className="fixed right-4 sm:right-5 top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-2 rounded-full border border-[#C9C5FF] bg-white/95 p-1.5 shadow-[0_8px_28px_rgba(8,15,53,0.14)] backdrop-blur-md select-none"
      >
        <button
          type="button"
          onClick={() => setShowReadToc((prev) => !prev)}
          title="显示/隐藏文档目录"
          aria-label="显示或隐藏文档目录"
          className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-all cursor-pointer ${
            showReadToc
              ? 'border-[#0131CD] bg-[#E8EFFF] text-[#0131CD]'
              : 'border-[#E8EFFF] bg-white text-[#080F35]/75 hover:border-[#C9C5FF] hover:bg-[#E8EFFF] hover:text-[#0131CD]'
          }`}
        >
          <ListTree size={16} />
          {readTocItems.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B9FC01] px-1 text-[9.5px] font-bold text-[#080F35] border border-[#080F35]/20">
              {readTocItems.length}
            </span>
          )}
        </button>

        <DocDockExtraButtons
          readingLayoutMode={readingLayoutMode}
          onToggleReadingLayout={onToggleReadingLayout}
          onExportPdf={onExportPdf}
          onExportMarkdown={onExportMarkdown}
        />
      </aside>

      {/* 阅读态文档目录浮窗 */}
      {showReadToc && (
        <aside
          aria-label="文档目录"
          onClick={(e) => e.stopPropagation()}
          className="fixed right-[68px] sm:right-[74px] top-24 z-40 w-64 max-h-[calc(100vh-140px)] flex flex-col rounded-2xl border border-[#C9C5FF] bg-white/95 backdrop-blur-md shadow-xl overflow-hidden animate-in fade-in slide-in-from-right-2 duration-150"
        >
          <div className="flex items-center justify-between border-b border-[#E8EFFF] px-3.5 py-2.5">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#080F35]">
              <ListTree size={13} className="text-[#0131CD]" />
              <span>文档目录</span>
              <span className="text-[11px] font-normal text-[#080F35]/50">({readTocItems.length})</span>
            </span>
            <button
              type="button"
              onClick={() => setShowReadToc(false)}
              className="rounded-md p-1 text-[#080F35]/45 hover:bg-[#E8EFFF] hover:text-[#080F35] cursor-pointer"
              aria-label="关闭文档目录"
            >
              <X size={13} />
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto p-2 space-y-1">
            {readTocItems.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#080F35]/45">暂无标题目录</p>
            ) : (
              readTocItems.map((headingBlock) => {
                const lvl = headingBlock.meta?.level ?? 2;
                return (
                  <button
                    key={headingBlock.id}
                    type="button"
                    onClick={() => {
                      const el = document.querySelector(`[data-read-block-id="${headingBlock.id}"]`);
                      if (el && typeof el.scrollIntoView === 'function') {
                        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }
                      setShowReadToc(false);
                    }}
                    style={{ paddingLeft: `${8 + (lvl - 1) * 10}px` }}
                    className="flex w-full items-center gap-2 rounded-lg py-1.5 pr-2.5 text-left text-xs text-[#080F35]/80 hover:bg-[#E8EFFF] hover:text-[#0131CD] transition-colors cursor-pointer"
                  >
                    <span className="shrink-0 font-mono text-[10px] text-[#080F35]/40">H{lvl}</span>
                    <span className="truncate">{headingBlock.content}</span>
                  </button>
                );
              })
            )}
          </nav>
        </aside>
      )}
    </div>
  );
}

  // =========================================================================
  // 2. 原地编辑态渲染 (Edit Mode: 块拖拽 · 实时WYSIWYG · 浮动工具栏)
  // =========================================================================
  return (
    <div
      ref={editorContainerRef}
      onPaste={handlePaste}
      onWheel={(e) => e.stopPropagation()}
      className="relative space-y-3 p-3 -m-1 rounded-2xl bg-white border-2 border-[#0131CD]/75 shadow-[0_12px_32px_rgba(8,15,53,0.12)] transition-all animate-in fade-in overscroll-contain"
    >
      {/* 隐藏的图片上传文件控件 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* 右上角轻量退出编辑按钮（不占用整行高度） */}
      <button
        type="button"
        onClick={handleSave}
        className="absolute right-2.5 top-2.5 z-20 p-1.5 rounded-lg text-[#080F35]/50 hover:text-[#0131CD] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
        title="退出编辑模式"
        aria-label="退出编辑模式"
      >
        <X size={16} />
      </button>

      {/* 标题原生就地编辑（支持自由调整大小：18px / 24px / 30px，当 hideTitle 时隐藏） */}
      {!hideTitle && (
        <div className="group/title relative space-y-1 bg-[#E8EFFF]/40 hover:bg-[#E8EFFF]/65 focus-within:bg-white p-2.5 rounded-xl border border-[#E8EFFF] focus-within:border-[#0131CD] transition-all">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-[11px] font-semibold text-[#080F35]/70 flex items-center gap-1">
              <Type size={11} className="text-[#0131CD]" />
              主标题字号:
            </span>
            <div className="flex items-center gap-0.5 bg-[#E8EFFF] rounded-lg p-0.5 text-xs shadow-2xs">
              {(['18', '24', '30'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleSetTitleFontSize(sz)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                    titleFontSize === sz
                      ? 'bg-white text-[#0131CD] shadow-2xs font-bold'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                  title={`主标题字号：${sz}px (${sz === '30' ? 'H1 (30px)' : sz === '24' ? 'H2 (24px)' : 'H3 (18px)'})`}
                >
                  {sz === '30' ? 'H1 (30px)' : sz === '24' ? 'H2 (24px)' : 'H3 (18px)'}
                </button>
              ))}
            </div>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="卡片标题..."
            className={`w-full ${getTitleClass()} text-stone-900 bg-transparent outline-hidden transition-all`}
          />
        </div>
      )}

      {/* 编辑主体区：根据 editorMode 渲染纯单一大文档流或经典块视图 */}
      {editorMode === 'unified' ? (
        <UnifiedDocEditor
          key={card.id ? `unified-${card.id}` : 'unified-doc'}
          initialHtml={blocksToUnifiedHtml(blocks)}
          fontSizeClass={FONT_SIZE_CONFIG[globalFontSize]?.textClass || 'text-[16px] leading-relaxed'}
          fontSizePx={(() => {
            const raw = String(globalFontSize || '16');
            if (/^\d+$/.test(raw)) return Math.min(36, Math.max(12, Number(raw)));
            if (raw === 'sm') return 14;
            if (raw === 'lg') return 20;
            if (raw === 'xl') return 22;
            return 16;
          })()}
          onChangeFontSizePx={(px) => handleSetGlobalFontSize(String(px) as any)}
          onUpdateHtml={(html) => {
            const parsed = unifiedHtmlToBlocks(html);
            if (parsed.blocks.length > 0) {
              setBlocks(parsed.blocks);
            }
          }}
          onExportPdf={onExportPdf}
          onExportMarkdown={onExportMarkdown}
        />
      ) : (
        <>
          {/* 块列表渲染 (带拖拽手柄与两块之间极速插入触发) */}
          <div className="space-y-1 relative">
        {/* 顶部首行插入触发线（当需要在首部第一块前插入组件时） */}
        <div
          onMouseEnter={() => setHoverDividerIndex(-1)}
          onMouseLeave={() => setHoverDividerIndex((prev) => (prev === -1 ? null : prev))}
          className="relative py-1 group/divider -mt-1 cursor-pointer"
        >
          <div
            className={`h-0.5 w-full rounded transition-all duration-150 flex items-center justify-center ${
              hoverDividerIndex === -1 || insertMenuIndex === -1
                ? 'bg-[#0131CD] shadow-xs'
                : 'bg-transparent group-hover/divider:bg-[#C9C5FF]/60'
            }`}
          >
            <button
              type="button"
              onClick={() => handleOpenInsertMenuAt(-1)}
              className={`px-2.5 py-0.5 rounded-full bg-white border border-[#C9C5FF] text-[#0131CD] shadow-md hover:bg-[#E8EFFF] hover:scale-105 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-all ${
                hoverDividerIndex === -1 || insertMenuIndex === -1
                  ? 'opacity-100 scale-100'
                  : 'opacity-0 scale-90 group-hover/divider:opacity-100 group-hover/divider:scale-100'
              }`}
            >
              <Plus size={12} className="text-[#0131CD]" />
              <span>在此处插入组件</span>
            </button>
          </div>

          {/* 首行快捷插入菜单（跟随在此处展开） */}
          {insertMenuIndex === -1 && renderInsertMenu(-1)}
        </div>

        {blocks.map((block, index) => {
          const isDragging = draggingBlockId === block.id;
          const isOver = dragOverBlockId === block.id;

          return (
            <React.Fragment key={block.id}>
              <div
                draggable={dragHandleActiveId === block.id}
                onDragStart={(e) => handleDragStart(e, block.id)}
                onDragOver={(e) => handleDragOver(e, block.id)}
                onDrop={(e) => handleDrop(e, block.id)}
                onDragEnd={() => {
                  setDraggingBlockId(null);
                  setDragOverBlockId(null);
                  setDragHandleActiveId(null);
                }}
                data-block-id={block.id}
                data-block-type={block.type}
                className={`group/block relative pl-7 pr-2 py-1 rounded-xl transition-all border ${
                  isDragging
                    ? 'opacity-30 border-dashed border-[#0131CD]'
                    : isOver
                    ? 'border-[#0131CD] bg-[#E8EFFF]/40'
                    : 'border-transparent hover:border-stone-200/70 hover:bg-stone-50/50'
                }`}
              >
              {/* 左侧悬浮六点手柄 (⠿) — 仅按住此手柄才激活块级拖拽，确保内部文字可自由拖动选取 */}
              <div className="absolute left-0 top-2 flex items-center gap-0.5 opacity-30 group-hover/block:opacity-100 transition-opacity">
                {/* 六点抓手 */}
                <div
                  onMouseDown={() => setDragHandleActiveId(block.id)}
                  onMouseUp={() => setDragHandleActiveId(null)}
                  className="cursor-grab active:cursor-grabbing p-0.5 text-stone-400 hover:text-[#0131CD] rounded select-none"
                  title="按住此六点手柄拖拽以重新排序此块"
                >
                  <GripVertical size={14} />
                </div>
              </div>

              {/* 块右上角微型操作栏（字号调整、上移、下移、删除） */}
              <div className="block-component-actions absolute right-1 top-1 flex items-center gap-1 opacity-0 group-hover/block:opacity-100 transition-opacity bg-white/95 backdrop-blur-md px-1.5 py-0.5 rounded-lg border border-stone-200 shadow-2xs z-10">
                {/* 标题层级 H1 (30px) / H2 (24px) / H3 (18px) 快速切换 */}
                {block.type === 'heading' && (
                  <div className="flex items-center gap-0.5 bg-stone-100 rounded p-0.5 mr-1 text-[10px]">
                    {([1, 2, 3] as const).map((lvl) => {
                      const lvlText = lvl === 1 ? 'H1 (30)' : lvl === 2 ? 'H2 (24)' : 'H3 (18)';
                      const lvlTitle = lvl === 1 ? 'H1 (30px)' : lvl === 2 ? 'H2 (24px)' : 'H3 (18px)';
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => updateBlock(block.id, { meta: { ...block.meta, level: lvl } })}
                          className={`px-1.5 py-0.2 rounded font-mono font-bold transition-colors cursor-pointer ${
                            (block.meta?.level || 2) === lvl
                              ? 'bg-white text-[#0131CD] shadow-2xs'
                              : 'text-stone-400 hover:text-stone-700'
                          }`}
                          title={`切换为 ${lvlTitle}`}
                        >
                          {lvlText}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 正文段落字号微调 */}
                {block.type === 'paragraph' && (
                  <div className="flex items-center gap-0.5 bg-stone-100 rounded p-0.5 mr-1 text-[10px]">
                    {AVAILABLE_FONT_SIZES.map((fs) => {
                      const isSelected =
                        (block.meta?.fontSize || globalFontSize) === fs ||
                        (fs === '18' && (!(block.meta?.fontSize || globalFontSize) || (block.meta?.fontSize || globalFontSize) === 'sm' || (block.meta?.fontSize || globalFontSize) === 'base'));
                      return (
                        <button
                          key={fs}
                          type="button"
                          onClick={() => updateBlock(block.id, { meta: { ...block.meta, fontSize: fs } })}
                          className={`px-1.5 py-0.2 rounded font-mono transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-white text-[#0131CD] font-bold shadow-2xs'
                              : 'text-stone-400 hover:text-stone-700'
                          }`}
                          title={`当前段落字号：${FONT_SIZE_CONFIG[fs]?.label || fs}`}
                        >
                          {FONT_SIZE_CONFIG[fs]?.shortLabel || fs}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 段落或代码块一键转换为智能表格组件 */}
                {(block.type === 'paragraph' || block.type === 'code') && (
                  <button
                    type="button"
                    onClick={() => {
                      // 将 HTML 段落标签还原为换行文本后再交由全格式表格解析器识别
                      const plainFromBlock = block.content
                        .replace(/<\/p>\s*<p[^>]*>/gi, '\n')
                        .replace(/<br\s*\/?>/gi, '\n')
                        .replace(/<[^>]+>/g, '');
                      const parsed = parseUniversalTable(
                        plainFromBlock,
                        /<table[\s>]/i.test(block.content) ? block.content : undefined
                      );
                      updateBlock(block.id, {
                        type: 'table',
                        content: stringifyTableContent(parsed.data),
                      });
                    }}
                    className="px-1.5 py-0.5 rounded bg-[#B9FC01] hover:bg-[#B9FC01] text-[#080F35] border border-[#C9C5FF]/80 text-[10px] font-medium flex items-center gap-0.5 transition-colors cursor-pointer mr-0.5"
                    title="将此段文本（Markdown / JSON / CSV / 空格对齐表）一键转换为结构化表格组件"
                  >
                    <TableIcon size={10} />
                    <span>转表格</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => moveBlock(index, 'up')}
                  disabled={index === 0}
                  className="p-0.5 text-stone-400 hover:text-stone-700 disabled:opacity-20 cursor-pointer"
                  title="上移"
                >
                  <ArrowUp size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(index, 'down')}
                  disabled={index === blocks.length - 1}
                  className="p-0.5 text-stone-400 hover:text-stone-700 disabled:opacity-20 cursor-pointer"
                  title="下移"
                >
                  <ArrowDown size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => duplicateBlock(index)}
                  className="p-0.5 text-stone-400 hover:text-stone-700 cursor-pointer"
                  title="复制此组件块"
                >
                  <Copy size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => deleteBlock(block.id)}
                  className="p-0.5 text-[#080F35] hover:text-[#080F35] cursor-pointer"
                  title="删除此块"
                >
                  <Trash2 size={11} />
                </button>
              </div>

              {/* 1. 文本段落就地编辑（真正的所见即所得：直接改色标注、零代码、零多余预览框） */}
              {block.type === 'paragraph' && (
                <InlineParagraphEditor
                  block={block}
                  getParagraphClass={getParagraphClass}
                  updateBlock={updateBlock}
                />
              )}

              {/* 2. 标题就地编辑 */}
              {block.type === 'heading' && (
                <input
                  type="text"
                  value={block.content}
                  onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                  placeholder="标题..."
                  style={{ color: block.meta?.textColor }}
                  className={`w-full ${getHeadingClass(block)} bg-transparent outline-hidden`}
                />
              )}

              {/* 3. 摘要块就地编辑 */}
              {block.type === 'ai-insight' && (
                <div className="p-3.5 rounded-lg bg-[#E8EFFF]/60 border border-[#C9C5FF]/90 leading-relaxed">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold flex items-center gap-1.5 text-xs text-[#0131CD]">
                      <Sparkles size={13} className="text-[var(--notebook-action,#0131CD)]" />
                      摘要
                    </span>
                    <div className="flex items-center gap-1">
                      {(['emerald', 'sky', 'indigo', 'amber', 'purple'] as const).map((clr) => (
                        <button
                          key={clr}
                          type="button"
                          data-color-theme={clr}
                          onClick={() => updateBlock(block.id, { meta: { colorTheme: clr } })}
                          className={`w-3.5 h-3.5 rounded-full border border-black/10 ${
                            clr === 'emerald'
                              ? 'bg-[#B9FC01]'
                              : clr === 'sky'
                              ? 'bg-[#0131CD]'
                              : clr === 'indigo'
                              ? 'bg-[#0131CD]'
                              : clr === 'amber'
                              ? 'bg-[#C9C5FF]'
                              : 'bg-[#0131CD]'
                          } hover:scale-125 transition-transform`}
                        />
                      ))}
                    </div>
                  </div>
                  <textarea
                    value={block.content}
                    rows={2}
                    onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                    placeholder="输入摘要内容..."
                    className={`w-full ${getParagraphClass(block)} text-[#080F35] bg-transparent resize-y outline-hidden`}
                  />
                </div>
              )}

              {/* 4. 图片自由操作 (支持自定义宽高度数值、比例锁定、对齐与去外框) */}
              {block.type === 'image' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 bg-stone-100/90 px-3 py-1.5 rounded-xl border border-stone-200/80">
                    <ImageIcon size={13} className="text-[#0131CD] shrink-0" />

                    {/* 宽数值编辑 */}
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] font-semibold text-stone-500">宽:</span>
                      <input
                        type="text"
                        defaultValue={block.meta?.width ? String(block.meta.width) : (block.meta?.widthPercent ? `${block.meta.widthPercent}%` : '100%')}
                        key={`w-${block.id}-${block.meta?.width || block.meta?.widthPercent || '100%'}`}
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (!val) {
                            updateBlock(block.id, { meta: { width: '100%', widthPercent: 100 } });
                            return;
                          }
                          const finalVal = /^\d+$/.test(val) ? `${val}px` : val;
                          updateBlock(block.id, { meta: { width: finalVal } });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        }}
                        className="w-16 px-1.5 py-0.5 text-xs text-center font-mono border border-stone-300 rounded bg-white focus:border-[#0131CD] outline-none"
                        title="输入宽度数值，如 600px、80%、100% 或纯数字"
                      />
                    </div>

                    {/* 高数值编辑 */}
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] font-semibold text-stone-500">高:</span>
                      <input
                        type="text"
                        defaultValue={block.meta?.height && block.meta.height !== 'auto' ? String(block.meta.height) : 'auto'}
                        key={`h-${block.id}-${block.meta?.height || 'auto'}`}
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (!val || val === 'auto') {
                            updateBlock(block.id, { meta: { height: 'auto' } });
                            return;
                          }
                          const finalVal = /^\d+$/.test(val) ? `${val}px` : val;
                          updateBlock(block.id, { meta: { height: finalVal } });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        }}
                        className="w-16 px-1.5 py-0.5 text-xs text-center font-mono border border-stone-300 rounded bg-white focus:border-[#0131CD] outline-none"
                        title="输入高度数值，如 400px、auto 或纯数字"
                      />
                    </div>

                    <span className="w-px h-3.5 bg-stone-300" />

                    {/* 快捷比例预设 */}
                    <div className="flex items-center gap-0.5">
                      {[100, 75, 50].map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, {
                              meta: {
                                widthPercent: size as any,
                                width: size === 100 ? '100%' : `${size}%`,
                                height: 'auto',
                              },
                            })
                          }
                          className={`px-1.5 py-0.5 rounded text-xs font-medium cursor-pointer ${
                            (block.meta?.width === `${size}%` || (!block.meta?.width && (block.meta?.widthPercent || 100) === size))
                              ? 'bg-stone-800 text-white font-bold'
                              : 'hover:bg-stone-200 text-stone-600'
                          }`}
                        >
                          {size}%
                        </button>
                      ))}
                    </div>

                    <span className="w-px h-3.5 bg-stone-300" />

                    {/* 对齐方式 */}
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => updateBlock(block.id, { meta: { align: 'left' } })}
                        className={`p-1 rounded cursor-pointer ${block.meta?.align === 'left' ? 'bg-[#E8EFFF] text-[#0131CD]' : 'text-stone-400 hover:text-stone-700'}`}
                        title="居左对齐"
                      >
                        <AlignLeft size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBlock(block.id, { meta: { align: 'center' } })}
                        className={`p-1 rounded cursor-pointer ${(!block.meta?.align || block.meta?.align === 'center') ? 'bg-[#E8EFFF] text-[#0131CD]' : 'text-stone-400 hover:text-stone-700'}`}
                        title="居中对齐"
                      >
                        <AlignCenter size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBlock(block.id, { meta: { align: 'right' } })}
                        className={`p-1 rounded cursor-pointer ${block.meta?.align === 'right' ? 'bg-[#E8EFFF] text-[#0131CD]' : 'text-stone-400 hover:text-stone-700'}`}
                        title="居右对齐"
                      >
                        <AlignRight size={12} />
                      </button>
                    </div>
                  </div>

                  {/* 零外框、零底色自然图片展示 */}
                  <div
                    className={`my-1 ${
                      {
                        left: 'mr-auto ml-0 text-left',
                        center: 'mx-auto text-center',
                        right: 'ml-auto mr-0 text-right',
                      }[block.meta?.align as 'left' | 'center' | 'right'] || 'mx-auto text-center'
                    }`}
                  >
                    <div className="inline-block relative bg-transparent leading-none">
                      <img
                        src={block.content}
                        alt={block.meta?.caption || '附件图'}
                        loading="lazy"
                        decoding="async"
                        style={{
                          width: block.meta?.width
                            ? String(block.meta.width)
                            : {
                                100: '100%',
                                75: '75%',
                                50: '50%',
                              }[block.meta?.widthPercent || 100] || '100%',
                          height: block.meta?.height && block.meta.height !== 'auto'
                            ? String(block.meta.height)
                            : 'auto',
                          maxWidth: '100%',
                          display: 'inline-block',
                        }}
                        className="rounded-lg object-contain bg-transparent block"
                      />
                    </div>
                  </div>

                  <input
                    type="text"
                    value={block.meta?.caption || ''}
                    onChange={(e) => updateBlock(block.id, { meta: { caption: e.target.value } })}
                    placeholder="为图片添加说明文字（可选）..."
                    className="w-full text-[16px] text-center text-stone-600 font-serif placeholder:text-stone-300 placeholder:italic bg-transparent outline-none hover:text-stone-700 focus:text-stone-800 transition-colors py-1"
                    style={{ fontSize: '16px', lineHeight: 1.6 }}
                  />
                </div>
              )}

              {/* 5. 代码块 */}
              {block.type === 'code' && (
                <div className="p-3 rounded-xl bg-slate-900 text-slate-100 font-mono">
                  <div className="flex justify-between items-center mb-1 text-xs text-slate-400">
                    <input
                      type="text"
                      value={block.meta?.language || 'python'}
                      onChange={(e) =>
                        updateBlock(block.id, { meta: { language: e.target.value } })
                      }
                      className="bg-transparent border-none text-slate-300 outline-hidden w-24"
                    />
                  </div>
                  <textarea
                    value={block.content}
                    rows={4}
                    onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                    className={`w-full bg-transparent text-[#080F35] font-mono ${getParagraphClass(block)} outline-hidden resize-y`}
                    placeholder="输入代码..."
                  />
                </div>
              )}

              {/* 6. 引用块 */}
              {block.type === 'quote' && (
                <div className="pl-3 border-l-2 border-[#0131CD]">
                  <textarea
                    value={block.content}
                    rows={2}
                    onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                    placeholder="输入引言..."
                    className={`w-full ${getParagraphClass(block)} italic text-stone-700 bg-transparent outline-hidden resize-y font-serif`}
                  />
                </div>
              )}

              {/* 7. 待办事项 */}
              {block.type === 'todo' && (
                <div className={`flex items-center gap-2 ${getParagraphClass(block)}`}>
                  <input
                    type="checkbox"
                    checked={block.meta?.checked || false}
                    onChange={(e) =>
                      updateBlock(block.id, { meta: { checked: e.target.checked } })
                    }
                    className="w-4 h-4 rounded text-[#0131CD]"
                  />
                  <input
                    type="text"
                    value={block.content}
                    onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                    placeholder="待办内容..."
                    className={`flex-1 ${getParagraphClass(block)} text-stone-700 bg-transparent outline-hidden`}
                  />
                </div>
              )}

              {/* 8. 外部链接卡片编辑 */}
              {block.type === 'link' && (
                <div className="p-3 rounded-xl bg-slate-50/90 border border-slate-200/90 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                    <span className="flex items-center gap-1.5 text-[#0131CD] font-semibold">
                      <Globe size={13} className="text-[#0131CD]" />
                      <span>外部链接卡片</span>
                    </span>
                    {block.content && (
                      <a
                        href={block.content.startsWith('http') ? block.content : `https://${block.content}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#0131CD] hover:text-[#0131CD] hover:underline flex items-center gap-1 text-[11px]"
                      >
                        <span>在新窗口测试打开</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <input
                        type="text"
                        value={block.meta?.title || ''}
                        onChange={(e) => updateBlock(block.id, { meta: { title: e.target.value } })}
                        placeholder="链接标题（可选，如：项目架构规范）"
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white focus:border-[#0131CD] outline-none"
                      />
                    </div>
                    <div>
                      <input
                        type="text"
                        value={block.content}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateBlock(block.id, { content: val, meta: { ...block.meta, url: val } });
                        }}
                        placeholder="链接地址（https://...）"
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white focus:border-[#0131CD] outline-none font-mono text-[#0131CD]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 9. 表格组件 */}
              {block.type === 'table' && (
                <TableBlockComponent
                  content={block.content}
                  isEditing={true}
                  fontSizeClass={getParagraphClass(block)}
                  onUpdateContent={(newContent) => updateBlock(block.id, { content: newContent })}
                  onDeleteBlock={() => deleteBlock(block.id)}
                  onDuplicateBlock={() => duplicateBlock(index)}
                />
              )}

              {/* 10. 数学公式组件 */}
              {block.type === 'math' && (
                <div className="p-3.5 rounded-xl bg-white border border-[#C9C5FF]/90 shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#0131CD] font-bold border-b border-stone-100 pb-2">
                    <div className="flex items-center gap-1.5">
                      <Sigma size={14} className="text-[#0131CD]" />
                      <span>LaTeX 数学公式</span>
                    </div>
                    <span className="text-[10px] text-stone-400 font-normal">支持行间 LaTeX / KaTeX 语法</span>
                  </div>
                  <textarea
                    value={block.meta?.latex || block.content || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateBlock(block.id, { content: val, meta: { ...block.meta, latex: val } });
                    }}
                    rows={2}
                    placeholder="输入 LaTeX 公式，例如：\operatorname{Attention}(Q,K,V) = \operatorname{softmax}\left(\frac{QK^T}{\sqrt{d}}\right)V"
                    className="w-full font-mono text-xs p-2.5 rounded-lg bg-stone-50 border border-stone-200 focus:bg-white focus:border-[#0131CD] outline-none leading-relaxed resize-y"
                  />
                  <div className="p-3 rounded-lg bg-stone-50/70 border border-stone-100 text-center overflow-x-auto">
                    <div
                      className="inline-block text-stone-900"
                      dangerouslySetInnerHTML={{
                        __html: katex.renderToString(block.meta?.latex || block.content || 'g = 1 + 2 + 3 + 4 = 10', {
                          displayMode: true,
                          throwOnError: false,
                        }),
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 两块之间的极速插入分界指示线 (鼠标悬停两块交界处即时出现 + 按钮，点击直接就近展开可拖动菜单) */}
            <div
              onMouseEnter={() => setHoverDividerIndex(index)}
              onMouseLeave={() => setHoverDividerIndex((prev) => (prev === index ? null : prev))}
              className="relative py-1.5 group/divider cursor-pointer -my-0.5"
            >
              <div
                className={`h-0.5 w-full rounded transition-all duration-150 flex items-center justify-center ${
                  hoverDividerIndex === index || insertMenuIndex === index
                    ? 'bg-[#0131CD] shadow-xs'
                    : 'bg-transparent group-hover/divider:bg-[#C9C5FF]/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleOpenInsertMenuAt(index)}
                  className={`px-2.5 py-0.5 rounded-full bg-white border border-[#C9C5FF] text-[#0131CD] shadow-md hover:bg-[#E8EFFF] hover:scale-105 text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-all ${
                    hoverDividerIndex === index || insertMenuIndex === index
                      ? 'opacity-100 scale-100'
                      : 'opacity-0 scale-90 group-hover/divider:opacity-100 group-hover/divider:scale-100'
                  }`}
                  title="在此两个块之间快速插入新组件"
                >
                  <Plus size={12} className="text-[#0131CD]" />
                  <span>在此处插入组件</span>
                </button>
              </div>

              {/* 随着插入位置就近展开的微型组件菜单 */}
              {insertMenuIndex === index && renderInsertMenu(index)}
            </div>
          </React.Fragment>
        );
      })}
    </div>

        {/* 底部快速追加组件按钮栏 */}
        <div className="pt-2 border-t border-dashed border-stone-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => handleOpenInsertMenuAt(blocks.length - 1)}
            className="px-3 py-1.5 rounded-xl bg-stone-100/80 hover:bg-[#E8EFFF] hover:text-[#0131CD] text-stone-600 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus size={13} />
            <span>+ 追加组件至末尾 (文字 / 表格 / 图片 / 代码)</span>
          </button>

          <span className="text-[10px] text-stone-400">支持拖入图片或截图粘贴 · 移动鼠标至两块之间可随时插入</span>
        </div>

        {/* 当文档为空时，展示空状态下的组件插入菜单 */}
        {insertMenuIndex !== null && blocks.length === 0 && renderInsertMenu(-1)}
      </>
    )}
  </div>
);
};
