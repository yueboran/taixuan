/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 卡片内嵌式块编辑器 (Block-based Editor) 统一数据模型与跨模块适配器
 * 支持：工作日记 (JournalEntry) · 知识收集 (KnowledgeClip) · 画布节点 (CanvasItem)
 */

export type CardBlockType =
  | 'paragraph'   // 文本段落
  | 'heading'     // 标题 (H1, H2, H3)
  | 'ai-insight'  // AI 提炼核心
  | 'image'       // 图片/图表附件 (支持缩放与对齐)
  | 'code'        // 代码块
  | 'quote'       // 引用块
  | 'callout'     // 重点提示框
  | 'todo'        // 待办/检查清单
  | 'link'        // 外部链接卡片
  | 'table'       // 表格组件 (支持增删行列、复制粘贴、单元格编辑)
  | 'math';       // 数学公式组件 (KaTeX / LaTeX 独立渲染公式块)

/** 字体大小级别：16px · 18px · 20px · 22px（并兼容历史命名） */
export type FontSizeLevel = '16' | '18' | '20' | '22' | 'xs' | 'sm' | 'base' | 'lg' | 'xl';

export const AVAILABLE_FONT_SIZES: FontSizeLevel[] = ['16', '18', '20', '22'];

export const FONT_SIZE_CONFIG: Record<
  FontSizeLevel,
  { label: string; shortLabel: string; px: string; textClass: string; headingClass: string }
> = {
  '16': { label: '16px (默认)', shortLabel: '16px', px: '16px', textClass: 'text-[16px] leading-[1.75] text-[#080F35]/86', headingClass: 'text-xl font-bold' },
  '18': { label: '18px', shortLabel: '18px', px: '18px', textClass: 'text-[18px] leading-relaxed text-[#080F35]/86', headingClass: 'text-2xl font-bold' },
  '20': { label: '20px', shortLabel: '20px', px: '20px', textClass: 'text-[20px] leading-loose text-[#080F35]/86', headingClass: 'text-3xl font-bold' },
  '22': { label: '22px', shortLabel: '22px', px: '22px', textClass: 'text-[22px] leading-loose text-[#080F35]/86', headingClass: 'text-4xl font-bold' },
  // 兼容原有命名级别，平滑映射到新字号
  xs: { label: '14px', shortLabel: '14px', px: '14px', textClass: 'text-[14px] leading-relaxed text-[#080F35]/86', headingClass: 'text-lg font-bold' },
  sm: { label: '16px (默认)', shortLabel: '16px', px: '16px', textClass: 'text-[16px] leading-[1.75] text-[#080F35]/86', headingClass: 'text-xl font-bold' },
  base: { label: '16px (默认)', shortLabel: '16px', px: '16px', textClass: 'text-[16px] leading-[1.75] text-[#080F35]/86', headingClass: 'text-xl font-bold' },
  lg: { label: '18px', shortLabel: '18px', px: '18px', textClass: 'text-[18px] leading-relaxed text-[#080F35]/86', headingClass: 'text-2xl font-bold' },
  xl: { label: '20px', shortLabel: '20px', px: '20px', textClass: 'text-[20px] leading-loose text-[#080F35]/86', headingClass: 'text-3xl font-bold' },
};

/** 单个块的数据结构 */
export interface CardBlock {
  id: string;
  type: CardBlockType;
  content: string; // 块的主体内容（文本、代码、图片URL等）
  meta?: {
    level?: 1 | 2 | 3;
    fontSizeClass?: string;
    fontSize?: FontSizeLevel; // 块级字体大小微调
    widthPercent?: 100 | 75 | 50; // 图片宽度预设百分比
    width?: string | number; // 自定义宽度（如 "600px", "100%", 600）
    height?: string | number; // 自定义高度（如 "auto", "400px", 400）
    scale?: number; // 整体缩放比例（用于表格等块级缩放）
    align?: 'left' | 'center' | 'right';
    colorTheme?: 'emerald' | 'sky' | 'indigo' | 'amber' | 'purple'; // AI提炼/提示框主题
    checked?: boolean; // 待办项勾选状态
    caption?: string; // 图片或附件说明
    fileName?: string; // 附件文件名
    fileSize?: string; // 附件大小
    language?: string; // 代码语言
    title?: string; // 提示框或外链标题
    url?: string; // 外链地址
    latex?: string; // 数学公式 LaTeX 源码
    textColor?: string; // 块级字体颜色
    highlightBg?: string; // 块级标注背景色
  };
}

/** 主标题与标题块的字号级别：18px (H3) · 24px (H2) · 30px (H1) */
export type TitleFontSizeLevel = '18' | '24' | '30';

export const HEADING_FONT_SIZE_CONFIG: Record<
  TitleFontSizeLevel,
  { label: string; shortLabel: string; px: string; headingClass: string; level: number }
> = {
  '18': { label: 'H3 (18px)', shortLabel: '18px', px: '18px', headingClass: 'text-[18px] font-bold text-stone-800 leading-normal', level: 3 },
  '24': { label: 'H2 (24px)', shortLabel: '24px', px: '24px', headingClass: 'text-[24px] font-bold text-stone-900 tracking-tight leading-snug', level: 2 },
  '30': { label: 'H1 (30px)', shortLabel: '30px', px: '30px', headingClass: 'text-[30px] font-bold text-stone-900 tracking-tight leading-tight', level: 1 },
};

/** 通用卡片与研报实体接口（统一抽象工作日记、知识收集、商业研报与个人传记） */
export interface GenericCardEntity {
  id: string;
  title: string;
  summary?: string;
  tags?: string[];
  date?: string;
  updatedAt?: number | string;
  titleFontSize?: TitleFontSizeLevel; // 主标题字号等级 ('18' | '24' | '30')
  content?: string;
  subtitle?: string;
  globalFontSize?: FontSizeLevel; // 卡片级全局基准正文字号
  executiveSummary?: string; // 商业研报中的核心战略结论
  sections?: Array<{ id: string; title: string; content: string }>; // 商业研报结构化章节
  coreInsights?: string[]; // 商业研报关键洞察
  aiReflection?: string; // 日记中的 AI 复盘洞察
  aiSummary?: string; // 知识收集中的 AI 提炼核心
  sourceUrl?: string; // 知识收集的来源链接
  attachments?: any[]; // 附件列表
  attachmentPosition?: 'top' | 'bottom';
  blocks?: CardBlock[];
  // 个人传记专属字段支持
  motto?: string;
  overview?: string;
  tagline?: string;
  era?: string;
  timeline?: Array<{
    id?: string;
    year: string;
    title: string;
    description: string;
    lessonLearned?: string;
    [key: string]: any;
  }>;
  analysis?: {
    successFactors?: string[];
    failureLessons?: string[];
    actionableInsights?: string[];
    luckAndTiming?: string[];
    [key: string]: any;
  };
  // 刻意训练专属字段支持
  targetGoal?: string; // 终极目标/心理表征
  level?: string;
  materials?: any[]; // 训练物料清单
}

/**
 * 将任意卡片/研报/传记/训练实体平滑转换为统一块列表 (Block-based representation)
 */
