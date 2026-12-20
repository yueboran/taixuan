/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 文本处理与正文字数统计工具
 * 严格剔除 HTML 标签、Base64 图片数据、自定义原子块属性与多余空白，返回真实可读正文字数。
 */

/**
 * 彻底过滤 HTML 标签与 Base64 编码，提取纯文本
 */
export function extractCleanText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';

  // 1. 彻底剔除所有 Base64 编码字符串（无论是 data:image 还是在属性中）
  let text = raw.replace(/data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+/gi, '');

  // 2. 移除所有 HTML 标签及其属性（如 <div ...>, <img ...>, <p ...> 等）
  text = text.replace(/<[^>]+>/g, ' ');

  // 3. 解码常见 HTML 实体
  text = text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  return text.trim();
}

/**
 * 精确计算富文本或纯文本的正文字数
 * 严格剔除 HTML 标签、属性、图片 Base64 编码，仅统计真实可读的非空字符数
 */
export function countWords(raw: string | undefined | null): number {
  if (!raw) return 0;
  const clean = extractCleanText(raw);
  if (!clean) return 0;

  // 剔除所有空白符（换行、空格、制表符）后计算真实可见字符总数
  const visibleChars = clean.replace(/\s+/g, '');
  return visibleChars.length;
}

/**
 * 针对 blocks 列表计算真实正文字数
 * 图片块仅统计其题注 caption，不统计图片本体编码
 */
export function countBlocksWords(
  blocks: Array<{ type?: string; content?: string; caption?: string }> | undefined | null
): number {
  if (!blocks || !Array.isArray(blocks) || blocks.length === 0) return 0;

  let total = 0;
  for (const b of blocks) {
    if (!b) continue;
    // 图片块：只统计文字题注，绝不计入图片编码
    if (b.type === 'image' || b.type === 'imageBlock') {
      if (b.caption) {
        total += countWords(b.caption);
      }
      continue;
    }
    if (b.content) {
      total += countWords(b.content);
    }
  }
  return total;
}
