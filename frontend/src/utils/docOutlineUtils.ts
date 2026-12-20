import type { DocOutline, DocOutlineNode, KnowledgeDocEntry } from '../hooks/useKnowledgeBase';
import type { CardBlock } from '../types/cardBlock';

export interface BindableContentUnit {
  id: string;
  type: string;
  typeLabel: string;
  /** 资源展示名称（有名称显示名称，无名称显示如「图片1 未命名」「表格1 未命名」） */
  displayTitle?: string;
  /** 图片缩略图地址（仅图片类型） */
  thumbnail?: string;
  preview: string;
  fullText: string;
}

const BLOCK_TYPE_LABELS: Record<string, string> = {
  heading: '标题',
  paragraph: '正文',
  table: '表格',
  image: '图片',
  'ai-insight': 'AI 洞察',
  link: '参考链接',
  code: '代码',
  quote: '引用',
  todo: '待办',
  math: '公式',
};

/** 剥离 HTML 标签获取纯文本 */
function stripHtml(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** 将单个 CardBlock 提取为可绑定的内容单元 */
function blockToUnit(
  block: CardBlock,
  index: number,
  typeIndex: number
): BindableContentUnit | null {
  const typeLabel = BLOCK_TYPE_LABELS[block.type] || '内容块';
  let fullText = '';
  let displayTitle: string | undefined;
  let thumbnail: string | undefined;

  if (block.type === 'table') {
    const rawName = (block.meta?.caption || '').trim();
    displayTitle = rawName || `表格${typeIndex} 未命名`;
    const caption = rawName ? `表格说明：${rawName}\n` : '';
    fullText = `${caption}${block.content || ''}`.trim();
  } else if (block.type === 'image') {
    const rawName = (block.meta?.caption || block.meta?.fileName || '').trim();
    displayTitle = rawName || `图片${typeIndex} 未命名`;
    fullText = `[图片] ${displayTitle}`;
    if (block.content && (/^(https?:|data:image\/|\/)/i.test(block.content.trim()))) {
      thumbnail = block.content.trim();
    }
  } else if (block.type === 'math') {
    const rawName = (block.meta?.caption || '').trim();
    displayTitle = rawName || `公式${typeIndex} 未命名`;
    const latex = block.meta?.latex || block.content || '';
    fullText = `[公式] ${latex}${rawName ? ` (${rawName})` : ''}`;
  } else if (block.type === 'link') {
    fullText = `[参考链接] ${block.meta?.title || ''} ${block.meta?.url || block.content || ''}`.trim();
  } else if (block.type === 'ai-insight') {
    fullText = `[${block.meta?.title || '摘要'}] ${stripHtml(block.content || '')}`.trim();
  } else {
    fullText = stripHtml(block.content || '');
  }

  if (!fullText) return null;
  const singleLine = fullText.replace(/\s+/g, ' ').trim();
  const preview = singleLine.length > 90 ? `${singleLine.slice(0, 90)}...` : singleLine;

  return {
    id: block.id || `block-${index}`,
    type: block.type,
    typeLabel,
    displayTitle,
    thumbnail,
    preview,
    fullText,
  };
}

/** 从文档中提取所有可绑定到大纲的内容单元（优先使用 blocks，无 blocks 时按段落拆分 content） */
export function extractBindableUnits(doc?: {
  id?: string;
  content?: string;
  blocks?: unknown[];
} | null): BindableContentUnit[] {
  if (!doc) return [];
  const blocks = Array.isArray(doc.blocks) ? (doc.blocks as CardBlock[]) : [];
  const units: BindableContentUnit[] = [];
  const typeCounters: Record<string, number> = {};

  for (let i = 0; i < blocks.length; i++) {
    const bType = blocks[i]?.type || 'unknown';
    typeCounters[bType] = (typeCounters[bType] || 0) + 1;
    const u = blockToUnit(blocks[i], i, typeCounters[bType]);
    if (u) units.push(u);
  }

  if (units.length > 0) return units;

  // 兜底：若文档仅有纯文本 content，则按空行拆分为段落单元
  const plain = stripHtml(doc.content || '');
  if (!plain) return [];
  return plain
    .split(/\n{2,}/)
    .map((seg) => seg.trim())
    .filter(Boolean)
    .map((seg, idx) => ({
      id: `para-${doc.id || 'doc'}-${idx}`,
      type: 'paragraph',
      typeLabel: '正文段落',
      preview: seg.length > 90 ? `${seg.slice(0, 90)}...` : seg,
      fullText: seg,
    }));
}

/** 根据文档结构自动生成一份初始大纲节点 */
export function autoGenerateOutlineNodes(doc: KnowledgeDocEntry): DocOutlineNode[] {
  const units = extractBindableUnits(doc);
  if (units.length === 0) {
    return [
      {
        id: `onode-${Date.now()}-1`,
        title: doc.title || '核心主题',
        notes: '',
        boundBlockIds: [],
      },
    ];
  }

  const nodes: DocOutlineNode[] = [];
  let currentNode: DocOutlineNode | null = null;

  for (const u of units) {
    if (u.type === 'heading') {
      currentNode = {
        id: `onode-${Date.now()}-${nodes.length + 1}-${Math.random().toString(36).slice(2, 5)}`,
        title: u.fullText.slice(0, 60),
        notes: '',
        boundBlockIds: [u.id],
      };
      nodes.push(currentNode);
    } else {
      if (!currentNode) {
        currentNode = {
          id: `onode-${Date.now()}-0`,
          title: doc.title ? `${doc.title} · 概览` : '第一部分',
          notes: '',
          boundBlockIds: [],
        };
        nodes.push(currentNode);
      }
      currentNode.boundBlockIds.push(u.id);
    }
  }

  return nodes;
}

/** 将选中的大纲及各节点绑定的文档内容组装为 AI 可视化生成的结构化文本 */
export function buildOutlineGenerationPayload(
  doc: { id?: string; title?: string; content?: string; blocks?: unknown[] },
  outline: DocOutline
): { content: string; outlineInstruction: string } {
  const units = extractBindableUnits(doc);
  const unitMap = new Map(units.map((u) => [u.id, u]));

  const sections = outline.nodes.map((node, idx) => {
    const boundTexts = (node.boundBlockIds || [])
      .map((bid) => unitMap.get(bid)?.fullText)
      .filter((t): t is string => Boolean(t));
    if (node.boundCustomText?.trim()) {
      boundTexts.push(node.boundCustomText.trim());
    }
    const contentText =
      boundTexts.length > 0
        ? boundTexts.join('\n\n')
        : '（该大纲节点暂未绑定具体正文块，请围绕节点标题与要点进行提炼。）';

    return [
      `## 分页大纲 ${idx + 1}：${node.title}`,
      node.goal?.trim() ? `讲解目标：${node.goal.trim()}` : '',
      node.notes?.trim() ? `每页内容要点：${node.notes.trim()}` : '',
      `绑定正文素材：\n${contentText}`,
    ]
      .filter(Boolean)
      .join('\n');
  });

  const content = [
    `# 文档标题：${doc.title || '未命名文档'}`,
    `# 选用大纲：${outline.title}`,
    outline.description?.trim() ? `# 大纲定位：${outline.description.trim()}` : '',
    outline.explanationPlan?.trim()
      ? `# 完整讲解方案（主线、必讲内容与逻辑顺序）：\n${outline.explanationPlan.trim()}`
      : '',
    '',
    ...sections,
  ]
    .filter((line) => line !== undefined)
    .join('\n\n');

  const outlineInstruction = `请严格依据用户审核通过的《${outline.title}》讲解方案与分页大纲（共 ${outline.nodes.length} 页），按照每页的标题、讲解目标、每页内容要点及绑定正文素材进行页面组织与可视化呈现。`;

  return { content, outlineInstruction };
}