export function cardToBlocks(card: GenericCardEntity): CardBlock[] {
  // 如果日记/知识卡片/研报/传记/训练中已经存有 blocks，直接返回
  if (card.blocks && Array.isArray(card.blocks) && card.blocks.length > 0) {
    return card.blocks;
  }

  const blocks: CardBlock[] = [];
  const attachments = card.attachments || [];
  const position = card.attachmentPosition || 'bottom';

  // 1. 如果附件在上方，先放置图片/附件块
  if (position === 'top' && attachments.length > 0) {
    attachments.forEach((att) => {
      blocks.push({
        id: `block-att-${att.id}`,
        type: 'image',
        content: att.url || '',
        meta: {
          caption: att.name,
          fileName: att.name,
          fileSize: att.size ? `${Math.round(att.size / 1024)} KB` : undefined,
          widthPercent: 100,
          align: 'center',
        },
      });
    });
  }

  // 2. 刻意训练：终极目标与核心心理表征
  if (card.targetGoal && card.targetGoal.trim()) {
    blocks.push({
      id: `block-practice-target-${card.id}`,
      type: 'ai-insight',
      content: card.targetGoal.trim(),
      meta: {
        title: '训练终极目标与心理表征 (Target Goal & Mental Representation)',
        colorTheme: 'sky',
      },
    });
  } else if (card.motto || card.tagline) {
    // 传世名言 / 一句话定论
    blocks.push({
      id: `block-bio-motto-${card.id}`,
      type: 'ai-insight',
      content: card.motto
        ? `“${card.motto}”\n${card.tagline ? `—— ${card.tagline}` : ''}`
        : (card.tagline || ''),
      meta: {
        title: '传世名言与一句话定论',
        colorTheme: 'amber',
      },
    });
  } else {
    const aiText = card.executiveSummary || card.aiSummary || card.aiReflection;
    if (aiText && aiText.trim()) {
      blocks.push({
        id: `block-ai-${card.id}`,
        type: 'ai-insight',
        content: aiText.trim(),
        meta: {
          title: card.executiveSummary
            ? '执行摘要与核心战略结论 (Executive Summary)'
            : 'AI 提炼核心',
          colorTheme: card.executiveSummary ? 'sky' : 'emerald',
        },
      });
    }
  }

  // 3. 个人传记生平梗概
  if (card.overview && card.overview.trim()) {
    blocks.push({
      id: `block-bio-overview-h-${card.id}`,
      type: 'heading',
      content: '生平概览与历史背景',
      meta: { level: 2 },
    });
    const overviewParts = card.overview.split(/\n\s*\n/).filter((p) => p.trim());
    overviewParts.forEach((p, idx) => {
      blocks.push({
        id: `block-bio-overview-p-${card.id}-${idx}`,
        type: 'paragraph',
        content: p.trim(),
      });
    });
  }

  // 3. 正文段落或研报章节拆分
  if (card.sections && Array.isArray(card.sections) && card.sections.length > 0) {
    // 商业研报章节拆分
    card.sections.forEach((sec, sIdx) => {
      if (sec.title) {
        blocks.push({
          id: `block-sec-h-${card.id}-${sIdx}`,
          type: 'heading',
          content: sec.title,
          meta: { level: 2 },
        });
      }
      if (sec.content) {
        const pList = sec.content.split(/\n\s*\n/).filter((p) => p.trim());
        pList.forEach((p, pIdx) => {
          blocks.push({
            id: `block-sec-p-${card.id}-${sIdx}-${pIdx}`,
            type: 'paragraph',
            content: p.trim(),
          });
        });
      }
    });
  } else {
    // 普通正文段落拆分
    const content = card.content || '';
    if (content.trim()) {
      const paragraphs = content.split(/\n\s*\n/).filter((p) => p.trim());
      if (paragraphs.length > 0) {
        paragraphs.forEach((p, idx) => {
          blocks.push({
            id: `block-p-${card.id}-${idx}`,
            type: 'paragraph',
            content: p.trim(),
          });
        });
      } else {
        blocks.push({
          id: `block-p-${card.id}-0`,
          type: 'paragraph',
          content: content.trim(),
        });
      }
    }
  }

  // 4. 商业洞察 (如有)
  if (card.coreInsights && Array.isArray(card.coreInsights) && card.coreInsights.length > 0) {
    blocks.push({
      id: `block-insights-heading-${card.id}`,
      type: 'heading',
      content: '战略研判提炼：三大关键商业洞察 (Core Insights)',
      meta: { level: 2 },
    });
    card.coreInsights.forEach((ins, idx) => {
      blocks.push({
        id: `block-ins-${card.id}-${idx}`,
        type: 'quote',
        content: `${idx + 1}. ${ins}`,
      });
    });
  }

  // 5. 生平历史大事件 或 刻意训练轴线突破心得 (timeline)
  if (card.timeline && Array.isArray(card.timeline) && card.timeline.length > 0) {
    const isPracticeRecord = Boolean(card.timeline[0]?.reflection || card.timeline[0]?.durationMinutes);
    blocks.push({
      id: `block-tl-h-${card.id}`,
      type: 'heading',
      content: isPracticeRecord
        ? '成长突破与认知刻意练习轴线 (Timeline)'
        : '生平纪年与关键历史节点 (Timeline)',
      meta: { level: 2 },
    });
    card.timeline.forEach((item, idx) => {
      if (item.reflection) {
        // 刻意训练心得
        blocks.push({
          id: `block-tl-${card.id}-${idx}`,
          type: 'quote',
          content: `【${item.date || ''} · ${item.durationMinutes ? `${item.durationMinutes}分钟` : ''}】${item.title}\n${item.reflection}${
            item.breakthroughPoint ? `\n🎯 心理表征与突破点：${item.breakthroughPoint}` : ''
          }`,
        });
      } else {
        // 传记大事件
        blocks.push({
          id: `block-tl-${card.id}-${idx}`,
          type: 'quote',
          content: `【${item.year}】${item.title}\n${item.description}${
            item.lessonLearned ? `\n💡 鉴戒与启示：${item.lessonLearned}` : ''
          }`,
        });
      }
    });
  }

  // 6. 刻意训练配套物料清单 (materials)
  if (card.materials && Array.isArray(card.materials) && card.materials.length > 0) {
    blocks.push({
      id: `block-mat-h-${card.id}`,
      type: 'heading',
      content: '配套精选训练物料与参考文档',
      meta: { level: 2 },
    });
    card.materials.forEach((mat, idx) => {
      const statusText = mat.status === 'completed' ? '已完成' : mat.status === 'in_progress' ? '进行中' : '待精读';
      blocks.push({
        id: `block-mat-${card.id}-${idx}`,
        type: 'todo',
        content: `【${mat.name}】(${statusText})${mat.notes ? ` —— ${mat.notes}` : ''}${mat.url ? ` (${mat.url})` : ''}`,
        meta: {
          checked: mat.status === 'completed',
        },
      });
    });
  }

  // 6. 传记深度复盘与成败鉴戒 (analysis)
  if (card.analysis) {
    const { successFactors, failureLessons, actionableInsights } = card.analysis;
    if (
      (successFactors && successFactors.length > 0) ||
      (failureLessons && failureLessons.length > 0) ||
      (actionableInsights && actionableInsights.length > 0)
    ) {
      blocks.push({
        id: `block-matrix-h-${card.id}`,
        type: 'heading',
        content: '以史为鉴：成败复盘与当代决策启示',
        meta: { level: 2 },
      });
      if (successFactors && successFactors.length > 0) {
        blocks.push({
          id: `block-matrix-sf-${card.id}`,
          type: 'callout',
          content: successFactors.join('\n'),
          meta: { title: '成功核心基石 (Success Factors)', colorTheme: 'emerald' },
        });
      }
      if (failureLessons && failureLessons.length > 0) {
        blocks.push({
          id: `block-matrix-fl-${card.id}`,
          type: 'callout',
          content: failureLessons.join('\n'),
          meta: { title: '失误教训与战略盲区 (Failure Lessons)', colorTheme: 'amber' },
        });
      }
      if (actionableInsights && actionableInsights.length > 0) {
        blocks.push({
          id: `block-matrix-ai-${card.id}`,
          type: 'callout',
          content: actionableInsights.join('\n'),
          meta: { title: '当代可迁移启示 (Actionable Insights)', colorTheme: 'indigo' },
        });
      }
    }
  }

  // 7. 如果有外部来源链接，放置链接块
  if (card.sourceUrl && card.sourceUrl.trim()) {
    blocks.push({
      id: `block-link-${card.id}`,
      type: 'link',
      content: card.sourceUrl.trim(),
      meta: {
        url: card.sourceUrl.trim(),
        title: card.sourceUrl.trim(),
      },
    });
  }

  // 5. 如果附件在下方，放置图片/附件块
  if (position !== 'top' && attachments.length > 0) {
    attachments.forEach((att) => {
      blocks.push({
        id: `block-att-${att.id}`,
        type: 'image',
        content: att.url || '',
        meta: {
          caption: att.name,
          fileName: att.name,
          fileSize: att.size ? `${Math.round(att.size / 1024)} KB` : undefined,
          widthPercent: 100,
          align: 'center',
        },
      });
    });
  }

  return blocks;
}

