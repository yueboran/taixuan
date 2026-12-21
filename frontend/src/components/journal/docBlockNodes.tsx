/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 统一大文档流专用 TipTap 块级节点扩展 (TipTap Block NodeViews)
 * 支持将表格、自定义图片、AI摘要、代码块、外部链接、待办事项作为原子块嵌入正文流中
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { TableBlockComponent } from './TableBlockComponent';
import { ResizableBlockBox } from './ResizableBlockBox';
import {
  Sparkles,
  Globe,
  ExternalLink,
  Code2,
  CheckSquare,
  Lock,
  Unlock,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Maximize2,
  Edit3,
  Copy,
  Check,
  Sigma,
  HelpCircle,
  X,
  Crop,
  Pencil,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react';
import { renderRichContentHtml } from './CardBlockEditor';
import { useDocBlockRegistry } from './docBlockRegistry';
import { ImageEditorModal } from './ImageEditorModal';

// =========================================================================
// 1. 表格块节点扩展 (TableBlockNode - 支持内部退出/打开编辑、自动编号与题注)
// =========================================================================

const TableBlockView: React.FC<any> = ({ node, updateAttributes, deleteNode }) => {
  const content = node.attrs.content || '';
  const caption = node.attrs.caption || '';
  const fontSizeClass = node.attrs.fontSizeClass || 'text-[18px] leading-relaxed';
  const width = node.attrs.width || '100%';
  const height = node.attrs.height || 'auto';
  const scale = node.attrs.scale || 1;
  const align = node.attrs.align || 'center';
  const id = node.attrs.id;

  const { getItemNumber } = useDocBlockRegistry();
  const currentId = node.attrs.id || id;
  const tblNumber = getItemNumber(currentId, 'table', caption);
  const numberLabel = `表 ${tblNumber}`;

  // 内部编辑模式状态控制：初次插入空表格为编辑态，已有内容默认展示态
  const [isEditing, setIsEditing] = useState<boolean>(!content);

  useEffect(() => {
    if (!node.attrs.id) {
      updateAttributes({ id: `tbl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` });
    }
  }, [node.attrs.id]);

  return (
    <NodeViewWrapper
      className="my-3 select-none w-full block"
      data-node-type="table-block"
      data-block-ref-id={node.attrs.id || id}
    >
      <ResizableBlockBox
        id={node.attrs.id || id}
        width={width}
        height="auto"
        scale={scale}
        align={align as any}
        lockRatio={false}
        autoHeight={true}
        minWidth={300}
        minHeight={60}
        onResizeEnd={(finalW) => updateAttributes({ width: finalW, height: 'auto' })}
        onScaleEnd={(finalW, finalScale) =>
          updateAttributes({ width: finalW, height: 'auto', scale: finalScale })
        }
        isEditing={isEditing}
        onToggleEdit={(editing) => setIsEditing(editing)}
        className="my-1"
      >
        {({ style }) => (
          <div
            style={style}
            className="w-full"
            onClick={() => !isEditing && setIsEditing(true)}
          >
            <TableBlockComponent
              content={content}
              caption={caption}
              numberLabel={numberLabel}
              onUpdateCaption={(c) => updateAttributes({ caption: c })}
              isEditing={isEditing}
              onFinishEdit={() => setIsEditing(false)}
              fontSizeClass={fontSizeClass}
              onUpdateContent={(newContent) => updateAttributes({ content: newContent })}
              onAutoFitLayout={(targetWidth) =>
                updateAttributes({ width: targetWidth || '100%', height: 'auto', scale: 1 })
              }
              onDeleteBlock={() => deleteNode()}
            />
          </div>
        )}
      </ResizableBlockBox>
    </NodeViewWrapper>
  );
};

export const TableBlockNode = Node.create({
  name: 'tableBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-id') || null,
        renderHTML: (attrs) => (attrs.id ? { 'data-id': attrs.id } : {}),
      },
      content: { default: '' },
      caption: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-caption') || '',
        renderHTML: (attrs) => (attrs.caption ? { 'data-caption': attrs.caption } : {}),
      },
      fontSizeClass: { default: 'text-[18px] leading-relaxed' },
      width: {
        default: '100%',
        parseHTML: (el) => el.getAttribute('data-width') || '100%',
        renderHTML: (attrs) => (attrs.width ? { 'data-width': attrs.width } : {}),
      },
      height: {
        default: 'auto',
        parseHTML: (el) => el.getAttribute('data-height') || 'auto',
        renderHTML: (attrs) => (attrs.height && attrs.height !== 'auto' ? { 'data-height': attrs.height } : {}),
      },
      scale: {
        default: 1,
        parseHTML: (el) => {
          const val = parseFloat(el.getAttribute('data-scale') || '1');
          return Number.isFinite(val) && val > 0 ? val : 1;
        },
        renderHTML: (attrs) =>
          attrs.scale && attrs.scale !== 1 ? { 'data-scale': String(attrs.scale) } : {},
      },
      align: {
        default: 'center',
        parseHTML: (el) => el.getAttribute('data-align') || 'center',
        renderHTML: (attrs) => (attrs.align ? { 'data-align': attrs.align } : {}),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-node-type="table-block"]',
        getAttrs: (element) => {
          const el = element as HTMLElement;
          return {
            id: el.getAttribute('data-id') || null,
            content: el.getAttribute('data-content') || '',
            caption: el.getAttribute('data-caption') || '',
            fontSizeClass: el.getAttribute('data-font-size-class') || 'text-[18px] leading-relaxed',
            width: el.getAttribute('data-width') || '100%',
            height: el.getAttribute('data-height') || 'auto',
            scale: parseFloat(el.getAttribute('data-scale') || '1') || 1,
            align: el.getAttribute('data-align') || 'center',
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-node-type': 'table-block',
        'data-id': HTMLAttributes['data-id'] ?? HTMLAttributes.id ?? '',
        'data-content': HTMLAttributes['data-content'] ?? HTMLAttributes.content ?? '',
        'data-caption': HTMLAttributes['data-caption'] ?? HTMLAttributes.caption ?? '',
        'data-font-size-class': HTMLAttributes['data-font-size-class'] ?? HTMLAttributes.fontSizeClass ?? '',
        'data-width': HTMLAttributes['data-width'] ?? HTMLAttributes.width ?? '100%',
        'data-height': HTMLAttributes['data-height'] ?? HTMLAttributes.height ?? '',
        'data-scale':
          HTMLAttributes['data-scale'] ??
          (HTMLAttributes.scale && HTMLAttributes.scale !== 1 ? String(HTMLAttributes.scale) : ''),
        'data-align': HTMLAttributes['data-align'] ?? HTMLAttributes.align ?? 'center',
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(TableBlockView);
  },
});

