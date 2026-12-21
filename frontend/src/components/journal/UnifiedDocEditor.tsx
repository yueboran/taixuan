/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 统一大文档流编辑器核心组件 (UnifiedDocEditor)
 * 特性：
 * 1. 纯单一大文档流：整篇笔记为一个连贯的 ProseMirror / TipTap 画布，段落间自由打字换行；
 * 2. 内部块化：表格、图片、AI 摘要等高级块直接作为 NodeView 嵌入正文中间；
 * 3. 光标处精准插入：光标在正文第几行，点击即可直接在该行插入表格、图片、摘要或链接；
 * 4. 集中式专业顶栏：字体、字号、加粗、高亮、对齐与组件插入一应俱全。
 */

import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { useEditor, EditorContent, NodeViewWrapper, NodeViewContent, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import CodeBlock from '@tiptap/extension-code-block';
import { Underline } from '@tiptap/extension-underline';
import { Highlight } from '@tiptap/extension-highlight';
import { Color } from '@tiptap/extension-color';
import { FontFamily, TextStyle } from '@tiptap/extension-text-style';
import { Link } from '@tiptap/extension-link';
import { Extension } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';

import {
  TableBlockNode,
  ImageBlockNode,
  AiInsightBlockNode,
  LinkCardBlockNode,
  MathBlockNode,
} from './docBlockNodes';
import {
  CrossReferenceMark,
  navigateToCrossReferenceTarget,
  syncCrossReferencesInDoc,
} from './crossReferenceExtension';
import {
  useInternalDocLink,
  INTERNAL_DOC_LINK_PREFIX,
  type DocLinkTargetItem,
} from './docLinkContext';
import { DocBlockRegistryContext, extractDocBlockItems, DocBlockItem } from './docBlockRegistry';
import { BODY_FONT_OPTIONS } from './paragraphFormatting';
import { DocDockExtraButtons } from '../common/DocDockExtraButtons';
import { MermaidDiagram, isMermaidCode } from '../common/MermaidDiagram';

/**
 * 编辑态支持 Mermaid 流程图实时渲染的自定义 CodeBlock NodeView
 */
const MermaidAwareCodeBlockView: React.FC<NodeViewProps> = ({ node }) => {
  const codeText = node.textContent || '';
  const lang = (node.attrs?.language as string | undefined) || '';
  const isMermaid = isMermaidCode(codeText, lang);
  const [editingCode, setEditingCode] = useState(false);

  if (!isMermaid) {
    return (
      <NodeViewWrapper as="div" className="my-3.5">
        <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-sm overflow-x-auto">
          <NodeViewContent as={'code' as 'div'} />
        </pre>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper as="div" className="my-3.5 space-y-2">
      <div contentEditable={false} className="relative">
        <MermaidDiagram code={codeText} className="!my-0" />
        <button
          type="button"
          onClick={() => setEditingCode((v) => !v)}
          className="absolute right-28 top-2 rounded-lg border border-[#C9C5FF]/80 bg-white px-2.5 py-1 text-[11px] font-medium text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
        >
          {editingCode ? '收起源码编辑' : '编辑源码'}
        </button>
      </div>
      <pre
        className={`p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-sm overflow-x-auto ${
          editingCode ? 'block' : 'hidden'
        }`}
      >
        <NodeViewContent as={'code' as 'div'} />
      </pre>
    </NodeViewWrapper>
  );
};

const MermaidAwareCodeBlock = CodeBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(MermaidAwareCodeBlockView);
  },
});
import {
  stringifyTableContent,
  createDefaultTableData,
  parseUniversalTable,
  extractMixedBlocksWithTables,
  computeAutoFitColWidths,
} from '../../types/cardBlock';
import { PRESET_TEXT_COLORS, PRESET_HIGHLIGHT_COLORS } from './CardBlockEditor';
import { uploadNoteImageFile } from '../../services/taixuanStorageService';
import { Modal } from '../ui/Modal';
import { CascadeModelSelector } from '../common/CascadeModelSelector';
import {
  buildModelHierarchy,
  makeModelKey,
  type CatalogProviderItem,
  type ModelGroupItem,
  type ScenePolicyMap,
} from '../../utils/modelCatalog';

import {
  Bold,
  Underline as UnderlineIcon,
  Highlighter,
  Palette,
  Table as TableIcon,
  Image as ImageIcon,
  Sparkles,
  Code2,
  Quote,
  CheckSquare,
  Globe,
  Heading1,
  Heading2,
  Heading3,
  AlignLeft,
  IndentIncrease,
  List,
  ListOrdered,
  Eraser,
  Plus,
  Sigma,
  Link2,
  Link as LinkIcon,
  ExternalLink,
  Unlink,
  BookmarkCheck,
  ArrowUpRight,
  Sparkle,
  X,
  ListTree,
  Paintbrush,
  FileText,
  Wand2,
  ChevronLeft,
  ChevronRight,
  Type,
  Minus,
} from 'lucide-react';

// 首行缩进扩展
const FirstLineIndent = Extension.create({
  name: 'firstLineIndent',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          firstLineIndent: {
            default: null,
            parseHTML: (element) => (element.style.textIndent === '2em' ? '2em' : null),
            renderHTML: (attributes) =>
              attributes.firstLineIndent === '2em' ? { style: 'text-indent: 2em' } : {},
          },
        },
      },
    ];
  },
});

// 有序列表支持手动“从 1 重新编号”属性扩展
const OrderedListRestartAttr = Extension.create({
  name: 'orderedListRestartAttr',
  addGlobalAttributes() {
    return [
      {
        types: ['orderedList'],
        attributes: {
          restartNumbering: {
            default: false,
            parseHTML: (element) => element.getAttribute('data-restart-numbering') === 'true',
            renderHTML: (attributes) =>
              attributes.restartNumbering ? { 'data-restart-numbering': 'true' } : {},
          },
        },
      },
    ];
  },
});

/**
 * 同一章节（H1~H5 标题之间）自动连续计算并同步所有有序列表起始序号 (start)
 * 解决有序列表中间插入代码块、无序列表、普通文本或图片后序号重置为 1 的问题
 */
export function syncOrderedListNumbersInDoc(editor: any) {
  if (!editor || !editor.state || !editor.state.doc) return;
  const { doc, tr } = editor.state;
  let runningCounter = 0;
  let hasChanges = false;

  doc.forEach((node: any, offset: number) => {
    const typeName = node.type?.name;
    if (typeName === 'heading') {
      // 遇到新的章节标题时，序号计数自动归零重新开始
      runningCounter = 0;
      return;
    }

    if (typeName === 'orderedList') {
      const isRestart = Boolean(node.attrs?.restartNumbering);
      const expectedStart = isRestart ? 1 : runningCounter + 1;
      const currentStart = typeof node.attrs?.start === 'number' ? node.attrs.start : 1;

      if (currentStart !== expectedStart) {
        tr.setNodeMarkup(offset, undefined, {
          ...node.attrs,
          start: expectedStart,
        });
        hasChanges = true;
      }

      runningCounter = expectedStart + Math.max(1, node.childCount) - 1;
    }
  });

  if (hasChanges) {
    tr.setMeta('addToHistory', false);
    tr.setMeta('isOrderedListSync', true);
    editor.view.dispatch(tr);
  }
}

/**
 * 在指定文档位置插入一个空段落并聚焦光标
 */
function insertParagraphAtPosAndFocus(view: any, pos: number) {
  const { state } = view;
  const paragraph = state.schema.nodes.paragraph?.create();
  if (!paragraph) return false;
  const tr = state.tr.insert(pos, paragraph);
  tr.setSelection(TextSelection.near(tr.doc.resolve(pos + 1)));
  view.dispatch(tr.scrollIntoView());
  view.focus();
  return true;
}

// 代码块智能跳出扩展：
// 1. 在代码块末尾空行再按 Enter（双击回车），自动清理末尾空行并在下方新建普通段落跳出；
// 2. 支持 Ctrl/Cmd+Enter、Shift+Enter 随时跳出代码块；
// 3. 在代码块第一行按 Up / 最后一行按 Down 跨越边缘且无普通段落时，自动在对应侧新建段落跳出。
const CodeBlockSmartExit = Extension.create({
  name: 'codeBlockSmartExit',
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { state, view } = this.editor;
        const { $from, empty } = state.selection;
        if (!empty || $from.parent.type.name !== 'codeBlock') {
          return false;
        }
        const text = $from.parent.textContent;
        const offset = $from.parentOffset;
        // 光标位于代码块末尾且最后一行是空行（即刚换了一行空行，再按一次回车）
        if (offset === text.length && text.endsWith('\n')) {
          const codeEndPos = $from.after();
          const tr = state.tr.delete($from.pos - 1, $from.pos);
          const insertPos = codeEndPos - 1;
          const paragraph = state.schema.nodes.paragraph.create();
          tr.insert(insertPos, paragraph);
          tr.setSelection(TextSelection.near(tr.doc.resolve(insertPos + 1)));
          view.dispatch(tr.scrollIntoView());
          return true;
        }
        return false;
      },
      'Mod-Enter': () => {
        if (!this.editor.isActive('codeBlock')) return false;
        return this.editor.commands.exitCode();
      },
      'Shift-Enter': () => {
        if (!this.editor.isActive('codeBlock')) return false;
        return this.editor.commands.exitCode();
      },
      ArrowDown: () => {
        const { state, view } = this.editor;
        const { $from, empty } = state.selection;
        if (!empty || $from.parent.type.name !== 'codeBlock') return false;
        const textAfter = $from.parent.textContent.slice($from.parentOffset);
        if (textAfter.includes('\n')) return false;

        const afterPos = $from.after();
        const nextNode = state.doc.nodeAt(afterPos);
        if (!nextNode || nextNode.type.name === 'codeBlock' || nextNode.isAtom) {
          return insertParagraphAtPosAndFocus(view, afterPos);
        }
        return false;
      },
      ArrowUp: () => {
        const { state, view } = this.editor;
        const { $from, empty } = state.selection;
        if (!empty || $from.parent.type.name !== 'codeBlock') return false;
        const textBefore = $from.parent.textContent.slice(0, $from.parentOffset);
        if (textBefore.includes('\n')) return false;

        const beforePos = $from.before();
        if (beforePos === 0) {
          return insertParagraphAtPosAndFocus(view, 0);
        }
        const $before = state.doc.resolve(beforePos);
        const prevNode = $before.nodeBefore;
        if (prevNode && (prevNode.type.name === 'codeBlock' || prevNode.isAtom)) {
          return insertParagraphAtPosAndFocus(view, beforePos);
        }
        return false;
      },
    };
  },
});

/**
 * 智能判定剪贴板内容是否为结构化表格数据 (Excel / WPS / HTML Table / Markdown / CSV)
 */
export function isTableData(plainText: string, htmlText?: string): boolean {
  // 1. 若 HTML 包含结构完整的 <table> 标签
  if (
    htmlText &&
    /<table[\s>]/i.test(htmlText) &&
    /<tr[\s>]/i.test(htmlText) &&
    /<(?:td|th)[\s>]/i.test(htmlText)
  ) {
    return true;
  }

  const clean = (plainText || '').trim();
  if (!clean) return false;

  // 2. Excel / WPS / 飞书 / 网页表格 复制标志（包含制表符 \t 分隔）
  if (clean.includes('\t')) {
    const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length >= 1 && lines.some((l) => l.split('\t').length >= 2)) {
      return true;
    }
  }

  // 3. Markdown 表格标记（如 | 列1 | 列2 | 且含有 |---| 表头分割线）
  if (/\|[\s-:]+\|[\s-:]+\|/.test(clean) && clean.includes('\n')) {
    return true;
  }

  // 4. 纯文本本身就是 <table> 代码
  if (/<table[\s>]/i.test(clean) && /<\/table>/i.test(clean)) {
    return true;
  }

  // 5. 标准 CSV 检测（2行以上且逗号数量一致并大于等于1）
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length >= 2 && lines.length <= 100) {
    const firstCommaCount = (lines[0].match(/,/g) || []).length;
    if (firstCommaCount >= 1) {
      const isConsistentCsv = lines
        .slice(0, Math.min(5, lines.length))
        .every((line) => (line.match(/,/g) || []).length === firstCommaCount);
      if (isConsistentCsv) {
        return true;
      }
    }
  }

  return false;
}

/**
 * 遍历 ProseMirror 文档，将未包裹 link mark 的 http/https URL 文本自动转换为超链接 mark
 * 确保文档中无论是新粘贴的还是旧存储的纯文本 URL，都能立即渲染为专属超链接样式
 */