/** 单元格自定义样式（背景填充色与文字颜色） */
export interface TableCellStyle {
  bg?: string;
  text?: string;
}

/** 表格组件数据结构 */
export interface TableBlockData {
  rows: string[][]; // 二维字符串数组，rows[0] 通常为表头
  hasHeader?: boolean; // 是否包含表头高亮样式 (默认 true)
  colAligns?: Array<'left' | 'center' | 'right'>; // 各列对齐方式
  colWidths?: string[]; // 各列自适应百分比宽度（如 ['10%', '20%', '35%', '35%']）
  cellStyles?: Record<string, TableCellStyle>; // 单元格样式映射，key 为 "r-c"
}

/** 支持识别与导出的表格格式类型 */
export type TableFormatType =
  | 'excel-tsv'
  | 'markdown'
  | 'csv'
  | 'json-objects'
  | 'json-matrix'
  | 'html'
  | 'ascii'
  | 'space-aligned'
  | 'latex';

export interface ParseTableResult {
  data: TableBlockData;
  detectedFormat: TableFormatType;
  formatLabel: string;
}

export const TABLE_FORMAT_LABELS: Record<TableFormatType, string> = {
  'excel-tsv': 'Excel / TSV 制表符',
  markdown: 'Markdown 表格',
  csv: 'CSV 逗号分隔',
  'json-objects': 'JSON 对象数组',
  'json-matrix': 'JSON 二维数组',
  html: 'HTML 网页表格',
  ascii: 'ASCII 框线表格',
  'space-aligned': '空格对齐文本表格',
  latex: 'LaTeX 表格',
};

/** 默认空表格初始化 (3行3列) */
export function createDefaultTableData(rows = 3, cols = 3): TableBlockData {
  const data: string[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: string[] = [];
    for (let c = 0; c < cols; c++) {
      if (r === 0) {
        row.push(`列 ${c + 1}`);
      } else {
        row.push('');
      }
    }
    data.push(row);
  }
  return { rows: data, hasHeader: true };
}

/** 归一化二维表格行数据：对齐列宽并转为干净字符串 */
export function normalizeTableRows(rawRows: any[][]): string[][] {
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return [['列 1', '列 2'], ['', '']];
  }
  const stringRows = rawRows.map((row) =>
    Array.isArray(row)
      ? row.map((cell) => {
          if (cell === null || cell === undefined) return '';
          if (typeof cell === 'object') return JSON.stringify(cell);
          return String(cell).trim();
        })
      : [String(row ?? '').trim()]
  );
  const maxCols = Math.max(1, ...stringRows.map((r) => r.length));
  return stringRows.map((r) => {
    const copy = [...r];
    while (copy.length < maxCols) copy.push('');
    return copy;
  });
}

/** 判断某一行是否纯由水平分隔符构成（如 ------、======、+---+---+、|---|---|） */
export function isPureSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  // 纯横线/等于号/制表框线（至少3个字符）
  if (/^[\s\-=_─━═+┼┬┴├┤┌┐└┘|│:]{3,}$/.test(trimmed) && /[\-=─━═]/.test(trimmed)) {
    return true;
  }
  return false;
}

/** 解析表格字符串为结构化对象 (支持持久化 JSON 或任意表格格式文本) */
export function parseTableContent(content: string): TableBlockData {
  if (!content || !content.trim()) {
    return createDefaultTableData(3, 3);
  }
  try {
    const parsed = JSON.parse(content);
    if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
      return {
        rows: normalizeTableRows(parsed.rows),
        hasHeader: parsed.hasHeader !== false,
        colAligns: Array.isArray(parsed.colAligns) ? parsed.colAligns : undefined,
      };
    }
  } catch (_e) {
    // 非持久化内部结构，走全格式智能解析
  }
  return parseUniversalTable(content).data;
}

/** 序列化表格结构为持久化 JSON 字符串 */
export function stringifyTableContent(data: TableBlockData): string {
  return JSON.stringify(data);
}

// ============================================================================
// 多格式表格导出器 (Exporters)
// ============================================================================

/** 1. 将表格转换为 Markdown 格式字符串 */
export function tableToMarkdown(data: TableBlockData): string {
  if (!data.rows || data.rows.length === 0) return '';
  const rows = normalizeTableRows(data.rows);
  const lines: string[] = [];
  rows.forEach((row, rIndex) => {
    lines.push(
      `| ${row.map((cell) => cell.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|') || ' ').join(' | ')} |`
    );
    if (rIndex === 0 && data.hasHeader !== false) {
      const aligns = data.colAligns || [];
      lines.push(
        `| ${row
          .map((_, cIdx) => {
            const align = aligns[cIdx];
            if (align === 'center') return ':---:';
            if (align === 'right') return '---:';
            return '---';
          })
          .join(' | ')} |`
      );
    }
  });
  return lines.join('\n');
}