// =========================================================================
// 2. 自定义图片块节点扩展 (ImageBlockNode - 支持自定义宽高度数值、比例锁定与去外框)
// =========================================================================

/** 将图片写入系统剪贴板（优先写入 PNG 图像二进制，支持跨应用 Ctrl+V 粘贴） */
async function copyImageToClipboard(imgSrc: string, imgEl?: HTMLImageElement | null): Promise<'image' | 'url'> {
  if (!imgSrc) throw new Error('图片地址为空');
  const canWriteItem = typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof ClipboardItem !== 'undefined';

  if (canWriteItem) {
    try {
      let pngBlob: Blob | null = null;
      if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = imgEl.naturalWidth;
        canvas.height = imgEl.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(imgEl, 0, 0);
          pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        }
      }
      if (!pngBlob) {
        const res = await fetch(imgSrc);
        const rawBlob = await res.blob();
        if (rawBlob.type === 'image/png') {
          pngBlob = rawBlob;
        } else {
          const bmp = await createImageBitmap(rawBlob);
          const canvas = document.createElement('canvas');
          canvas.width = bmp.width;
          canvas.height = bmp.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(bmp, 0, 0);
            pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
          }
          bmp.close();
        }
      }
      if (pngBlob) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
        return 'image';
      }
    } catch {
      // 跨域或环境受限时自动降级为复制链接
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(imgSrc);
    return 'url';
  }
  throw new Error('当前环境不支持剪贴板写入');
}