export function autoLinkifyExistingUrlsInDoc(editor: any) {
  if (!editor || !editor.state || !editor.state.doc) return;
  const { doc, tr, schema } = editor.state;
  const linkType = schema.marks.link;
  if (!linkType) return;

  const URL_REGEX = /(https?:\/\/[^\s<>'"]+)/g;
  const marksToAdd: { from: number; to: number; href: string }[] = [];

  doc.descendants((node: any, pos: number) => {
    if (!node.isText || !node.text) return;

    // 如果该文本节点已经带有 link mark，跳过
    const hasLinkMark = node.marks?.some((m: any) => m.type === linkType);
    if (hasLinkMark) return;

    let match: RegExpExecArray | null;
    URL_REGEX.lastIndex = 0;
    while ((match = URL_REGEX.exec(node.text)) !== null) {
      const start = pos + match.index;
      const end = start + match[0].length;
      const href = match[0];
      marksToAdd.push({ from: start, to: end, href });
    }
  });

  if (marksToAdd.length > 0) {
    marksToAdd.forEach(({ from, to, href }) => {
      tr.addMark(
        from,
        to,
        linkType.create({
          href,
          class: 'doc-smart-link',
          target: '_blank',
          rel: 'noopener noreferrer',
        })
      );
    });
    tr.setMeta('addToHistory', false);
    tr.setMeta('isAutoLinkify', true);
    editor.view.dispatch(tr);
  }
}

/** 文档目录条目（H1-H5） */
export interface TocHeadingItem {
  id: string;
  level: 1 | 2 | 3 | 4 | 5;
  text: string;
  pos: number;
}

/**
 * 扫描当前 ProseMirror 文档提取所有 H1~H5 标题，用于生成右侧大纲目录
 */
export function extractHeadingsFromDoc(editor: any): TocHeadingItem[] {
  if (!editor || !editor.state || !editor.state.doc) return [];
  const headings: TocHeadingItem[] = [];
  editor.state.doc.descendants((node: any, pos: number) => {
    if (node.type?.name === 'heading') {
      const text = (node.textContent || '').trim();
      const level = Math.min(5, Math.max(1, Number(node.attrs?.level) || 1)) as 1 | 2 | 3 | 4 | 5;
      if (text) {
        headings.push({
          id: `toc-${pos}-${level}`,
          level,
          text,
          pos,
        });
      }
    }
  });
  return headings;
}

interface UnifiedDocEditorProps {
  initialHtml: string;
  fontSizeClass?: string;
  fontSizePx?: number;
  onChangeFontSizePx?: (px: number) => void;
  onUpdateHtml: (html: string) => void;
  onFocus?: () => void;
  readingLayoutMode?: 'vertical' | 'horizontal';
  onToggleReadingLayout?: () => void;
  onExportPdf?: () => void;
  onExportMarkdown?: () => void | Promise<void>;
}

export const UnifiedDocEditor: React.FC<UnifiedDocEditorProps> = ({
  initialHtml,
  fontSizeClass = 'text-[16px] leading-relaxed',
  fontSizePx,
  onChangeFontSizePx,
  onUpdateHtml,
  onFocus,
  readingLayoutMode,
  onToggleReadingLayout,
  onExportPdf,
  onExportMarkdown,
}) => {
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const [localFontSizePx, setLocalFontSizePx] = useState<number>(() => fontSizePx ?? 16);
  useEffect(() => {
    if (typeof fontSizePx === 'number' && Number.isFinite(fontSizePx)) {
      setLocalFontSizePx(fontSizePx);
    }
  }, [fontSizePx]);
  const resolvedFontSizePx = Math.min(36, Math.max(12, fontSizePx ?? localFontSizePx));
  const applyBodyFontSizePx = (nextPx: number) => {
    const clamped = Math.min(36, Math.max(12, Math.round(nextPx)));
    setLocalFontSizePx(clamped);
    onChangeFontSizePx?.(clamped);
  };
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const [showCrossRefPicker, setShowCrossRefPicker] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkInputUrl, setLinkInputUrl] = useState('');
  const [linkDisplayText, setLinkDisplayText] = useState('');
  const [hasLinkSelection, setHasLinkSelection] = useState(false);
  const [linkTab, setLinkTab] = useState<'doc' | 'url'>('doc');
  const [docSearchQuery, setDocSearchQuery] = useState('');
  const { availableDocs, onNavigateToDoc, onLinkDocCreated } = useInternalDocLink();
  const [selectedText, setSelectedText] = useState('');
  const [docItems, setDocItems] = useState<DocBlockItem[]>([]);
  const [showToc, setShowToc] = useState(false);
  const [tocItems, setTocItems] = useState<TocHeadingItem[]>([]);
  const [activeHeadingPos, setActiveHeadingPos] = useState<number | null>(null);
  // 格式刷状态：off 关闭 / once 单次刷 / lock 双击连续多次刷
  const [formatPainterMode, setFormatPainterMode] = useState<'off' | 'once' | 'lock'>('off');
  const [copiedFormat, setCopiedFormat] = useState<{
    bold: boolean;
    underline: boolean;
    color: string | null;
    fontFamily: string | null;
    highlightColor: string | null;
    headingLevel: 1 | 2 | 3 | 4 | 5 | null;
    firstLineIndent: string | null;
  } | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<any>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  // 粘贴事件时间戳防抖，防止短时间内多次触发导致重复插入
  const lastPasteTimeRef = useRef<number>(0);

  // 工具栏 AI 快捷生图状态
  const AI_IMAGE_MODELS_CACHE_KEY = 'taixuan_ai_image_models_cache_v2';
  const [showAiImageModal, setShowAiImageModal] = useState(false);
  const [aiImagePrompt, setAiImagePrompt] = useState('');
  const [aiNegativePrompt, setAiNegativePrompt] = useState('blurry, low quality, distorted, watermark');
  const [aiImageAspectRatio, setAiImageAspectRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3' | '3:4'>('1:1');
  const [aiImageSize, setAiImageSize] = useState<'' | '1K' | '2K' | '4K'>('');
  const [aiImageSubmitting, setAiImageSubmitting] = useState(false);
  const [aiImageError, setAiImageError] = useState('');
  const [showAllAiModels, setShowAllAiModels] = useState(false);
  const [aiCatalogMeta, setAiCatalogMeta] = useState<{
    groups: ModelGroupItem[];
    providers: CatalogProviderItem[];
    scenePolicies: ScenePolicyMap;
  }>(() => {
    try {
      const cached = localStorage.getItem(AI_IMAGE_MODELS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.meta) return parsed.meta;
      }
    } catch {}
    return { groups: [], providers: [], scenePolicies: {} };
  });
  const [aiImageModels, setAiImageModels] = useState<
    Array<{
      key: string;
      providerId: string;
      providerName: string;
      baseURL: string;
      apiKey: string;
      modelId: string;
      modelName: string;
      modelType: string;
      extraParams?: { endpointPath?: string; steps?: number; cfgScale?: number; size?: string };
    }>
  >(() => {
    try {
      const cached = localStorage.getItem(AI_IMAGE_MODELS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed?.models)) return parsed.models;
      }
    } catch {}
    return [];
  });
  const [aiImageModelsLoading, setAiImageModelsLoading] = useState(false);
  const [selectedAiModelKey, setSelectedAiModelKey] = useState<string>(() => {
    try {
      const cached = localStorage.getItem(AI_IMAGE_MODELS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed?.models) && parsed.models[0]?.key) return parsed.models[0].key;
      }
    } catch {}
    return '';
  });
  const aiImageInsertPosRef = useRef<number | null>(null);

  const loadAiImageModels = useCallback(async () => {
    setAiImageModelsLoading(true);
    try {
      const res = await fetch('/opencode-api/model-settings');
      if (!res.ok) return;
      const json = await res.json();
      const scenePolicies: ScenePolicyMap = json?.scenePolicies || {};
      const policy = scenePolicies['image-studio'];
      const allowedSet = policy?.enabled ? new Set(policy.allowedModels || []) : null;
      const list: any[] = [];
      const catalogProviders: CatalogProviderItem[] = [];

      for (const p of json.providers || []) {
        if (p.enabled === false) continue;
        const enabledModels = (p.models || []).filter((m: any) => m.enabled !== false);
        catalogProviders.push({
          id: p.id,
          name: p.name || p.id,
          groupId: p.groupId || '',
          models: enabledModels.map((m: any) => ({
            id: m.id,
            name: m.name || m.id,
            modelType: m.modelType || 'chat',
          })),
        });
        for (const m of enabledModels) {
          const key = `${p.id}::${m.id}`;
          const mType = m.modelType || 'chat';
          // 若开启了 image-studio 场景白名单，则以白名单为准（兼容如 gemini-3.1-flash-image 等）；否则默认取 image 类型
          if (allowedSet) {
            if (!allowedSet.has(key)) continue;
          } else if (mType !== 'image') {
            continue;
          }
          list.push({
            key,
            providerId: p.id,
            providerName: p.name || p.id,
            baseURL: p.baseURL || '',
            apiKey: p.apiKey || '',
            modelId: m.id,
            modelName: m.name || m.id,
            modelType: mType,
            extraParams: m.extraParams || {},
          });
        }
      }

      // 同时保留全部启用模型以支持勾选「显示全部模型」
      const allModels: any[] = [];
      for (const p of json.providers || []) {
        if (p.enabled === false) continue;
        for (const m of p.models || []) {
          if (m.enabled === false) continue;
          allModels.push({
            key: `${p.id}::${m.id}`,
            providerId: p.id,
            providerName: p.name || p.id,
            baseURL: p.baseURL || '',
            apiKey: p.apiKey || '',
            modelId: m.id,
            modelName: m.name || m.id,
            modelType: m.modelType || 'chat',
            extraParams: m.extraParams || {},
          });
        }
      }

      const meta = {
        groups: Array.isArray(json.groups) ? json.groups : [],
        providers: catalogProviders,
        scenePolicies,
      };
      setAiCatalogMeta(meta);
      setAiImageModels(allModels);
      setSelectedAiModelKey((prev) => {
        if (prev && allModels.some((i) => i.key === prev)) return prev;
        return list[0]?.key || allModels[0]?.key || '';
      });
      try {
        localStorage.setItem(AI_IMAGE_MODELS_CACHE_KEY, JSON.stringify({ models: allModels, meta }));
      } catch {}
    } catch {
      // 忽略异常
    } finally {
      setAiImageModelsLoading(false);
    }
  }, []);

  const aiImageModelHierarchy = useMemo(() => {
    const policy = aiCatalogMeta.scenePolicies?.['image-studio'];
    const filteredProviders = aiCatalogMeta.providers.map((p) => ({
      ...p,
      models: showAllAiModels || policy?.enabled
        ? p.models
        : p.models.filter((m) => (m.modelType || 'chat') === 'image'),
    }));
    return buildModelHierarchy({
      providers: filteredProviders,
      groups: aiCatalogMeta.groups,
      scenePolicies: aiCatalogMeta.scenePolicies,
      sceneId: showAllAiModels ? undefined : 'image-studio',
    });
  }, [aiCatalogMeta, showAllAiModels]);

  const selectedAiPair = useMemo(() => {
    if (!selectedAiModelKey) return { providerId: '', modelId: '' };
    const idx = selectedAiModelKey.indexOf('::');
    if (idx === -1) return { providerId: '', modelId: '' };
    return {
      providerId: selectedAiModelKey.slice(0, idx),
      modelId: selectedAiModelKey.slice(idx + 2),
    };
  }, [selectedAiModelKey]);

  // 编辑器挂载后后台预加载生图模型，保证点击「AI生图」弹窗时立即可用
  useEffect(() => {
    void loadAiImageModels();
  }, [loadAiImageModels]);

  const handleOpenAiImageModal = () => {
    const ed = editorRef.current;
    let initialPrompt = '';
    if (ed) {
      const { from, to } = ed.state.selection;
      aiImageInsertPosRef.current = to;
      if (to > from) {
        initialPrompt = ed.state.doc.textBetween(from, to, ' ').trim();
      }
    } else {
      aiImageInsertPosRef.current = null;
    }
    setAiImagePrompt(initialPrompt);
    setAiImageError('');
    setShowAiImageModal(true);
    if (aiImageModels.length === 0 && !aiImageModelsLoading) {
      void loadAiImageModels();
    }
  };

  const handleSubmitAiImage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (aiImageModelsLoading || aiImageModels.length === 0) {
      setAiImageError('生图模型正在加载中或未配置，请稍候再试');
      return;
    }
    const trimmedPrompt = aiImagePrompt.trim();
    if (!trimmedPrompt) {
      setAiImageError('请输入正向提示词');
      return;
    }
    const chosen = aiImageModels.find((m) => m.key === selectedAiModelKey) || aiImageModels[0];
    if (!chosen || !chosen.baseURL) {
      setAiImageError('未找到有效的生图模型配置');
      return;
    }

    const ed = editorRef.current;
    const imgId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const pendingId = `pending:${imgId}`;

    // 1. 立即关闭弹窗并在光标后插入占位卡片（提交阶段直接在占位中显示）
    if (ed && !ed.isDestroyed) {
      const maxPos = ed.state.doc.content.size;
      const targetPos =
        aiImageInsertPosRef.current !== null
          ? Math.min(Math.max(0, aiImageInsertPosRef.current), maxPos)
          : ed.state.selection.to;

      ed.chain()
        .focus()
        .setTextSelection(targetPos)
        .insertContent({
          type: 'imageBlock',
          attrs: {
            id: imgId,
            src: '',
            caption: trimmedPrompt.slice(0, 32),
            widthPercent: 72,
            width: '72%',
            height: 'auto',
            lockRatio: true,
            generatingJobId: pendingId,
            generatingPrompt: trimmedPrompt,
          },
        })
        .run();
    }

    setShowAiImageModal(false);
    setAiImagePrompt('');
    setAiImageError('');

    // 2. 后台异步提交任务，拿到真实 jobId 后写回占位节点；若占位已被删除则自动取消任务
    const patchPlaceholderNode = (nextJobId: string): boolean => {
      const curEditor = editorRef.current;
      if (!curEditor || curEditor.isDestroyed) return false;
      let targetPos: number | null = null;
      let targetNode: any = null;
      curEditor.state.doc.descendants((node: any, pos: number) => {
        if (node.type.name === 'imageBlock' && node.attrs?.id === imgId) {
          targetPos = pos;
          targetNode = node;
          return false;
        }
      });
      if (targetPos === null || !targetNode) return false;
      const tr = curEditor.state.tr.setNodeMarkup(targetPos, undefined, {
        ...targetNode.attrs,
        generatingJobId: nextJobId,
      });
      curEditor.view.dispatch(tr);
      return true;
    };

    try {
      const ratioSizeMap: Record<'1:1' | '16:9' | '9:16' | '4:3' | '3:4', string> = {
        '1:1': '1024x1024',
        '16:9': '1344x768',
        '9:16': '768x1344',
        '4:3': '1280x960',
        '3:4': '960x1280',
      };
      const isGeminiModel = /gemini/i.test(chosen.modelId || '');
      const resolvedSize = ratioSizeMap[aiImageAspectRatio] || chosen?.extraParams?.size || '1024x1024';
      const payload: Record<string, unknown> = {
        mode: 't2i',
        providerId: chosen.providerId,
        providerName: chosen.providerName,
        baseURL: chosen.baseURL,
        apiKey: chosen.apiKey || '',
        modelId: chosen.modelId,
        modelName: chosen.modelName || chosen.modelId,
        endpointPath: chosen.extraParams?.endpointPath || '/images/generations',
        prompt: trimmedPrompt,
        negativePrompt: aiNegativePrompt.trim(),
        steps: chosen?.extraParams?.steps ?? 8,
        cfgScale: chosen?.extraParams?.cfgScale ?? 1.0,
        size: resolvedSize,
        aspectRatio: aiImageAspectRatio,
        n: 1,
        seed: -1,
        sigmaPreset: 'default',
      };
      if (isGeminiModel && aiImageSize) {
        payload.imageSize = aiImageSize;
      }
      const res = await fetch('/opencode-api/image-studio/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data?.id) {
        throw new Error(data?.error || '提交图片生成任务失败');
      }
      const patched = patchPlaceholderNode(data.id);
      if (!patched) {
        void fetch(`/opencode-api/image-studio/jobs/${encodeURIComponent(data.id)}`, {
          method: 'DELETE',
        }).catch(() => {});
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '提交生成任务失败';
      patchPlaceholderNode(`error:${msg}`);
    }
  };

  // 乐观秒插本地图片：立即用 blob URL 上屏预览，后台静默上传并在预加载完成后无闪烁替换为持久化短 URL
  const insertImageFileOptimistic = useCallback((file: File, captionText = '') => {
    const curEditor = editorRef.current;
    if (!curEditor || curEditor.isDestroyed) return;

    const imgId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const hasObjectUrl = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';
    const previewUrl = hasObjectUrl ? URL.createObjectURL(file) : '';

    if (previewUrl) {
      let chain = curEditor.chain().focus();
      if (curEditor.isActive('bulletList') || curEditor.isActive('orderedList')) {
        chain = chain.splitBlock().liftListItem('listItem');
      }
      chain
        .insertContent({
          type: 'imageBlock',
          attrs: {
            id: imgId,
            src: previewUrl,
            caption: captionText,
            widthPercent: 100,
          },
        })
        .run();
    }

    const patchUploadedUrl = (finalUrl: string) => {
      const targetEditor = editorRef.current;
      if (!targetEditor || targetEditor.isDestroyed) {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        return;
      }
      if (!previewUrl) {
        let chain = targetEditor.chain().focus();
        if (targetEditor.isActive('bulletList') || targetEditor.isActive('orderedList')) {
          chain = chain.splitBlock().liftListItem('listItem');
        }
        chain
          .insertContent({
            type: 'imageBlock',
            attrs: {
              id: imgId,
              src: finalUrl,
              caption: captionText,
              widthPercent: 100,
            },
          })
          .run();
        return;
      }

      const { state, view } = targetEditor;
      let targetPos: number | null = null;
      let targetNode: any = null;
      state.doc.descendants((node: any, pos: number) => {
        if (node.type.name === 'imageBlock' && node.attrs?.id === imgId) {
          targetPos = pos;
          targetNode = node;
          return false;
        }
      });
      if (targetPos !== null && targetNode && finalUrl && finalUrl !== previewUrl) {
        const tr = state.tr.setNodeMarkup(targetPos, undefined, {
          ...targetNode.attrs,
          src: finalUrl,
        });
        view.dispatch(tr);
      }
      window.setTimeout(() => {
        try {
          URL.revokeObjectURL(previewUrl);
        } catch {
          // 忽略释放异常
        }
      }, 1500);
    };

    void uploadNoteImageFile(file).then((imageUrl) => {
      if (!imageUrl || imageUrl === previewUrl) return;
      if (!previewUrl || imageUrl.startsWith('data:')) {
        patchUploadedUrl(imageUrl);
        return;
      }
      // 先在后台预加载持久化 URL，确保切换 src 时零闪烁、不出现转圈骨架
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        patchUploadedUrl(imageUrl);
      };
      const preloader = new Image();
      preloader.onload = () => {
        if (typeof preloader.decode === 'function') {
          preloader.decode().then(finish).catch(finish);
        } else {
          finish();
        }
      };
      preloader.onerror = finish;
      preloader.src = imageUrl;
      window.setTimeout(finish, 3000);
    });
  }, []);

  // 初始化统一大文档流扩展集合
  const extensions = useMemo(
    () => [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4, 5] },
        codeBlock: false,
        blockquote: { HTMLAttributes: { class: 'pl-3 border-l-2 border-[#0131CD] italic text-stone-600 my-2 font-serif' } },
        bulletList: {
          keepMarks: true,
          HTMLAttributes: {
            class: 'bullet-list list-disc list-outside pl-6 my-2 space-y-1',
          },
        },
        orderedList: {
          keepMarks: true,
          HTMLAttributes: {
            class: 'ordered-list list-decimal list-outside pl-6 my-2 space-y-1',
          },
        },
        listItem: {
          HTMLAttributes: {
            class: 'leading-relaxed',
          },
        },
      }),
      MermaidAwareCodeBlock.configure({
        HTMLAttributes: { class: 'p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-sm my-3.5' },
      }),
      Underline,
      Highlight.configure({ multicolor: true }),
      Color,
      TextStyle,
      FontFamily,
      FirstLineIndent,
      OrderedListRestartAttr,
      CodeBlockSmartExit,
      CrossReferenceMark,
      // 智能超链接：支持自动识别 URL、粘贴自动成链、在新标签页打开，赋予专属高辨识度科技蓝样式
      Link.configure({
        autolink: true,
        openOnClick: false,
        linkOnPaste: true,
        defaultProtocol: 'https',
        protocols: ['http', 'https', 'ftp', 'mailto', 'tel', 'taixuan-doc'],
        HTMLAttributes: {
          class: 'doc-smart-link',
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }),
      // 内部块化节点
      TableBlockNode,
      ImageBlockNode,
      AiInsightBlockNode,
      LinkCardBlockNode,
      MathBlockNode,
    ],
    []
  );

  const editor = useEditor({
    extensions,
    content: initialHtml,
    editorProps: {
      attributes: {
        class: `unified-doc-canvas outline-hidden focus:outline-hidden min-h-[360px] leading-relaxed text-[#080F35]`,
        style: `font-size: ${resolvedFontSizePx}px`,
      },
      // 智能点击缝隙落焦：点击两个相邻代码块之间、或代码块首尾空白区域时自动插入普通段落并聚焦
      handleDOMEvents: {
        mousedown: (view, event) => {
          const target = event.target as HTMLElement | null;
          if (!target || !target.classList.contains('unified-doc-canvas')) {
            return false;
          }

          const clickY = event.clientY;
          const preElements = Array.from(target.querySelectorAll('pre')) as HTMLElement[];
          for (let i = 0; i < preElements.length; i++) {
            const curPre = preElements[i];
            const rect = curPre.getBoundingClientRect();
            const nextPre = preElements[i + 1];
            const nextRect = nextPre ? nextPre.getBoundingClientRect() : null;

            // 1. 点击在两个紧邻的代码块之间的空白缝隙
            if (nextRect && clickY > rect.bottom - 2 && clickY < nextRect.top + 2) {
              if (curPre.nextElementSibling === nextPre) {
                event.preventDefault();
                const pos = view.posAtDOM(nextPre, 0);
                const $pos = view.state.doc.resolve(pos);
                const insertPos = $pos.parent.type.name === 'codeBlock' ? $pos.before() : pos;
                return insertParagraphAtPosAndFocus(view, insertPos);
              }
            }

            // 2. 点击在首部代码块上方边缘（其前方无其他节点）
            if (i === 0 && clickY < rect.top && !curPre.previousElementSibling) {
              event.preventDefault();
              return insertParagraphAtPosAndFocus(view, 0);
            }

            // 3. 点击在末尾代码块下方空白处（其后方无其他节点）
            if (i === preElements.length - 1 && clickY > rect.bottom && !curPre.nextElementSibling) {
              event.preventDefault();
              return insertParagraphAtPosAndFocus(view, view.state.doc.content.size);
            }
          }
          return false;
        },
      },
      // 智能拦截 Ctrl+V 粘贴：光标处直接快速粘贴表格和图片
      handlePaste: (view, event) => {
        // A. 检测剪贴板是否含有图片（截图 / 图片文件复制）
        const items = event.clipboardData?.items;
        if (items) {
          for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (item.type.startsWith('image/')) {
              const file = item.getAsFile();
              if (file) {
                // 防抖与重复触发拦截（400ms 内同一张截图绝不处理两次）
                const now = Date.now();
                if (now - lastPasteTimeRef.current < 400) {
                  event.preventDefault();
                  event.stopPropagation();
                  return true;
                }
                lastPasteTimeRef.current = now;

                // 核心：彻底阻止浏览器默认行为与阻止事件向上冒泡到 React 外层容器，防止双重插入
                event.preventDefault();
                event.stopPropagation();
                if ((event as any).stopImmediatePropagation) {
                  (event as any).stopImmediatePropagation();
                }

                // 乐观秒插 + 后台静默上传替换，消除粘贴等待延迟
                const captionText = file.name && !file.name.startsWith('image.') ? file.name : '';
                insertImageFileOptimistic(file, captionText);
                return true; // 拦截默认粘贴，直接就地生成单张图片块，并停止继续遍历
              }
            }
          }
        }

        // B. 智能拦截大段复制文本中的表格：自动分块切分并直接渲染为交互式 tableBlock
        const plainText = event.clipboardData?.getData('text/plain');
        if (plainText && plainText.trim()) {
          const blocks = extractMixedBlocksWithTables(plainText);
          const hasTable = blocks.some((b) => b.type === 'table');
          if (hasTable && editorRef.current) {
            // 阻止默认生硬纯文本粘贴
            event.preventDefault();
            event.stopPropagation();
            if ((event as any).stopImmediatePropagation) {
              (event as any).stopImmediatePropagation();
            }

            const nodesToInsert: any[] = [];
            blocks.forEach((block) => {
              if (block.type === 'table' && block.tableData) {
                const tblId = `tbl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                const enrichedTableData = {
                  ...block.tableData,
                  colWidths: computeAutoFitColWidths(block.tableData.rows),
                };
                nodesToInsert.push({
                  type: 'tableBlock',
                  attrs: {
                    id: tblId,
                    content: stringifyTableContent(enrichedTableData),
                    fontSizeClass,
                  },
                });
              } else if (block.type === 'paragraph' && block.text) {
                const lines = block.text.split(/\r?\n/);
                lines.forEach((line) => {
                  const clean = line.trim();
                  if (!clean) return;

                  // 支持 Markdown 标题语法 (# ~ ##### 标题)
                  const headingMatch = clean.match(/^(#{1,5})\s+(.*)$/);
                  if (headingMatch) {
                    nodesToInsert.push({
                      type: 'heading',
                      attrs: { level: headingMatch[1].length },
                      content: [{ type: 'text', text: headingMatch[2] }],
                    });
                  } else {
                    nodesToInsert.push({
                      type: 'paragraph',
                      content: [{ type: 'text', text: clean }],
                    });
                  }
                });
              }
            });

            if (nodesToInsert.length > 0) {
              let chain = editorRef.current.chain().focus();
              if (
                editorRef.current.isActive('bulletList') ||
                editorRef.current.isActive('orderedList')
              ) {
                chain = chain.splitBlock().liftListItem('listItem');
              }
              chain.insertContent(nodesToInsert).run();
              return true;
            }
          }
        }

        // C. 纯文本与通用富文本交由 TipTap 原生通道处理，绝不强制拦截普通粘贴
        return false;
      },
    },
    onUpdate: ({ editor: e, transaction }) => {
      // 检查是否是由交叉引用同步、自动转超链接或有序列表自动编号自身派发的变更，防止死循环
      if (
        transaction &&
        (transaction.getMeta('isCrossReferenceSync') ||
          transaction.getMeta('isAutoLinkify') ||
          transaction.getMeta('isOrderedListSync') ||
          (transaction as any).meta?.isCrossReferenceSync)
      ) {
        onUpdateHtml(e.getHTML());
        return;
      }
      onUpdateHtml(e.getHTML());
      // 动态更新当前文档内的所有图、表、公式编号清单与目录大纲
      const scanned = extractDocBlockItems(e);
      setDocItems(scanned);
      setTocItems(extractHeadingsFromDoc(e));
      // 核心：图表名称/序号变动时，实时自动同步正文中的对应交叉引用
      syncCrossReferencesInDoc(e, scanned);
      // 自动连续顺延同一章节下的有序列表序号
      syncOrderedListNumbersInDoc(e);
    },
    onSelectionUpdate: ({ editor: e }) => {
      const curPos = e.state.selection.$from.pos;
      const headings = extractHeadingsFromDoc(e);
      let current: number | null = null;
      for (const h of headings) {
        if (h.pos <= curPos) {
          current = h.pos;
        } else {
          break;
        }
      }
      setActiveHeadingPos(current);
    },
    onFocus: () => {
      if (onFocus) onFocus();
    },
  });

  // 保持 editorRef 同步并初始化扫描所有可引用项与大纲目录
  useEffect(() => {
    editorRef.current = editor;
    if (editor) {
      const scanned = extractDocBlockItems(editor);
      setDocItems(scanned);
      setTocItems(extractHeadingsFromDoc(editor));
      // 初始化同步：确保已有文档中的旧文件名或旧序号即刻更新
      syncCrossReferencesInDoc(editor, scanned);
      // 自动识别已有纯文本 URL 并升级为超链接样式
      autoLinkifyExistingUrlsInDoc(editor);
      // 自动同步同一章节下的连续有序列表编号
      syncOrderedListNumbersInDoc(editor);
    }
  }, [editor]);

  // 点击目录跳转并定位到对应标题位置
  const scrollToHeading = useCallback(
    (pos: number) => {
      if (!editor) return;
      setActiveHeadingPos(pos);
      try {
        const domNode = editor.view.nodeDOM(pos) as HTMLElement | null;
        if (domNode && typeof domNode.scrollIntoView === 'function') {
          domNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // 添加短暂的视觉高亮脉冲，方便快速定位
          domNode.classList.add('bg-[#E8EFFF]/90', 'rounded-lg', 'transition-colors');
          setTimeout(() => {
            domNode.classList.remove('bg-[#E8EFFF]/90', 'rounded-lg');
          }, 1400);
        }
        // 将光标轻柔放置在该标题起始处（不破坏平滑滚动）
        editor.chain().setTextSelection(pos + 1).run();
      } catch (_err) {
        // 容错回退
      }
    },
    [editor]
  );

  // 安全的命令执行器：锁定视口滚动位置，显式禁用任何自动滚动，杜绝页面跳转
  const runSafeCmd = useCallback(
    (cmdFn: (chain: any) => any) => {
      if (!editor) return;
      // 记录最近的滚动父级容器当前 scrollTop
      const scrollParent = wrapperRef.current?.closest('.scrollbar-refined, .overflow-y-auto') as HTMLElement | null;
      const savedScrollTop = scrollParent ? scrollParent.scrollTop : null;

      // 显式传入 scrollIntoView: false，杜绝任何将视口拉扯跳转到顶部的行为
      const chain = editor.chain().focus(undefined, { scrollIntoView: false });
      cmdFn(chain).run();

      // 双重保险：锁定滚动位置，杜绝任何微小偏移
      if (scrollParent && savedScrollTop !== null && scrollParent.scrollTop !== savedScrollTop) {
        scrollParent.scrollTop = savedScrollTop;
      }
    },
    [editor]
  );

  // 格式刷：采集当前光标所在位置的全部行内样式与段落/标题格式
  const captureCurrentFormat = useCallback(() => {
    if (!editor) return null;
    let headingLevel: 1 | 2 | 3 | 4 | 5 | null = null;
    for (const lvl of [1, 2, 3, 4, 5] as const) {
      if (editor.isActive('heading', { level: lvl })) {
        headingLevel = lvl;
        break;
      }
    }
    const textStyleAttrs = editor.getAttributes('textStyle') || {};
    const highlightAttrs = editor.getAttributes('highlight') || {};
    const paraAttrs = editor.getAttributes('paragraph') || {};

    return {
      bold: editor.isActive('bold'),
      underline: editor.isActive('underline'),
      color: textStyleAttrs.color || null,
      fontFamily: textStyleAttrs.fontFamily || null,
      highlightColor: editor.isActive('highlight') ? highlightAttrs.color || '#C9C5FF' : null,
      headingLevel,
      firstLineIndent: paraAttrs.firstLineIndent || null,
    };
  }, [editor]);

  // 格式刷：将采集到的格式应用到当前选区（未划选时自动应用到当前整段）
  const applyCopiedFormat = useCallback(() => {
    if (!editor || !copiedFormat || formatPainterMode === 'off') return;

    const { selection } = editor.state;
    const { from, to, empty } = selection;
    const $from = selection.$from;

    // 仅在普通文本块（段落/标题）内应用格式，避免误伤代码块/atom节点
    const parentType = $from.parent.type.name;
    if (parentType !== 'paragraph' && parentType !== 'heading') {
      if (formatPainterMode === 'once') setFormatPainterMode('off');
      return;
    }

    runSafeCmd((chain) => {
      let c = chain;

      // 1. 若未划选文字（仅单击），则选中当前整段并同步块级格式（标题层级 / 首行缩进）
      if (empty) {
        const blockStart = $from.start();
        const blockEnd = $from.end();
        if (copiedFormat.headingLevel) {
          c = c.setHeading({ level: copiedFormat.headingLevel });
        } else {
          c = c.setParagraph().updateAttributes('paragraph', {
            firstLineIndent: copiedFormat.firstLineIndent,
          });
        }
        c = c.setTextSelection({ from: blockStart, to: blockEnd });
      } else {
        // 若划选了整段或本身目标为标题/缩进，保持当前块或当选区覆盖整段时同步块格式
        const coversWholeBlock = from <= $from.start() && to >= $from.end();
        if (coversWholeBlock) {
          if (copiedFormat.headingLevel) {
            c = c.setHeading({ level: copiedFormat.headingLevel });
          } else {
            c = c.setParagraph().updateAttributes('paragraph', {
              firstLineIndent: copiedFormat.firstLineIndent,
            });
          }
          c = c.setTextSelection({ from, to });
        }
      }

      // 2. 清除目标选区原有行内样式并精确覆盖为采集的格式
      c = c.unsetBold().unsetUnderline().unsetColor().unsetFontFamily().unsetHighlight();

      if (copiedFormat.bold) c = c.setBold();
      if (copiedFormat.underline) c = c.setUnderline();
      if (copiedFormat.color) c = c.setColor(copiedFormat.color);
      if (copiedFormat.fontFamily) c = c.setFontFamily(copiedFormat.fontFamily);
      if (copiedFormat.highlightColor) {
        c = c.setHighlight({ color: copiedFormat.highlightColor });
      }

      // 若原本是单击，应用完毕后折叠光标避免整段一直保持蓝色选区
      if (empty) {
        c = c.setTextSelection(from);
      }
      return c;
    });

    if (formatPainterMode === 'once') {
      setFormatPainterMode('off');
    }
  }, [editor, copiedFormat, formatPainterMode, runSafeCmd]);

  // 按 Esc 键退出格式刷模式
  useEffect(() => {
    if (formatPainterMode === 'off') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFormatPainterMode('off');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [formatPainterMode]);

  // 光标所在行插入组件操作
  const insertComponentAtCursor = useCallback(
    (
      type:
        | 'heading-1'
        | 'heading-2'
        | 'heading-3'
        | 'heading-4'
        | 'heading-5'
        | 'bullet-list'
        | 'ordered-list'
        | 'table'
        | 'image'
        | 'ai-insight'
        | 'link'
        | 'code'
        | 'quote'
        | 'math'
    ) => {
      if (!editor) return;

      switch (type) {
        case 'bullet-list': {
          runSafeCmd((chain) => chain.toggleBulletList());
          break;
        }
        case 'ordered-list': {
          runSafeCmd((chain) => chain.toggleOrderedList());
          break;
        }
        case 'heading-1':
        case 'heading-2':
        case 'heading-3':
        case 'heading-4':
        case 'heading-5': {
          const lvl = Number(type.split('-')[1]) || 1;
          const currentText = editor.state.doc.cut(
            editor.state.selection.$from.start(),
            editor.state.selection.$from.end()
          ).textContent;

          runSafeCmd((chain) => {
            if (currentText.trim()) {
              return chain.splitBlock().setHeading({ level: lvl as any });
            }
            return chain.setHeading({ level: lvl as any });
          });
          break;
        }
        case 'table': {
          const tblId = `tbl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const defaultTable = stringifyTableContent(createDefaultTableData(3, 3));
          runSafeCmd((chain) => {
            if (editor.isActive('bulletList') || editor.isActive('orderedList')) {
              chain = chain.splitBlock().liftListItem('listItem');
            }
            return chain.insertContent({
              type: 'tableBlock',
              attrs: { id: tblId, content: defaultTable, fontSizeClass },
            });
          });
          break;
        }
        case 'ai-insight': {
          runSafeCmd((chain) => {
            if (editor.isActive('bulletList') || editor.isActive('orderedList')) {
              chain = chain.splitBlock().liftListItem('listItem');
            }
            return chain.insertContent({
              type: 'aiInsightBlock',
              attrs: { title: '摘要：', content: 'AI 提炼洞察与复盘要点...', colorTheme: 'emerald' },
            });
          });
          break;
        }
        case 'link': {
          runSafeCmd((chain) => {
            if (editor.isActive('bulletList') || editor.isActive('orderedList')) {
              chain = chain.splitBlock().liftListItem('listItem');
            }
            return chain.insertContent({
              type: 'linkCardBlock',
              attrs: { title: '外部参考来源', url: 'https://example.com' },
            });
          });
          break;
        }
        case 'code': {
          const { state, view } = editor;
          const { selection, schema } = state;
          const { $from, $to, empty } = selection;

          // 1. 若当前光标或选区位于代码块内部：支持整块取消或仅将框选的几行拆出变为正文段落
          if ($from.parent.type.name === 'codeBlock' && $from.sameParent($to)) {
            const fullText = $from.parent.textContent || '';
            const blockFrom = $from.before();
            const blockTo = $from.after();
            const paragraphType = schema.nodes.paragraph;
            const codeBlockType = schema.nodes.codeBlock;

            if (paragraphType && codeBlockType) {
              const allLines = fullText.split('\n');
              const createPara = (txt: string) =>
                paragraphType.create(null, txt ? schema.text(txt) : undefined);

              if (empty) {
                // 光标单点在代码块某行：取消整个代码块，按行拆分为普通正文段落，并保留光标位置
                const textBeforeCursor = fullText.slice(0, $from.parentOffset);
                const cursorLineIdx = textBeforeCursor.split('\n').length - 1;
                const cursorLineOffset = $from.parentOffset - (textBeforeCursor.lastIndexOf('\n') + 1);

                const paraNodes = allLines.map((line) => createPara(line));
                const tr = state.tr.replaceWith(blockFrom, blockTo, paraNodes);

                // 计算新段落中的目标光标位置
                let targetPos = blockFrom + 1;
                for (let i = 0; i < cursorLineIdx; i++) {
                  targetPos += paraNodes[i].nodeSize;
                }
                targetPos += Math.min(cursorLineOffset, allLines[cursorLineIdx]?.length || 0);
                tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos)));
                view.dispatch(tr.scrollIntoView());
                view.focus();
                break;
              } else {
                // 框选了代码块内的部分或全部行：仅将框选覆盖的行转换为正文，其余上下未选中的行保留为代码块
                const selStart = $from.parentOffset;
                const selEnd = $to.parentOffset;
                let offset = 0;
                let firstIdx = -1;
                let lastIdx = -1;

                allLines.forEach((line, idx) => {
                  const lineStart = offset;
                  const lineEnd = offset + line.length;
                  const isOverlap =
                    lineStart === lineEnd
                      ? selStart <= lineStart && selEnd >= lineStart
                      : selEnd > lineStart && selStart < lineEnd;
                  if (isOverlap) {
                    if (firstIdx === -1) firstIdx = idx;
                    lastIdx = idx;
                  }
                  offset = lineEnd + 1;
                });

                if (firstIdx !== -1) {
                  const beforeLines = allLines.slice(0, firstIdx);
                  const selectedLines = allLines.slice(firstIdx, lastIdx + 1);
                  const afterLines = allLines.slice(lastIdx + 1);

                  const newNodes: any[] = [];
                  if (beforeLines.length > 0) {
                    const beforeTxt = beforeLines.join('\n');
                    newNodes.push(codeBlockType.create(null, beforeTxt ? schema.text(beforeTxt) : undefined));
                  }
                  const beforeNodesSize = newNodes.reduce((s, n) => s + n.nodeSize, 0);
                  selectedLines.forEach((l) => newNodes.push(createPara(l)));
                  const selectedNodesSize = selectedLines.reduce(
                    (s, l) => s + createPara(l).nodeSize,
                    0
                  );
                  if (afterLines.length > 0) {
                    const afterTxt = afterLines.join('\n');
                    newNodes.push(codeBlockType.create(null, afterTxt ? schema.text(afterTxt) : undefined));
                  }

                  const tr = state.tr.replaceWith(blockFrom, blockTo, newNodes);
                  const focusTarget = blockFrom + beforeNodesSize + Math.max(1, selectedNodesSize - 1);
                  tr.setSelection(TextSelection.near(tr.doc.resolve(focusTarget)));
                  view.dispatch(tr.scrollIntoView());
                  view.focus();
                  break;
                }
              }
            }

            runSafeCmd((chain) => chain.toggleCodeBlock());
            break;
          }

          // 2. 若框选了多行（跨越多个文本块），将所有选中行合并放入同一个代码块中
          if (!empty && !$from.sameParent($to)) {
            const fromBlock = $from.before(1);
            const toBlock = $to.after(1);
            const lines: string[] = [];
            state.doc.nodesBetween(fromBlock, toBlock, (node: any) => {
              if (node.isTextblock) {
                lines.push(node.textContent);
                return false;
              }
              return true;
            });

            const mergedText = lines.join('\n');
            const codeBlockType = state.schema.nodes.codeBlock;
            if (codeBlockType) {
              const codeNode = codeBlockType.create(
                null,
                mergedText ? state.schema.text(mergedText) : undefined
              );
              const tr = state.tr.replaceRangeWith(fromBlock, toBlock, codeNode);
              tr.setSelection(TextSelection.near(tr.doc.resolve(fromBlock + codeNode.nodeSize - 1)));
              view.dispatch(tr.scrollIntoView());
              view.focus();
              break;
            }
          }

          // 3. 单行或空选区：常规切换代码块
          runSafeCmd((chain) => chain.toggleCodeBlock());
          break;
        }
        case 'quote': {
          runSafeCmd((chain) => chain.toggleBlockquote());
          break;
        }
        case 'math': {
          const mathId = `math-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          runSafeCmd((chain) => {
            if (editor.isActive('bulletList') || editor.isActive('orderedList')) {
              chain = chain.splitBlock().liftListItem('listItem');
            }
            return chain.insertContent({
              type: 'mathBlock',
              attrs: {
                id: mathId,
                latex: '\\operatorname{Attention}(Q,K,V) = \\operatorname{softmax}\\left(\\frac{QK^T}{\\sqrt{d}}\\right)V',
              },
            });
          });
          break;
        }
        case 'image': {
          imageInputRef.current?.click();
          break;
        }
      }
    },
    [editor, fontSizeClass]
  );

  // 本地图片插入（乐观秒插预览 + 后台外置落盘为短 URL）
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files[0] && editor) {
      const file = files[0];
      insertImageFileOptimistic(file, file.name || '');
      e.target.value = '';
    }
  };

  if (!editor) {
    return null;
  }

  // 编号与注册中心响应式上下文
  const registryContextValue = useMemo(() => {
    const images = docItems.filter((i) => i.type === 'image');
    const tables = docItems.filter((i) => i.type === 'table');
    const maths = docItems.filter((i) => i.type === 'math');
    return {
      items: docItems,
      images,
      tables,
      maths,
      getItem: (id: string, type?: 'image' | 'table' | 'math') =>
        docItems.find((i) => i.id === id && (!type || i.type === type)),
      getItemNumber: (id?: string | null, type: 'image' | 'table' | 'math' = 'image', fallbackKey?: string) => {
        const list = type === 'image' ? images : type === 'table' ? tables : maths;
        if (!list || list.length === 0) return 1;
        // 1. 优先按唯一 ID 精准匹配
        if (id) {
          const idx = list.findIndex((i) => i.id === id);
          if (idx >= 0) return idx + 1;
        }
        // 2. 备选内容特征匹配 (图片比对 src, 公式比对 latex, 表格比对 caption)
        if (fallbackKey) {
          const idx = list.findIndex((i) => {
            if (type === 'image') return i.src === fallbackKey;
            if (type === 'math') return i.latex === fallbackKey;
            if (type === 'table') return i.caption === fallbackKey;
            return false;
          });
          if (idx >= 0) return idx + 1;
        }
        // 3. 当前列表仅有 1 项时，必然就是第 1 项
        if (list.length === 1) return 1;
        // 4. 彻底移除原先的 list.length + 1 错误累加逻辑，安全兜底为 1
        return 1;
      },
    };
  }, [docItems]);

  // 打开交叉引用弹窗并分析选区文本
  const handleOpenCrossRef = () => {
    if (!editor) return;
    if (editorRef.current) {
      setDocItems(extractDocBlockItems(editorRef.current));
    }
    const { from, to } = editor.state.selection;
    const text = from !== to ? editor.state.doc.textBetween(from, to, ' ') : '';
    setSelectedText(text);
    setShowCrossRefPicker((prev) => !prev);
    setShowColorPicker(false);
    setShowHighlightPicker(false);
  };

  // 智能推荐排序与检测
  const recommendedItem = useMemo(() => {
    if (!selectedText.trim()) return null;
    const t = selectedText.trim().toLowerCase();
    return docItems.find((item) => {
      const pureNum = String(item.index);
      if (item.type === 'image' && (t.includes(`图${pureNum}`) || t.includes(`图 ${pureNum}`))) return true;
      if (item.type === 'table' && (t.includes(`表${pureNum}`) || t.includes(`表 ${pureNum}`))) return true;
      if (
        item.type === 'math' &&
        (t.includes(`式${pureNum}`) ||
          t.includes(`式 ${pureNum}`) ||
          t.includes(`式(${pureNum})`) ||
          t.includes(`(${pureNum})`) ||
          t.includes(`公式${pureNum}`))
      )
        return true;
      if (item.caption && t.includes(item.caption.toLowerCase())) return true;
      return false;
    });
  }, [selectedText, docItems]);

  // 应用交叉引用链接
  const handleApplyCrossRef = (item: DocBlockItem) => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const hasSelection = from !== to;

    runSafeCmd((chain) => {
      if (hasSelection) {
        return chain.setMark('crossReference', {
          refId: item.id,
          refType: item.type,
          refLabel: item.numberLabel,
          autoSync: true,
        });
      } else {
        const insertText = item.caption ? `${item.numberLabel} (${item.caption})` : item.numberLabel;
        return chain.insertContent({
          type: 'text',
          text: insertText,
          marks: [
            {
              type: 'crossReference',
              attrs: {
                refId: item.id,
                refType: item.type,
                refLabel: item.numberLabel,
                autoSync: true,
              },
            },
          ],
        });
      }
    });

    setShowCrossRefPicker(false);
  };

  // 打开超链接设置弹窗
  const handleOpenLinkModal = () => {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href || '';
    const { from, to } = editor.state.selection;
    setHasLinkSelection(from !== to);
    setLinkDisplayText('');
    setLinkInputUrl(previousUrl);
    if (previousUrl && !previousUrl.startsWith(INTERNAL_DOC_LINK_PREFIX)) {
      setLinkTab('url');
    } else {
      setLinkTab(availableDocs.length > 0 ? 'doc' : 'url');
    }
    setDocSearchQuery('');
    setShowLinkModal((prev) => !prev);
    setShowColorPicker(false);
    setShowHighlightPicker(false);
    setShowCrossRefPicker(false);
  };

  // 插入内部文档链接并自动添加到关系图谱与时间线
  const handleInsertInternalDocLink = (doc: DocLinkTargetItem) => {
    if (!editor) return;
    const docHref = `${INTERNAL_DOC_LINK_PREFIX}${doc.id}`;
    const { from, to } = editor.state.selection;
    if (from === to) {
      const displayStr = linkDisplayText.trim() || `《${doc.title || '无标题文档'}》`;
      runSafeCmd((chain) =>
        chain.insertContent({
          type: 'text',
          text: displayStr,
          marks: [
            {
              type: 'link',
              attrs: {
                href: docHref,
                class: 'doc-smart-link doc-internal-link',
                target: '_self',
              },
            },
          ],
        })
      );
    } else {
      runSafeCmd((chain) =>
        chain.extendMarkRange('link').setLink({
          href: docHref,
          class: 'doc-smart-link doc-internal-link',
          target: '_self',
        })
      );
    }
    onLinkDocCreated?.(doc.id);
    setShowLinkModal(false);
  };

  // 确认设置或更新超链接
  const handleApplyLink = () => {
    if (!editor) return;
    const url = linkInputUrl.trim();
    if (url === '') {
      runSafeCmd((chain) => chain.extendMarkRange('link').unsetLink());
    } else {
      const fullUrl = /^[a-zA-Z]+:\/\//.test(url) ? url : `https://${url}`;
      const { from, to } = editor.state.selection;
      if (from === to) {
        // 如果当前没有选中文字，使用用户输入的显示文字（留空时默认显示 URL 本身）
        const displayStr = linkDisplayText.trim() || fullUrl;
        runSafeCmd((chain) =>
          chain.insertContent({
            type: 'text',
            text: displayStr,
            marks: [
              {
                type: 'link',
                attrs: {
                  href: fullUrl,
                  class: 'doc-smart-link',
                  target: '_blank',
                  rel: 'noopener noreferrer',
                },
              },
            ],
          })
        );
      } else {
        runSafeCmd((chain) =>
          chain.extendMarkRange('link').setLink({
            href: fullUrl,
            class: 'doc-smart-link',
            target: '_blank',
            rel: 'noopener noreferrer',
          })
        );
      }
    }
    setShowLinkModal(false);
  };

  // 移除超链接
  const handleRemoveLink = () => {
    if (!editor) return;
    runSafeCmd((chain) => chain.extendMarkRange('link').unsetLink());
    setShowLinkModal(false);
  };

  // 画布点击跳转处理（点击交叉引用锚点链接时平滑定位，或点击超链接在新标签页安全打开）
  const handleCanvasClick = (e: React.MouseEvent) => {
    // 1. 优先处理交叉引用锚点
    const crossRefTarget = (e.target as HTMLElement).closest('.doc-cross-ref, [data-cross-ref-id]');
    if (crossRefTarget) {
      const refId = crossRefTarget.getAttribute('data-cross-ref-id');
      if (refId) {
        e.preventDefault();
        e.stopPropagation();
        navigateToCrossReferenceTarget(refId);
        return;
      }
    }

    // 2. 处理超链接点击（内部文档链接直接切换跳转；外部网页在新标签页安全打开）
    const linkTarget = (e.target as HTMLElement).closest('a, .doc-smart-link') as HTMLAnchorElement | null;
    if (linkTarget) {
      const href = linkTarget.getAttribute('href') || linkTarget.textContent?.trim();
      if (href && href.startsWith(INTERNAL_DOC_LINK_PREFIX)) {
        e.preventDefault();
        e.stopPropagation();
        const targetDocId = href.slice(INTERNAL_DOC_LINK_PREFIX.length);
        if (targetDocId) {
          onNavigateToDoc?.(targetDocId);
        }
        return;
      }
      if (href && (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:'))) {
        e.preventDefault();
        e.stopPropagation();
        window.open(href, '_blank', 'noopener,noreferrer');
      }
    }
  };

  // 当正文字号变化时实时同步编辑器画布字号
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.setOptions({
      editorProps: {
        attributes: {
          class: `unified-doc-canvas outline-hidden focus:outline-hidden min-h-[360px] leading-relaxed text-[#080F35]`,
          style: `font-size: ${resolvedFontSizePx}px`,
        },
      },
    });
  }, [editor, resolvedFontSizePx]);

  return (
    <div ref={wrapperRef} className="unified-doc-wrapper relative">
      {/* 隐藏的图片文件上传控件 */}
      <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageFileChange} />

      {/* 右侧悬浮胶囊控制栈（仿拾卷右侧悬浮侧边栏交互：默认收起，点击可展开/收起完整排版工具栏） */}
      <aside
        aria-label="编辑器快捷工具胶囊"
        onMouseDown={(e) => e.preventDefault()}
        className="fixed right-4 sm:right-5 top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-2 rounded-full border border-[#C9C5FF] bg-white/95 p-1.5 shadow-[0_8px_28px_rgba(8,15,53,0.14)] backdrop-blur-md select-none"
      >
        <button
          type="button"
          onClick={() => {
            setToolbarOpen((v) => {
              const next = !v;
              if (next) setShowToc(false);
              return next;
            });
          }}
          title={toolbarOpen ? '收起排版与字号工具栏' : '展开排版与字号工具栏'}
          aria-label="排版与字号工具栏"
          aria-expanded={toolbarOpen}
          className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all cursor-pointer ${
            toolbarOpen
              ? 'border-[#0131CD] bg-[#E8EFFF] text-[#0131CD]'
              : 'border-[#E8EFFF] bg-white text-[#080F35]/75 hover:border-[#C9C5FF] hover:bg-[#E8EFFF] hover:text-[#0131CD]'
          }`}
        >
          <Type size={16} />
        </button>

        <button
          type="button"
          onClick={handleOpenAiImageModal}
          title="快捷 AI 生图"
          aria-label="快捷 AI 生图"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8EFFF] bg-white text-[#0131CD] hover:border-[#C9C5FF] hover:bg-[#E8EFFF] transition-all cursor-pointer"
        >
          <Wand2 size={16} />
        </button>

        <button
          type="button"
          onClick={() => insertComponentAtCursor('image')}
          title="插入本地图片"
          aria-label="插入本地图片"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8EFFF] bg-white text-[#080F35]/75 hover:border-[#C9C5FF] hover:bg-[#E8EFFF] hover:text-[#0131CD] transition-all cursor-pointer"
        >
          <ImageIcon size={16} />
        </button>

        <button
          type="button"
          onClick={() => {
            setShowToc((prev) => {
              const next = !prev;
              if (next) setToolbarOpen(false);
              return next;
            });
          }}
          title="显示/隐藏文档目录"
          aria-label="显示或隐藏文档目录"
          className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-all cursor-pointer ${
            showToc
              ? 'border-[#0131CD] bg-[#E8EFFF] text-[#0131CD]'
              : 'border-[#E8EFFF] bg-white text-[#080F35]/75 hover:border-[#C9C5FF] hover:bg-[#E8EFFF] hover:text-[#0131CD]'
          }`}
        >
          <ListTree size={16} />
          {tocItems.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B9FC01] px-1 text-[9.5px] font-bold text-[#080F35] border border-[#080F35]/20">
              {tocItems.length}
            </span>
          )}
        </button>

        <DocDockExtraButtons
          readingLayoutMode={readingLayoutMode}
          onToggleReadingLayout={onToggleReadingLayout}
          onExportPdf={onExportPdf}
          onExportMarkdown={onExportMarkdown}
        />

        <button
          type="button"
          onClick={() => {
            setToolbarOpen((v) => {
              const next = !v;
              if (next) setShowToc(false);
              return next;
            });
          }}
          title={toolbarOpen ? '收起工具栏侧边窗' : '展开工具栏侧边窗'}
          aria-label={toolbarOpen ? '收起工具栏侧边窗' : '展开工具栏侧边窗'}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0131CD] text-white shadow-xs transition-colors hover:bg-[#080F35] cursor-pointer"
        >
          {toolbarOpen ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
        </button>
      </aside>

      {/* 可展开/收起的右侧悬浮排版与插入工具栏侧边面板 */}
      {toolbarOpen && (
        <aside
          aria-label="文档排版与插入工具栏"
          onMouseDown={(e) => {
            const target = e.target as HTMLElement;
            if (!target.closest('select, input, textarea')) {
              e.preventDefault();
            }
          }}
          className="fixed right-[68px] sm:right-[74px] top-20 bottom-5 z-40 w-[min(340px,calc(100vw-6rem))] flex flex-col overflow-hidden rounded-2xl border border-[#C9C5FF] bg-white/95 backdrop-blur-md shadow-[0_16px_42px_rgba(8,15,53,0.16)] select-none"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E8EFFF] bg-[#E8EFFF] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-4 w-1 rounded-full bg-[#0131CD]" aria-hidden="true" />
              <h3 className="text-sm font-bold text-[#080F35]">排版与插入工具栏</h3>
            </div>
            <button
              type="button"
              onClick={() => setToolbarOpen(false)}
              title="收起工具栏"
              aria-label="收起工具栏"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#C9C5FF] bg-white text-[#080F35]/72 hover:bg-[#080F35] hover:text-white cursor-pointer transition-colors"
            >
              <X size={14} />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {/* 区块 1：大范围正文字号调节（12px – 36px） */}
            <section className="space-y-2.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/45 p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#080F35]">
                  <Type size={14} className="text-[#0131CD]" />
                  <span>正文字号调节</span>
                </span>
                <span className="rounded-full border border-[#C9C5FF] bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[#0131CD]">
                  {resolvedFontSizePx} px
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyBodyFontSizePx(resolvedFontSizePx - 1)}
                  disabled={resolvedFontSizePx <= 12}
                  aria-label="减小字号"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#C9C5FF] bg-white text-[#080F35] hover:border-[#0131CD] hover:text-[#0131CD] disabled:opacity-40 cursor-pointer"
                >
                  <Minus size={13} />
                </button>
                <input
                  type="range"
                  aria-label="正文字号滑块"
                  min={12}
                  max={36}
                  step={1}
                  value={resolvedFontSizePx}
                  onChange={(e) => applyBodyFontSizePx(Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer accent-[#0131CD]"
                />
                <button
                  type="button"
                  onClick={() => applyBodyFontSizePx(resolvedFontSizePx + 1)}
                  disabled={resolvedFontSizePx >= 36}
                  aria-label="增大字号"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#C9C5FF] bg-white text-[#080F35] hover:border-[#0131CD] hover:text-[#0131CD] disabled:opacity-40 cursor-pointer"
                >
                  <Plus size={13} />
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[12, 14, 16, 18, 20, 22, 24, 28, 32, 36].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => applyBodyFontSizePx(sz)}
                    className={`rounded-lg py-1 text-xs font-semibold transition-all cursor-pointer ${
                      resolvedFontSizePx === sz
                        ? 'bg-[#0131CD] text-white shadow-2xs'
                        : 'border border-[#C9C5FF] bg-white text-[#080F35] hover:border-[#0131CD] hover:text-[#0131CD]'
                    }`}
                  >
                    {sz}px
                  </button>
                ))}
              </div>
            </section>

            {/* 区块 2：字体与标题层级 */}
            <section className="space-y-2.5">
              <p className="text-xs font-bold text-[#080F35]/65">字体与标题层级</p>
              <select
                aria-label="正文字体"
                onChange={(e) => {
                  const font = e.target.value;
                  runSafeCmd((chain) => (font ? chain.setFontFamily(font) : chain.unsetFontFamily()));
                }}
                className="w-full text-[13px] px-2.5 py-1.5 rounded-xl border border-[#C9C5FF] bg-white text-[#080F35] outline-none focus:border-2 focus:border-[#0131CD] cursor-pointer font-medium"
                defaultValue=""
              >
                {BODY_FONT_OPTIONS.map((f) => (
                  <option key={f.label} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-5 gap-1.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/50 p-1">
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => runSafeCmd((chain) => chain.toggleHeading({ level: lvl }))}
                    className={`py-1.5 rounded-lg text-[13px] font-bold cursor-pointer transition-all ${
                      editor.isActive('heading', { level: lvl })
                        ? 'bg-[#0131CD] text-white shadow-xs'
                        : 'text-[#080F35] hover:bg-white hover:text-[#0131CD]'
                    }`}
                    title={`${lvl}级标题 (独立块占一行)`}
                  >
                    H{lvl}
                  </button>
                ))}
              </div>
            </section>

            {/* 区块 3：文字排版与标注 */}
            <section className="space-y-2">
              <p className="text-xs font-bold text-[#080F35]/65">文字排版与标注</p>
              <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runSafeCmd((chain) => chain.toggleBold())}
          className={`p-2 rounded-lg cursor-pointer ${
            editor.isActive('bold') ? 'bg-[#E8EFFF] text-[#0131CD] font-bold' : 'text-stone-600 hover:bg-stone-200/70'
          }`}
          title="加粗 (Ctrl+B)"
        >
          <Bold size={15} />
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runSafeCmd((chain) => chain.toggleUnderline())}
          className={`p-2 rounded-lg cursor-pointer ${
            editor.isActive('underline') ? 'bg-[#E8EFFF] text-[#0131CD]' : 'text-stone-600 hover:bg-stone-200/70'
          }`}
          title="下划线 (Ctrl+U)"
        >
          <UnderlineIcon size={15} />
        </button>

        {/* 项目符号列表 (无序列表 •) */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runSafeCmd((chain) => chain.toggleBulletList())}
          className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-all ${
            editor.isActive('bulletList')
              ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold shadow-2xs'
              : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/70'
          }`}
          title="项目符号列表 (• 圆点列表，再次点击取消)"
        >
          <List size={15} />
          <span>列表</span>
        </button>

        {/* 数字序号列表 (有序列表 1. 2. 3.，同章节自动顺延序号) */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => runSafeCmd((chain) => chain.toggleOrderedList())}
            className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-all ${
              editor.isActive('orderedList')
                ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold shadow-2xs'
                : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/70'
            }`}
            title="数字序号列表 (1. 2. 3. 排序列表，同章节内自动顺延编号)"
          >
            <ListOrdered size={15} />
            <span>序号</span>
          </button>

          {editor.isActive('orderedList') && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const isRestart = Boolean(editor.getAttributes('orderedList').restartNumbering);
                runSafeCmd((chain) =>
                  chain.updateAttributes('orderedList', {
                    restartNumbering: !isRestart,
                  })
                );
              }}
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium cursor-pointer transition-colors ${
                editor.getAttributes('orderedList').restartNumbering
                  ? 'bg-[#C9C5FF] text-[#080F35] ring-1 ring-[#C9C5FF]'
                  : 'bg-stone-100 text-stone-500 hover:bg-stone-200 hover:text-stone-800'
              }`}
              title={
                editor.getAttributes('orderedList').restartNumbering
                  ? '当前已强制从 1 开始，点击恢复自动顺延编号'
                  : '点击将当前列表强制从 1 重新编号'
              }
            >
              {editor.getAttributes('orderedList').restartNumbering ? '已重置为1' : '从1开始'}
            </button>
          )}
        </div>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            runSafeCmd((chain) => {
              const currentIndent = editor.getAttributes('paragraph').firstLineIndent;
              return chain.updateAttributes('paragraph', {
                firstLineIndent: currentIndent === '2em' ? null : '2em',
              });
            });
          }}
          className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 cursor-pointer ${
            editor.getAttributes('paragraph').firstLineIndent === '2em'
              ? 'bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]'
              : 'text-stone-600 hover:bg-stone-200/70'
          }`}
          title="首行缩进 2 字符"
        >
          <IndentIncrease size={14} />
          <span>首行缩进</span>
        </button>

        {/* 4. 颜色与高亮标注 */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setShowColorPicker(!showColorPicker);
              setShowHighlightPicker(false);
            }}
            className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 text-[#080F35]/75 hover:text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
          >
            <Palette size={14} className="text-[#0131CD]" />
            <span>文字颜色</span>
          </button>
          {showColorPicker && (
            <div
              className="absolute left-0 top-full mt-1.5 z-30 p-2.5 bg-white rounded-xl shadow-xl border border-stone-200 grid grid-cols-3 gap-1.5 w-48"
              onClick={(e) => e.stopPropagation()}
            >
              {PRESET_TEXT_COLORS.map((col) => (
                <button
                  key={col.name}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    runSafeCmd((chain) => chain.setColor(col.value));
                    setShowColorPicker(false);
                  }}
                  className="px-1.5 py-1 rounded text-[11px] text-stone-700 flex items-center gap-1.5 hover:bg-stone-50 cursor-pointer"
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.value }} />
                  <span className="truncate">{col.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setShowHighlightPicker(!showHighlightPicker);
              setShowColorPicker(false);
            }}
            className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 text-[#080F35]/75 hover:text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
          >
            <Highlighter size={14} className="text-[#0131CD]" />
            <span>划选标注</span>
          </button>
          {showHighlightPicker && (
            <div
              className="absolute left-0 top-full mt-1.5 z-30 p-2.5 bg-white rounded-xl shadow-xl border border-stone-200 grid grid-cols-2 gap-1.5 w-48"
              onClick={(e) => e.stopPropagation()}
            >
              {PRESET_HIGHLIGHT_COLORS.map((hl) => (
                <button
                  key={hl.name}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    runSafeCmd((chain) => chain.toggleHighlight({ color: hl.value }));
                    setShowHighlightPicker(false);
                  }}
                  style={{ backgroundColor: hl.value, color: hl.textColor }}
                  className="px-2 py-1 rounded text-[11px] font-medium text-center hover:opacity-90 cursor-pointer shadow-2xs"
                >
                  {hl.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 格式刷：单击单次刷，双击连续多次刷，Esc 取消 */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (formatPainterMode !== 'off') {
              setFormatPainterMode('off');
              return;
            }
            const captured = captureCurrentFormat();
            if (captured) {
              setCopiedFormat(captured);
              setFormatPainterMode('once');
            }
          }}
          onDoubleClick={() => {
            const captured = captureCurrentFormat();
            if (captured) {
              setCopiedFormat(captured);
              setFormatPainterMode('lock');
            }
          }}
          className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-all ${
            formatPainterMode === 'lock'
              ? 'bg-[#B9FC01] text-[#080F35] font-bold shadow-2xs'
              : formatPainterMode === 'once'
              ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold ring-1 ring-[#C9C5FF] shadow-2xs'
              : 'text-[#080F35]/75 hover:text-[#0131CD] hover:bg-[#E8EFFF]'
          }`}
          title="格式刷：单击刷一次，双击连续多次刷（按 Esc 退出）"
        >
          <Paintbrush
            size={14}
            className={
              formatPainterMode === 'lock'
                ? 'text-[#080F35]'
                : formatPainterMode === 'once'
                ? 'text-[#0131CD]'
                : 'text-[#0131CD]'
            }
          />
          <span>{formatPainterMode === 'lock' ? '连续刷' : '格式刷'}</span>
        </button>

        {/* 区域分隔与插入工具区 */}
        </div>
            </section>

            <section className="space-y-2">
              <p className="text-xs font-bold text-[#080F35]/65">插入组件与智能辅助</p>
              <div className="flex flex-wrap items-center gap-1.5">

        {/* 插入表格 */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertComponentAtCursor('table')}
          className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 text-[#080F35]/75 hover:text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
          title="在光标处插入数据表格"
        >
          <TableIcon size={15} className="text-[#0131CD]" />
          <span>表格</span>
        </button>

        {/* 插入本地图片或截图 */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertComponentAtCursor('image')}
          className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 text-[#080F35]/75 hover:text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
          title="在光标处插入图片（本地文件或截图粘贴）"
        >
          <ImageIcon size={15} className="text-[#0131CD]" />
          <span>图片</span>
        </button>

        {/* 快捷调用 AI 生图并插入占位 */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleOpenAiImageModal}
          className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 text-[#0131CD] bg-[#E8EFFF] hover:bg-[#C9C5FF]/45 border border-[#C9C5FF] cursor-pointer transition-colors"
          title="快捷 AI 生图：选中文字后点击可自动填入提示词，并在光标后插入图片"
        >
          <Wand2 size={15} className="text-[#0131CD]" />
          <span>AI生图</span>
        </button>

        {/* 插入 AI 提炼摘要卡片 */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertComponentAtCursor('ai-insight')}
          className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 text-[#080F35]/75 hover:text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
          title="在光标处插入 AI 洞察摘要卡片"
        >
          <Sparkles size={15} className="text-[#0131CD]" />
          <span>AI摘要</span>
        </button>

        {/* 插入代码块 */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertComponentAtCursor('code')}
          className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
            editor.isActive('codeBlock')
              ? 'bg-[#080F35] text-white font-bold'
              : 'text-[#080F35]/75 hover:text-[#0131CD] hover:bg-[#E8EFFF]'
          }`}
          title="在光标处插入等宽代码块"
        >
          <Code2 size={15} className={editor.isActive('codeBlock') ? 'text-[#B9FC01]' : 'text-[#080F35]'} />
          <span>代码</span>
        </button>

        {/* 插入引用块 */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertComponentAtCursor('quote')}
          className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
            editor.isActive('blockquote')
              ? 'bg-[#C9C5FF]/50 text-[#080F35] font-bold'
              : 'text-[#080F35]/75 hover:text-[#0131CD] hover:bg-[#E8EFFF]'
          }`}
          title="在光标处插入引用块 (Blockquote)"
        >
          <Quote size={15} className="text-[#0131CD]" />
          <span>引用</span>
        </button>

        {/* 快捷插入数学公式 (LaTeX / KaTeX) */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insertComponentAtCursor('math')}
          className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 text-[#080F35]/75 hover:text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
          title="在光标处插入数学公式 (LaTeX / KaTeX，支持 Attention / 矩阵 / 复杂积分)"
        >
          <Sigma size={15} className="text-[#0131CD]" />
          <span>公式</span>
        </button>

        {/* 交叉引用功能：选择文字自动检测内容并添加链接指向编号的图、表、公式 */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleOpenCrossRef}
            className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              showCrossRefPicker
                ? 'bg-[#E8EFFF] text-[#0131CD] font-bold'
                : 'text-stone-600 hover:text-[#0131CD] hover:bg-stone-200/70'
            }`}
            title="添加交叉引用链接：选择文字自动检测内容并链接到编号的图片、表格、公式"
          >
            <Link2 size={15} className="text-[#0131CD]" />
            <span>交叉引用</span>
          </button>

          {showCrossRefPicker && (
            <div
              className="absolute left-0 top-full mt-1.5 z-40 p-3 bg-white rounded-2xl shadow-2xl border border-stone-200 w-84 max-h-[380px] overflow-y-auto scrollbar-refined text-xs animate-in fade-in zoom-in-95"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-stone-100 mb-2">
                <div className="flex items-center gap-1.5 font-bold text-stone-800">
                  <BookmarkCheck size={14} className="text-[#0131CD]" />
                  <span>添加交叉引用链接</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCrossRefPicker(false)}
                  className="p-1 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>

              {/* 智能检测提示 */}
              {selectedText && (
                <div className="mb-2.5 p-2 rounded-xl bg-stone-50 border border-stone-200/70">
                  <span className="text-[10px] text-stone-400 block font-semibold mb-0.5">当前划选文字:</span>
                  <div className="text-stone-800 font-medium truncate italic text-[11px]">"{selectedText}"</div>
                  {recommendedItem && (
                    <div className="mt-1.5 pt-1.5 border-t border-stone-200/60 flex items-center justify-between">
                      <span className="text-[11px] text-[#080F35] font-bold flex items-center gap-1">
                        <Sparkle size={11} className="text-[#080F35] fill-[#B9FC01]" />
                        <span>智能匹配:</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleApplyCrossRef(recommendedItem)}
                        className="px-2 py-0.5 rounded-lg bg-[#B9FC01] hover:bg-[#B9FC01] text-[#080F35] font-bold text-[11px] shadow-2xs cursor-pointer flex items-center gap-1 transition-transform active:scale-95"
                      >
                        <span>链接至 {recommendedItem.numberLabel}</span>
                        <ArrowUpRight size={11} />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* 列表总览 */}
              {docItems.length === 0 ? (
                <div className="py-6 text-center text-stone-400">
                  当前文档中尚未插入图片、表格或公式
                </div>
              ) : (
                <div className="space-y-2">
                  {/* 图片列表 */}
                  {registryContextValue.images.length > 0 && (
                    <div>
                      <span className="text-[10px] text-stone-400 font-bold block mb-1">图片 (Images)</span>
                      <div className="space-y-1">
                        {registryContextValue.images.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleApplyCrossRef(item)}
                            className="w-full p-1.5 rounded-xl text-left hover:bg-[#E8EFFF] border border-transparent hover:border-[#C9C5FF] flex items-center justify-between group/ref cursor-pointer transition-colors"
                          >
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="px-1.5 py-0.5 rounded bg-[#E8EFFF] text-[#0131CD] font-bold text-[10px]">
                                {item.numberLabel}
                              </span>
                              <span className="text-stone-700 font-medium truncate">
                                {item.caption || '未命名图片'}
                              </span>
                            </div>
                            <span className="text-[10px] text-[#0131CD] opacity-0 group-hover/ref:opacity-100 font-semibold shrink-0">
                              引用 →
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 表格列表 */}
                  {registryContextValue.tables.length > 0 && (
                    <div>
                      <span className="text-[10px] text-stone-400 font-bold block mb-1">表格 (Tables)</span>
                      <div className="space-y-1">
                        {registryContextValue.tables.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleApplyCrossRef(item)}
                            className="w-full p-1.5 rounded-xl text-left hover:bg-[#B9FC01] border border-transparent hover:border-[#C9C5FF] flex items-center justify-between group/ref cursor-pointer transition-colors"
                          >
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="px-1.5 py-0.5 rounded bg-[#B9FC01] text-[#080F35] font-bold text-[10px]">
                                {item.numberLabel}
                              </span>
                              <span className="text-stone-700 font-medium truncate">
                                {item.caption || '数据表格'}
                              </span>
                            </div>
                            <span className="text-[10px] text-[#080F35] opacity-0 group-hover/ref:opacity-100 font-semibold shrink-0">
                              引用 →
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 公式列表 */}
                  {registryContextValue.maths.length > 0 && (
                    <div>
                      <span className="text-[10px] text-stone-400 font-bold block mb-1">公式 (Formulas)</span>
                      <div className="space-y-1">
                        {registryContextValue.maths.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleApplyCrossRef(item)}
                            className="w-full p-1.5 rounded-xl text-left hover:bg-[#E8EFFF] border border-transparent hover:border-[#080F35] flex items-center justify-between group/ref cursor-pointer transition-colors"
                          >
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="px-1.5 py-0.5 rounded bg-[#E8EFFF] text-[#080F35] font-bold text-[10px]">
                                {item.numberLabel}
                              </span>
                              <span className="text-stone-700 font-medium truncate">
                                {item.caption || item.latex?.slice(0, 20) || '数学公式'}
                              </span>
                            </div>
                            <span className="text-[10px] text-[#080F35] opacity-0 group-hover/ref:opacity-100 font-semibold shrink-0">
                              引用 →
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 超链接功能：支持添加、编辑与移除超链接，具有专属高辨识度科技蓝与药丸底色 */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleOpenLinkModal}
            className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              editor.isActive('link') || showLinkModal
                ? 'bg-[#E8EFFF] text-[#0131CD] font-bold'
                : 'text-stone-600 hover:text-[#0131CD] hover:bg-stone-200/70'
            }`}
            title="超链接：为选中文字添加链接，或在光标处插入链接 (支持新标签页打开与专属醒目样式)"
          >
            <LinkIcon size={15} className="text-[#0131CD]" />
            <span>链接</span>
          </button>

          {showLinkModal && (
            <div
              className="absolute right-0 top-full mt-1.5 z-40 p-3 bg-white rounded-2xl shadow-2xl border border-stone-200 w-88 text-xs animate-in fade-in zoom-in-95"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-stone-100 mb-2.5">
                <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setLinkTab('doc')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                      linkTab === 'doc'
                        ? 'bg-white text-[#0131CD] shadow-2xs'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    引用左侧文档
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinkTab('url')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                      linkTab === 'url'
                        ? 'bg-white text-[#0131CD] shadow-2xs'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    外部网页 (URL)
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLinkModal(false)}
                  className="p-1 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>

              {linkTab === 'doc' ? (
                <div className="space-y-2">
                  {!hasLinkSelection && (
                    <div>
                      <label className="text-[11px] text-stone-500 font-medium block mb-1">
                        显示文字
                      </label>
                      <input
                        type="text"
                        value={linkDisplayText}
                        onChange={(e) => setLinkDisplayText(e.target.value)}
                        placeholder="输入链接显示文字（留空默认《文档标题》）"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs text-stone-800 focus:outline-none focus:border-[#0131CD] focus:ring-1 focus:ring-[#0131CD]"
                      />
                    </div>
                  )}

                  <div>
                    {!hasLinkSelection && (
                      <label className="text-[11px] text-stone-500 font-medium block mb-1">
                        选择左侧文档
                      </label>
                    )}
                    <input
                      type="text"
                      value={docSearchQuery}
                      onChange={(e) => setDocSearchQuery(e.target.value)}
                      placeholder="搜索左侧文档标题或目录..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs text-stone-800 focus:outline-none focus:border-[#0131CD] focus:ring-1 focus:ring-[#0131CD]"
                      autoFocus={hasLinkSelection}
                    />
                  </div>

                  <div className="max-h-56 overflow-y-auto scrollbar-refined space-y-1">
                    {availableDocs.length === 0 ? (
                      <div className="py-5 text-center text-[11px] text-stone-400">
                        暂无其他可引用的左侧文档
                      </div>
                    ) : (
                      availableDocs
                        .filter((d) => {
                          const q = docSearchQuery.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            d.title.toLowerCase().includes(q) ||
                            (d.folderName || '').toLowerCase().includes(q)
                          );
                        })
                        .map((doc) => (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => handleInsertInternalDocLink(doc)}
                            className="w-full px-2.5 py-2 rounded-xl text-left hover:bg-[#E8EFFF]/80 border border-transparent hover:border-[#C9C5FF] flex items-center justify-between gap-2 transition-colors cursor-pointer group/doclink"
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <FileText size={13} className="text-[#0131CD] shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-stone-800 truncate group-hover/doclink:text-[#0131CD]">
                                  {doc.title || '无标题笔记'}
                                </div>
                                <div className="text-[10px] text-stone-400 flex items-center gap-1.5 mt-0.5">
                                  <span className="px-1.5 py-0.2 rounded bg-stone-100 text-stone-500">
                                    {doc.folderName || '未归档'}
                                  </span>
                                  <span>{doc.date}</span>
                                </div>
                              </div>
                            </div>
                            <span className="text-[10px] text-[#0131CD] opacity-0 group-hover/doclink:opacity-100 font-semibold shrink-0">
                              引用 →
                            </span>
                          </button>
                        ))
                    )}
                  </div>

                  <div className="pt-1 border-t border-stone-100 text-[10px] text-stone-400 flex items-center justify-between">
                    <span>插入后将自动同步至关系图谱与时间线</span>
                    {editor.isActive('link') && (
                      <button
                        type="button"
                        onClick={handleRemoveLink}
                        className="text-[#080F35] hover:underline cursor-pointer"
                      >
                        取消链接
                      </button>
                    )}
                  </div>
                </div>
              ) : (
              <div className="space-y-2.5">
                {!hasLinkSelection && (
                  <div>
                    <label className="text-[11px] text-stone-500 font-medium block mb-1">
                      显示文字
                    </label>
                    <input
                      type="text"
                      value={linkDisplayText}
                      onChange={(e) => setLinkDisplayText(e.target.value)}
                      placeholder="输入链接显示文字（留空则显示网址）..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs text-stone-800 focus:outline-none focus:border-[#0131CD] focus:ring-1 focus:ring-[#0131CD]"
                      autoFocus
                    />
                  </div>
                )}

                <div>
                  <label className="text-[11px] text-stone-500 font-medium block mb-1">
                    链接地址 (URL)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={linkInputUrl}
                      onChange={(e) => setLinkInputUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyLink();
                        }
                      }}
                      placeholder="https://example.com 或文档长链接..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs text-stone-800 focus:outline-none focus:border-[#0131CD] focus:ring-1 focus:ring-[#0131CD] font-mono"
                      autoFocus={hasLinkSelection}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  {editor.isActive('link') ? (
                    <button
                      type="button"
                      onClick={handleRemoveLink}
                      className="px-2 py-1 rounded-lg text-[#080F35] hover:bg-[#E8EFFF] flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer"
                    >
                      <Unlink size={12} />
                      <span>取消链接</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-1.5">
                    {linkInputUrl && (
                      <a
                        href={linkInputUrl.startsWith('http') ? linkInputUrl : `https://${linkInputUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg text-stone-500 hover:text-[#0131CD] hover:bg-stone-100 transition-colors cursor-pointer"
                        title="在新标签页测试打开"
                      >
                        <ExternalLink size={13} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowLinkModal(false)}
                      className="px-2.5 py-1 rounded-lg text-stone-600 hover:bg-stone-100 text-xs cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyLink}
                      className="px-3 py-1 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white font-medium text-xs shadow-xs cursor-pointer"
                    >
                      应用
                    </button>
                  </div>
                </div>
              </div>
              )}
            </div>
          )}
        </div>

        {/* 文档目录开关按钮：点击在右侧展开/收起 H1-H5 自动大纲目录 */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setShowToc((prev) => !prev)}
          className={`px-2.5 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
            showToc
              ? 'bg-[#E8EFFF] text-[#0131CD] font-bold'
              : 'text-stone-600 hover:text-[#0131CD] hover:bg-stone-200/70'
          }`}
          title="显示/隐藏文档大纲目录 (基于 H1-H5 标题自动生成)"
        >
          <ListTree size={15} className="text-[#0131CD]" />
          <span>目录</span>
          {tocItems.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] text-[11px] font-mono">
              {tocItems.length}
            </span>
          )}
        </button>
              </div>
            </section>
          </div>
        </aside>
      )}

      {/* 原生纯单一大文档画布：不因目录展开而挤压重排，始终保持完整宽度 */}
      <DocBlockRegistryContext.Provider value={registryContextValue}>
        <div
          onClick={handleCanvasClick}
          onMouseUp={() => {
            if (formatPainterMode !== 'off') {
              requestAnimationFrame(() => applyCopiedFormat());
            }
          }}
          className={`py-2 px-3 rounded-2xl border border-transparent hover:border-stone-200/70 focus-within:border-[#0131CD] focus-within:bg-[#E8EFFF]/5 transition-all ${
            formatPainterMode !== 'off' ? 'cursor-crosshair' : ''
          }`}
        >
          <EditorContent editor={editor} />
        </div>

        {/* 右侧悬浮文档目录栏 (不占用正文排版宽度，点击自动定位跳转) */}
        {showToc && (
          <aside
            aria-label="文档目录"
            className="fixed right-[68px] sm:right-[74px] top-24 z-40 w-64 max-h-[calc(100vh-140px)] flex flex-col rounded-2xl border border-[#C9C5FF] bg-white/95 backdrop-blur-md shadow-xl overflow-hidden animate-in fade-in slide-in-from-right-2 duration-150"
          >
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-stone-100 bg-stone-50/60">
                <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                  <ListTree size={13} className="text-[#0131CD]" />
                  <span>文档目录</span>
                  <span className="text-[10px] font-mono font-normal text-stone-400">
                    ({tocItems.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowToc(false)}
                  className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 cursor-pointer transition-colors"
                  title="关闭目录栏"
                >
                  <X size={12} />
                </button>
              </div>

              <div className="p-2 overflow-y-auto scrollbar-refined space-y-0.5">
                {tocItems.length === 0 ? (
                  <div className="py-6 px-3 text-center text-xs text-stone-400 leading-relaxed">
                    暂无标题目录
                    <div className="mt-1 text-[11px] text-stone-300">
                      使用上方 H1–H5 设置章节标题后将自动生成目录
                    </div>
                  </div>
                ) : (
                  tocItems.map((item) => {
                    const isActive = activeHeadingPos === item.pos;
                    const indentPx = (item.level - 1) * 12 + 8;
                    const levelStyle =
                      item.level === 1
                        ? 'font-bold text-stone-900 text-[13px]'
                        : item.level === 2
                        ? 'font-semibold text-stone-800 text-[12.5px]'
                        : item.level === 3
                        ? 'font-medium text-stone-700 text-xs'
                        : 'font-normal text-stone-500 text-xs';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => scrollToHeading(item.pos)}
                        style={{ paddingLeft: `${indentPx}px` }}
                        className={`w-full py-1.5 pr-2.5 rounded-lg text-left transition-all flex items-center gap-1.5 cursor-pointer group/toc ${
                          isActive
                            ? 'bg-[#E8EFFF] text-[#0131CD] border-l-2 border-[#0131CD]'
                            : 'hover:bg-stone-100/80 border-l-2 border-transparent'
                        }`}
                        title={`跳转至: ${item.text}`}
                      >
                        <span className="text-[10px] font-mono text-stone-300 group-hover/toc:text-[#0131CD] shrink-0">
                          H{item.level}
                        </span>
                        <span className={`truncate ${isActive ? 'text-[#0131CD] font-semibold' : levelStyle}`}>
                          {item.text}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>
          )}
      </DocBlockRegistryContext.Provider>
      {/* AI 快捷生图输入弹窗 */}
      <Modal
        isOpen={showAiImageModal}
        onClose={() => {
          if (!aiImageSubmitting) setShowAiImageModal(false);
        }}
        title="AI 快捷生图"
        description="输入正向提示词（若已框选正文文字将自动填入），生成占位将插入在光标后。"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmitAiImage} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-stone-700 mb-1">
              正向提示词 (Prompt) <span className="text-[#080F35]">*</span>
            </label>
            <textarea
              rows={4}
              value={aiImagePrompt}
              onChange={(e) => setAiImagePrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  void handleSubmitAiImage();
                }
              }}
              placeholder="描述你想生成的配图内容（支持 Ctrl+Enter 快速提交）..."
              className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:border-[#0131CD] focus:outline-none text-stone-800 resize-y"
              autoFocus
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-stone-700">生图模型（与图像工坊及场景控制一致）</label>
              <label className="inline-flex items-center gap-1 text-[11px] text-stone-500 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showAllAiModels}
                  onChange={(e) => setShowAllAiModels(e.target.checked)}
                  className="accent-[#0131CD]"
                />
                <span>显示全部模型</span>
              </label>
            </div>
            {aiImageModelsLoading && aiImageModels.length === 0 ? (
              <div className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-stone-500 text-xs flex items-center gap-2">
                <span className="w-3 h-3 rounded-full border-2 border-[#0131CD] border-t-transparent animate-spin inline-block" />
                <span>正在加载可用生图模型，请稍候...</span>
              </div>
            ) : aiImageModelHierarchy.length > 0 ? (
              <CascadeModelSelector
                hierarchy={aiImageModelHierarchy}
                providerId={selectedAiPair.providerId}
                modelId={selectedAiPair.modelId}
                onChange={(pid, mid) => setSelectedAiModelKey(makeModelKey(pid, mid))}
                placeholder="选择生图模型..."
                emptyText="暂无符合条件的图像模型"
              />
            ) : (
              <div className="w-full px-3 py-2 rounded-xl border border-[#C9C5FF] bg-[#C9C5FF]/70 text-[#080F35] text-xs flex items-center justify-between gap-2">
                <span>未检测到可用生图模型</span>
                <button
                  type="button"
                  onClick={() => void loadAiImageModels()}
                  className="text-[#0131CD] hover:underline font-semibold cursor-pointer"
                >
                  重新加载
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                画面比例 <span className="text-[11px] font-normal text-stone-400">({aiImageAspectRatio})</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(['1:1', '16:9', '9:16', '4:3', '3:4'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAiImageAspectRatio(ratio)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                      aiImageAspectRatio === ratio
                        ? 'border-[#0131CD] bg-[#E8EFFF] text-[#0131CD]'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            {/gemini/i.test(selectedAiPair.modelId || '') && (
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  清晰度档位 (imageSize)
                </label>
                <select
                  value={aiImageSize}
                  onChange={(e) => setAiImageSize(e.target.value as '' | '1K' | '2K' | '4K')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs text-stone-800 focus:border-[#0131CD] focus:outline-none"
                >
                  <option value="">默认（由服务端决定）</option>
                  <option value="1K">1K</option>
                  <option value="2K">2K</option>
                  <option value="4K">4K</option>
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                反向提示词 (Negative Prompt，可选)
                {/gemini/i.test(selectedAiPair.modelId || '') && (
                  <span className="ml-1 text-[10px] font-normal text-[#0131CD]">将自动语义拼接</span>
                )}
              </label>
              <input
                type="text"
                value={aiNegativePrompt}
                onChange={(e) => setAiNegativePrompt(e.target.value)}
                placeholder="如：blurry, low quality, distorted, watermark"
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 focus:border-[#0131CD] focus:outline-none text-stone-800"
              />
            </div>
          </div>

          {aiImageError && (
            <div className="text-[11px] text-[#080F35] bg-[#E8EFFF] border border-[#080F35] rounded-lg px-2.5 py-1.5">
              {aiImageError}
            </div>
          )}

          <div className="pt-1 flex justify-end gap-2">
            <button
              type="button"
              disabled={aiImageSubmitting}
              onClick={() => setShowAiImageModal(false)}
              className="px-3.5 py-1.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 cursor-pointer disabled:opacity-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={aiImageSubmitting || (aiImageModelsLoading && aiImageModels.length === 0) || aiImageModels.length === 0}
              className="px-4 py-1.5 rounded-xl bg-[#0131CD] hover:bg-[#0131CD] text-white font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
            >
              <Wand2 size={13} />
              <span>
                {aiImageSubmitting
                  ? '正在提交...'
                  : aiImageModelsLoading && aiImageModels.length === 0
                    ? '模型加载中...'
                    : '开始生成'}
              </span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