/** 2. 将表格转换为 TSV 格式 (兼容 Excel / Google Sheets / 飞书表格 复制粘贴) */
export function tableToTsv(data: TableBlockData): string {
  if (!data.rows || data.rows.length === 0) return '';
  return data.rows
    .map((row) =>
      row
        .map((cell) => {
          const str = String(cell ?? '');
          // 若单元格含制表符、换行或双引号，按 Excel 标准包裹双引号
          if (str.includes('\t') || str.includes('\n') || str.includes('"')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        })
        .join('\t')
    )
    .join('\n');
}

/** 3. 将表格转换为标准 RFC 4180 CSV 格式 */
export function tableToCsv(data: TableBlockData): string {
  if (!data.rows || data.rows.length === 0) return '';
  return data.rows
    .map((row) =>
      row
        .map((cell) => {
          const str = String(cell ?? '');
          if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        })
        .join(',')
    )
    .join('\n');
}

/** 4. 将表格转换为 JSON 对象数组 (以第一行表头作为属性名) */
export function tableToJsonObjects(data: TableBlockData): string {
  if (!data.rows || data.rows.length === 0) return '[]';
  const rows = normalizeTableRows(data.rows);
  if (rows.length === 1) {
    const obj: Record<string, string> = {};
    rows[0].forEach((val, idx) => {
      obj[`col_${idx + 1}`] = val;
    });
    return JSON.stringify([obj], null, 2);
  }
  const headers = rows[0].map((h, idx) => h.trim() || `col_${idx + 1}`);
  const bodyRows = rows.slice(1);
  const objects = bodyRows.map((row) => {
    const item: Record<string, string> = {};
    headers.forEach((key, cIdx) => {
      item[key] = row[cIdx] ?? '';
    });
    return item;
  });
  return JSON.stringify(objects, null, 2);
}

/** 5. 将表格转换为 JSON 二维数组矩阵 */
export function tableToJsonMatrix(data: TableBlockData): string {
  if (!data.rows || data.rows.length === 0) return '[]';
  return JSON.stringify(normalizeTableRows(data.rows), null, 2);
}

/** 6. 将表格转换为标准 HTML <table> 字符串 (支持富文本剪贴板与网页嵌入) */
export function tableToHtml(data: TableBlockData): string {
  if (!data.rows || data.rows.length === 0) return '<table></table>';
  const rows = normalizeTableRows(data.rows);
  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const hasHeader = data.hasHeader !== false && rows.length > 0;
  const lines: string[] = [
    '<table style="border-collapse:collapse;width:100%;font-family:sans-serif;font-size:14px;">',
  ];

  if (hasHeader) {
    lines.push('  <thead>');
    lines.push('    <tr>');
    rows[0].forEach((cell) => {
      lines.push(
        `      <th style="border:1px solid #C9C5FF;padding:8px 12px;background:#E8EFFF;font-weight:600;text-align:left;">${escapeHtml(cell)}</th>`
      );
    });
    lines.push('    </tr>');
    lines.push('  </thead>');
  }

  const bodyRows = hasHeader ? rows.slice(1) : rows;
  if (bodyRows.length > 0) {
    lines.push('  <tbody>');
    bodyRows.forEach((row) => {
      lines.push('    <tr>');
      row.forEach((cell) => {
        lines.push(
          `      <td style="border:1px solid #C9C5FF;padding:8px 12px;text-align:left;">${escapeHtml(cell)}</td>`
        );
      });
      lines.push('    </tr>');
    });
    lines.push('  </tbody>');
  }

  lines.push('</table>');
  return lines.join('\n');
}

/** 7. 将表格转换为对齐的 ASCII 纯文本表格 */
export function tableToAscii(data: TableBlockData): string {
  if (!data.rows || data.rows.length === 0) return '';
  const rows = normalizeTableRows(data.rows);
  const colCount = rows[0]?.length || 1;
  // 计算视觉字符宽度（中文字符计为2，ASCII计为1）
  const getVisualWidth = (str: string) => {
    let w = 0;
    for (const ch of str) {
      w += ch.charCodeAt(0) > 255 ? 2 : 1;
    }
    return w;
  };
  const colWidths = new Array(colCount).fill(2);
  rows.forEach((row) => {
    row.forEach((cell, cIdx) => {
      colWidths[cIdx] = Math.max(colWidths[cIdx], getVisualWidth(cell));
    });
  });

  const padVisual = (str: string, targetWidth: number) => {
    const diff = Math.max(0, targetWidth - getVisualWidth(str));
    return str + ' '.repeat(diff);
  };

  const lines: string[] = [];
  rows.forEach((row, rIdx) => {
    lines.push(row.map((cell, cIdx) => padVisual(cell, colWidths[cIdx])).join('    '));
    if (rIdx === 0 && data.hasHeader !== false) {
      const totalWidth = colWidths.reduce((a, b) => a + b, 0) + (colCount - 1) * 4;
      lines.push('-'.repeat(Math.max(12, totalWidth)));
    }
  });
  return lines.join('\n');
}

/** 统一根据指定格式导出表格字符串 */
export function formatTableByType(data: TableBlockData, format: TableFormatType): string {
  switch (format) {
    case 'excel-tsv':
      return tableToTsv(data);
    case 'markdown':
      return tableToMarkdown(data);
    case 'csv':
      return tableToCsv(data);
    case 'json-objects':
      return tableToJsonObjects(data);
    case 'json-matrix':
      return tableToJsonMatrix(data);
    case 'html':
      return tableToHtml(data);
    case 'ascii':
    case 'space-aligned':
      return tableToAscii(data);
    default:
      return tableToTsv(data);
  }
}

// ============================================================================
// 全格式智能表格解析器 (Universal Table Parsers)
// ============================================================================

/** 剥离外层 Markdown 代码块包裹 (例如 ```json ... ``` 或 ```markdown ... ```) */
function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```[\w-]*\r?\n([\s\S]*?)\r?\n```$/);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

/** 解析器 1：解析 HTML <table> 字符串（来自剪贴板 text/html 或源码粘贴） */
export function parseHtmlTable(html: string): TableBlockData | null {
  if (!html || !/<table[\s>]/i.test(html) || !/<tr[\s>]/i.test(html)) {
    return null;
  }
  try {
    if (typeof DOMParser !== 'undefined') {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const table = doc.querySelector('table');
      if (!table) return null;

      const trList = Array.from(table.querySelectorAll('tr'));
      if (trList.length === 0) return null;

      const rows: string[][] = [];
      let hasTh = false;

      trList.forEach((tr, rIdx) => {
        const cells = Array.from(tr.querySelectorAll('th, td'));
        if (cells.length === 0) return;
        if (rIdx === 0 && tr.querySelector('th')) {
          hasTh = true;
        }
        const rowValues: string[] = [];
        cells.forEach((cell) => {
          const text = (cell.textContent || '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
          const colspan = Math.max(1, parseInt(cell.getAttribute('colspan') || '1', 10) || 1);
          rowValues.push(text);
          for (let i = 1; i < colspan; i++) {
            rowValues.push('');
          }
        });

        // 忽略全空行或纯分隔线行
        if (rowValues.every((v) => !v)) return;
        if (rowValues.length === 1 && isPureSeparatorLine(rowValues[0])) return;

        rows.push(rowValues);
      });

      if (rows.length === 0) return null;
      const normalized = normalizeTableRows(rows);

      // 若 HTML 表格只有 1 列但里面其实是空格/竖线分隔的多列文本，交给文本解析器进一步细分
      if (normalized[0].length === 1 && normalized.length >= 2) {
        const joinedText = normalized.map((r) => r[0]).join('\n');
        const splitAttempt = parseSpaceAlignedTable(joinedText) || parseMarkdownOrAsciiTable(joinedText);
        if (splitAttempt) {
          const attemptData = 'rows' in splitAttempt ? splitAttempt : splitAttempt.data;
          if ((attemptData.rows[0]?.length || 0) > 1) {
            return attemptData;
          }
        }
      }

      return { rows: normalized, hasHeader: hasTh || true };
    }
  } catch (_e) {
    // 降级正则解析
  }

  // 无 DOMParser 环境的正则兜底
  const rowMatches = html.match(/<tr[\s\S]*?<\/tr>/gi);
  if (!rowMatches || rowMatches.length === 0) return null;
  const rows: string[][] = [];
  rowMatches.forEach((trHtml) => {
    const cellMatches = trHtml.match(/<(?:td|th)[^>]*>([\s\S]*?)<\/(?:td|th)>/gi);
    if (!cellMatches) return;
    const row = cellMatches.map((cellHtml) =>
      cellHtml
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/\s+/g, ' ')
        .trim()
    );
    if (row.some((c) => c.length > 0) && !(row.length === 1 && isPureSeparatorLine(row[0]))) {
      rows.push(row);
    }
  });

  if (rows.length === 0) return null;
  return { rows: normalizeTableRows(rows), hasHeader: true };
}