const ImageBlockView: React.FC<any> = ({ node, updateAttributes, deleteNode, editor, selected }) => {
  const {
    id,
    src,
    caption = '',
    widthPercent = 100,
    width = '',
    height = '',
    align = 'center',
    lockRatio = false,
    generatingJobId = '',
    generatingPrompt = '',
  } = node.attrs;

  const { getItemNumber } = useDocBlockRegistry();
  const currentId = node.attrs.id || id;
  const imgNumber = getItemNumber(currentId, 'image', src);
  const numberLabel = `图 ${imgNumber}`;

  // 内部编辑模式状态控制：初次插入无图片为编辑态，已有图片默认展示态
  const [isEditing, setIsEditing] = useState<boolean>(!src && !generatingJobId);
  const isLocalSrc = Boolean(src && (src.startsWith('blob:') || src.startsWith('data:')));
  const [imgLoaded, setImgLoaded] = useState<boolean>(isLocalSrc);
  const [imgError, setImgError] = useState<boolean>(false);
  const [retryToken, setRetryToken] = useState<number>(0);
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string>('');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const copyFeedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setImgError(false);
    if (!src) {
      setImgLoaded(false);
      return;
    }
    if (src.startsWith('blob:') || src.startsWith('data:')) {
      setImgLoaded(true);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setImgLoaded(true);
    } else {
      setImgLoaded(false);
    }
  }, [src, retryToken]);

  const showCopyNotice = (msg: string) => {
    setCopyFeedback(msg);
    if (copyFeedbackTimerRef.current) window.clearTimeout(copyFeedbackTimerRef.current);
    copyFeedbackTimerRef.current = window.setTimeout(() => setCopyFeedback(''), 1800);
  };

  const handleCopyImage = async () => {
    if (!src) return;
    try {
      const kind = await copyImageToClipboard(src, imgRef.current);
      showCopyNotice(kind === 'image' ? '已复制图片' : '已复制图片链接');
    } catch {
      showCopyNotice('复制失败');
    }
  };

  const handleCopyImageUrl = async () => {
    if (!src) return;
    try {
      await navigator.clipboard.writeText(src);
      showCopyNotice('已复制图片链接');
    } catch {
      showCopyNotice('复制失败');
    }
  };

  // 监听点击外部区域以关闭右键菜单并更新焦点态
  useEffect(() => {
    const handleDocMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-image-context-menu="true"]')) {
        setContextMenu(null);
      }
      if (wrapperRef.current && target && !wrapperRef.current.contains(target)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleDocMouseDown);
    return () => {
      document.removeEventListener('mousedown', handleDocMouseDown);
      if (copyFeedbackTimerRef.current) window.clearTimeout(copyFeedbackTimerRef.current);
    };
  }, []);

  // 选中图片时支持 Ctrl+C / Cmd+C 复制图片到系统剪贴板
  useEffect(() => {
    if (!src || (!selected && !isFocused && !isEditing)) return;

    const isTextInputActive = () => {
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return true;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return true;
      return false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'c') {
        if (isTextInputActive()) return;
        e.preventDefault();
        e.stopPropagation();
        void handleCopyImage();
      } else if (e.key === 'Escape' && contextMenu) {
        setContextMenu(null);
      }
    };

    const handleCopyEvent = (e: ClipboardEvent) => {
      if (isTextInputActive()) return;
      e.preventDefault();
      e.stopPropagation();
      void handleCopyImage();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('copy', handleCopyEvent, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('copy', handleCopyEvent, true);
    };
  }, [src, selected, isFocused, isEditing, contextMenu]);

  // AI 生图占位轮询状态
  const [genStageLabel, setGenStageLabel] = useState<string>('正在提交生图任务...');
  const [genError, setGenError] = useState<string>('');
  const [genElapsedMs, setGenElapsedMs] = useState<number>(0);
  const genStartedAtRef = useRef<number | null>(null);
  const cancelledByButtonRef = useRef<boolean>(false);
  const genFinishedRef = useRef<boolean>(false);
  const updateAttributesRef = useRef(updateAttributes);
  updateAttributesRef.current = updateAttributes;
  const editorRef = useRef(editor);
  editorRef.current = editor;
  const currentIdRef = useRef(currentId);
  currentIdRef.current = currentId;

  useEffect(() => {
    if (!generatingJobId || src) return;
    if (!genStartedAtRef.current) {
      genStartedAtRef.current = Date.now();
    }
    genFinishedRef.current = false;
    cancelledByButtonRef.current = false;

    if (generatingJobId.startsWith('error:')) {
      genFinishedRef.current = true;
      setGenError(generatingJobId.slice('error:'.length) || '提交生成任务失败');
      return;
    }

    setGenError('');
    const isPendingSubmit = generatingJobId.startsWith('pending:');
    setGenStageLabel(isPendingSubmit ? '正在提交生图任务...' : '正在连接图像模型进行绘制...');

    const tickTimer = window.setInterval(() => {
      if (!genFinishedRef.current && genStartedAtRef.current) {
        setGenElapsedMs(Date.now() - genStartedAtRef.current);
      }
    }, 100);

    if (isPendingSubmit) {
      return () => {
        window.clearInterval(tickTimer);
      };
    }

    let stopped = false;
    const pollJob = async () => {
      if (stopped || genFinishedRef.current) return;
      try {
        const res = await fetch(`/opencode-api/image-studio/jobs/${encodeURIComponent(generatingJobId)}`);
        if (!res.ok) {
          if (res.status === 404) {
            genFinishedRef.current = true;
            setGenError('生成任务已取消或不存在');
          }
          return;
        }
        const job = await res.json();
        if (stopped) return;
        if (job.stageLabel) setGenStageLabel(job.stageLabel);
        if (job.startedAt) genStartedAtRef.current = job.startedAt;

        if (job.status === 'succeeded' && job.imageUrl) {
          genFinishedRef.current = true;
          setGenStageLabel('正在下载并渲染高清成图...');
          const finalizeImage = () => {
            if (stopped) return;
            updateAttributesRef.current({
              src: job.imageUrl,
              generatingJobId: '',
              generatingPrompt: '',
              lockRatio: true,
            });
            setIsEditing(false);
          };
          // 预加载并解码图片后再替换占位卡片，失败则重试并最终回退到 img 标签自带加载骨架
          const loadWithRetry = (retryLeft: number) => {
            if (stopped) return;
            const preloader = new Image();
            preloader.onload = () => {
              if (typeof preloader.decode === 'function') {
                preloader.decode().then(finalizeImage).catch(finalizeImage);
              } else {
                finalizeImage();
              }
            };
            preloader.onerror = () => {
              if (retryLeft > 0 && !stopped) {
                window.setTimeout(() => loadWithRetry(retryLeft - 1), 600);
              } else if (!stopped) {
                finalizeImage();
              }
            };
            preloader.src = job.imageUrl;
          };
          loadWithRetry(2);
        } else if (job.status === 'failed') {
          genFinishedRef.current = true;
          setGenError(job.error || '图片生成失败');
        }
      } catch {
        // 忽略单次网络抖动
      }
    };

    void pollJob();
    const pollTimer = window.setInterval(() => {
      void pollJob();
    }, 1000);

    return () => {
      stopped = true;
      window.clearInterval(tickTimer);
      window.clearInterval(pollTimer);
      // 若通过键盘 Backspace/Delete 删除了占位节点，自动取消后端生成任务
      const curEditor = editorRef.current;
      const curId = currentIdRef.current;
      if (
        !genFinishedRef.current &&
        !cancelledByButtonRef.current &&
        !generatingJobId.startsWith('pending:') &&
        !generatingJobId.startsWith('error:') &&
        curEditor &&
        !curEditor.isDestroyed
      ) {
        window.setTimeout(() => {
          if (curEditor.isDestroyed) return;
          let stillExists = false;
          curEditor.state.doc.descendants((n: any) => {
            if (n.type.name === 'imageBlock' && (n.attrs?.id === curId || n.attrs?.generatingJobId === generatingJobId)) {
              stillExists = true;
              return false;
            }
          });
          if (!stillExists) {
            void fetch(`/opencode-api/image-studio/jobs/${encodeURIComponent(generatingJobId)}`, {
              method: 'DELETE',
            }).catch(() => {});
          }
        }, 0);
      }
    };
  }, [generatingJobId, src]);

  const handleCancelAndDelete = () => {
    cancelledByButtonRef.current = true;
    genFinishedRef.current = true;
    if (generatingJobId && !generatingJobId.startsWith('pending:') && !generatingJobId.startsWith('error:')) {
      void fetch(`/opencode-api/image-studio/jobs/${encodeURIComponent(generatingJobId)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
    deleteNode();
  };

  // 图片高级裁剪与画笔编辑画板弹窗状态
  const [isEditorModalOpen, setIsEditorModalOpen] = useState<boolean>(false);
  const [editorModalMode, setEditorModalMode] = useState<'brush' | 'crop'>('brush');

  useEffect(() => {
    if (!node.attrs.id) {
      updateAttributes({ id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` });
    }
  }, [node.attrs.id]);

  const [inputWidth, setInputWidth] = useState<string>(() => {
    if (width) return String(width);
    if (widthPercent && widthPercent !== 100) return `${widthPercent}%`;
    return '100%';
  });
  const [inputHeight, setInputHeight] = useState<string>(() => {
    if (height && height !== 'auto') return String(height);
    return 'auto';
  });
  const [isLocked, setIsLocked] = useState<boolean>(lockRatio === true);

  // 当外部属性变化时同步输入框
  useEffect(() => {
    if (width) setInputWidth(String(width));
    else if (widthPercent && widthPercent !== 100) setInputWidth(`${widthPercent}%`);
    else setInputWidth('100%');

    if (height && height !== 'auto') setInputHeight(String(height));
    else setInputHeight('auto');
  }, [width, height, widthPercent]);

  // 应用宽度输入
  const handleApplyWidth = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) {
      updateAttributes({ width: '100%', widthPercent: 100 });
      setInputWidth('100%');
      return;
    }
    const finalVal = /^\d+$/.test(trimmed) ? `${trimmed}px` : trimmed;
    updateAttributes({ width: finalVal });
    setInputWidth(finalVal);
  };

  // 应用高度输入
  const handleApplyHeight = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed || trimmed === 'auto') {
      updateAttributes({ height: 'auto' });
      setInputHeight('auto');
      return;
    }
    const finalVal = /^\d+$/.test(trimmed) ? `${trimmed}px` : trimmed;
    updateAttributes({ height: finalVal });
    setInputHeight(finalVal);
  };

  // 快捷设置百分比
  const handleSetPercent = (pct: number) => {
    const wVal = pct === 100 ? '100%' : `${pct}%`;
    updateAttributes({
      widthPercent: pct,
      width: wVal,
      height: 'auto',
    });
    setInputWidth(wVal);
    setInputHeight('auto');
  };

  // 顶部轻盈浮动控制栏与【完成图片编辑】按钮
  const topToolbar = isEditing ? (
    <div className="inline-flex flex-wrap items-center gap-1.5 text-xs text-stone-600 bg-white/95 backdrop-blur-md border border-stone-200/90 rounded-xl px-2.5 py-1 shadow-sm mb-1.5 opacity-90 hover:opacity-100 transition-opacity">
      {/* 宽数值编辑 */}
      <div className="flex items-center gap-1">
        <span className="text-[11px] font-semibold text-stone-500">宽:</span>
        <input
          type="text"
          value={inputWidth}
          onChange={(e) => setInputWidth(e.target.value)}
          onBlur={(e) => handleApplyWidth(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleApplyWidth((e.target as HTMLInputElement).value);
          }}
          className="w-16 px-1.5 py-0.5 text-xs text-center font-mono border border-stone-200 rounded-md bg-stone-50 hover:bg-white focus:bg-white focus:border-[#0131CD] outline-none transition-colors"
          title="输入图片宽度数值，如 600px、80%、100% 或直接输入数字"
        />
      </div>

      {/* 高数值编辑 */}
      <div className="flex items-center gap-1">
        <span className="text-[11px] font-semibold text-stone-500">高:</span>
        <input
          type="text"
          value={inputHeight}
          onChange={(e) => setInputHeight(e.target.value)}
          onBlur={(e) => handleApplyHeight(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleApplyHeight((e.target as HTMLInputElement).value);
          }}
          className="w-16 px-1.5 py-0.5 text-xs text-center font-mono border border-stone-200 rounded-md bg-stone-50 hover:bg-white focus:bg-white focus:border-[#0131CD] outline-none transition-colors"
          title="输入图片高度数值，如 400px、auto 或直接输入数字"
        />
      </div>

      {/* 等比锁定切换 */}
      <button
        type="button"
        onClick={() => {
          const next = !isLocked;
          setIsLocked(next);
          updateAttributes({ lockRatio: next });
        }}
        className={`p-1 rounded transition-colors ${
          isLocked ? 'text-[#0131CD] bg-[#E8EFFF] hover:bg-[#E8EFFF]' : 'text-stone-400 hover:bg-stone-100'
        }`}
        title={isLocked ? '等比长宽比已锁定（点击解锁自由拉伸）' : '自由长宽比已解锁（拖动两侧与上下可自由拉伸图片）'}
      >
        {isLocked ? <Lock size={12} /> : <Unlock size={12} />}
      </button>

      <span className="w-px h-3.5 bg-stone-200" />

      {/* 快捷比例预设 */}
      <div className="flex items-center gap-0.5">
        {[100, 75, 50].map((pct) => (
          <button
            key={pct}
            type="button"
            onClick={() => handleSetPercent(pct)}
            className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
              inputWidth === `${pct}%`
                ? 'bg-stone-800 text-white font-bold'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            {pct}%
          </button>
        ))}
      </div>

      <span className="w-px h-3.5 bg-stone-200" />

      {/* 对齐方式 */}
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => updateAttributes({ align: 'left' })}
          className={`p-1 rounded cursor-pointer ${align === 'left' ? 'bg-[#E8EFFF] text-[#0131CD]' : 'text-stone-400 hover:text-stone-700'}`}
          title="居左对齐"
        >
          <AlignLeft size={12} />
        </button>
        <button
          type="button"
          onClick={() => updateAttributes({ align: 'center' })}
          className={`p-1 rounded cursor-pointer ${align === 'center' ? 'bg-[#E8EFFF] text-[#0131CD]' : 'text-stone-400 hover:text-stone-700'}`}
          title="居中对齐"
        >
          <AlignCenter size={12} />
        </button>
        <button
          type="button"
          onClick={() => updateAttributes({ align: 'right' })}
          className={`p-1 rounded cursor-pointer ${align === 'right' ? 'bg-[#E8EFFF] text-[#0131CD]' : 'text-stone-400 hover:text-stone-700'}`}
          title="居右对齐"
        >
          <AlignRight size={12} />
        </button>
      </div>

      <span className="w-px h-3.5 bg-stone-200" />

      {/* 裁剪与画笔编辑按钮 */}
      <div className="flex items-center gap-1 bg-stone-100/90 px-1 py-0.5 rounded-lg border border-stone-200">
        <button
          type="button"
          onClick={() => {
            setEditorModalMode('crop');
            setIsEditorModalOpen(true);
          }}
          className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium text-stone-700 hover:text-[#080F35] hover:bg-[#C9C5FF] transition-colors cursor-pointer"
          title="裁剪图片 (自由矩形、1:1、4:3、16:9 裁剪)"
        >
          <Crop size={12} className="text-[#080F35]" />
          <span>裁剪</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setEditorModalMode('brush');
            setIsEditorModalOpen(true);
          }}
          className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium text-stone-700 hover:text-[#0131CD] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
          title="画笔标注 (自由涂鸦、方框框选、箭头指示)"
        >
          <Pencil size={12} className="text-[#0131CD]" />
          <span>画笔</span>
        </button>
      </div>

      <span className="w-px h-3.5 bg-stone-200" />

      {/* 复制图片 */}
      {src && (
        <button
          type="button"
          onClick={() => void handleCopyImage()}
          className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium text-[#0131CD] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
          title="复制图片到剪贴板 (Ctrl+C)"
        >
          {copyFeedback ? <Check size={12} /> : <Copy size={12} />}
          <span>{copyFeedback || '复制'}</span>
        </button>
      )}

      {/* 删除图片 */}
      <button
        type="button"
        onClick={() => deleteNode()}
        className="text-stone-400 hover:text-[#080F35] p-1 rounded hover:bg-[#E8EFFF] text-[11px] transition-colors cursor-pointer mr-1"
        title="删除图片"
      >
        <Trash2 size={12} />
      </button>

      {/* 完成图片编辑按钮 */}
      <button
        type="button"
        onClick={() => setIsEditing(false)}
        className="px-2.5 py-1 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white font-semibold text-[11px] flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
        title="完成图片调整并退出编辑状态"
      >
        <Check size={11} strokeWidth={2.5} />
        <span>完成图片编辑</span>
      </button>
    </div>
  ) : null;

  // 底部学术级题注与名称编辑区域
  const bottomCaption = isEditing ? (
    <div className="mt-1.5 flex items-center justify-center">
      <div className="inline-flex items-center gap-1.5 max-w-[90%] transition-opacity bg-stone-50/70 border border-stone-200/80 rounded-lg px-2 py-0.5">
        {caption && caption.trim() && (
          <span className="px-1.5 py-0.5 rounded bg-[#E8EFFF] text-[#0131CD] font-bold text-xs select-none">
            {numberLabel}
          </span>
        )}
        <input
          type="text"
          value={caption || ''}
          onChange={(e) => updateAttributes({ caption: e.target.value })}
          placeholder="添加图片说明 (可选)..."
          className="text-[16px] text-stone-600 placeholder:text-stone-300 placeholder:italic bg-transparent border-0 ring-0 focus:ring-0 focus:outline-none outline-none py-0.5 px-1.5 w-auto min-w-[140px] max-w-[520px] transition-all font-normal leading-relaxed"
          style={{ fontSize: '16px', fontWeight: 400, lineHeight: 1.6, boxShadow: 'none' }}
        />
        {caption && (
          <button
            type="button"
            onClick={() => updateAttributes({ caption: '' })}
            className="text-stone-300 hover:text-stone-500 p-0.5 rounded-full hover:bg-stone-200 transition-colors cursor-pointer shrink-0"
            title="清空说明"
          >
            <X size={12} />
          </button>
        )}
      </div>
    </div>
  ) : (
    <div
      onClick={() => setIsEditing(true)}
      className="mt-1.5 flex items-center justify-center gap-2 text-center text-[15px] text-stone-700 font-serif cursor-pointer hover:opacity-85 transition-opacity"
      title="点击就地编辑图片说明"
    >
      <span className="px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#0131CD] font-bold text-xs font-sans">
        {numberLabel}
      </span>
      <span className="text-stone-700 font-medium">
        {caption || '图片展示'}
      </span>
    </div>
  );

  // 若处于 AI 生图占位状态（尚未生成完成），渲染生成动画占位卡片
  if (generatingJobId && !src) {
    const secText = `${(genElapsedMs / 1000).toFixed(1)}s`;
    return (
      <NodeViewWrapper
        className="my-3 select-none w-full block"
        data-node-type="image-block"
        data-block-ref-id={node.attrs.id || id}
      >
        <div
          className={`relative overflow-hidden rounded-2xl border p-5 transition-all ${
            genError
              ? 'border-[#080F35] bg-[#E8EFFF]/70'
              : 'border-[#C9C5FF]/90 bg-gradient-to-br from-[#E8EFFF]/80 via-[#E8EFFF]/60 to-[#C9C5FF]/70 shadow-xs'
          }`}
        >
          {!genError && (
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-pulse"
              aria-hidden="true"
            />
          )}
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  genError
                    ? 'bg-[#E8EFFF] text-[#080F35]'
                    : 'bg-white/90 text-[#0131CD] shadow-2xs border border-[#C9C5FF]'
                }`}
              >
                {genError ? (
                  <AlertCircle size={20} />
                ) : (
                  <LoaderCircle size={20} className="animate-spin" />
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-800">
                    {genError ? 'AI 生图未完成' : '正在生成配图...'}
                  </span>
                  {!genError && (
                    <span className="px-2 py-0.5 rounded-full bg-white/80 border border-[#C9C5FF] text-[11px] font-mono font-semibold text-[#0131CD]">
                      {secText}
                    </span>
                  )}
                </div>
                <p className={`text-xs ${genError ? 'text-[#080F35]' : 'text-slate-600'}`}>
                  {genError || genStageLabel}
                </p>
                {generatingPrompt && (
                  <p className="text-[11px] text-slate-500 truncate max-w-xl" title={generatingPrompt}>
                    提示词：{generatingPrompt}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCancelAndDelete}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#080F35] bg-white hover:bg-[#E8EFFF] text-[#080F35] text-xs font-semibold shadow-2xs cursor-pointer transition-colors shrink-0"
              title="删除此占位块并取消图片生成"
            >
              <Trash2 size={13} />
              <span>{genError ? '删除占位' : '取消并删除'}</span>
            </button>
          </div>
        </div>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper
      ref={wrapperRef}
      className="my-3 select-none w-full block relative"
      data-node-type="image-block"
      data-block-ref-id={node.attrs.id || id}
      onMouseDown={() => setIsFocused(true)}
      onContextMenu={(e: React.MouseEvent) => {
        if (!src) return;
        e.preventDefault();
        e.stopPropagation();
        setIsFocused(true);
        const menuW = 176;
        const menuH = 210;
        const x = Math.min(e.clientX, Math.max(8, window.innerWidth - menuW - 8));
        const y = Math.min(e.clientY, Math.max(8, window.innerHeight - menuH - 8));
        setContextMenu({ x, y });
      }}
    >
      <ResizableBlockBox
        id={node.attrs.id || id}
        width={width || (widthPercent ? `${widthPercent}%` : '100%')}
        height={height && height !== 'auto' ? height : 'auto'}
        align={align as any}
        lockRatio={isLocked}
        minWidth={60}
        minHeight={30}
        onResizeEnd={(finalW, finalH) => {
          updateAttributes({ width: finalW, height: finalH });
          setInputWidth(finalW);
          setInputHeight(finalH);
        }}
        isEditing={isEditing}
        onToggleEdit={(editing) => setIsEditing(editing)}
        topToolbar={topToolbar}
        bottomCaption={bottomCaption}
      >
        {({ style }) => (
          <div className="relative w-full">
            {copyFeedback && !isEditing && (
              <div className="pointer-events-none absolute top-2 right-2 z-20 inline-flex items-center gap-1 rounded-full bg-[#B9FC01] px-2.5 py-0.5 text-[11px] font-bold text-[#080F35] shadow-xs">
                <Check size={11} />
                <span>{copyFeedback}</span>
              </div>
            )}
            {!imgLoaded && !imgError && src && (
              <div className="w-full min-h-[160px] rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/70 flex flex-col items-center justify-center gap-2 text-xs text-[#080F35]/65">
                <LoaderCircle size={20} className="animate-spin text-[#0131CD]" />
                <span>正在加载图片...</span>
              </div>
            )}
            {imgError && src && (
              <div className="w-full min-h-[140px] rounded-xl border border-dashed border-[#080F35] bg-[#E8EFFF]/50 flex flex-col items-center justify-center gap-2 p-4 text-xs text-[#080F35]">
                <AlertCircle size={18} className="text-[#080F35]" />
                <span>图片加载失败</span>
                <button
                  type="button"
                  onClick={() => {
                    setImgError(false);
                    setImgLoaded(false);
                    setRetryToken((v) => v + 1);
                  }}
                  className="rounded-lg bg-[#0131CD] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#080F35] cursor-pointer"
                >
                  重新加载
                </button>
              </div>
            )}
            <img
              key={retryToken}
              ref={imgRef}
              src={src}
              alt={caption || '图片'}
              loading="eager"
              decoding="async"
              onLoad={() => {
                setImgError(false);
                setImgLoaded(true);
              }}
              onError={() => {
                setImgLoaded(false);
                setImgError(true);
              }}
              style={{
                width: '100%',
                height: height && height !== 'auto' ? '100%' : 'auto',
                objectFit: isLocked ? 'contain' : 'cover',
                display: imgError ? 'none' : 'block',
              }}
              className={`rounded-lg select-none bg-transparent w-full block ${
                imgLoaded ? 'opacity-100' : 'opacity-0 absolute inset-0 pointer-events-none'
              }`}
            />
          </div>
        )}
      </ResizableBlockBox>

      {/* 图片右键上下文菜单（支持一键复制图片、复制链接、裁剪、画笔与删除） */}
      {contextMenu && (
        <div
          data-image-context-menu="true"
          role="menu"
          aria-label="图片操作菜单"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="fixed z-[120] w-44 rounded-xl border border-[#C9C5FF] bg-white p-1.5 shadow-[0_12px_32px_rgba(8,15,53,0.18)] text-xs text-[#080F35]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setContextMenu(null);
              void handleCopyImage();
            }}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-semibold text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Copy size={13} />
              <span>复制图片</span>
            </span>
            <span className="text-[10px] text-[#080F35]/45">Ctrl+C</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setContextMenu(null);
              void handleCopyImageUrl();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer"
          >
            <ExternalLink size={13} />
            <span>复制图片链接</span>
          </button>
          <div className="my-1 h-px bg-[#E8EFFF]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setContextMenu(null);
              setEditorModalMode('crop');
              setIsEditorModalOpen(true);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer"
          >
            <Crop size={13} />
            <span>裁剪图片</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setContextMenu(null);
              setEditorModalMode('brush');
              setIsEditorModalOpen(true);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer"
          >
            <Pencil size={13} />
            <span>画笔标注</span>
          </button>
          <div className="my-1 h-px bg-[#E8EFFF]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setContextMenu(null);
              deleteNode();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-[#080F35] hover:bg-[#080F35] hover:text-white cursor-pointer"
          >
            <Trash2 size={13} />
            <span>删除图片</span>
          </button>
        </div>
      )}

      {/* 图片高级裁剪与画笔编辑画板模态弹窗 */}
      {isEditorModalOpen && (
        <ImageEditorModal
          isOpen={isEditorModalOpen}
          src={src}
          initialMode={editorModalMode}
          onClose={() => setIsEditorModalOpen(false)}
          onSave={(newSrc) => {
            updateAttributes({ src: newSrc });
            setIsEditorModalOpen(false);
          }}
        />
      )}
    </NodeViewWrapper>
  );
};

export const ImageBlockNode = Node.create({
  name: 'imageBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-id') || null,
        renderHTML: (attrs) => (attrs.id ? { 'data-id': attrs.id } : {}),
      },
      src: { default: '' },
      caption: { default: '' },
      widthPercent: { default: 100 },
      width: { default: '' },
      height: { default: '' },
      align: { default: 'center' },
      lockRatio: { default: false },
      generatingJobId: { default: '' },
      generatingPrompt: { default: '' },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-node-type="image-block"]',
        getAttrs: (element) => {
          const el = element as HTMLElement;
          return {
            id: el.getAttribute('data-id') || null,
            src: el.getAttribute('data-src') || '',
            caption: el.getAttribute('data-caption') || '',
            widthPercent: Number(el.getAttribute('data-width-percent')) || 100,
            width: el.getAttribute('data-width') || '',
            height: el.getAttribute('data-height') || '',
            align: el.getAttribute('data-align') || 'center',
            lockRatio: el.getAttribute('data-lock-ratio') !== 'false',
            generatingJobId: el.getAttribute('data-generating-job-id') || '',
            generatingPrompt: el.getAttribute('data-generating-prompt') || '',
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-node-type': 'image-block',
        'data-id': HTMLAttributes.id || '',
        'data-src': HTMLAttributes.src || '',
        'data-caption': HTMLAttributes.caption || '',
        'data-width-percent': HTMLAttributes.widthPercent || 100,
        'data-width': HTMLAttributes.width || '',
        'data-height': HTMLAttributes.height || '',
        'data-align': HTMLAttributes.align || 'center',
        'data-lock-ratio': String(HTMLAttributes.lockRatio !== false),
        'data-generating-job-id': HTMLAttributes.generatingJobId || '',
        'data-generating-prompt': HTMLAttributes.generatingPrompt || '',
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageBlockView);
  },
});

// =========================================================================
// 3. AI 摘要与洞察卡片块 (AiInsightBlockNode)
// =========================================================================

const AiInsightBlockView: React.FC<any> = ({ node, updateAttributes, deleteNode }) => {
  const { title = '摘要：', content = '', colorTheme = 'emerald' } = node.attrs;

  const themeStyles = {
    emerald: 'bg-[#E8EFFF] border-[#080F35]/25/90 text-[#080F35]',
    sky: 'bg-[#E8EFFF]/80 border-[#C9C5FF]/90 text-[#080F35]',
    indigo: 'bg-[#E8EFFF]/80 border-[#C9C5FF]/90 text-[#080F35]',
    amber: 'bg-[#C9C5FF]/80 border-[#C9C5FF]/90 text-[#080F35]',
    purple: 'bg-[#C9C5FF]/80 border-[#C9C5FF]/90 text-[#080F35]',
  }[colorTheme as string] || 'bg-[#E8EFFF] border-[#080F35]/25/90 text-[#080F35]';

  return (
    <NodeViewWrapper className="my-3 select-none" data-node-type="ai-insight-block">
      <div className={`p-4 rounded-2xl border font-serif leading-relaxed ${themeStyles} space-y-2 relative group/insight`}>
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold flex items-center gap-1.5 text-[#0131CD]">
            <Sparkles size={13} className="text-[#0131CD]" />
            <input
              type="text"
              value={title}
              onChange={(e) => updateAttributes({ title: e.target.value })}
              className="bg-transparent font-bold border-b border-transparent hover:border-[#C9C5FF] outline-none text-xs text-[#0131CD]"
            />
          </span>

          <div className="flex items-center gap-1 opacity-0 group-hover/insight:opacity-100 transition-opacity">
            {(['emerald', 'sky', 'indigo', 'amber'] as const).map((th) => (
              <button
                key={th}
                type="button"
                onClick={() => updateAttributes({ colorTheme: th })}
                className={`w-3.5 h-3.5 rounded-full border ${
                  colorTheme === th ? 'ring-2 ring-[#0131CD] scale-110' : ''
                } ${
                  th === 'emerald' ? 'bg-[#B9FC01]' : th === 'sky' ? 'bg-[#0131CD]' : th === 'indigo' ? 'bg-[#0131CD]' : 'bg-[#C9C5FF]'
                }`}
              />
            ))}
            <button
              type="button"
              onClick={() => deleteNode()}
              className="ml-2 text-stone-400 hover:text-[#080F35] cursor-pointer"
            >
              删除
            </button>
          </div>
        </div>

        <textarea
          value={content}
          onChange={(e) => updateAttributes({ content: e.target.value })}
          rows={3}
          placeholder="输入 AI 核心提炼与洞察总结..."
          className="w-full bg-transparent resize-y outline-none font-serif leading-relaxed text-sm text-stone-800 border-none p-0 focus:ring-0"
        />
      </div>
    </NodeViewWrapper>
  );
};

export const AiInsightBlockNode = Node.create({
  name: 'aiInsightBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      title: { default: '摘要：' },
      content: { default: '' },
      colorTheme: { default: 'emerald' },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-node-type="ai-insight-block"]',
        getAttrs: (element) => {
          const el = element as HTMLElement;
          return {
            title: el.getAttribute('data-title') || '摘要：',
            content: el.getAttribute('data-content') || '',
            colorTheme: el.getAttribute('data-color-theme') || 'emerald',
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-node-type': 'ai-insight-block',
        'data-title': HTMLAttributes.title || '摘要：',
        'data-content': HTMLAttributes.content || '',
        'data-color-theme': HTMLAttributes.colorTheme || 'emerald',
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(AiInsightBlockView);
  },
});

// =========================================================================
// 4. 外部链接卡片块节点 (LinkCardBlockNode)
// =========================================================================

const LinkCardBlockView: React.FC<any> = ({ node, updateAttributes, deleteNode }) => {
  const { title = '', url = '' } = node.attrs;
  let displayDomain = '';
  try {
    if (url.startsWith('http')) {
      displayDomain = new URL(url).hostname;
    }
  } catch (_) {}

  return (
    <NodeViewWrapper className="my-3 select-none" data-node-type="link-card-block">
      <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100/90 border border-slate-200/90 transition-all group shadow-2xs">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-lg bg-[#E8EFFF] border border-[#C9C5FF] text-[#0131CD] flex items-center justify-center shrink-0">
            <Globe size={15} />
          </div>
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={title}
              onChange={(e) => updateAttributes({ title: e.target.value })}
              placeholder="链接标题..."
              className="text-xs font-semibold text-slate-800 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-[#0131CD] outline-none w-full"
            />
            <input
              type="text"
              value={url}
              onChange={(e) => updateAttributes({ url: e.target.value })}
              placeholder="https://..."
              className="text-[11px] text-slate-400 font-mono bg-transparent border-b border-transparent hover:border-slate-300 focus:border-[#0131CD] outline-none w-full mt-0.5"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {url && (
            <a
              href={url.startsWith('http') ? url : `https://${url}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-xs text-[#0131CD] font-medium px-2.5 py-1 rounded-lg bg-white border border-slate-200/80 hover:bg-[#E8EFFF] transition-colors shadow-2xs"
            >
              <span>访问</span>
              <ExternalLink size={12} />
            </a>
          )}
          <button
            type="button"
            onClick={() => deleteNode()}
            className="text-slate-400 hover:text-[#080F35] px-1 py-0.5 text-xs"
          >
            删除
          </button>
        </div>
      </div>
    </NodeViewWrapper>
  );
};

