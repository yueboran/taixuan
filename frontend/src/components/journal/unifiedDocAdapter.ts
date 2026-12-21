/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 统一大文档流与通用卡片块数据相互转换器 (Unified Document Flow Adapter)
 * 能够将已有的 CardBlock[] / GenericCardEntity 平滑融合成单个连续的 HTML 大文档流；
 * 也能将大文档流中的内嵌块安全反解析为规范的 GenericCardEntity 与 CardBlock[]。
 */

import type { CardBlock, GenericCardEntity } from '../../types/cardBlock';
import { tableToMarkdown, parseTableContent } from '../../types/cardBlock';

function parseColorTheme(value: string | null) {
  switch (value) {
    case 'sky':
    case 'indigo':
    case 'amber':
    case 'purple':
      return value;
    default:
      return 'emerald';
  }
}

/**
 * 将已有的 CardBlock[] 数组融合转换为单个连贯的 TipTap HTML 文档流
 */
export function blocksToUnifiedHtml(blocks: CardBlock[]): string {
  if (!blocks || blocks.length === 0) {
    return '<p></p>';
  }

  const htmlParts: string[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        const level = block.meta?.level || 2;
        const tag = `h${Math.min(3, Math.max(1, level))}`;
        htmlParts.push(`<${tag}>${block.content || ''}</${tag}>`);
        break;
      }
      case 'paragraph': {
        const raw = block.content || '';
        if (/<(?:p|div|ol|ul|blockquote)(?:\s|>)/i.test(raw)) {
          htmlParts.push(raw);
        } else {
          const lines = raw.split('\n');
          htmlParts.push(lines.map((l) => `<p>${l || '<br>'}</p>`).join(''));
        }
        break;
      }
      case 'table': {
        // 渲染为带有自定义属性的表格节点，保留尺寸、缩放与对齐配置
        const contentEscaped = (block.content || '').replace(/"/g, '&quot;');
        const captionEscaped = (block.meta?.caption || '').replace(/"/g, '&quot;');
        const fontClass = block.meta?.fontSizeClass || 'text-[18px] leading-relaxed';
        const widthAttr = block.meta?.width !== undefined ? String(block.meta.width).replace(/"/g, '&quot;') : '100%';
        const heightAttr = block.meta?.height !== undefined ? String(block.meta.height).replace(/"/g, '&quot;') : '';
        const scaleAttr = block.meta?.scale && block.meta.scale !== 1 ? String(block.meta.scale) : '';
        const alignAttr = block.meta?.align || 'center';
        htmlParts.push(
          `<div data-node-type="table-block" data-id="${block.id}" data-content="${contentEscaped}" data-caption="${captionEscaped}" data-font-size-class="${fontClass}" data-width="${widthAttr}" data-height="${heightAttr}" data-scale="${scaleAttr}" data-align="${alignAttr}"></div>`
        );
        break;
      }
      case 'image': {
        const src = (block.content || '').replace(/"/g, '&quot;');
        const caption = (block.meta?.caption || block.meta?.fileName || '').replace(/"/g, '&quot;');
        const widthPercent = block.meta?.widthPercent || 100;
        const width = block.meta?.width !== undefined ? String(block.meta.width).replace(/"/g, '&quot;') : '';
        const height = block.meta?.height !== undefined ? String(block.meta.height).replace(/"/g, '&quot;') : '';
        const align = block.meta?.align || 'center';
        htmlParts.push(
          `<div data-node-type="image-block" data-id="${block.id}" data-src="${src}" data-caption="${caption}" data-width-percent="${widthPercent}" data-width="${width}" data-height="${height}" data-align="${align}"></div>`
        );
        break;
      }
      case 'ai-insight': {
        const title = (block.meta?.title || '摘要：').replace(/"/g, '&quot;');
        const theme = block.meta?.colorTheme || 'emerald';
        const contentEscaped = (block.content || '').replace(/"/g, '&quot;');
        htmlParts.push(
          `<div data-node-type="ai-insight-block" data-title="${title}" data-content="${contentEscaped}" data-color-theme="${theme}"></div>`
        );
        break;
      }
      case 'link': {
        const title = (block.meta?.title || '外部参考来源').replace(/"/g, '&quot;');
        const url = (block.meta?.url || block.content || '').replace(/"/g, '&quot;');
        htmlParts.push(
          `<div data-node-type="link-card-block" data-title="${title}" data-url="${url}"></div>`
        );
        break;
      }
      case 'code': {
        const lang = block.meta?.language || 'typescript';
        const escaped = (block.content || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        htmlParts.push(`<pre><code class="language-${lang}">${escaped}</code></pre>`);
        break;
      }
      case 'quote': {
        htmlParts.push(`<blockquote><p>${block.content || ''}</p></blockquote>`);
        break;
      }
      case 'todo': {
        const checked = block.meta?.checked ? 'checked' : '';
        htmlParts.push(
          `<ul data-type="taskList"><li data-checked="${!!block.meta?.checked}"><label><input type="checkbox" ${checked}><span></span></label><div><p>${block.content || ''}</p></div></li></ul>`
        );
        break;
      }
      case 'math': {
        const latex = (block.meta?.latex || block.content || '').replace(/"/g, '&quot;');
        const captionEscaped = (block.meta?.caption || '').replace(/"/g, '&quot;');
        htmlParts.push(
          `<div data-node-type="math-block" data-id="${block.id}" data-latex="${latex}" data-caption="${captionEscaped}"></div>`
        );
        break;
      }
      default: {
        if (block.content) {
          htmlParts.push(`<p>${block.content}</p>`);
        }
        break;
      }
    }
  }

  return htmlParts.join('\n');
}

/**
 * 将 TipTap HTML 统一大文档流提取并拆解为标准 CardBlock[] 与文本，保持与原有系统的完备兼容
 */
export function unifiedHtmlToBlocks(html: string): {
  blocks: CardBlock[];
  plainText: string;
  aiReflection?: string;
} {
  if (typeof document === 'undefined') {
    return { blocks: [], plainText: '' };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const body = doc.body;

  // 核心容错与提升：若 [data-node-type]（公式、图片、表格等）被意外嵌套在 li / ul / ol / p 内部，
  // 将其提升到顶级 body 下，保证其能够被准确解析为一等公民的独立块
  const nestedSpecialNodes = Array.from(body.querySelectorAll('[data-node-type]')).filter(
    (el) => el.parentElement !== body
  );

  for (const specialEl of nestedSpecialNodes) {
    // 找到它在 body 直接子级下的祖先
    let topAncestor: HTMLElement = specialEl as HTMLElement;
    while (topAncestor.parentElement && topAncestor.parentElement !== body) {
      topAncestor = topAncestor.parentElement as HTMLElement;
    }
    if (topAncestor.parentElement === body) {
      // 将特殊节点移出并插入到该顶级祖先之后，使其成为独立顶级块
      topAncestor.insertAdjacentElement('afterend', specialEl);
    }
  }

  const blocks: CardBlock[] = [];
  let aiReflectionText = '';

  let currentParagraphLines: string[] = [];

  const flushParagraph = () => {
    if (currentParagraphLines.length > 0) {
      const fullHtml = currentParagraphLines.join('');
      blocks.push({
        id: `block-p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'paragraph',
        content: fullHtml,
      });
      currentParagraphLines = [];
    }
  };

  const children = Array.from(body.children);

  for (let i = 0; i < children.length; i++) {
    const el = children[i] as HTMLElement;
    const nodeType = el.getAttribute('data-node-type');

    if (nodeType === 'table-block') {
      flushParagraph();
      const rawContent = el.getAttribute('data-content') || '';
      const blockId = el.getAttribute('data-id') || `block-tbl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const caption = el.getAttribute('data-caption') || '';
      const rawWidth = el.getAttribute('data-width');
      const rawHeight = el.getAttribute('data-height');
      const rawScale = parseFloat(el.getAttribute('data-scale') || '1');
      const rawAlign = el.getAttribute('data-align') as 'left' | 'center' | 'right' | null;
      blocks.push({
        id: blockId,
        type: 'table',
        content: rawContent,
        meta: {
          caption,
          fontSizeClass: el.getAttribute('data-font-size-class') || undefined,
          width: rawWidth || undefined,
          height: rawHeight && rawHeight !== 'auto' ? rawHeight : undefined,
          scale: Number.isFinite(rawScale) && rawScale > 0 && rawScale !== 1 ? rawScale : undefined,
          align: rawAlign || 'center',
        },
      });
      continue;
    }

    if (nodeType === 'image-block') {
      flushParagraph();
      const rawWidth = el.getAttribute('data-width');
      const rawHeight = el.getAttribute('data-height');
      const rawAlign = el.getAttribute('data-align') as 'left' | 'center' | 'right' | null;
      const blockId = el.getAttribute('data-id') || `block-img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      blocks.push({
        id: blockId,
        type: 'image',
        content: el.getAttribute('data-src') || '',
        meta: {
          caption: el.getAttribute('data-caption') || '',
          widthPercent: el.getAttribute('data-width-percent') === '50' ? 50
            : el.getAttribute('data-width-percent') === '75' ? 75 : 100,
          width: rawWidth || undefined,
          height: rawHeight || undefined,
          align: rawAlign || 'center',
        },
      });
      continue;
    }

    if (nodeType === 'ai-insight-block') {
      flushParagraph();
      const content = el.getAttribute('data-content') || '';
      aiReflectionText = content;
      blocks.push({
        id: `block-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'ai-insight',
        content,
        meta: {
          title: el.getAttribute('data-title') || '摘要：',
          colorTheme: parseColorTheme(el.getAttribute('data-color-theme')),
        },
      });
      continue;
    }

    if (nodeType === 'link-card-block') {
      flushParagraph();
      blocks.push({
        id: `block-lnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'link',
        content: el.getAttribute('data-url') || '',
        meta: {
          title: el.getAttribute('data-title') || '',
          url: el.getAttribute('data-url') || '',
        },
      });
      continue;
    }

    if (nodeType === 'math-block') {
      flushParagraph();
      const latex = el.getAttribute('data-latex') || el.textContent || '';
      const blockId = el.getAttribute('data-id') || `block-math-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const caption = el.getAttribute('data-caption') || '';
      blocks.push({
        id: blockId,
        type: 'math',
        content: latex,
        meta: {
          latex,
          caption,
        },
      });
      continue;
    }

    // 标题节点
    if (/^H[1-6]$/i.test(el.tagName)) {
      flushParagraph();
      const level = el.tagName === 'H1' ? 1 : el.tagName === 'H2' ? 2 : 3;
      blocks.push({
        id: `block-h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'heading',
        content: el.innerHTML || el.textContent || '',
        meta: { level },
      });
      continue;
    }

    // 代码块节点
    if (el.tagName.toLowerCase() === 'pre') {
      flushParagraph();
      const codeEl = el.querySelector('code');
      const langClass = codeEl?.className?.match(/language-([a-zA-Z0-9_-]+)/)?.[1];
      blocks.push({
        id: `block-code-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'code',
        content: codeEl ? codeEl.textContent || '' : el.textContent || '',
        meta: langClass ? { language: langClass } : undefined,
      });
      continue;
    }

    // 引用节点
    if (el.tagName.toLowerCase() === 'blockquote') {
      flushParagraph();
      blocks.push({
        id: `block-quote-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'quote',
        content: el.innerHTML || el.textContent || '',
      });
      continue;
    }

    // 连续的正文段落（自然累积为一个连贯的大正文段落块）
    currentParagraphLines.push(el.outerHTML);
  }

  flushParagraph();

  return {
    blocks,
    plainText: body.textContent || '',
    aiReflection: aiReflectionText || undefined,
  };
}