/** 解析器 2：解析 JSON 格式（对象数组、二维数组、带 headers/rows 对象、单层键值对象、JSONL） */
export function parseJsonToTable(
  rawText: string
): { data: TableBlockData; format: 'json-objects' | 'json-matrix' } | null {
  const cleaned = stripCodeFence(rawText);
  if (!cleaned) return null;

  // 2.1 尝试标准 JSON.parse
  if (cleaned.startsWith('[') || cleaned.startsWith('{')) {
    try {
      const parsed = JSON.parse(cleaned);

      // 情况 A：数组
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) return null;

        // A1：二维数组 [["a", "b"], ["1", "2"]]
        if (parsed.every((item) => Array.isArray(item))) {
          return {
            data: { rows: normalizeTableRows(parsed), hasHeader: true },
            format: 'json-matrix',
          };
        }

        // A2：对象数组 [{"name": "太玄", "hex": "#080F35"}, ...]
        if (parsed.every((item) => item && typeof item === 'object' && !Array.isArray(item))) {
          const headerSet = new Set<string>();
          parsed.forEach((obj: Record<string, any>) => {
            Object.keys(obj).forEach((k) => headerSet.add(k));
          });
          const headers = Array.from(headerSet);
          if (headers.length === 0) return null;

          const rows: string[][] = [headers];
          parsed.forEach((obj: Record<string, any>) => {
            rows.push(
              headers.map((h) => {
                const val = obj[h];
                if (val === null || val === undefined) return '';
                if (typeof val === 'object') return JSON.stringify(val);
                return String(val);
              })
            );
          });
          return {
            data: { rows: normalizeTableRows(rows), hasHeader: true },
            format: 'json-objects',
          };
        }

        // A3：基础类型一维数组 ["a", "b", "c"]
        if (parsed.every((item) => typeof item !== 'object')) {
          return {
            data: { rows: [['值'], ...parsed.map((v) => [String(v ?? '')])], hasHeader: true },
            format: 'json-matrix',
          };
        }
      }

      // 情况 B：JSON 对象
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        // B1：含 headers/columns 与 rows/data 结构
        const rawHeaders = parsed.headers || parsed.columns || parsed.fields;
        const rawData = parsed.rows || parsed.data || parsed.items || parsed.list;

        if (Array.isArray(rawData) && rawData.length > 0) {
          if (Array.isArray(rawData[0])) {
            const allRows = Array.isArray(rawHeaders)
              ? [rawHeaders.map((h: any) => (typeof h === 'object' ? h.title || h.name || h.key : String(h))), ...rawData]
              : rawData;
            return {
              data: { rows: normalizeTableRows(allRows), hasHeader: true },
              format: 'json-matrix',
            };
          }
          if (typeof rawData[0] === 'object' && rawData[0] !== null) {
            return parseJsonToTable(JSON.stringify(rawData));
          }
        }

        // B2：普通键值对字典 {"主基底色": "#080F35", "点睛主色": "#0131CD"}
        const entries = Object.entries(parsed);
        if (entries.length > 0) {
          // 如果所有 value 都是相同结构的对象，展开为多列表格
          if (
            entries.every(
              ([, v]) => v && typeof v === 'object' && !Array.isArray(v)
            )
          ) {
            const subKeys = new Set<string>();
            entries.forEach(([, v]) => {
              Object.keys(v as Record<string, any>).forEach((k) => subKeys.add(k));
            });
            const subKeyList = Array.from(subKeys);
            if (subKeyList.length > 0) {
              const rows: string[][] = [['名称', ...subKeyList]];
              entries.forEach(([k, v]) => {
                const rec = v as Record<string, any>;
                rows.push([
                  k,
                  ...subKeyList.map((sk) => {
                    const cellVal = rec[sk];
                    return cellVal === null || cellVal === undefined
                      ? ''
                      : typeof cellVal === 'object'
                      ? JSON.stringify(cellVal)
                      : String(cellVal);
                  }),
                ]);
              });
              return {
                data: { rows: normalizeTableRows(rows), hasHeader: true },
                format: 'json-objects',
              };
            }
          }

          // 普通 Key-Value 表
          const kvRows: string[][] = [
            ['字段 (Key)', '内容 (Value)'],
            ...entries.map(([k, v]) => [
              k,
              v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v),
            ]),
          ];
          return {
            data: { rows: normalizeTableRows(kvRows), hasHeader: true },
            format: 'json-objects',
          };
        }
      }
    } catch (_e) {
      // 可能不是单个 JSON，继续尝试 JSONL (多行 JSON 对象)
    }
  }

  // 2.2 尝试 JSON Lines (NDJSON)：每行一个 JSON 对象
  const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length >= 2 && lines.every((l) => l.startsWith('{') && l.endsWith('}'))) {
    try {
      const objs = lines.map((l) => JSON.parse(l));
      return parseJsonToTable(JSON.stringify(objs));
    } catch (_e) {
      return null;
    }
  }

  return null;
}

/** 解析器 3：解析 Markdown 表格 与 ASCII 框线表格 (+---+---+, ┌───┬───┐) */
export function parseMarkdownOrAsciiTable(rawText: string): {
  data: TableBlockData;
  format: 'markdown' | 'ascii';
} | null {
  const cleaned = stripCodeFence(rawText);
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return null;

  // 检查是否包含 ASCII 制表框线 (+---+ 或 ┌───┬───┐)
  const hasAsciiBorder = lines.some(
    (l) => /^\+[-=+]+\+$/.test(l) || /^[┌├└][─━═┬┼┴]+[┐┤┘]$/.test(l)
  );

  // 统计含竖线分隔符 (| 或 │) 的行数
  const pipeLines = lines.filter((l) => /[|│┃]/.test(l));
  if (pipeLines.length === 0) return null;
  // 如果只有 1 行含 | 且没有首尾 |，大概率只是普通句子里带了一个竖线
  if (
    lines.length > 1 &&
    pipeLines.length < Math.min(2, lines.length) &&
    !lines[0].startsWith('|')
  ) {
    return null;
  }

  const parsedRows: string[][] = [];
  let colAligns: Array<'left' | 'center' | 'right'> | undefined;

  lines.forEach((line) => {
    // 识别并跳过 Markdown 对齐分隔行 | :--- | :---: | ---: |
    if (/^\s*[|│┃]?\s*:?[-=─━]{2,}:?(?:\s*[|│┃+┼]\s*:?[-=─━]{2,}:?)+\s*[|│┃]?\s*$/.test(line)) {
      const alignCells = line
        .replace(/^\s*[|│┃]/, '')
        .replace(/[|│┃]\s*$/, '')
        .split(/[|│┃+┼]/)
        .map((c) => c.trim());
      colAligns = alignCells.map((c) => {
        if (c.startsWith(':') && c.endsWith(':')) return 'center';
        if (c.endsWith(':')) return 'right';
        return 'left';
      });
      return;
    }

    // 跳过纯分隔线 (+---+---+ 或 -------)
    if (isPureSeparatorLine(line)) return;

    // 剥离首尾竖线，并保护转义竖线 \|
    const PLACEHOLDER = '\u0000PIPE\u0000';
    const safeLine = line.replace(/\\\|/g, PLACEHOLDER);
    const trimmed = safeLine.replace(/^\s*[|│┃]/, '').replace(/[|│┃]\s*$/, '');
    const cells = trimmed
      .split(/[|│┃]/)
      .map((c) => c.replace(new RegExp(PLACEHOLDER, 'g'), '|').trim());

    if (cells.length > 0) {
      parsedRows.push(cells);
    }
  });

  if (parsedRows.length === 0) return null;
  const maxCols = Math.max(...parsedRows.map((r) => r.length));
  if (maxCols <= 1 && !lines[0].startsWith('|')) return null;

  return {
    data: {
      rows: normalizeTableRows(parsedRows),
      hasHeader: true,
      colAligns,
    },
    format: hasAsciiBorder ? 'ascii' : 'markdown',
  };
}