export const LinkCardBlockNode = Node.create({
  name: 'linkCardBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      title: { default: '外部参考来源' },
      url: { default: 'https://example.com' },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-node-type="link-card-block"]',
        getAttrs: (element) => {
          const el = element as HTMLElement;
          return {
            title: el.getAttribute('data-title') || '',
            url: el.getAttribute('data-url') || '',
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-node-type': 'link-card-block',
        'data-title': HTMLAttributes.title || '',
        'data-url': HTMLAttributes.url || '',
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(LinkCardBlockView);
  },
});


// =========================================================================
// 5. 数学公式块节点扩展 (MathBlockNode - 基于 KaTeX 专业公式渲染与就地编辑)
// =========================================================================

// 常用高频公式模板
const MATH_TEMPLATES = [
  {
    name: 'Attention 机制',
    desc: 'Transformer 缩放点积注意力',
    latex: '\\operatorname{Attention}(Q,K,V) = \\operatorname{softmax}\\left(\\frac{QK^T}{\\sqrt{d}}\\right)V',
  },
  {
    name: '连加求和',
    desc: '等差数列求和公式',
    latex: 'g = 1 + 2 + 3 + 4 = 10',
  },
  {
    name: 'Softmax 函数',
    desc: '归一化指数函数',
    latex: '\\sigma(\\mathbf{z})_i = \\frac{e^{z_i}}{\\sum_{j=1}^K e^{z_j}}',
  },
  {
    name: '二次求根',
    desc: '标准求根公式',
    latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
  },
  {
    name: '矩阵',
    desc: '2x2 状态矩阵',
    latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
  },
];

