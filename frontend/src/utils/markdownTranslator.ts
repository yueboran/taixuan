import { fromMarkdown } from 'mdast-util-from-markdown';

interface MarkdownBlock {
  type: 'code' | 'verbatim' | 'translatable';
  content: string;
}

export interface TranslationProgress {
  currentChunk: number;
  totalChunks: number;
  percent: number;
  message: string;
  preview: string;
  failedChunks: number;
}

// Only replace original text ranges. Never serialize the syntax tree back to Markdown.
export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let cursor = 0;
  function keep(end: number, type: MarkdownBlock['type'] = 'verbatim') {
    if (end > cursor) blocks.push({ type, content: markdown.slice(cursor, end) });
    cursor = end;
  }
  function prose(start: number, end: number) {
    const raw = markdown.slice(start, end);
    const protectedText = /<!--[\s\S]*?-->|<(pre|code|script|style|svg)\b[^>]*>[\s\S]*?<\/\1\s*>|<(?:"[^"]*"|'[^']*'|[^'">])*>|!\[[^\]]*\]\([^)]+\)|https?:\/\/[^\s<>]+|\x60[^\x60\n]*\x60|&(?:#\d+|\w+);|\\[^\r\n]|\r?\n|\||~~|^\s*(?:>\s*)+/gim;
    let pos = 0;
    function segment(until: number) {
      const part = raw.slice(pos, until);
      const text = part.trim();
      if (!text || !/\p{L}/u.test(text) || (text.match(/\p{Script=Han}/gu)?.length || 0) / text.length > 0.45) return;
      const offset = start + pos + part.indexOf(text);
      let i = 0;
      while (i < text.length) {
        let j = Math.min(text.length, i + 700);
        if (j < text.length) {
          const boundary = text.lastIndexOf(' ', j);
          if (boundary > i + 350) j = boundary;
          if (/[\uD800-\uDBFF]/.test(text[j - 1])) j--;
        }
        const slice = text.slice(i, j);
        const body = slice.trim();
        if (body) {
          const begin = offset + i + slice.indexOf(body);
          keep(begin);
          keep(begin + body.length, 'translatable');
        }
        i = j;
      }
    }
    for (const match of raw.matchAll(protectedText)) {
      segment(match.index!);
      pos = match.index! + match[0].length;
    }
    segment(raw.length);
  }
  type Node = ReturnType<typeof fromMarkdown>['children'][number];
  function visit(node: Node) {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start == null || end == null) return;
    if (node.type === 'code') {
      keep(start);
      keep(end, 'code');
    } else if (node.type === 'text' || node.type === 'html') {
      prose(start, end);
    } else if ('children' in node) {
      node.children.forEach(visit);
    }
  }
  fromMarkdown(markdown).children.forEach(visit);
  keep(markdown.length);
  return blocks;
}

async function requestBatch(texts: string[], repo?: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(170000);
  const response = await fetch('/social-app/api/translate/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
    body: JSON.stringify({ texts, repo, target_lang: 'zh', max_new_tokens: 1024 }),
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
  });
  const data = await response.json();
  const items = data?.data?.items ?? data?.items;
  if (!response.ok || data.code !== 200 || !Array.isArray(items) || items.length !== texts.length) {
    throw Error('翻译响应不完整');
  }
  const results = new Map<string, string>();
  for (const item of items) {
    const source = item?.source_text ?? (texts.length === 1 ? texts[0] : undefined);
    const translated = typeof item?.translated_text === 'string' ? item.translated_text.trim() : '';
    if (!texts.includes(source) || results.has(source) || !translated || item.error || item.warning ||
        item.model === 'Fallback-Passthrough' || /[\r\n]/.test(translated)) continue;
    results.set(source, translated);
  }
  return results;
}

export async function translateMarkdownDocument(
  markdown: string,
  onProgress?: (progress: TranslationProgress) => void,
  repo?: string,
  signal?: AbortSignal,
): Promise<string> {
  const blocks = parseMarkdownBlocks(markdown);
  const positions = new Map<string, number[]>();
  const parts = blocks.map((block, index) => {
    if (block.type === 'translatable') {
      const indices = positions.get(block.content) || [];
      indices.push(index);
      positions.set(block.content, indices);
    }
    return block.content;
  });
  const unique = [...positions.keys()];
  if (!unique.length) return markdown;
  const batches = [[unique[0]]];
  for (let i = 1; i < unique.length; i += 4) batches.push(unique.slice(i, i + 4));
  const totalChunks = [...positions.values()].reduce((n, indices) => n + indices.length, 0);
  let currentChunk = 0;
  let failedChunks = 0;
  let next = 0;
  function publish() {
    const percent = Math.floor(currentChunk * 100 / totalChunks);
    onProgress?.({ currentChunk, totalChunks, percent, failedChunks, preview: parts.join(''),
      message: `已处理 ${currentChunk}/${totalChunks} 段，未译部分保留原文` });
  }
  async function translate(texts: string[], retry = true): Promise<void> {
    signal?.throwIfAborted();
    const results = await requestBatch(texts, repo, signal).catch(() => new Map<string, string>());
    signal?.throwIfAborted();
    const missing: string[] = [];
    for (const source of texts) {
      const indices = positions.get(source)!;
      const value = results.get(source);
      if (!value && retry) {
        missing.push(source);
        continue;
      }
      if (value) {
        for (const index of indices) parts[index] = value;
      } else {
        failedChunks += indices.length;
      }
      currentChunk += indices.length;
    }
    if (missing.length < texts.length) publish();
    for (const source of missing) await translate([source], false);
  }
  async function worker() {
    while (next < batches.length) await translate(batches[next++]);
  }
  publish();
  await Promise.all([worker(), worker()]);
  if (failedChunks) throw Error(`${failedChunks} 段翻译失败，已保留原文，未写入完整译文缓存`);
  return parts.join('');
}