/** 解析器 4：解析 LaTeX tabular 表格 */
export function parseLatexTable(rawText: string): TableBlockData | null {
  const cleaned = stripCodeFence(rawText);
  const hasTabularEnv = /\\begin\{tabular\}/i.test(cleaned);
  const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  if (!hasTabularEnv) {
    // 若无 \begin{tabular}，需至少2行同时包含 & 和 \\ 结尾
    const latexRowLines = lines.filter((l) => l.includes('&') && /\\\\\s*$/.test(l));
    if (latexRowLines.length < 2) return null;
  }

  let body = cleaned;
  const envMatch = body.match(/\\begin\{tabular\}(?:\{[^}]*\})?([\s\S]*?)\\end\{tabular\}/i);
  if (envMatch) {
    body = envMatch[1];
  }

  // 移除常见 LaTeX 表格线指令
  body = body
    .replace(/\\(?:hline|toprule|midrule|bottomrule|cline\{[^}]*\})/gi, '\n')
    .trim();

  const rawRows = body
    .split(/\\\\/)
    .map((r) => r.trim())
    .filter((r) => r.length > 0 && r.includes('&'));

  if (rawRows.length === 0) return null;

  const rows = rawRows.map((rowStr) =>
    rowStr.split(/(?<!\\)&/).map((cell) =>
      cell
        .replace(/\\textbf\{([^}]*)\}/g, '$1')
        .replace(/\\textit\{([^}]*)\}/g, '$1')
        .replace(/\\emph\{([^}]*)\}/g, '$1')
        .replace(/\\&/g, '&')
        .replace(/\\%/g, '%')
        .trim()
    )
  );

  return { rows: normalizeTableRows(rows), hasHeader: true };
}

/** 解析器 5：通用分隔符状态机解析（支持 Excel TSV 与 RFC 4180 CSV 带引号换行单元格） */
function parseDelimitedText(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const nextCh = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && nextCh === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else {
      if (ch === '"' && currentCell.trim() === '') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (ch === '\r' && nextCh === '\n') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += ch;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  return rows.filter(
    (r) => r.some((c) => c.length > 0) && !(r.length === 1 && isPureSeparatorLine(r[0]))
  );
}

/** 解析器 6A：解析多空格对齐表格（2+ 连续空格或全角空格分隔，如 CLI / AI 文本表格） */
export function parseSpaceAlignedTable(rawText: string, allowSingleSpaceFallback = false): TableBlockData | null {
  const cleaned = stripCodeFence(rawText);
  const rawLines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !isPureSeparatorLine(l));

  if (rawLines.length === 0) return null;

  // 策略 A：按 2 个及以上连续空格或全角空格切分
  const multiSpaceRows = rawLines.map((line) =>
    line.split(/(?:\s{2,}|\u3000+)/).map((c) => c.trim()).filter(Boolean)
  );
  const maxMultiCols = Math.max(...multiSpaceRows.map((r) => r.length));
  const multiColLinesCount = multiSpaceRows.filter((r) => r.length >= 2).length;

  // 如果超过一半的行可以通过 2+ 空格切分出多列，且最大列数 >= 2
  if (maxMultiCols >= 2 && multiColLinesCount >= Math.ceil(rawLines.length * 0.5)) {
    return {
      rows: normalizeTableRows(multiSpaceRows),
      hasHeader: true,
    };
  }

  if (!allowSingleSpaceFallback) {
    return null;
  }

  // 策略 B：智能词法 Token 切分（仅在非 CSV 且多空格被浏览器压缩为单空格时作为兜底）
  const smartTokenizeLine = (line: string): string[] => {
    const tokens: string[] = [];
    const tokenRegex =
      /(?:C:\d+\s+M:\d+\s+Y:\d+\s+K:\d+)|(?:\d+°?,\s*\d+%?,\s*\d+%?)|(?:[A-Za-z]+\s*\([^)]+\))|(?:HEX\s*代码)|(?:“[^”]*”\s*\S*)|(?:"[^"]*")|(?:\S+)/g;
    let match: RegExpExecArray | null;
    while ((match = tokenRegex.exec(line)) !== null) {
      tokens.push(match[0].trim());
    }
    return tokens;
  };

  if (rawLines.length >= 2) {
    const tokenRows = rawLines.map(smartTokenizeLine);
    const colCounts = tokenRows.map((r) => r.length);
    const minCols = Math.min(...colCounts);
    const maxCols = Math.max(...colCounts);
    if (minCols >= 3 && maxCols - minCols <= 2) {
      const targetCols = tokenRows[0].length;
      if (targetCols >= 3) {
        const alignedRows = tokenRows.map((r) => {
          if (r.length <= targetCols) return r;
          return [...r.slice(0, targetCols - 1), r.slice(targetCols - 1).join(' ')];
        });
        return {
          rows: normalizeTableRows(alignedRows),
          hasHeader: true,
        };
      }
    }
  }

  return null;
}

/** 解析器 7：解析 CSV 格式（逗号或分号分隔，严格校验列数一致性避免误伤含逗号文本） */
export function parseCsvTable(rawText: string): TableBlockData | null {
  const cleaned = stripCodeFence(rawText);
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !isPureSeparatorLine(l));

  if (lines.length === 0) return null;

  for (const delim of [',', ';']) {
    if (!cleaned.includes(delim)) continue;
    const parsedRows = parseDelimitedText(lines.join('\n'), delim);
    if (parsedRows.length === 0) continue;

    const colCounts = parsedRows.map((r) => r.length);
    const firstColCount = colCounts[0];
    if (firstColCount < 2) continue;

    // 校验各行逗号切分列数是否一致（至少 75% 的行拥有完全相同的列数）
    const consistentCount = colCounts.filter((c) => c === firstColCount).length;
    if (consistentCount >= Math.ceil(parsedRows.length * 0.75)) {
      return {
        rows: normalizeTableRows(parsedRows),
        hasHeader: true,
      };
    }
  }

  return null;
}

/**
 * 全格式通用表格智能解析入口 (Universal Table Parser)
 * 自动识别：HTML <table> · JSON (对象数组/二维矩阵/字典/JSONL) · Markdown · ASCII 框线 · LaTeX · Excel/TSV · 空格对齐表 · CSV
 */