const MathBlockView: React.FC<any> = ({ node, updateAttributes, deleteNode, editor, getPos }) => {
  const id = node.attrs.id;
  const latex = node.attrs.latex || '';
  const caption = node.attrs.caption || '';
  const [isEditing, setIsEditing] = useState<boolean>(!latex);
  const [inputLatex, setInputLatex] = useState<string>(
    latex || '\\operatorname{Attention}(Q,K,V) = \\operatorname{softmax}\\left(\\frac{QK^T}{\\sqrt{d}}\\right)V'
  );
  const [copied, setCopied] = useState<boolean>(false);

  const { getItemNumber } = useDocBlockRegistry();
  const currentId = node.attrs.id || id;
  const mathNumber = getItemNumber(currentId, 'math', latex);
  const numberLabel = `式 ${mathNumber}`;

  useEffect(() => {
    if (!node.attrs.id) {
      updateAttributes({ id: `math-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` });
    }
  }, [node.attrs.id]);

  // 渲染 KaTeX HTML
  const renderedHtml = useMemo(() => {
    try {
      const code = (isEditing ? inputLatex : latex) || 'g = 1 + 2 + 3 + 4 = 10';
      return katex.renderToString(code, {
        displayMode: true,
        throwOnError: false,
      });
    } catch (e: any) {
      return `<span class="text-[#080F35] font-mono text-xs">公式语法解析错误: ${e?.message || '未知错误'}</span>`;
    }
  }, [latex, inputLatex, isEditing]);

  const handleLatexChange = (val: string) => {
    setInputLatex(val);
    updateAttributes({ latex: val });
  };

  const handleSave = () => {
    const trimmed = inputLatex.trim();
    updateAttributes({ latex: trimmed });
    setIsEditing(false);
  };

  const handleCopyLatex = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(latex);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  /**
   * 稳健删除当前数学公式节点：阻止 ProseMirror 拦截点击/拖拽事件，必要时兜底通过文档位置范围删除
   */
  const handleDeleteNode = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      if (typeof deleteNode === 'function') {
        deleteNode();
        return;
      }
    } catch {
      // 忽略异常，走下方基于位置的兜底删除
    }
    if (editor && typeof getPos === 'function') {
      const pos = getPos();
      if (typeof pos === 'number') {
        editor
          .chain()
          .focus()
          .deleteRange({ from: pos, to: pos + node.nodeSize })
          .run();
      }
    }
  };

  return (
    <NodeViewWrapper
      className="my-3 select-none"
      contentEditable={false}
      data-node-type="math-block"
      data-block-ref-id={node.attrs.id || id}
    >
      <div className="relative group/math-block my-2 transition-all">
        {/* 编辑态面板 */}
        {isEditing ? (
          <div className="p-4 rounded-2xl bg-white border border-[#C9C5FF]/90 shadow-lg text-xs space-y-3">
            {/* 顶栏说明与模版选择 */}
            <div className="flex items-center justify-between pb-2 border-b border-stone-100 flex-wrap gap-2">
              <div className="flex items-center gap-1.5 text-[#0131CD] font-bold">
                <Sigma size={15} />
                <span>LaTeX 数学公式编辑器</span>
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[11px] text-stone-400">模版:</span>
                {MATH_TEMPLATES.map((tmpl) => (
                  <button
                    key={tmpl.name}
                    type="button"
                    onClick={() => handleLatexChange(tmpl.latex)}
                    className="px-2 py-0.5 rounded text-[11px] bg-stone-100 hover:bg-[#E8EFFF] hover:text-[#0131CD] text-stone-600 transition-colors cursor-pointer"
                    title={tmpl.desc}
                  >
                    {tmpl.name}
                  </button>
                ))}
              </div>
            </div>

            {/* LaTeX 源码输入区 */}
            <div>
              <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                输入 LaTeX 公式源码 (支持行间公式语法):
              </label>
              <textarea
                rows={3}
                value={inputLatex}
                onChange={(e) => handleLatexChange(e.target.value)}
                placeholder="例如: \\operatorname{Attention}(Q,K,V) = \\operatorname{softmax}\\left(\\frac{QK^T}{\\sqrt{d}}\\right)V"
                className="w-full p-2.5 rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white focus:border-[#0131CD] font-mono text-xs text-stone-800 outline-none leading-relaxed"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    handleSave();
                  }
                }}
              />
              <span className="text-[10px] text-stone-400">快捷键: 可按 Ctrl+Enter 快速完成保存</span>
            </div>

            {/* 题注与公式说明编辑 */}
            <div className="flex items-center gap-2 bg-stone-50/80 p-2 rounded-xl border border-stone-200/80">
              <span className="px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#0131CD] font-bold text-xs select-none">
                {numberLabel}
              </span>
              <input
                type="text"
                value={caption}
                onChange={(e) => updateAttributes({ caption: e.target.value })}
                placeholder="输入公式名称/说明 (如 Attention 缩放点积注意力)..."
                className="text-[14px] text-stone-700 placeholder:text-stone-300 placeholder:italic bg-transparent flex-1 outline-none font-medium leading-normal"
              />
            </div>

            {/* 实时渲染预览 */}
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/70 relative">
              <span className="text-[10px] text-stone-400 font-bold block mb-1 uppercase tracking-wider">实时渲染预览:</span>
              <div
                className="overflow-x-auto py-2 text-stone-900 text-center"
                dangerouslySetInnerHTML={{ __html: renderedHtml }}
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 font-serif text-sm font-semibold">
                ({mathNumber})
              </div>
            </div>

            {/* 操作按钮 */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={handleDeleteNode}
                className="text-stone-400 hover:text-[#080F35] text-xs flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Trash2 size={12} />
                <span>删除公式</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setInputLatex(latex || '');
                    setIsEditing(false);
                  }}
                  className="px-3 py-1 rounded-xl text-stone-600 hover:bg-stone-100 text-xs cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-4 py-1.5 rounded-xl bg-[#0131CD] hover:bg-[#0131CD] text-white font-semibold text-xs shadow-xs cursor-pointer flex items-center gap-1"
                >
                  <Check size={12} strokeWidth={2.5} />
                  <span>完成公式编辑</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* 常态：精美居中 KaTeX 渲染卡片 (带学术序号 (1) 与优雅题注，点击卡片再打开编辑) */
          <div
            onClick={() => setIsEditing(true)}
            className="p-4 rounded-xl bg-stone-50/80 hover:bg-[#E8EFFF]/40 border border-stone-200/70 hover:border-[#C9C5FF] transition-all cursor-pointer relative"
            title="点击就地编辑公式"
          >
            {/* 右上角微型浮动手柄 */}
            <div
              onMouseDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="absolute top-2 right-2 z-20 flex items-center gap-1 opacity-0 group-hover/math-block:opacity-100 transition-opacity bg-white/95 backdrop-blur-md border border-stone-200 rounded-lg px-1.5 py-0.5 shadow-2xs"
            >
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsEditing(true);
                }}
                className="p-1 text-stone-500 hover:text-[#0131CD] hover:bg-[#E8EFFF] rounded transition-colors cursor-pointer"
                title="编辑公式源码"
              >
                <Edit3 size={12} />
              </button>

              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={handleCopyLatex}
                className="p-1 text-stone-500 hover:text-[#080F35] hover:bg-[#B9FC01] rounded transition-colors cursor-pointer"
                title="复制 LaTeX 源码"
              >
                {copied ? <Check size={12} className="text-[#080F35]" /> : <Copy size={12} />}
              </button>

              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={handleDeleteNode}
                className="p-1 text-stone-400 hover:text-[#080F35] hover:bg-[#E8EFFF] rounded transition-colors cursor-pointer"
                title="删除公式"
                aria-label="删除公式"
              >
                <Trash2 size={12} />
              </button>
            </div>

            {/* 公式居中高保真渲染区 + 右侧学术序号 */}
            <div className="relative flex items-center justify-center">
              <div
                className="overflow-x-auto py-1 text-stone-900 text-center leading-normal max-w-[85%]"
                dangerouslySetInnerHTML={{ __html: renderedHtml }}
              />
              <span className="absolute right-1 text-stone-400 font-serif text-sm font-semibold select-none">
                ({mathNumber})
              </span>
            </div>

            {/* 学术题注 */}
            <div className="mt-2 text-center text-[15px] text-stone-700 font-serif">
              <span className="px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#0131CD] font-bold text-xs mr-2 font-sans">
                {numberLabel}
              </span>
              <span className="text-stone-700 font-medium">
                {caption || '数学公式'}
              </span>
            </div>
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
};

export const MathBlockNode = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-id') || null,
        renderHTML: (attrs) => (attrs.id ? { 'data-id': attrs.id } : {}),
      },
      latex: {
        default: '\\operatorname{Attention}(Q,K,V) = \\operatorname{softmax}\\left(\\frac{QK^T}{\\sqrt{d}}\\right)V',
      },
      caption: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-caption') || '',
        renderHTML: (attrs) => (attrs.caption ? { 'data-caption': attrs.caption } : {}),
      },
      displayMode: {
        default: true,
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-node-type="math-block"]',
        getAttrs: (element) => {
          const el = element as HTMLElement;
          return {
            id: el.getAttribute('data-id') || null,
            latex: el.getAttribute('data-latex') || '',
            caption: el.getAttribute('data-caption') || '',
            displayMode: true,
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-node-type': 'math-block',
        'data-id': HTMLAttributes.id || '',
        'data-latex': HTMLAttributes.latex || '',
        'data-caption': HTMLAttributes.caption || '',
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathBlockView);
  },
});
