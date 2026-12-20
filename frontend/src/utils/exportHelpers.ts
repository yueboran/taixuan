/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 通用文档导出工具：支持导出为 PDF 与 Markdown (.md)
 * 适用于：工作日记 · 商业研报 · 个人传记 · 知识卡片 · 事件流程
 */

import type { CardBlock } from '../types/cardBlock';
import katex from 'katex';
import { createZipBlob, type ZipEntryInput } from './zipBuilder';

export interface ExportAttachmentItem {
  id?: string;
  name: string;
  type?: string;
  url?: string;
  dataUrl?: string;
}

export interface ExportCardOptions {
  title: string;
  date?: string;
  updatedAt?: number | string;
  tags?: string[];
  content?: string;
  blocks?: CardBlock[];
  attachments?: ExportAttachmentItem[];
  extraMeta?: Record<string, string>;
  extraSections?: Array<{ title: string; content: string }>;
  filename?: string;
}

/**
 * 将卡片/文档数据转为标准 Markdown 格式
 */
export function generateMarkdown(options: ExportCardOptions): string {
  const lines: string[] = [];

  // 1. 标题
  lines.push(`# ${options.title || '无标题文档'}`);
  lines.push('');

  // 2. 核心指标与元数据
  const metaParts: string[] = [];
  if (options.date) metaParts.push(`📅 **日期**：${options.date}`);
  if (options.updatedAt) {
    const timeStr =
      typeof options.updatedAt === 'number'
        ? new Date(options.updatedAt).toLocaleString('zh-CN', { hour12: false })
        : options.updatedAt;
    metaParts.push(`⏱️ **更新时间**：${timeStr}`);
  }
  if (options.tags && options.tags.length > 0) {
    metaParts.push(`🏷️ **标签**：${options.tags.map((t) => `#${t}`).join(' ')}`);
  }
  if (options.extraMeta) {
    Object.entries(options.extraMeta).forEach(([k, v]) => {
      if (v) metaParts.push(`📌 **${k}**：${v}`);
    });
  }
  if (metaParts.length > 0) {
    lines.push(`> ${metaParts.join('  |  ')}`);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  // 3. 额外专属章节（如商业分析核心结论、个人传记定论）
  if (options.extraSections && options.extraSections.length > 0) {
    options.extraSections.forEach((sec) => {
      lines.push(`## ${sec.title}`);
      lines.push('');
      lines.push(sec.content);
      lines.push('');
    });
  }

  // 4. 块组件转换
  if (options.blocks && options.blocks.length > 0) {
    options.blocks.forEach((b) => {
      if (b.type === 'heading') {
        const lvl = b.meta?.level || 2;
        const prefix = '#'.repeat(lvl);
        lines.push(`${prefix} ${b.content}`);
        lines.push('');
      } else if (b.type === 'paragraph') {
        let text = b.content || '';
        // Markdown allows raw HTML for typography that has no Markdown equivalent.
        if (/(?:font-family|text-indent)\s*:|<ol(?:\s|>)/i.test(text)) {
          lines.push(text, '');
          return;
        }
        // 转换高亮与行内样式为标准 markdown
        text = text.replace(/<mark[^>]*>([\s\S]+?)<\/mark>/gi, '==$1==');
        text = text.replace(/<span style="color:[^"]*">([\s\S]+?)<\/span>/gi, '$1');
        text = text.replace(/<strong>([\s\S]+?)<\/strong>/gi, '**$1**');
        text = text.replace(/<b>([\s\S]+?)<\/b>/gi, '**$1**');
        text = text.replace(/<u>([\s\S]+?)<\/u>/gi, '$1');
        lines.push(text);
        lines.push('');
      } else if (b.type === 'ai-insight') {
        lines.push(`> 💡 **${b.meta?.title || '摘要 / 核心洞察'}**`);
        lines.push(`> ${b.content.replace(/\n/g, '\n> ')}`);
        lines.push('');
      } else if (b.type === 'quote') {
        lines.push(`> ${b.content.replace(/\n/g, '\n> ')}`);
        lines.push('');
      } else if (b.type === 'code') {
        lines.push(`\`\`\`${b.meta?.language || ''}`);
        lines.push(b.content);
        lines.push('```');
        lines.push('');
      } else if (b.type === 'todo') {
        lines.push(`- [${b.meta?.checked ? 'x' : ' '}] ${b.content}`);
      } else if (b.type === 'link') {
        lines.push(`🔗 [${b.meta?.title || b.content}](${b.meta?.url || b.content})`);
        lines.push('');
      } else if (b.type === 'table') {
        try {
          const tableData = JSON.parse(b.content);
          if (tableData && tableData.headers && tableData.rows) {
            lines.push(`| ${tableData.headers.join(' | ')} |`);
            lines.push(`| ${tableData.headers.map(() => '---').join(' | ')} |`);
            tableData.rows.forEach((row: string[]) => {
              lines.push(`| ${row.join(' | ')} |`);
            });
            lines.push('');
          }
        } catch {
          lines.push(b.content);
          lines.push('');
        }
      } else if (b.type === 'image') {
        lines.push(`![${b.meta?.caption || '图片'}](${b.content})`);
        if (b.meta?.caption) lines.push(`*${b.meta.caption}*`);
        lines.push('');
      } else if (b.type === 'math') {
        const latex = b.meta?.latex || b.content || '';
        lines.push('$$');
        lines.push(latex);
        lines.push('$$');
        if (b.meta?.caption) lines.push(`*${b.meta.caption}*`);
        lines.push('');
      }
    });
  } else if (options.content) {
    lines.push(options.content);
    lines.push('');
  }

  return lines.join('\n');
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'application/json': 'json',
};

function sanitizeFileName(raw: string): string {
  return (raw || 'file').replace(/[\\/:*?"<>|]/g, '_').trim() || 'file';
}

function decodeDataUrl(dataUrl: string): { bytes: Uint8Array; ext: string } | null {
  const match = dataUrl.match(/^data:([^;,]+)?(;base64)?,(.*)$/s);
  if (!match) return null;
  const mime = (match[1] || 'application/octet-stream').toLowerCase();
  const isBase64 = Boolean(match[2]);
  const payload = match[3] || '';
  const ext = MIME_TO_EXT[mime] || mime.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'bin';

  try {
    if (isBase64) {
      const binary = atob(payload.replace(/\s+/g, ''));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return { bytes, ext };
    }
    const decoded = decodeURIComponent(payload);
    return { bytes: new TextEncoder().encode(decoded), ext };
  } catch {
    return null;
  }
}

function guessExtFromUrl(url: string, fallback = 'png'): string {
  const clean = url.split('?')[0].split('#')[0];
  const seg = clean.split('.').pop()?.toLowerCase();
  if (seg && /^[a-z0-9]{2,5}$/.test(seg)) return seg;
  return fallback;
}

export interface MarkdownBundleResult {
  markdown: string;
  entries: ZipEntryInput[];
  remoteAssets: Array<{ assetPath: string; sourceUrl: string }>;
  safeTitle: string;
}

/**
 * 构建 Markdown 文本及其所有依赖资源（图片不再使用 base64，统一提取至 assets/ 目录）
 */
export function buildMarkdownBundle(options: ExportCardOptions): MarkdownBundleResult {
  const safeTitle = sanitizeFileName(options.filename || options.title || '文档');
  const assetEntries: ZipEntryInput[] = [];
  const remoteAssets: Array<{ assetPath: string; sourceUrl: string }> = [];
  const usedNames = new Set<string>();
  const sourceToRelativePath = new Map<string, string>();
  let imageIndex = 0;
  let attachmentIndex = 0;

  const allocateAssetPath = (preferredName: string): string => {
    let candidate = `assets/${preferredName}`;
    let counter = 2;
    while (usedNames.has(candidate)) {
      const dotIdx = preferredName.lastIndexOf('.');
      const nextName =
        dotIdx > 0
          ? `${preferredName.slice(0, dotIdx)}-${counter}${preferredName.slice(dotIdx)}`
          : `${preferredName}-${counter}`;
      candidate = `assets/${nextName}`;
      counter++;
    }
    usedNames.add(candidate);
    return candidate;
  };

  const registerAssetSource = (source: string, preferredBaseName?: string): string => {
    const trimmed = (source || '').trim();
    if (!trimmed) return source;
    const cached = sourceToRelativePath.get(trimmed);
    if (cached) return `./${cached}`;

    if (trimmed.startsWith('data:')) {
      const decoded = decodeDataUrl(trimmed);
      if (!decoded) return trimmed;
      imageIndex++;
      const base = preferredBaseName ? sanitizeFileName(preferredBaseName) : `image-${imageIndex}`;
      const fileName = base.includes('.') ? base : `${base}.${decoded.ext}`;
      const assetPath = allocateAssetPath(fileName);
      assetEntries.push({ name: assetPath, data: decoded.bytes });
      sourceToRelativePath.set(trimmed, assetPath);
      return `./${assetPath}`;
    }

    if (/^(https?:\/\/|blob:|\/)/i.test(trimmed)) {
      imageIndex++;
      const ext = guessExtFromUrl(trimmed, 'png');
      const base = preferredBaseName ? sanitizeFileName(preferredBaseName) : `image-${imageIndex}`;
      const fileName = base.includes('.') ? base : `${base}.${ext}`;
      const assetPath = allocateAssetPath(fileName);
      remoteAssets.push({ assetPath, sourceUrl: trimmed });
      sourceToRelativePath.set(trimmed, assetPath);
      return `./${assetPath}`;
    }

    return trimmed;
  };

  // 将文本中的 <img src="..."> 或 Markdown 内联 data:image/... 替换为相对资源路径
  const replaceInlineImages = (rawText: string): string => {
    if (!rawText) return '';
    let result = rawText.replace(
      /<img\b[^>]*?\bsrc=(["'])([^"']+)\1[^>]*>/gi,
      (_full, _quote, src: string) => {
        const altMatch = _full.match(/\balt=(["'])([^"']*)\1/i);
        const relPath = registerAssetSource(src);
        return `![${altMatch?.[2] || '图片'}](${relPath})`;
      }
    );
    result = result.replace(
      /!\[([^\]]*)\]\((data:[^)]+)\)/gi,
      (_full, alt: string, dataUri: string) => {
        const relPath = registerAssetSource(dataUri);
        return `![${alt || '图片'}](${relPath})`;
      }
    );
    return result;
  };

  // 克隆并清理 blocks 中的图片资源
  const sanitizedBlocks = (options.blocks || []).map((b) => {
    if (b.type === 'image') {
      const relPath = registerAssetSource(b.content);
      return { ...b, content: relPath };
    }
    if (b.type === 'paragraph' || b.type === 'ai-insight' || b.type === 'quote') {
      return { ...b, content: replaceInlineImages(b.content || '') };
    }
    return b;
  });

  const sanitizedContent = options.content ? replaceInlineImages(options.content) : options.content;

  // 处理配套附件资源
  const attachmentLines: string[] = [];
  if (options.attachments && options.attachments.length > 0) {
    options.attachments.forEach((att) => {
      const source = att?.url || att?.dataUrl;
      if (!source) return;
      attachmentIndex++;
      const relPath = registerAssetSource(source, att.name || `attachment-${attachmentIndex}`);
      const isImage = att.type === 'image' || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(att.name || '');
      attachmentLines.push(
        isImage ? `- ![${att.name}](${relPath})` : `- [${att.name}](${relPath})`
      );
    });
  }

  const extraSections = [...(options.extraSections || [])];
  if (attachmentLines.length > 0) {
    extraSections.push({
      title: '配套资源附件',
      content: attachmentLines.join('\n'),
    });
  }

  const markdown = generateMarkdown({
    ...options,
    content: sanitizedContent,
    blocks: sanitizedBlocks,
    extraSections,
  });

  const entries: ZipEntryInput[] = [
    { name: `${safeTitle}.md`, data: markdown },
    ...assetEntries,
  ];

  return { markdown, entries, remoteAssets, safeTitle };
}

function triggerZipDownload(entries: ZipEntryInput[], safeTitle: string): void {
  const blob = createZipBlob(entries);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeTitle}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 触发 Markdown 压缩包 (.zip) 下载：包含 .md 文件及其所有依赖资源（图片不再使用 base64）
 */
export function exportToMarkdown(options: ExportCardOptions): void | Promise<void> {
  const { markdown, entries, remoteAssets, safeTitle } = buildMarkdownBundle(options);

  if (remoteAssets.length === 0 || typeof fetch !== 'function') {
    triggerZipDownload(entries, safeTitle);
    return;
  }

  return (async () => {
    let finalMarkdown = markdown;
    const finalEntries: ZipEntryInput[] = [...entries];

    await Promise.all(
      remoteAssets.map(async ({ assetPath, sourceUrl }) => {
        try {
          const resp = await fetch(sourceUrl);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const buf = await resp.arrayBuffer();
          finalEntries.push({ name: assetPath, data: new Uint8Array(buf) });
        } catch {
          // 远程资源拉取失败时，回退保留原 URL 引用，确保 Markdown 可正常查看
          finalMarkdown = finalMarkdown.split(`./${assetPath}`).join(sourceUrl);
        }
      })
    );

    finalEntries[0] = { name: `${safeTitle}.md`, data: finalMarkdown };
    triggerZipDownload(finalEntries, safeTitle);
  })();
}

/**
 * 生成并打开高保真矢量 PDF 打印窗口（支持图片、公式、表格、自动编号及完整分页）
 */
export function exportToPdf(options: ExportCardOptions): void {
  // 1. 智能标题识别
  let finalTitle = (options.title || '').trim();
  if (!finalTitle || finalTitle === '输入笔记标题...' || finalTitle === '无标题文档') {
    if (options.blocks && options.blocks.length > 0) {
      const firstHeading = options.blocks.find((b) => b.type === 'heading' && b.content?.trim());
      if (firstHeading) {
        finalTitle = firstHeading.content.replace(/<[^>]*>/g, '').trim();
      } else {
        const firstPara = options.blocks.find((b) => b.type === 'paragraph' && b.content?.trim());
        if (firstPara) {
          const raw = firstPara.content.replace(/<[^>]*>/g, '').trim();
          finalTitle = raw.slice(0, 30) + (raw.length > 30 ? '...' : '');
        }
      }
    }
  }
  if (!finalTitle) finalTitle = '未命名笔记';
  const safeTitle = finalTitle.replace(/[\\/:*?"<>|]/g, '_');

  // 2. 遍历构建打印专属 Blocks HTML，并动态编号
  let blocksHtml = '';
  let imgCount = 0;
  let tblCount = 0;
  let mathCount = 0;

  if (options.blocks && options.blocks.length > 0) {
    options.blocks.forEach((b) => {
      // 标题
      if (b.type === 'heading') {
        const lvl = b.meta?.level || 2;
        const tag = lvl === 1 ? 'h1' : lvl === 2 ? 'h2' : lvl === 3 ? 'h3' : 'h4';
        const fontSize = lvl === 1 ? '24px' : lvl === 2 ? '20px' : lvl === 3 ? '17px' : '15px';
        const style = b.meta?.textColor ? `color: ${b.meta.textColor};` : 'color: #080F35;';
        blocksHtml += `<${tag} class="pdf-heading avoid-break" style="font-size: ${fontSize}; font-weight: 700; margin: 20px 0 8px 0; letter-spacing: -0.01em; page-break-after: avoid; break-after: avoid; ${style}">${b.content}</${tag}>`;
      }
      // 段落与富文本
      else if (b.type === 'paragraph') {
        let text = b.content || '';
        const style = b.meta?.textColor ? `color: ${b.meta.textColor};` : 'color: rgba(8, 15, 53, 0.86);';
        const bgStyle = b.meta?.highlightBg ? `background-color: ${b.meta.highlightBg}; padding: 6px 10px; border-radius: 6px;` : '';
        const isHtml = /<[a-z][\s\S]*>/i.test(text);

        let contentHtml = text;
        if (!isHtml) {
          contentHtml = text
            .replace(/==([\s\S]+?)==/g, '<mark style="background-color: #C9C5FF; padding: 2px 4px; border-radius: 3px;">$1</mark>')
            .replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n/g, '<br/>');
        }

        blocksHtml += `<div class="pdf-paragraph" style="font-size: 15px; line-height: 1.8; margin: 10px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans SC', sans-serif; ${style} ${bgStyle}">${contentHtml}</div>`;
      }
      // 图片块（高保真渲染，完整题注与防截断）
      else if (b.type === 'image') {
        imgCount++;
        const currentNumberLabel = `图 ${imgCount}`;
        const caption = b.meta?.caption || '';
        const align = b.meta?.align || 'center';
        const alignStyle = align === 'left' ? 'text-align: left; margin-left: 0; margin-right: auto;' : align === 'right' ? 'text-align: right; margin-left: auto; margin-right: 0;' : 'text-align: center; margin: 16px auto;';
        
        let widthStyle = 'max-width: 100%; width: 100%;';
        if (b.meta?.widthPercent) {
          widthStyle = `max-width: ${b.meta.widthPercent}%; width: ${b.meta.widthPercent}%;`;
        } else if (b.meta?.width) {
          widthStyle = `max-width: ${b.meta.width}; width: 100%;`;
        }

        blocksHtml += `
          <figure class="pdf-figure avoid-break" style="${alignStyle} max-width: 100%; page-break-inside: avoid; break-inside: avoid; margin: 18px 0;">
            <div style="display: inline-block; max-width: 100%;">
              <img
                src="${b.content}"
                alt="${caption || currentNumberLabel}"
                style="${widthStyle} height: auto; max-height: 700px; object-fit: contain; border-radius: 8px; display: block; margin: 0 auto; box-shadow: 0 1px 3px rgba(8, 15, 53,0.06);"
                loading="eager"
              />
            </div>
            <figcaption style="margin-top: 8px; text-align: center; font-size: 13.5px; color: rgba(8, 15, 53, 0.72); font-family: Georgia, serif;">
              <span style="display: inline-block; padding: 2px 7px; border-radius: 4px; background-color: #E8EFFF; color: #0131CD; font-size: 12px; font-weight: 700; margin-right: 6px; font-family: -apple-system, sans-serif;">${currentNumberLabel}</span>
              <span style="font-weight: 500;">${caption || '图片展示'}</span>
            </figcaption>
          </figure>
        `;
      }
      // 数学公式 (LaTeX / KaTeX)
      else if (b.type === 'math') {
        mathCount++;
        const currentNumberLabel = `式 ${mathCount}`;
        const latex = b.meta?.latex || b.content || 'g = 1 + 2 + 3 + 4 = 10';
        const caption = b.meta?.caption || '';

        let katexHtml = '';
        try {
          katexHtml = katex.renderToString(latex, { displayMode: true, throwOnError: false });
        } catch {
          katexHtml = `<div style="font-family: monospace; color: #080F35;">${latex}</div>`;
        }

        blocksHtml += `
          <div class="pdf-math-card avoid-break" style="margin: 18px 0; padding: 14px 20px; background-color: #E8EFFF; border: 1px solid #C9C5FF; border-radius: 12px; page-break-inside: avoid; break-inside: avoid;">
            <div style="display: flex; align-items: center; justify-content: center; position: relative;">
              <div style="max-width: 88%; overflow-x: auto; color: #080F35;">
                ${katexHtml}
              </div>
              <span style="position: absolute; right: 0; color: rgba(8, 15, 53, 0.58); font-family: Georgia, serif; font-size: 14px; font-weight: 600;">(${mathCount})</span>
            </div>
            <div style="margin-top: 6px; text-align: center; font-size: 13px; color: rgba(8, 15, 53, 0.72);">
              <span style="display: inline-block; padding: 1px 6px; border-radius: 4px; background-color: #E8EFFF; color: #0131CD; font-size: 11.5px; font-weight: 700; margin-right: 6px;">${currentNumberLabel}</span>
              <span>${caption || '数学公式'}</span>
            </div>
          </div>
        `;
      }
      // 表格块
      else if (b.type === 'table') {
        tblCount++;
        const currentNumberLabel = `表 ${tblCount}`;
        const caption = b.meta?.caption || '';

        let tableInnerHtml = '';
        try {
          const tableData = JSON.parse(b.content);
          if (tableData && tableData.headers && tableData.rows) {
            const ths = tableData.headers.map((h: string) => `<th style="border: 1px solid #C9C5FF; padding: 9px 12px; background: #E8EFFF; text-align: left; font-weight: 600; color: #080F35; font-size: 13.5px;">${h}</th>`).join('');
            const trs = tableData.rows.map((row: string[], rIdx: number) => {
              const bg = rIdx % 2 === 1 ? 'background-color: #FFFFFF;' : 'background-color: #ffffff;';
              const tds = row.map((cell: string) => `<td style="border: 1px solid #C9C5FF; padding: 8px 12px; font-size: 13.5px; color: rgba(8, 15, 53, 0.86);">${cell}</td>`).join('');
              return `<tr style="${bg}">${tds}</tr>`;
            }).join('');
            tableInnerHtml = `<table style="width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 13.5px;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
          }
        } catch {
          tableInnerHtml = `<div style="font-family: monospace;">${b.content}</div>`;
        }

        blocksHtml += `
          <div class="pdf-table-container avoid-break" style="margin: 18px 0; page-break-inside: avoid; break-inside: avoid;">
            ${tableInnerHtml}
            <div style="text-align: center; font-size: 13px; color: rgba(8, 15, 53, 0.72); margin-top: 6px; font-family: Georgia, serif;">
              <span style="display: inline-block; padding: 1px 6px; border-radius: 4px; background-color: #E8EFFF; color: #0131CD; font-size: 11.5px; font-weight: 700; margin-right: 6px; font-family: -apple-system, sans-serif;">${currentNumberLabel}</span>
              <span style="font-weight: 500;">${caption || '数据表格'}</span>
            </div>
          </div>
        `;
      }
      // AI 洞察块
      else if (b.type === 'ai-insight') {
        blocksHtml += `
          <div class="pdf-ai-insight avoid-break" style="background-color: #E8EFFF; border-left: 4px solid #0131CD; padding: 12px 16px; margin: 16px 0; border-radius: 0 10px 10px 0; page-break-inside: avoid; break-inside: avoid;">
            <div style="font-size: 13.5px; font-weight: 700; color: #0131CD; margin-bottom: 6px;">💡 ${b.meta?.title || '核心摘要与复盘洞察'}</div>
            <div style="font-size: 14px; color: rgba(8, 15, 53, 0.86); line-height: 1.7;">${b.content.replace(/\n/g, '<br/>')}</div>
          </div>
        `;
      }
      // 代码块
      else if (b.type === 'code') {
        const lang = b.meta?.language || 'Code';
        blocksHtml += `
          <div class="pdf-code-block avoid-break" style="margin: 16px 0; background-color: #080F35; color: #E8EFFF; border-radius: 10px; padding: 12px 16px; font-family: 'JetBrains Mono', Consolas, Monaco, monospace; font-size: 13px; line-height: 1.6; page-break-inside: avoid; break-inside: avoid;">
            <div style="font-size: 11px; text-transform: uppercase; color: rgba(8, 15, 53, 0.45); border-bottom: 1px solid #080F35; padding-bottom: 6px; margin-bottom: 8px;">${lang}</div>
            <pre style="margin: 0; white-space: pre-wrap; word-break: break-all;">${b.content}</pre>
          </div>
        `;
      }
      // 引用块
      else if (b.type === 'quote') {
        blocksHtml += `<blockquote class="avoid-break" style="border-left: 3.5px solid #C9C5FF; padding-left: 14px; color: rgba(8, 15, 53, 0.58); font-style: italic; margin: 14px 0; font-family: Georgia, serif; font-size: 14.5px; page-break-inside: avoid; break-inside: avoid;">${b.content}</blockquote>`;
      }
      // 待办清单
      else if (b.type === 'todo') {
        const isDone = b.meta?.checked;
        const checkIcon = isDone ? '☑' : '☐';
        const textStyle = isDone ? 'text-decoration: line-through; color: rgba(8, 15, 53, 0.45);' : 'color: rgba(8, 15, 53, 0.86);';
        blocksHtml += `<div class="pdf-todo avoid-break" style="margin: 6px 0; font-size: 14.5px; display: flex; align-items: center; gap: 8px; page-break-inside: avoid; break-inside: avoid;"><span style="font-size: 16px; color: ${isDone ? '#B9FC01' : 'rgba(8, 15, 53, 0.58)'};">${checkIcon}</span><span style="${textStyle}">${b.content}</span></div>`;
      }
      // 外部链接书签
      else if (b.type === 'link') {
        const title = b.meta?.title || b.content || '参考链接';
        const url = b.meta?.url || b.content || '';
        blocksHtml += `
          <div class="pdf-link-card avoid-break" style="margin: 12px 0; padding: 10px 14px; border: 1px solid #C9C5FF; border-radius: 8px; background: #E8EFFF; font-size: 13px; page-break-inside: avoid; break-inside: avoid;">
            <div style="font-weight: 600; color: #080F35;">🔗 ${title}</div>
            <div style="color: rgba(8, 15, 53, 0.58); font-size: 11.5px; margin-top: 2px;">${url}</div>
          </div>
        `;
      }
    });
  } else if (options.content) {
    blocksHtml += `<p style="font-size: 15px; line-height: 1.8; color: rgba(8, 15, 53, 0.86);">${options.content.replace(/\n/g, '<br/>')}</p>`;
  }

  // 专属章节
  let extraSectionsHtml = '';
  if (options.extraSections && options.extraSections.length > 0) {
    options.extraSections.forEach((sec) => {
      extraSectionsHtml += `
        <div class="avoid-break" style="margin: 20px 0; padding: 14px 18px; background-color: #E8EFFF; border-radius: 10px; border: 1px solid #E8EFFF; page-break-inside: avoid; break-inside: avoid;">
          <h3 style="font-size: 16px; font-weight: 700; margin: 0 0 8px 0; color: #080F35;">${sec.title}</h3>
          <p style="font-size: 14px; line-height: 1.7; margin: 0; color: rgba(8, 15, 53, 0.72);">${sec.content.replace(/\n/g, '<br/>')}</p>
        </div>
      `;
    });
  }

  // 头部元数据
  const metaHtml = [
    options.date ? `<span>📅 日期：${options.date}</span>` : '',
    options.updatedAt ? `<span>⏱️ 更新：${typeof options.updatedAt === 'number' ? new Date(options.updatedAt).toLocaleString('zh-CN', { hour12: false }) : options.updatedAt}</span>` : '',
    options.tags && options.tags.length > 0 ? `<span>🏷️ 标签：${options.tags.map(t => `#${t}`).join(' ')}</span>` : '',
  ]
    .filter(Boolean)
    .join(' &nbsp; | &nbsp; ');

  // 组装完整的原生打印文档结构
  const fullHtml = `
    <!DOCTYPE html>
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <title>${safeTitle}</title>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css" />
        <style>
          @page {
            size: A4 portrait;
            margin: 18mm 16mm 18mm 16mm;
          }
          * {
            box-sizing: border-box;
          }
          html, body {
            overflow: visible !important;
            height: auto !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #080F35;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
            line-height: 1.75;
            margin: 0;
            padding: 0;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          .pdf-heading {
            break-after: avoid !important;
            page-break-after: avoid !important;
          }
          .header-meta {
            font-size: 12px;
            color: rgba(8, 15, 53, 0.58);
            padding: 8px 0 12px 0;
            border-bottom: 1px solid #C9C5FF;
            margin-bottom: 24px;
          }
          h1.main-title {
            font-size: 26px;
            font-weight: 800;
            margin: 0 0 10px 0;
            color: #080F35;
            letter-spacing: -0.02em;
            line-height: 1.3;
            break-after: avoid !important;
            page-break-after: avoid !important;
          }
          img {
            max-width: 100% !important;
            height: auto !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          ul, ol {
            padding-left: 24px;
            margin: 10px 0;
          }
          li {
            margin: 4px 0;
          }
          table {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          @media print {
            body {
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
          }
        </style>
      </head>
      <body>
        <h1 class="main-title">${finalTitle}</h1>
        <div class="header-meta">${metaHtml}</div>
        ${extraSectionsHtml}
        ${blocksHtml}
      </body>
    </html>
  `;

  if (typeof window !== 'undefined') {
    (window as any).__lastExportedHtml = fullHtml;
  }

  // 创建隐藏的独立打印 iframe
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.zIndex = '-9999';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(fullHtml);
    doc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (err) {
        console.error('PDF 打印调起异常:', err);
      } finally {
        setTimeout(() => {
          try {
            document.body.removeChild(iframe);
          } catch (_) {}
        }, 3000);
      }
    };

    // 智能等待所有大图（Base64 / URL）与样式解码就绪
    const images = Array.from(doc.images || []);
    if (images.length === 0) {
      setTimeout(triggerPrint, 350);
    } else {
      let resolvedCount = 0;
      let isDone = false;
      const onImageReady = () => {
        resolvedCount++;
        if (resolvedCount >= images.length && !isDone) {
          isDone = true;
          setTimeout(triggerPrint, 400);
        }
      };

      images.forEach((img) => {
        if (img.complete) {
          onImageReady();
        } else {
          img.onload = onImageReady;
          img.onerror = onImageReady;
        }
      });

      // 设置兜底安全超时（最长 2 秒强制打印）
      setTimeout(() => {
        if (!isDone) {
          isDone = true;
          triggerPrint();
        }
      }, 2000);
    }
  }
}