export function parseUniversalTable(rawText: string, htmlText?: string): ParseTableResult {
  // 1. 优先尝试 HTML <table> (来自剪贴板富文本或直接粘贴的 <table> 标签)
  if (htmlText && htmlText.trim()) {
    const htmlParsed = parseHtmlTable(htmlText);
    if (htmlParsed && htmlParsed.rows.length > 0) {
      return {
        data: htmlParsed,
        detectedFormat: 'html',
        formatLabel: TABLE_FORMAT_LABELS.html,
      };
    }
  }

  const clean = (rawText || '').trim();
  if (!clean) {
    return {
      data: createDefaultTableData(3, 3),
      detectedFormat: 'excel-tsv',
      formatLabel: TABLE_FORMAT_LABELS['excel-tsv'],
    };
  }

  // 若纯文本本身就是 <table> HTML 代码
  if (/<table[\s>]/i.test(clean)) {
    const htmlFromText = parseHtmlTable(clean);
    if (htmlFromText) {
      return {
        data: htmlFromText,
        detectedFormat: 'html',
        formatLabel: TABLE_FORMAT_LABELS.html,
      };
    }
  }

  // 2. 尝试 JSON 格式 (对象数组 / 二维矩阵 / 键值对象 / JSONL)
  const jsonResult = parseJsonToTable(clean);
  if (jsonResult) {
    return {
      data: jsonResult.data,
      detectedFormat: jsonResult.format,
      formatLabel: TABLE_FORMAT_LABELS[jsonResult.format],
    };
  }

  // 3. 尝试 LaTeX tabular 表格
  const latexResult = parseLatexTable(clean);
  if (latexResult) {
    return {
      data: latexResult,
      detectedFormat: 'latex',
      formatLabel: TABLE_FORMAT_LABELS.latex,
    };
  }

  // 4. 尝试 Markdown 表格 或 ASCII 框线表格 (+---+ / |---|)
  const mdOrAsciiResult = parseMarkdownOrAsciiTable(clean);
  if (mdOrAsciiResult) {
    return {
      data: mdOrAsciiResult.data,
      detectedFormat: mdOrAsciiResult.format,
      formatLabel: TABLE_FORMAT_LABELS[mdOrAsciiResult.format],
    };
  }

  // 5. 尝试 Excel / TSV (制表符 \t 分隔)
  if (clean.includes('\t')) {
    const tsvRows = parseDelimitedText(clean, '\t');
    if (tsvRows.length > 0 && Math.max(...tsvRows.map((r) => r.length)) >= 2) {
      return {
        data: { rows: normalizeTableRows(tsvRows), hasHeader: true },
        detectedFormat: 'excel-tsv',
        formatLabel: TABLE_FORMAT_LABELS['excel-tsv'],
      };
    }
  }

  // 6. 尝试多空格对齐文本表格 (2+ 空格对齐，优先于 CSV 以防含逗号参数被误切)
  const spaceResult = parseSpaceAlignedTable(clean, false);
  if (spaceResult && (spaceResult.rows[0]?.length || 0) >= 2) {
    return {
      data: spaceResult,
      detectedFormat: 'space-aligned',
      formatLabel: TABLE_FORMAT_LABELS['space-aligned'],
    };
  }

  // 7. 尝试标准 CSV / 分号分隔格式
  const csvResult = parseCsvTable(clean);
  if (csvResult && (csvResult.rows[0]?.length || 0) >= 2) {
    return {
      data: csvResult,
      detectedFormat: 'csv',
      formatLabel: TABLE_FORMAT_LABELS.csv,
    };
  }

  // 7.5 尝试单空格退化对齐表格 (当多空格被浏览器压缩为单空格且非 CSV 时)
  const singleSpaceResult = parseSpaceAlignedTable(clean, true);
  if (singleSpaceResult && (singleSpaceResult.rows[0]?.length || 0) >= 2) {
    return {
      data: singleSpaceResult,
      detectedFormat: 'space-aligned',
      formatLabel: TABLE_FORMAT_LABELS['space-aligned'],
    };
  }

  // 8. 兜底：按行切分为单列或多列
  const fallbackLines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !isPureSeparatorLine(l));
  const fallbackRows = fallbackLines.map((line) => line.split('\t').map((c) => c.trim()));
  return {
    data: { rows: normalizeTableRows(fallbackRows), hasHeader: true },
    detectedFormat: 'excel-tsv',
    formatLabel: TABLE_FORMAT_LABELS['excel-tsv'],
  };
}

/** 保持原有函数签名向后兼容，底层直接调用全格式智能解析器 */
export function parseTsvOrMarkdownToTable(text: string, html?: string): TableBlockData {
  return parseUniversalTable(text, html).data;
}

/**
 * 检测当前表格是否存在“多列数据挤在单列中”或含水平分隔线行的情况
 * 若可智能拆列或净化，返回优化后的 TableBlockData；否则返回 null
 */
export function detectSmartSplitForTable(rows: string[][]): {
  data: TableBlockData;
  formatLabel: string;
} | null {
  if (!rows || rows.length === 0) return null;

  // 计算有效非空列数
  const nonEmptyColCount = Math.max(
    ...rows.map((r) => r.filter((c) => c && c.trim().length > 0).length)
  );

  // 情况 1：有效数据都在第 1 列里（如 10 行 × 1 列）
  if (nonEmptyColCount === 1 && rows.length >= 2) {
    const rawText = rows.map((r) => r[0] || '').join('\n');
    const parsed = parseUniversalTable(rawText);
    if ((parsed.data.rows[0]?.length || 0) >= 2) {
      return {
        data: parsed.data,
        formatLabel: parsed.formatLabel,
      };
    }
  }

  // 情况 2：表格中残留了纯 "-------" 分隔线行
  const hasSeparatorRow = rows.some(
    (r) => r.every((c) => !c.trim() || isPureSeparatorLine(c)) && r.some((c) => isPureSeparatorLine(c))
  );
  if (hasSeparatorRow) {
    const filtered = rows.filter(
      (r) => !(r.every((c) => !c.trim() || isPureSeparatorLine(c)) && r.some((c) => isPureSeparatorLine(c)))
    );
    if (filtered.length > 0) {
      return {
        data: { rows: normalizeTableRows(filtered), hasHeader: true },
        formatLabel: '清理分隔线与空行',
      };
    }
  }

  return null;
}

/** 行列转置 (Transpose)：将 M 行 × N 列 转换为 N 行 × M 列 */
export function transposeTableData(data: TableBlockData): TableBlockData {
  const rows = normalizeTableRows(data.rows);
  const rowCount = rows.length;
  const colCount = rows[0]?.length || 0;
  if (rowCount === 0 || colCount === 0) return data;

  const transposed: string[][] = [];
  for (let c = 0; c < colCount; c++) {
    const newRow: string[] = [];
    for (let r = 0; r < rowCount; r++) {
      newRow.push(rows[r][c] ?? '');
    }
    transposed.push(newRow);
  }
  return {
    ...data,
    rows: transposed,
  };
}

/**
 * 计算单段字符串的视觉宽度（中文按 1.8，英文按 1）
 */
function calcVisualTextLen(text: string): number {
  let len = 0;
  for (const ch of text || '') {
    len += ch.charCodeAt(0) > 255 ? 1.8 : 1;
  }
  return len;
}

/**
 * 智能计算黄金列宽百分比分配（自动调整表格列宽）
 * 采用平滑幂次权重，确保短列完整容纳常见短词不竖排折行，长列获得充裕舒展空间
 */
export function computeAutoFitColWidths(rows: string[][]): string[] {
  if (!rows || rows.length === 0) return [];
  const colCount = rows[0]?.length || 0;
  if (colCount === 0) return [];
  if (colCount === 1) return ['100%'];

  const weights: number[] = [];
  for (let c = 0; c < colCount; c++) {
    const colLens = rows.map((r) => calcVisualTextLen((r[c] || '').trim())).sort((a, b) => a - b);
    const headerLen = calcVisualTextLen((rows[0]?.[c] || '').trim());
    // 取第 85 百分位长度与表头长度的较大值，保证表头与绝大多数单元格舒展不竖排
    const p85Idx = Math.min(colLens.length - 1, Math.floor(colLens.length * 0.85));
    const p85Len = colLens[p85Idx] || 0;
    const effectiveLen = Math.max(headerLen + 4, p85Len + 3, 8);
    // 平滑压缩（0.72 次幂），避免长文本列把短列挤压成“一字一行”
    weights.push(Math.pow(effectiveLen, 0.72));
  }

  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;
  // 依据列数设定安全的最小列宽百分比下限
  const minPct = colCount <= 3 ? 15 : colCount === 4 ? 11 : 8;

  let pcts = weights.map((w) => Math.max(minPct, (w / totalWeight) * 100));
  const pctSum = pcts.reduce((sum, p) => sum + p, 0);
  pcts = pcts.map((p) => Number(((p / pctSum) * 100).toFixed(1)));
  const diff = Number((100 - pcts.reduce((s, p) => s + p, 0)).toFixed(1));
  pcts[pcts.length - 1] = Number((pcts[pcts.length - 1] + diff).toFixed(1));

  return pcts.map((p) => `${p}%`);
}

/**
 * 计算各列均分同宽百分比（如 3 列各 33.3%，4 列各 25%）
 */
export function computeEqualColWidths(colCount: number): string[] {
  if (colCount <= 0) return [];
  if (colCount === 1) return ['100%'];
  const base = Number((100 / colCount).toFixed(1));
  const pcts = new Array(colCount).fill(base);
  const diff = Number((100 - base * colCount).toFixed(1));
  pcts[pcts.length - 1] = Number((pcts[pcts.length - 1] + diff).toFixed(1));
  return pcts.map((p) => `${p}%`);
}

/** 兼容旧日记接口 */
export const entryToBlocks = cardToBlocks;

/**
 * 将块列表序列化回卡片正文字符串 (保持向后兼容)
 */
export function blocksToContent(blocks: CardBlock[]): string {
  return blocks
    .filter(
      (b) =>
        b.type === 'paragraph' ||
        b.type === 'heading' ||
        b.type === 'quote' ||
        b.type === 'code' ||
        b.type === 'table' ||
        b.type === 'math'
    )
    .map((b) => {
      if (b.type === 'table') {
        const tableData = parseTableContent(b.content);
        return tableToMarkdown(tableData);
      }
      if (b.type === 'math') {
        const latex = b.meta?.latex || b.content || '';
        return `$$\n${latex}\n$$`;
      }
      return b.content;
    })
    .join('\n\n');
}

/**
 * 从块列表中提取 AI 提炼内容
 */
export function extractAiReflectionFromBlocks(blocks: CardBlock[]): string | undefined {
  const aiBlock = blocks.find((b) => b.type === 'ai-insight');
  return aiBlock ? aiBlock.content : undefined;
}

// ============================================================================
// 大段文字与表格混合智能识别与提取引擎 (Mixed Content & Table Segmenter)
// ============================================================================

/** 混合内容块条目：支持正文段落与结构化表格 */
export interface MixedContentBlock {
  type: 'paragraph' | 'table';
  text?: string;
  tableData?: TableBlockData;
}

/**
 * 智能检测单行是否为表格行，并返回切分出的单元格数组
 */
export function detectTableRowCells(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // 1. Markdown 表格行：形如 | 列1 | 列2 | 或 | 列1 | 列2
  if (trimmed.includes('|')) {
    const rawParts = trimmed.split('|');
    if (trimmed.startsWith('|')) rawParts.shift();
    if (trimmed.endsWith('|')) rawParts.pop();
    const cells = rawParts.map((c) => c.trim());
    if (cells.length >= 2) {
      // 检查是否为表头分隔线与对齐指示行（如 :--- | :---: | ---:）
      if (cells.every((c) => /^:?-+:?$/.test(c))) {
        return ['__MARKDOWN_DIVIDER__', ...cells];
      }
      return cells;
    }
  }

  // 2. 制表符 \t 分隔 (Excel / WPS / 网页拷贝最经典特征)
  if (line.includes('\t')) {
    const cells = line.split('\t').map((c) => c.trim());
    if (cells.length >= 2) {
      return cells;
    }
  }

  // 3. 连续 2 个及以上空格/全角空格分隔（PDF/终端对齐文本复制）
  const spaceCells = trimmed.split(/(?:\t|\s{2,}|[\u3000]{1,})/);
  if (spaceCells.length >= 2) {
    const filtered = spaceCells.map((c) => c.trim()).filter(Boolean);
    if (filtered.length >= 2) {
      return filtered;
    }
  }

  return null;
}

/**
 * 智能解析大段包含表格的混合文本，将其精准切分为 [段落, 表格, 段落...] 序列
 * 支持连续空行容错、制表符TSV、Markdown表格以及多空格对齐数据
 */
export function extractMixedBlocksWithTables(rawText: string): MixedContentBlock[] {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText.split(/\r?\n/);
  const blocks: MixedContentBlock[] = [];

  let currentParagraphLines: string[] = [];
  let candidateTableRows: string[][] = [];
  let expectedColCount = 0;

  const flushParagraph = () => {
    if (currentParagraphLines.length > 0) {
      const text = currentParagraphLines.join('\n').trim();
      if (text) {
        blocks.push({
          type: 'paragraph',
          text,
        });
      }
      currentParagraphLines = [];
    }
  };

  const flushTable = () => {
    let detectedAligns: Array<'left' | 'center' | 'right'> | undefined;
    const dividerRow = candidateTableRows.find(
      (r) => r.length > 0 && r[0] === '__MARKDOWN_DIVIDER__'
    );
    if (dividerRow) {
      detectedAligns = dividerRow.slice(1).map((c) => {
        const left = c.startsWith(':');
        const right = c.endsWith(':');
        if (left && right) return 'center';
        if (right) return 'right';
        return 'left';
      });
    }

    // 过滤掉 markdown 分隔线标记行
    const validRows = candidateTableRows.filter(
      (r) => !(r.length > 0 && r[0] === '__MARKDOWN_DIVIDER__')
    );
    // 必须至少有 2 行有效数据且列数 >= 2 才视为正式表格
    if (validRows.length >= 2 && validRows[0].length >= 2) {
      blocks.push({
        type: 'table',
        tableData: {
          rows: normalizeTableRows(validRows),
          hasHeader: true,
          colAligns: detectedAligns,
        },
      });
    } else {
      // 否则不构成表格，将这几行回退还原为普通文本段落
      candidateTableRows.forEach((row) => {
        if (row.length > 0 && row[0] === '__MARKDOWN_DIVIDER__') return;
        currentParagraphLines.push(row.join('\t'));
      });
    }
    candidateTableRows = [];
    expectedColCount = 0;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const isBlank = rawLine.trim().length === 0;

    if (isBlank) {
      // 如果正处于表格收集过程中，且“下一行仍为表格行”，则允许跳过空行
      if (candidateTableRows.length > 0) {
        let nextNonEmptyCells: string[] | null = null;
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j].trim().length > 0) {
            nextNonEmptyCells = detectTableRowCells(lines[j]);
            break;
          }
        }
        if (
          nextNonEmptyCells &&
          (nextNonEmptyCells.length === expectedColCount ||
            nextNonEmptyCells[0] === '__MARKDOWN_DIVIDER__' ||
            Math.abs(nextNonEmptyCells.length - expectedColCount) <= 1)
        ) {
          // 下一行依然是匹配列数的表格行，允许忽略当前空行，继续保持表格状态
          continue;
        } else {
          // 下一行不再是表格，闭合当前表格
          flushTable();
          continue;
        }
      }
      // 普通文本中的空行，用于分隔段落
      if (currentParagraphLines.length > 0) {
        flushParagraph();
      }
      continue;
    }

    const cells = detectTableRowCells(rawLine);

    if (cells) {
      if (cells[0] === '__MARKDOWN_DIVIDER__') {
        if (candidateTableRows.length > 0) {
          candidateTableRows.push(cells);
        }
        continue;
      }

      if (candidateTableRows.length === 0) {
        // 发现潜在表格第一行：必须有下一行且下一行也是同列数或近似列数的表格行，才开启表格模式
        let nextCells: string[] | null = null;
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j].trim().length > 0) {
            nextCells = detectTableRowCells(lines[j]);
            break;
          }
        }

        // 只有下一行也存在且具备表格特征，才确立为表格开始
        if (
          nextCells &&
          (nextCells.length === cells.length ||
            nextCells[0] === '__MARKDOWN_DIVIDER__' ||
            Math.abs(nextCells.length - cells.length) <= 1)
        ) {
          flushParagraph();
          candidateTableRows.push(cells);
          expectedColCount = cells.length;
          continue;
        } else {
          // 仅孤立单行，作为普通文本
          currentParagraphLines.push(rawLine);
          continue;
        }
      } else {
        // 已经在表格收集流程中
        if (Math.abs(cells.length - expectedColCount) <= 1 || expectedColCount === 0) {
          candidateTableRows.push(cells);
          if (expectedColCount === 0) expectedColCount = cells.length;
          continue;
        } else {
          // 列数偏差过大，闭合上一个表格
          flushTable();
          currentParagraphLines.push(rawLine);
          continue;
        }
      }
    } else {
      // 遇到非表格行
      if (candidateTableRows.length > 0) {
        flushTable();
      }
      currentParagraphLines.push(rawLine);
    }
  }

  // 结尾收尾
  if (candidateTableRows.length > 0) {
    flushTable();
  }
  flushParagraph();

  return blocks;
}


