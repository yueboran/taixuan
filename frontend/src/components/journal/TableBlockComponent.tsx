/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 卡片块编辑器 · 全格式智能表格组件 (TableBlockComponent)
 * 特性：
 * 1. 全格式智能粘贴与解析：自动识别 Excel/TSV、HTML 网页表格、Markdown、JSON (对象数组/二维数组/键值对象/JSONL)、CSV、空格对齐表、ASCII 框线表、LaTeX 表格
 * 2. 多格式一键复制与导出：支持一键复制为 Excel 富文本、Markdown、JSON 对象数组、JSON 矩阵、CSV、HTML <table>、ASCII 文本表
 * 3. 单列脏数据智能分列修复：自动检测挤在 1 列中的空格/分隔线表格，提供一键「智能分列」还原多列结构
 * 4. 色彩代码实时预览：自动识别单元格中的 HEX 色值 (#080F35 等) 并渲染真实色块指示器
 * 5. 高效表格治理：首行表头开关、行列转置、清理空行/分隔线、键盘方向键与 Enter 跨格导航
 */

import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import {
  Table as TableIcon,
  Plus,
  Trash2,
  Copy,
  Check,
  ClipboardPaste,
  Columns,
  Rows,
  Sparkles,
  ChevronDown,
  ArrowLeftRight,
  Eraser,
  FileSpreadsheet,
  FileCode,
  FileJson,
  FileText,
  Wand2,
  X,
  PaintBucket,
  Palette,
} from 'lucide-react';
import {
  type TableBlockData,
  type TableCellStyle,
  type TableFormatType,
  TABLE_FORMAT_LABELS,
  parseTableContent,
  stringifyTableContent,
  tableToTsv,
  tableToHtml,
  formatTableByType,
  parseUniversalTable,
  detectSmartSplitForTable,
  transposeTableData,
  isPureSeparatorLine,
  normalizeTableRows,
  computeAutoFitColWidths,
  computeEqualColWidths,
} from '../../types/cardBlock';

interface TableBlockComponentProps {
  content: string;
  isEditing: boolean;
  fontSizeClass?: string;
  caption?: string;
  numberLabel?: string;
  onUpdateCaption?: (caption: string) => void;
  onFinishEdit?: () => void;
  onUpdateContent: (newContent: string) => void;
  onAutoFitLayout?: (targetWidth?: string) => void;
  onDeleteBlock?: () => void;
  onDuplicateBlock?: () => void;
}

/** 提取单元格中的 HEX 颜色值（如 #080F35）用于渲染色块预览 */
function extractHexColor(text: string): string | null {
  if (!text) return null;
  const match = text.trim().match(/^(#[0-9A-Fa-f]{6}|#[0-9A-Fa-f]{3})$/);
  return match ? match[1] : null;
}

/** 判断原表格是否处于初始空状态或只有单列待填充状态 */
function isDefaultOrSingleColTable(rows: string[][]): boolean {
  if (!rows || rows.length === 0) return true;
  if ((rows[0]?.length || 0) <= 1) return true;
  const isDefaultHeader = rows[0].every((cell, idx) => !cell.trim() || cell.trim() === `列 ${idx + 1}`);
  const isBodyEmpty = rows.slice(1).every((r) => r.every((c) => !c.trim()));
  return isDefaultHeader && isBodyEmpty;
}

const TABLE_BG_COLORS = [
  { name: '无填充', value: '' },
  { name: '暖黄标注', value: '#E8EFFF' },
  { name: '天空蓝', value: '#E8EFFF' },
  { name: '薄荷绿', value: '#B9FC01' },
  { name: '丁香紫', value: '#C9C5FF' },
  { name: '珊瑚红', value: '#E8EFFF' },
  { name: '浅暖灰', value: '#E8EFFF' },
];

const TABLE_TEXT_COLORS = [
  { name: '默认', value: '' },
  { name: '炭黑', value: '#080F35' },
  { name: '靛蓝', value: '#0131CD' },
  { name: '海蓝', value: '#0131CD' },
  { name: '翠绿', value: '#080F35' },
  { name: '琥珀', value: '#080F35' },
  { name: '玫瑰红', value: '#080F35' },
];

interface CellCoord {
  r: number;
  c: number;
}

interface CellRange {
  start: CellCoord;
  end: CellCoord;
}

function isCellInRange(r: number, c: number, range: CellRange | null): boolean {
  if (!range) return false;
  const minR = Math.min(range.start.r, range.end.r);
  const maxR = Math.max(range.start.r, range.end.r);
  const minC = Math.min(range.start.c, range.end.c);
  const maxC = Math.max(range.start.c, range.end.c);
  return r >= minR && r <= maxR && c >= minC && c <= maxC;
}

/** 重新映射增删行列或转置后的单元格样式坐标 */
function remapCellStyles(
  styles: Record<string, TableCellStyle> | undefined,
  mapper: (r: number, c: number) => { r: number; c: number } | null
): Record<string, TableCellStyle> | undefined {
  if (!styles) return undefined;
  const next: Record<string, TableCellStyle> = {};
  Object.entries(styles).forEach(([key, val]) => {
    const [rStr, cStr] = key.split('-');
    const r = Number(rStr);
    const c = Number(cStr);
    if (!Number.isFinite(r) || !Number.isFinite(c)) return;
    const mapped = mapper(r, c);
    if (mapped && (val.bg || val.text)) {
      next[`${mapped.r}-${mapped.c}`] = val;
    }
  });
  return Object.keys(next).length > 0 ? next : undefined;
}

const COPY_FORMAT_OPTIONS: Array<{
  id: TableFormatType;
  label: string;
  desc: string;
  badge: string;
}> = [
  { id: 'excel-tsv', label: 'Excel / 飞书 / 表格 (TSV+HTML)', desc: '可直接粘贴至 Excel、WPS、飞书、Notion', badge: '推荐' },
  { id: 'markdown', label: 'Markdown 表格', desc: '标准 | 表头 | GFM 语法格式', badge: 'MD' },
  { id: 'json-objects', label: 'JSON 对象数组', desc: '以表头为 Key 的结构化 JSON 数组', badge: 'JSON' },
  { id: 'json-matrix', label: 'JSON 二维矩阵', desc: '二维字符串数组 [["a","b"], ...]', badge: 'Matrix' },
  { id: 'csv', label: 'CSV 逗号分隔', desc: '标准 RFC 4180 CSV 格式', badge: 'CSV' },
  { id: 'html', label: 'HTML <table> 源码', desc: '带内联样式的网页表格标签代码', badge: 'HTML' },
  { id: 'ascii', label: 'ASCII 对齐文本表', desc: '纯文本等宽空格对齐表格', badge: 'TXT' },
];

export const TableBlockComponent: React.FC<TableBlockComponentProps> = ({
  content,
  isEditing,
  fontSizeClass = 'text-[16px]',
  caption = '',
  numberLabel = '表 1',
  onUpdateCaption,
  onFinishEdit,
  onUpdateContent,
  onAutoFitLayout,
  onDeleteBlock,
  onDuplicateBlock,
}) => {
  // 解析当前表格结构
  const tableData = useMemo(() => parseTableContent(content), [content]);
  const rows = tableData.rows || [['列 1', '列 2'], ['', '']];
  const hasHeader = tableData.hasHeader !== false;
  const colCount = rows[0]?.length || 1;

  // 状态管理
  const [copiedFormat, setCopiedFormat] = useState<string | null>(null);
  const [showCopyMenu, setShowCopyMenu] = useState(false);
  const [showAutoFitMenu, setShowAutoFitMenu] = useState(false);
  const [showBgColorMenu, setShowBgColorMenu] = useState(false);
  const [showTextColorMenu, setShowTextColorMenu] = useState(false);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteInputText, setPasteInputText] = useState('');
  const [pasteInputHtml, setPasteInputHtml] = useState('');
  const [pasteMode, setPasteMode] = useState<'replace' | 'append'>('replace');
  const [pasteDelimiter, setPasteDelimiter] = useState<'auto' | 'tab' | 'space' | 'pipe' | 'comma' | 'json'>('auto');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [focusedCell, setFocusedCell] = useState<{ r: number; c: number } | null>(null);
  const [selectionRange, setSelectionRange] = useState<CellRange | null>(null);
  const dragModeRef = useRef<'none' | 'cell' | 'row' | 'col'>('none');
  const dragAnchorRef = useRef<CellCoord | null>(null);

  const copyMenuRef = useRef<HTMLDivElement>(null);
  const autoFitMenuRef = useRef<HTMLDivElement>(null);
  const bgColorMenuRef = useRef<HTMLDivElement>(null);
  const textColorMenuRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  // 全局监听 mouseup 结束表格框选拖拽
  useEffect(() => {
    const handleGlobalMouseUp = () => {
      dragModeRef.current = 'none';
      dragAnchorRef.current = null;
    };
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, []);

  // 编辑态或数据变化时自动调整多行单元格高度，防止长文本被截断
  useEffect(() => {
    if (!isEditing) return;
    Object.values(cellRefs.current).forEach((el) => {
      if (el) {
        el.style.height = 'auto';
        el.style.height = `${el.scrollHeight}px`;
      }
    });
  }, [isEditing, rows]);

  // 点击外部关闭下拉菜单
  useEffect(() => {
    if (!showCopyMenu && !showAutoFitMenu && !showBgColorMenu && !showTextColorMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (copyMenuRef.current && !copyMenuRef.current.contains(e.target as Node)) {
        setShowCopyMenu(false);
      }
      if (autoFitMenuRef.current && !autoFitMenuRef.current.contains(e.target as Node)) {
        setShowAutoFitMenu(false);
      }
      if (bgColorMenuRef.current && !bgColorMenuRef.current.contains(e.target as Node)) {
        setShowBgColorMenu(false);
      }
      if (textColorMenuRef.current && !textColorMenuRef.current.contains(e.target as Node)) {
        setShowTextColorMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showCopyMenu, showAutoFitMenu, showBgColorMenu, showTextColorMenu]);

  // 显示短暂的操作成功反馈条
  const triggerBanner = useCallback((msg: string) => {
    setStatusBanner(msg);
    const timer = setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? null : prev));
    }, 3600);
    return () => clearTimeout(timer);
  }, []);

  // 检测当前表格是否可一键智能分列（如用户截图中 10 行 × 1 列的空格/分隔线表格）
  const smartSplitCandidate = useMemo(() => detectSmartSplitForTable(rows), [rows]);

  // 计算各列最大视觉长度（中文按 1.8 字符，英文按 1 字符）
  const colVisualMaxLens = useMemo(() => {
    return (rows[0] || []).map((_, cIdx) => {
      let maxLen = 4;
      rows.forEach((r) => {
        const cellText = r[cIdx] || '';
        let visualLen = 0;
        for (const ch of cellText) {
          visualLen += ch.charCodeAt(0) > 255 ? 1.8 : 1;
        }
        if (visualLen > maxLen) maxLen = visualLen;
      });
      return maxLen;
    });
  }, [rows]);

  // 根据各列内容长度计算动态合理列宽，防止多列时输入框挤成窄缝
  const colMinWidths = useMemo(() => {
    return colVisualMaxLens.map((maxLen) => {
      if (colCount === 1) return 320;
      return Math.min(340, Math.max(105, Math.round(maxLen * 9.5 + 28)));
    });
  }, [colVisualMaxLens, colCount]);

  // 内部同步更新
  const commitData = useCallback(
    (
      newRows: string[][],
      newHasHeader: boolean = hasHeader,
      newCellStyles: Record<string, TableCellStyle> | undefined = tableData.cellStyles
    ) => {
      const updated: TableBlockData = {
        ...tableData,
        rows: normalizeTableRows(newRows),
        hasHeader: newHasHeader,
        cellStyles: newCellStyles,
      };
      onUpdateContent(stringifyTableContent(updated));
    },
    [hasHeader, onUpdateContent, tableData]
  );

  // 为当前选中的单元格 / 框选区域 / 整行 / 整列应用颜色标注
  const applyColorToSelection = useCallback(
    (kind: 'bg' | 'text', colorValue: string) => {
      const effectiveRange: CellRange | null =
        selectionRange || (focusedCell ? { start: focusedCell, end: focusedCell } : null);
      if (!effectiveRange) {
        triggerBanner('请先点击或框选需要标注颜色的单元格、行或列');
        return;
      }

      const minR = Math.min(effectiveRange.start.r, effectiveRange.end.r);
      const maxR = Math.max(effectiveRange.start.r, effectiveRange.end.r);
      const minC = Math.min(effectiveRange.start.c, effectiveRange.end.c);
      const maxC = Math.max(effectiveRange.start.c, effectiveRange.end.c);

      const nextStyles: Record<string, TableCellStyle> = { ...(tableData.cellStyles || {}) };
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const key = `${r}-${c}`;
          const prev = nextStyles[key] || {};
          const updatedCell: TableCellStyle = { ...prev };
          if (kind === 'bg') {
            if (colorValue) updatedCell.bg = colorValue;
            else delete updatedCell.bg;
          } else {
            if (colorValue) updatedCell.text = colorValue;
            else delete updatedCell.text;
          }
          if (updatedCell.bg || updatedCell.text) {
            nextStyles[key] = updatedCell;
          } else {
            delete nextStyles[key];
          }
        }
      }

      commitData(rows, hasHeader, Object.keys(nextStyles).length > 0 ? nextStyles : undefined);
      setShowBgColorMenu(false);
      setShowTextColorMenu(false);
    },
    [commitData, focusedCell, hasHeader, rows, selectionRange, tableData.cellStyles, triggerBanner]
  );

  // 计算当前选区摘要文本（供调色板提示）
  const selectionSummary = useMemo(() => {
    if (selectionRange) {
      const rSpan = Math.abs(selectionRange.end.r - selectionRange.start.r) + 1;
      const cSpan = Math.abs(selectionRange.end.c - selectionRange.start.c) + 1;
      if (rSpan === rows.length && cSpan === colCount) return '已全选表格';
      if (cSpan === colCount && rSpan >= 1) return `已选中 ${rSpan} 整行`;
      if (rSpan === rows.length && cSpan >= 1) return `已选中 ${cSpan} 整列`;
      return `已框选 ${rSpan} × ${cSpan} 单元格`;
    }
    if (focusedCell) {
      return `当前单元格 (第${focusedCell.r + 1}行, 第${focusedCell.c + 1}列)`;
    }
    return '请先框选单元格、行或列';
  }, [colCount, focusedCell, rows.length, selectionRange]);

  // 聚焦指定单元格
  const focusCellAt = (r: number, c: number) => {
    setTimeout(() => {
      const el = cellRefs.current[`${r}-${c}`];
      if (el) {
        el.focus();
        el.select();
      }
    }, 10);
  };

  // 单元格内容修改
  const handleCellChange = (rIndex: number, cIndex: number, value: string) => {
    const nextRows = rows.map((r, rIdx) =>
      rIdx === rIndex ? r.map((c, cIdx) => (cIdx === cIndex ? value : c)) : r
    );
    commitData(nextRows);
  };

  // 添加一行
  const handleAddRow = (targetIndex?: number, autoFocusCol?: number) => {
    const newEmptyRow = new Array(colCount).fill('');
    const nextRows = [...rows];
    const insertIdx = targetIndex !== undefined ? targetIndex + 1 : nextRows.length;
    nextRows.splice(insertIdx, 0, newEmptyRow);
    const nextStyles = remapCellStyles(tableData.cellStyles, (r, c) => ({
      r: r >= insertIdx ? r + 1 : r,
      c,
    }));
    commitData(nextRows, hasHeader, nextStyles);
    if (autoFocusCol !== undefined) {
      focusCellAt(insertIdx, autoFocusCol);
    }
  };

  // 删除某行
  const handleDeleteRow = (rIndex: number) => {
    if (rows.length <= 1) return;
    const nextRows = rows.filter((_, idx) => idx !== rIndex);
    const nextStyles = remapCellStyles(tableData.cellStyles, (r, c) => {
      if (r === rIndex) return null;
      return { r: r > rIndex ? r - 1 : r, c };
    });
    commitData(nextRows, hasHeader, nextStyles);
    setSelectionRange(null);
  };

  // 添加一列
  const handleAddCol = (targetIndex?: number) => {
    const insertIdx = targetIndex !== undefined ? targetIndex + 1 : colCount;
    const nextRows = rows.map((r, rIdx) => {
      const copy = [...r];
      const defaultVal = rIdx === 0 && hasHeader ? `列 ${copy.length + 1}` : '';
      copy.splice(insertIdx, 0, defaultVal);
      return copy;
    });
    const nextStyles = remapCellStyles(tableData.cellStyles, (r, c) => ({
      r,
      c: c >= insertIdx ? c + 1 : c,
    }));
    commitData(nextRows, hasHeader, nextStyles);
  };

  // 删除某列
  const handleDeleteCol = (cIndex: number) => {
    if (colCount <= 1) return;
    const nextRows = rows.map((r) => r.filter((_, idx) => idx !== cIndex));
    const nextStyles = remapCellStyles(tableData.cellStyles, (r, c) => {
      if (c === cIndex) return null;
      return { r, c: c > cIndex ? c - 1 : c };
    });
    commitData(nextRows, hasHeader, nextStyles);
    setSelectionRange(null);
  };

  // 一键智能分列修复（把挤在 1 列的表格拆分为多列并剔除 --- 分隔线）
  const handleApplySmartSplit = () => {
    if (!smartSplitCandidate) return;
    const newRows = smartSplitCandidate.data.rows;
    commitData(newRows, true);
    triggerBanner(
      `✨ 已按「${smartSplitCandidate.formatLabel}」智能整理为 ${newRows.length} 行 × ${newRows[0]?.length || 1} 列`
    );
  };

  // 行列转置
  const handleTranspose = () => {
    const transposed = transposeTableData(tableData);
    const nextStyles = remapCellStyles(tableData.cellStyles, (r, c) => ({ r: c, c: r }));
    commitData(transposed.rows, hasHeader, nextStyles);
    setSelectionRange(null);
    triggerBanner(`⇄ 已完成行列转置（${transposed.rows.length} 行 × ${transposed.rows[0]?.length || 1} 列）`);
  };

  // 清理空行与纯分隔线行
  const handleCleanTable = () => {
    const cleaned = rows.filter((r) => {
      const hasContent = r.some((c) => c && c.trim().length > 0);
      if (!hasContent) return false;
      const isSep = r.every((c) => !c.trim() || isPureSeparatorLine(c)) && r.some((c) => isPureSeparatorLine(c));
      return !isSep;
    });
    if (cleaned.length === 0) {
      commitData([['列 1', '列 2'], ['', '']], true);
      return;
    }
    commitData(cleaned, hasHeader);
    triggerBanner(`✨ 已清理空行与分隔线（当前 ${cleaned.length} 行 × ${cleaned[0]?.length || 1} 列）`);
  };

  // 多模式自动调整表格：
  // - smart: 按内容权重智能分配黄金列宽 + 100% 宽度
  // - equal: 各列平均同宽 + 100% 宽度
  // - fit-content: 自适应总宽度与总高度（紧致贴合内容）
  // - reset: 清除自定义列宽并恢复 100% 默认布局
  const handleAutoFit = (mode: 'smart' | 'equal' | 'fit-content' | 'reset' = 'smart') => {
    setShowAutoFitMenu(false);
    const cleaned = rows.filter((r) => {
      const hasContent = r.some((c) => c && c.trim().length > 0);
      if (!hasContent) return false;
      const isSep = r.every((c) => !c.trim() || isPureSeparatorLine(c)) && r.some((c) => isPureSeparatorLine(c));
      return !isSep;
    });
    const targetRows = cleaned.length > 0 ? normalizeTableRows(cleaned) : normalizeTableRows(rows);
    const targetColCount = targetRows[0]?.length || 1;

    if (mode === 'smart') {
      const autoColWidths = computeAutoFitColWidths(targetRows);
      onUpdateContent(
        stringifyTableContent({ ...tableData, rows: targetRows, hasHeader, colWidths: autoColWidths })
      );
      onAutoFitLayout?.('100%');
      triggerBanner('✨ 已按内容权重智能分配黄金列宽');
    } else if (mode === 'equal') {
      const equalColWidths = computeEqualColWidths(targetColCount);
      onUpdateContent(
        stringifyTableContent({ ...tableData, rows: targetRows, hasHeader, colWidths: equalColWidths })
      );
      onAutoFitLayout?.('100%');
      triggerBanner('✨ 已将所有列调整为平均同宽');
    } else if (mode === 'fit-content') {
      const { colWidths: _removed, ...rest } = tableData;
      onUpdateContent(
        stringifyTableContent({ ...rest, rows: targetRows, hasHeader })
      );
      onAutoFitLayout?.('fit-content');
      triggerBanner('✨ 已自适应调整为紧致总宽度与总高度');
    } else {
      const { colWidths: _removed, ...rest } = tableData;
      onUpdateContent(
        stringifyTableContent({ ...rest, rows: targetRows, hasHeader })
      );
      onAutoFitLayout?.('100%');
      triggerBanner('✨ 已恢复 100% 默认表格布局');
    }
  };

  // 多格式复制核心逻辑
  const handleCopyAsFormat = async (format: TableFormatType = 'excel-tsv', e?: React.MouseEvent) => {
    e?.stopPropagation();
    setShowCopyMenu(false);

    const formattedText = formatTableByType(tableData, format);
    const label = TABLE_FORMAT_LABELS[format];

    try {
      // 当选择 Excel/TSV 时，同时向剪贴板写入 text/html (标准 <table>) 与 text/plain (TSV)
      // 这样粘贴到 Excel、WPS、飞书、Notion、Word 时都能保留完整原生表格结构
      if (
        format === 'excel-tsv' &&
        typeof ClipboardItem !== 'undefined' &&
        navigator.clipboard &&
        navigator.clipboard.write
      ) {
        const htmlContent = tableToHtml(tableData);
        const tsvContent = tableToTsv(tableData);
        const item = new ClipboardItem({
          'text/html': new Blob([htmlContent], { type: 'text/html' }),
          'text/plain': new Blob([tsvContent], { type: 'text/plain' }),
        });
        await navigator.clipboard.write([item]);
      } else {
        await navigator.clipboard.writeText(formattedText);
      }
    } catch (_err) {
      // 降级使用 textarea 复制
      const el = document.createElement('textarea');
      el.value = formattedText;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }

    setCopiedFormat(label);
    triggerBanner(`✓ 已复制为「${label}」（${rows.length} 行 × ${colCount} 列）`);
    setTimeout(() => setCopiedFormat(null), 2200);
  };

  // 将解析出的二维表格应用到当前表格（支持覆盖整表、从指定单元格扩充、或追加到末尾）
  const applyParsedTableRows = useCallback(
    (
      pasteRows: string[][],
      formatLabel: string,
      options: { mode: 'replace' | 'append' | 'cell'; startR?: number; startC?: number }
    ) => {
      if (!pasteRows || pasteRows.length === 0) return;
      const pasteMaxCols = Math.max(...pasteRows.map((r) => r.length));

      // 1. 整表替换模式（或者在 (0,0) 单元格粘贴且原表为空/单列）
      if (
        options.mode === 'replace' ||
        (options.mode === 'cell' &&
          options.startR === 0 &&
          options.startC === 0 &&
          (isDefaultOrSingleColTable(rows) || (pasteRows.length >= 2 && pasteMaxCols >= 2)))
      ) {
        commitData(pasteRows, true);
        triggerBanner(
          `✓ 已智能识别「${formatLabel}」并生成 ${pasteRows.length} 行 × ${pasteMaxCols} 列表格`
        );
        return;
      }

      // 2. 追加到末尾模式
      if (options.mode === 'append') {
        // 若粘贴数据的第一行与当前表头完全一致，自动去重表头行
        let rowsToAppend = pasteRows;
        if (
          rows.length > 0 &&
          pasteRows.length > 1 &&
          pasteRows[0].every((cell, idx) => cell.trim() === (rows[0][idx] || '').trim())
        ) {
          rowsToAppend = pasteRows.slice(1);
        }
        const combined = [...rows, ...rowsToAppend];
        commitData(combined, hasHeader);
        triggerBanner(`✓ 已识别「${formatLabel}」并追加 ${rowsToAppend.length} 行数据`);
        return;
      }

      // 3. 从指定单元格 (startR, startC) 向右下扩展填充
      const startR = options.startR ?? 0;
      const startC = options.startC ?? 0;
      const targetRowsNeeded = Math.max(rows.length, startR + pasteRows.length);
      const targetColsNeeded = Math.max(colCount, startC + pasteMaxCols);

      const nextRows: string[][] = [];
      for (let r = 0; r < targetRowsNeeded; r++) {
        const rowData: string[] = [];
        for (let c = 0; c < targetColsNeeded; c++) {
          const pasteRIndex = r - startR;
          const pasteCIndex = c - startC;

          if (
            pasteRIndex >= 0 &&
            pasteRIndex < pasteRows.length &&
            pasteCIndex >= 0 &&
            pasteCIndex < pasteRows[pasteRIndex].length
          ) {
            rowData.push(pasteRows[pasteRIndex][pasteCIndex]);
          } else if (r < rows.length && c < rows[r].length) {
            rowData.push(rows[r][c]);
          } else {
            rowData.push('');
          }
        }
        nextRows.push(rowData);
      }

      commitData(nextRows, hasHeader);
      triggerBanner(
        `✓ 已智能识别「${formatLabel}」并填充 ${pasteRows.length} 行 × ${pasteMaxCols} 列`
      );
    },
    [colCount, commitData, hasHeader, rows, triggerBanner]
  );

  // 智能单元格粘贴：支持 HTML <table>、Excel/TSV、Markdown、JSON、CSV、多空格对齐表等所有格式
  const handleCellPaste = (
    e: React.ClipboardEvent<HTMLTextAreaElement | HTMLInputElement>,
    startR: number,
    startC: number
  ) => {
    const pastedText = e.clipboardData?.getData('text/plain') || e.clipboardData?.getData('text') || '';
    const pastedHtml = e.clipboardData?.getData('text/html') || '';

    if (!pastedText && !pastedHtml) return;

    const trimmed = pastedText.trim();
    // 判断是否属于结构化/多列/多行粘贴内容：
    // 1. 剪贴板中含有 HTML <table>
    // 2. 含有换行符 \n 或制表符 \t
    // 3. 以 [ 或 { 开头的 JSON 数据
    // 4. 含有多个竖线 | 的单行 Markdown 行
    // 5. 含有 2 个及以上连续空格的多列对齐单行文本
    const hasHtmlTable = /<table[\s>]/i.test(pastedHtml) || /<table[\s>]/i.test(trimmed);
    const isMultiLineOrTab = trimmed.includes('\n') || trimmed.includes('\t');
    const isJsonLike =
      (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
      (trimmed.startsWith('{') && trimmed.endsWith('}'));
    const isPipeRow = (trimmed.match(/\|/g) || []).length >= 2;
    const isMultiSpaceRow = /(?:\s{2,}|\u3000+)/.test(trimmed);

    if (hasHtmlTable || isMultiLineOrTab || isJsonLike || isPipeRow || isMultiSpaceRow) {
      const parsed = parseUniversalTable(pastedText, pastedHtml);
      const pasteRows = parsed.data.rows;
      const pasteCols = pasteRows[0]?.length || 0;

      // 若成功解析出多行或多列数据，接管默认粘贴
      if (pasteRows.length > 1 || pasteCols > 1) {
        e.preventDefault();
        applyParsedTableRows(pasteRows, parsed.formatLabel, {
          mode: 'cell',
          startR,
          startC,
        });
      }
    }
  };

  // 单元格键盘导航（Enter 下一行、方向键上下移动）
  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
    rIdx: number,
    cIdx: number
  ) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (rIdx + 1 < rows.length) {
        focusCellAt(rIdx + 1, cIdx);
      } else {
        // 在最后一行按 Enter 自动新增一行并聚焦同列
        handleAddRow(rows.length - 1, cIdx);
      }
    } else if (e.key === 'ArrowDown' && !e.nativeEvent.isComposing) {
      if (rIdx + 1 < rows.length) {
        e.preventDefault();
        focusCellAt(rIdx + 1, cIdx);
      }
    } else if (e.key === 'ArrowUp' && !e.nativeEvent.isComposing) {
      if (rIdx > 0) {
        e.preventDefault();
        focusCellAt(rIdx - 1, cIdx);
      }
    }
  };

  // 从系统剪贴板直接智能读取并导入（若权限受限则自动展开智能粘贴面板）
  const handleQuickPasteFromClipboard = async () => {
    try {
      let plainText = '';
      let htmlText = '';

      if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
        try {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            if (item.types.includes('text/html')) {
              const blob = await item.getType('text/html');
              htmlText = await blob.text();
            }
            if (item.types.includes('text/plain')) {
              const blob = await item.getType('text/plain');
              plainText = await blob.text();
            }
          }
        } catch (_readErr) {
          plainText = await navigator.clipboard.readText();
        }
      } else if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        plainText = await navigator.clipboard.readText();
      }

      if (plainText.trim() || htmlText.trim()) {
        const parsed = parseUniversalTable(plainText, htmlText);
        if (parsed.data.rows.length > 0) {
          applyParsedTableRows(parsed.data.rows, parsed.formatLabel, { mode: 'replace' });
          return;
        }
      }
      // 如果剪贴板为空，打开可视化智能粘贴工作台
      setShowPasteModal(true);
    } catch (_e) {
      // 浏览器剪贴板权限拦截时，平滑打开智能粘贴输入框供用户 Ctrl+V
      setShowPasteModal(true);
    }
  };

  // 智能粘贴工作台中的实时解析预览结果
  const modalPreviewResult = useMemo(() => {
    if (!pasteInputText.trim() && !pasteInputHtml.trim()) return null;

    if (pasteDelimiter === 'auto') {
      return parseUniversalTable(pasteInputText, pasteInputHtml);
    }

    const lines = pasteInputText
      .trim()
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !isPureSeparatorLine(l));

    if (pasteDelimiter === 'json') {
      return parseUniversalTable(pasteInputText);
    }

    const splitFn = (line: string): string[] => {
      switch (pasteDelimiter) {
        case 'tab':
          return line.split('\t').map((c) => c.trim());
        case 'space':
          return line.split(/(?:\s{2,}|\u3000+)/).map((c) => c.trim()).filter(Boolean);
        case 'pipe':
          return line
            .replace(/^\s*\|/, '')
            .replace(/\|\s*$/, '')
            .split('|')
            .map((c) => c.trim());
        case 'comma':
          return line.split(/[,;]/).map((c) => c.trim());
        default:
          return [line];
      }
    };

    const customRows = normalizeTableRows(lines.map(splitFn));
    return {
      data: { rows: customRows, hasHeader: true },
      detectedFormat: 'excel-tsv' as TableFormatType,
      formatLabel: `自定义分隔符 (${customRows.length}×${customRows[0]?.length || 1})`,
    };
  }, [pasteInputText, pasteInputHtml, pasteDelimiter]);

  // 确认从智能粘贴面板导入
  const handleConfirmModalPaste = () => {
    if (!modalPreviewResult) return;
    applyParsedTableRows(modalPreviewResult.data.rows, modalPreviewResult.formatLabel, {
      mode: pasteMode,
    });
    setShowPasteModal(false);
    setPasteInputText('');
    setPasteInputHtml('');
  };

  // =========================================================================
  // 1. 阅读只读态渲染（极简三线表/水平分割线出版级美学）
  // =========================================================================
  if (!isEditing) {
    // 检查是否存在显著较长的列，以便短列自适应贴合内容
    const hasLongColumn = colVisualMaxLens.some((len) => len > 24);
    const colAligns = tableData.colAligns;

    return (
      <div className="journal-table my-4 bg-transparent group/table relative">
        {/* 只读态右上角悬浮多格式复制工具条 */}
        <div className="absolute right-1 -top-3 z-10 opacity-0 group-hover/table:opacity-100 transition-opacity flex items-center gap-1 bg-white/95 backdrop-blur-md px-1.5 py-1 rounded-xl border border-stone-200/90 shadow-sm">
          {caption && caption.trim() && (
            <span className="px-1.5 py-0.5 rounded-md bg-stone-100 text-stone-500 font-medium text-[11px]">
              {numberLabel}
            </span>
          )}
          <button
            type="button"
            onClick={(e) => handleCopyAsFormat('excel-tsv', e)}
            className="px-2 py-1 rounded-lg hover:bg-[#B9FC01] text-stone-600 hover:text-[#080F35] text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer"
            title="复制为 Excel / 飞书原生表格格式"
          >
            {copiedFormat ? (
              <>
                <Check size={12} className="text-[#080F35]" />
                <span className="text-[#080F35] font-semibold">已复制 ({copiedFormat})</span>
              </>
            ) : (
              <>
                <FileSpreadsheet size={12} className="text-[#080F35]" />
                <span>复制 Excel</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={(e) => handleCopyAsFormat('markdown', e)}
            className="px-1.5 py-1 rounded-lg hover:bg-stone-100 text-stone-600 text-[11px] font-mono transition-colors cursor-pointer"
            title="复制为 Markdown 表格"
          >
            MD
          </button>
          <button
            type="button"
            onClick={(e) => handleCopyAsFormat('json-objects', e)}
            className="px-1.5 py-1 rounded-lg hover:bg-stone-100 text-stone-600 text-[11px] font-mono transition-colors cursor-pointer"
            title="复制为 JSON 对象数组"
          >
            JSON
          </button>
          <button
            type="button"
            onClick={(e) => handleCopyAsFormat('csv', e)}
            className="px-1.5 py-1 rounded-lg hover:bg-stone-100 text-stone-600 text-[11px] font-mono transition-colors cursor-pointer"
            title="复制为 CSV 格式"
          >
            CSV
          </button>
        </div>

        <div>
          <table className={`w-full border-collapse text-left ${tableData.colWidths?.length === colCount ? 'table-fixed' : ''}`}>
            <tbody>
              {rows.map((row, rIdx) => {
                const isHeaderRow = rIdx === 0 && hasHeader;
                return (
                  <tr
                    key={rIdx}
                    data-header-row={isHeaderRow}
                    className={`transition-colors ${
                      isHeaderRow
                        ? 'border-b-[1.5px] border-stone-300/90 font-semibold text-stone-900'
                        : 'border-b border-stone-200/65 last:border-b-stone-300/70 hover:bg-stone-50/75 text-stone-800'
                    }`}
                  >
                    {row.map((cell, cIdx) => {
                      const hexColor = extractHexColor(cell);
                      const customColWidth = tableData.colWidths?.[cIdx];
                      const isCompactCol =
                        !customColWidth && hasLongColumn && colCount > 1 && (colVisualMaxLens[cIdx] || 0) <= 24;
                      const alignVal = colAligns?.[cIdx] || 'left';
                      const alignClass =
                        alignVal === 'center'
                          ? 'text-center justify-center'
                          : alignVal === 'right'
                          ? 'text-right justify-end'
                          : 'text-left justify-start';

                      // 精致内边距：首列与正文左侧齐平，中间列舒适间距
                      const paddingClass =
                        colCount === 1
                          ? 'py-2.5 px-1'
                          : cIdx === 0
                          ? 'py-2.5 pl-0.5 pr-7'
                          : cIdx === colCount - 1
                          ? 'py-2.5 pl-2 pr-1'
                          : 'py-2.5 pl-2 pr-7';

                      const cellStyle = tableData.cellStyles?.[`${rIdx}-${cIdx}`];
                      return (
                        <td
                          key={cIdx}
                          style={{
                            ...(customColWidth ? { width: customColWidth } : {}),
                            ...(cellStyle?.bg ? { backgroundColor: cellStyle.bg } : {}),
                            ...(cellStyle?.text ? { color: cellStyle.text } : {}),
                          }}
                          className={`${paddingClass} align-top leading-relaxed ${fontSizeClass}`}
                        >
                          <div className={`flex items-center gap-2 ${alignClass}`}>
                            {hexColor && (
                              <span
                                className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 shadow-2xs"
                                style={{ backgroundColor: hexColor }}
                                title={`色值预览: ${hexColor}`}
                              />
                            )}
                            <span className="break-words">
                              {cell || <span className="text-stone-300 font-mono">-</span>}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 仅当存在自定义题注时，在下方呈现轻量学术题注（无外框占位） */}
        {caption && caption.trim() && (
          <div className="mt-2.5 flex items-center justify-center gap-2 text-center text-sm text-stone-500">
            <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 font-semibold text-xs">
              {numberLabel}
            </span>
            <span className="text-stone-600">{caption.trim()}</span>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. 编辑态渲染（极简一体化工具栏 + 自适应多行编辑）
  // =========================================================================
  const hasLongColumnEdit = colVisualMaxLens.some((len) => len > 24);

  return (
    <div className="my-4 rounded-2xl border border-stone-200/90 bg-white shadow-sm p-3 space-y-2.5 relative group/editTable">
      {/* 顶部单行极简快捷工具栏 */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-stone-50/90 border border-stone-200/70">
        {/* 左侧：维度与结构调整 */}
        <div className="flex items-center gap-1 flex-wrap">
          <span
            className="px-1.5 py-0.5 rounded-md bg-white border border-stone-200/80 text-stone-600 flex items-center gap-1 text-[11px] font-mono font-medium shadow-2xs"
            title="当前表格尺寸"
          >
            <TableIcon size={11} className="text-[#080F35]" />
            <span>
              {rows.length}×{colCount}
            </span>
          </span>

          <div className="h-3.5 w-px bg-stone-200/80 mx-0.5" />

          {/* 首行表头开关 */}
          <button
            type="button"
            onClick={() => commitData(rows, !hasHeader)}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
              hasHeader
                ? 'bg-[#B9FC01] text-[#080F35] ring-1 ring-[#C9C5FF]/80 font-semibold'
                : 'text-stone-500 hover:bg-white hover:text-stone-700'
            }`}
            title="切换是否将第一行作为加粗表头"
          >
            {hasHeader ? '✓ 首行表头' : '普通首行'}
          </button>

          {/* 行列转置 */}
          <button
            type="button"
            onClick={handleTranspose}
            className="px-2 py-1 rounded-lg text-[11px] font-medium text-stone-600 hover:bg-white hover:text-stone-900 flex items-center gap-1 transition-colors cursor-pointer"
            title="行列互换转置 (Transpose)"
          >
            <ArrowLeftRight size={11} />
            <span>转置</span>
          </button>

          {/* 清理空行与分隔线 */}
          <button
            type="button"
            onClick={handleCleanTable}
            className="px-2 py-1 rounded-lg text-[11px] font-medium text-stone-600 hover:bg-white hover:text-stone-900 flex items-center gap-1 transition-colors cursor-pointer"
            title="一键清理全空行与 --- 分隔线行"
          >
            <Eraser size={11} />
            <span>清理空行</span>
          </button>

          {/* 多模式自动调整组合按钮 + 下拉菜单 */}
          <div className="relative" ref={autoFitMenuRef}>
            <div className="flex items-center rounded-lg bg-[#E8EFFF]/80 ring-1 ring-[#C9C5FF]/70 hover:bg-[#E8EFFF]/70 transition-colors">
              <button
                type="button"
                onClick={() => handleAutoFit('smart')}
                className="px-2 py-1 text-[11px] font-medium text-[#0131CD] flex items-center gap-1 cursor-pointer"
                title="智能按内容分配黄金列宽，点击右侧箭头可切换更多自动调整模式"
              >
                <Wand2 size={11} className="text-[#0131CD]" />
                <span>自动调整</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAutoFitMenu((prev) => !prev)}
                className="px-1 py-1 text-[#0131CD] hover:text-[#0131CD] border-l border-[#C9C5FF]/70 cursor-pointer"
                title="选择自动调整模式"
                aria-label="选择自动调整模式"
              >
                <ChevronDown size={11} />
              </button>
            </div>

            {showAutoFitMenu && (
              <div className="absolute left-0 mt-1.5 w-60 rounded-xl bg-white border border-stone-200 shadow-xl py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400 border-b border-stone-100">
                  选择自动调整模式
                </div>
                <button
                  type="button"
                  onClick={() => handleAutoFit('smart')}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#E8EFFF]/70 transition-colors cursor-pointer group/fit"
                >
                  <div className="text-xs font-medium text-stone-800 group-hover/fit:text-[#0131CD]">
                    按内容智能分配列宽
                  </div>
                  <div className="text-[10px] text-stone-400">短列紧凑不折行，长列舒展（推荐）</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleAutoFit('equal')}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#E8EFFF]/70 transition-colors cursor-pointer group/fit"
                >
                  <div className="text-xs font-medium text-stone-800 group-hover/fit:text-[#0131CD]">
                    各列平均同宽
                  </div>
                  <div className="text-[10px] text-stone-400">所有列严格均分宽度（1/{colCount}）</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleAutoFit('fit-content')}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#E8EFFF]/70 transition-colors cursor-pointer group/fit"
                >
                  <div className="text-xs font-medium text-stone-800 group-hover/fit:text-[#0131CD]">
                    自适应总宽度与总高度
                  </div>
                  <div className="text-[10px] text-stone-400">贴合内容自动收缩至最佳紧凑尺寸</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleAutoFit('reset')}
                  className="w-full px-3 py-1.5 text-left hover:bg-stone-50 transition-colors cursor-pointer border-t border-stone-100 mt-1 pt-1.5"
                >
                  <div className="text-xs font-medium text-stone-600">
                    恢复 100% 默认布局
                  </div>
                  <div className="text-[10px] text-stone-400">清除自定义列宽与缩放比例</div>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 右侧：增删行列、导入导出与块操作 */}
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => handleAddRow()}
            className="px-2 py-1 text-[11px] rounded-lg hover:bg-white text-stone-700 font-medium flex items-center gap-1 transition-colors cursor-pointer"
            title="在末尾新增一行"
          >
            <Rows size={11} className="text-stone-500" />
            <span>+行</span>
          </button>

          <button
            type="button"
            onClick={() => handleAddCol()}
            className="px-2 py-1 text-[11px] rounded-lg hover:bg-white text-stone-700 font-medium flex items-center gap-1 transition-colors cursor-pointer"
            title="在末尾新增一列"
          >
            <Columns size={11} className="text-stone-500" />
            <span>+列</span>
          </button>

          <div className="h-3.5 w-px bg-stone-200/80 mx-0.5" />

          {/* 单元格背景填充色标注 */}
          <div className="relative" ref={bgColorMenuRef}>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setShowBgColorMenu((prev) => !prev);
                setShowTextColorMenu(false);
              }}
              className={`px-2 py-1 text-[11px] rounded-lg flex items-center gap-1 transition-colors cursor-pointer ${
                showBgColorMenu
                  ? 'bg-[#C9C5FF] text-[#080F35] font-semibold'
                  : 'hover:bg-white text-stone-700 font-medium'
              }`}
              title="为选中的单元格、行或列填充背景颜色"
            >
              <PaintBucket size={11} className="text-[#080F35]" />
              <span>填充色</span>
            </button>

            {showBgColorMenu && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white border border-stone-200 shadow-xl p-2.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="text-[10px] font-medium text-stone-400 pb-1.5 mb-2 border-b border-stone-100 truncate">
                  {selectionSummary}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {TABLE_BG_COLORS.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyColorToSelection('bg', item.value)}
                      className="px-2 py-1 rounded-lg border border-stone-200/80 hover:border-[#0131CD] text-[11px] text-stone-700 flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded border border-stone-300 shrink-0"
                        style={{ backgroundColor: item.value || '#ffffff' }}
                      />
                      <span className="truncate">{item.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 单元格文字颜色标注 */}
          <div className="relative" ref={textColorMenuRef}>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setShowTextColorMenu((prev) => !prev);
                setShowBgColorMenu(false);
              }}
              className={`px-2 py-1 text-[11px] rounded-lg flex items-center gap-1 transition-colors cursor-pointer ${
                showTextColorMenu
                  ? 'bg-[#E8EFFF] text-[#080F35] font-semibold'
                  : 'hover:bg-white text-stone-700 font-medium'
              }`}
              title="为选中的单元格、行或列设置文字颜色"
            >
              <Palette size={11} className="text-[#080F35]" />
              <span>文字色</span>
            </button>

            {showTextColorMenu && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white border border-stone-200 shadow-xl p-2.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="text-[10px] font-medium text-stone-400 pb-1.5 mb-2 border-b border-stone-100 truncate">
                  {selectionSummary}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {TABLE_TEXT_COLORS.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyColorToSelection('text', item.value)}
                      className="px-2 py-1 rounded-lg border border-stone-200/80 hover:border-[#0131CD] text-[11px] flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: item.value || 'rgba(8, 15, 53, 0.86)' }}
                      />
                      <span style={{ color: item.value || 'rgba(8, 15, 53, 0.86)' }} className="font-medium truncate">
                        {item.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="h-3.5 w-px bg-stone-200/80 mx-0.5" />

          {/* 多格式复制组合按钮 + 下拉菜单 */}
          <div className="relative" ref={copyMenuRef}>
            <div className="flex items-center rounded-lg hover:bg-white transition-colors">
              <button
                type="button"
                onClick={(e) => handleCopyAsFormat('excel-tsv', e)}
                className="px-2 py-1 text-[11px] text-stone-700 font-medium flex items-center gap-1 cursor-pointer"
                title="一键复制表格（同时兼容 Excel、飞书、Notion 与文本）"
              >
                {copiedFormat ? (
                  <Check size={11} className="text-[#080F35]" />
                ) : (
                  <Copy size={11} className="text-[#080F35]" />
                )}
                <span>{copiedFormat ? '已复制' : '复制'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCopyMenu((prev) => !prev)}
                className="px-1 py-1 text-stone-400 hover:text-stone-800 cursor-pointer"
                title="选择复制格式：Excel / Markdown / JSON / CSV / HTML / ASCII"
                aria-label="选择复制格式"
              >
                <ChevronDown size={11} />
              </button>
            </div>

            {showCopyMenu && (
              <div className="absolute right-0 mt-1.5 w-64 rounded-xl bg-white border border-stone-200 shadow-xl py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400 border-b border-stone-100">
                  选择复制导出格式
                </div>
                {COPY_FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={(e) => handleCopyAsFormat(opt.id, e)}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#E8EFFF] flex items-center justify-between gap-2 transition-colors cursor-pointer group/opt"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-stone-800 group-hover/opt:text-[#080F35]">
                        {opt.label}
                      </div>
                      <div className="text-[10px] text-stone-400 truncate">{opt.desc}</div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-stone-100 group-hover/opt:bg-[#E8EFFF] text-stone-600 group-hover/opt:text-[#080F35] font-mono text-[10px] shrink-0">
                      {opt.badge}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 智能粘贴数据按钮组 */}
          <div className="flex items-center rounded-lg bg-[#E8EFFF]/60 hover:bg-[#E8EFFF] transition-colors">
            <button
              type="button"
              onClick={handleQuickPasteFromClipboard}
              className="px-2 py-1 text-[11px] text-[#0131CD] font-medium flex items-center gap-1 cursor-pointer"
              title="直接从剪贴板智能识别粘贴（支持 Excel、MD、JSON、CSV、网页表格、空格对齐表）"
            >
              <ClipboardPaste size={11} className="text-[#0131CD]" />
              <span>粘贴</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPasteModal((prev) => !prev)}
              className="px-1.5 py-1 text-[#0131CD] hover:text-[#0131CD] border-l border-[#C9C5FF]/60 text-[11px] font-medium cursor-pointer"
              title="打开多格式智能粘贴与分列预览面板"
            >
              导入
            </button>
          </div>

          {onDuplicateBlock && (
            <button
              type="button"
              onClick={onDuplicateBlock}
              className="p-1 rounded-lg hover:bg-white text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
              title="复制并追加此表格块"
            >
              <Copy size={12} />
            </button>
          )}

          {onDeleteBlock && (
            <button
              type="button"
              onClick={onDeleteBlock}
              className="p-1 rounded-lg hover:bg-[#E8EFFF] text-stone-400 hover:text-[#080F35] transition-colors cursor-pointer"
              title="删除此表格块"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>

      {/* 状态操作反馈胶囊横幅 */}
      {statusBanner && (
        <div className="px-3 py-1.5 rounded-xl bg-[#E8EFFF] border border-[#080F35]/25 text-[#080F35] text-xs font-medium flex items-center justify-between animate-in fade-in duration-150">
          <div className="flex items-center gap-1.5">
            <Sparkles size={13} className="text-[#080F35] shrink-0" />
            <span>{statusBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-[#080F35] hover:text-[#080F35] p-0.5 cursor-pointer"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* 单列未拆列数据智能检测修复提示条（针对已经粘贴为 N 行 × 1 列的表格一键分列） */}
      {smartSplitCandidate && (
        <div className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#E8EFFF] via-[#B9FC01] to-[#E8EFFF] border border-[#C9C5FF]/90 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-[#080F35]">
            <Wand2 size={14} className="text-[#080F35] shrink-0" />
            <span>
              检测到当前表格可按
              <strong className="mx-1 text-[#080F35]">「{smartSplitCandidate.formatLabel}」</strong>
              自动拆分为{' '}
              <strong className="font-mono text-[#080F35]">
                {smartSplitCandidate.data.rows.length} 行 ×{' '}
                {smartSplitCandidate.data.rows[0]?.length || 1} 列
              </strong>
              （并自动剔除分隔线）
            </span>
          </div>
          <button
            type="button"
            onClick={handleApplySmartSplit}
            className="px-3 py-1 rounded-lg bg-[#B9FC01] hover:bg-[#B9FC01] text-[#080F35] text-xs font-semibold shadow-2xs flex items-center gap-1 transition-all cursor-pointer shrink-0"
          >
            <Sparkles size={12} />
            <span>一键智能分列</span>
          </button>
        </div>
      )}

      {/* 可展开的全格式智能粘贴与转换面板 */}
      {showPasteModal && (
        <div className="p-3.5 rounded-xl bg-slate-50/95 border border-[#C9C5FF]/90 space-y-2.5 shadow-inner">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-[#0131CD]" />
              <span className="text-xs font-bold text-slate-800">
                全格式表格智能粘贴工坊
              </span>
              <span className="text-[11px] text-slate-500">
                支持 Excel / Markdown / JSON / CSV / HTML / 空格对齐表 / LaTeX
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowPasteModal(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>

          <textarea
            value={pasteInputText}
            onChange={(e) => setPasteInputText(e.target.value)}
            onPaste={(e) => {
              const html = e.clipboardData?.getData('text/html') || '';
              if (html) setPasteInputHtml(html);
            }}
            rows={5}
            placeholder={
              '在此处 Ctrl+V 粘贴任意格式表格数据：\n• Excel / 飞书 / 网页表格直接复制粘贴\n• Markdown: | 角色 | 色值 |\n• JSON: [{"角色":"主色","HEX":"#080F35"}]\n• CSV 或多空格对齐文本表格'
            }
            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-700 focus:border-[#0131CD] outline-none resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {/* 分隔符与导入模式控制 */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-slate-200">
                <span className="text-slate-400 text-[11px]">解析规则:</span>
                <select
                  value={pasteDelimiter}
                  onChange={(e) => setPasteDelimiter(e.target.value as any)}
                  className="text-xs font-medium text-slate-700 bg-transparent outline-none cursor-pointer"
                >
                  <option value="auto">✨ 自动识别格式</option>
                  <option value="tab">Excel 制表符 (Tab)</option>
                  <option value="space">多空格对齐 (2+ 空格)</option>
                  <option value="pipe">竖线分隔 (|)</option>
                  <option value="comma">逗号/分号 (CSV)</option>
                  <option value="json">JSON 数组/对象</option>
                </select>
              </div>

              <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-slate-200">
                <span className="text-slate-400 text-[11px]">导入方式:</span>
                <select
                  value={pasteMode}
                  onChange={(e) => setPasteMode(e.target.value as 'replace' | 'append')}
                  className="text-xs font-medium text-slate-700 bg-transparent outline-none cursor-pointer"
                >
                  <option value="replace">覆盖当前整张表格</option>
                  <option value="append">追加到当前表格末尾</option>
                </select>
              </div>

              {modalPreviewResult && (
                <span className="px-2 py-1 rounded-lg bg-[#E8EFFF]/80 text-[#0131CD] font-medium text-[11px]">
                  已识别：{modalPreviewResult.formatLabel}（
                  {modalPreviewResult.data.rows.length} 行 ×{' '}
                  {modalPreviewResult.data.rows[0]?.length || 1} 列）
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasteInputText('');
                  setPasteInputHtml('');
                }}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs text-slate-600 cursor-pointer"
              >
                清空
              </button>
              <button
                type="button"
                disabled={!modalPreviewResult}
                onClick={handleConfirmModalPaste}
                className="px-3.5 py-1 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] disabled:opacity-40 text-white text-xs font-semibold shadow-2xs cursor-pointer transition-all"
              >
                确认解析并导入
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 表格自适应输入主画布（无内部滚动裁切，随容器宽度自适应换行） */}
      <div className="rounded-xl border border-stone-200/80 bg-white overflow-hidden">
        <table className={`w-full border-collapse text-left ${tableData.colWidths?.length === colCount ? 'table-fixed' : ''}`}>
          <thead>
            {/* 顶端列操作微控制器 */}
            <tr className="bg-stone-50/80 text-stone-400 text-[10px] border-b border-stone-200/80 select-none">
              <th
                onClick={() =>
                  setSelectionRange({
                    start: { r: 0, c: 0 },
                    end: { r: rows.length - 1, c: colCount - 1 },
                  })
                }
                className="w-7 py-1 text-center font-mono border-r border-stone-200/60 cursor-pointer hover:bg-[#E8EFFF] hover:text-[#0131CD] transition-colors"
                title="点击全选表格"
              >
                #
              </th>
              {rows[0]?.map((_, cIdx) => {
                const customColWidth = tableData.colWidths?.[cIdx];
                const isColSelected =
                  selectionRange !== null &&
                  Math.min(selectionRange.start.r, selectionRange.end.r) === 0 &&
                  Math.max(selectionRange.start.r, selectionRange.end.r) === rows.length - 1 &&
                  cIdx >= Math.min(selectionRange.start.c, selectionRange.end.c) &&
                  cIdx <= Math.max(selectionRange.start.c, selectionRange.end.c);

                return (
                  <th
                    key={cIdx}
                    onMouseDown={(e) => {
                      if ((e.target as HTMLElement).closest('button')) return;
                      e.preventDefault();
                      if (e.shiftKey && selectionRange) {
                        setSelectionRange({
                          start: { r: 0, c: selectionRange.start.c },
                          end: { r: rows.length - 1, c: cIdx },
                        });
                      } else {
                        dragModeRef.current = 'col';
                        dragAnchorRef.current = { r: 0, c: cIdx };
                        setSelectionRange({
                          start: { r: 0, c: cIdx },
                          end: { r: rows.length - 1, c: cIdx },
                        });
                      }
                    }}
                    onMouseEnter={() => {
                      if (dragModeRef.current === 'col' && dragAnchorRef.current) {
                        setSelectionRange({
                          start: { r: 0, c: dragAnchorRef.current.c },
                          end: { r: rows.length - 1, c: cIdx },
                        });
                      }
                    }}
                    style={{
                      width: customColWidth || undefined,
                      minWidth: customColWidth ? undefined : '56px',
                    }}
                    className={`py-1 px-2 text-center border-r border-stone-200/60 last:border-r-0 cursor-pointer transition-colors ${
                      isColSelected ? 'bg-[#E8EFFF]/80 text-[#0131CD]' : 'hover:bg-stone-100/80'
                    }`}
                    title="点击或拖动选择整列"
                  >
                    <div className="flex items-center justify-center gap-1 group/colCtrl">
                      <span className="font-mono text-stone-400 font-medium">C{cIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleAddCol(cIdx)}
                        className="p-0.5 hover:text-[#080F35] hover:bg-[#B9FC01] rounded transition-colors cursor-pointer"
                        title="在此列右侧插入新列"
                      >
                        <Plus size={10} />
                      </button>
                      {colCount > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCol(cIdx)}
                          className="p-0.5 hover:text-[#080F35] hover:bg-[#E8EFFF] rounded transition-colors cursor-pointer"
                          title="删除该列"
                        >
                          <Trash2 size={10} />
                        </button>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => {
              const isHeaderRow = rIdx === 0 && hasHeader;
              return (
                <tr
                  key={rIdx}
                  className={`border-b border-stone-200/70 last:border-b-0 transition-colors ${
                    isHeaderRow
                      ? 'bg-stone-50/70 font-semibold'
                      : focusedCell?.r === rIdx
                      ? 'bg-[#E8EFFF]'
                      : 'bg-white hover:bg-stone-50/40'
                  }`}
                >
                  {/* 左侧行号与行控制器（支持点击或拖拽选中整行） */}
                  <td
                    onMouseDown={(e) => {
                      if ((e.target as HTMLElement).closest('button')) return;
                      e.preventDefault();
                      if (e.shiftKey && selectionRange) {
                        setSelectionRange({
                          start: { r: selectionRange.start.r, c: 0 },
                          end: { r: rIdx, c: colCount - 1 },
                        });
                      } else {
                        dragModeRef.current = 'row';
                        dragAnchorRef.current = { r: rIdx, c: 0 };
                        setSelectionRange({
                          start: { r: rIdx, c: 0 },
                          end: { r: rIdx, c: colCount - 1 },
                        });
                      }
                    }}
                    onMouseEnter={() => {
                      if (dragModeRef.current === 'row' && dragAnchorRef.current) {
                        setSelectionRange({
                          start: { r: dragAnchorRef.current.r, c: 0 },
                          end: { r: rIdx, c: colCount - 1 },
                        });
                      }
                    }}
                    className={`w-7 py-1.5 text-center border-r border-stone-200/60 select-none align-middle cursor-pointer transition-colors ${
                      selectionRange !== null &&
                      Math.min(selectionRange.start.c, selectionRange.end.c) === 0 &&
                      Math.max(selectionRange.start.c, selectionRange.end.c) === colCount - 1 &&
                      rIdx >= Math.min(selectionRange.start.r, selectionRange.end.r) &&
                      rIdx <= Math.max(selectionRange.start.r, selectionRange.end.r)
                        ? 'bg-[#E8EFFF]/90 text-[#0131CD] font-bold'
                        : 'bg-stone-50/50 hover:bg-stone-100'
                    }`}
                    title="点击或上下拖动选择整行"
                  >
                    <div className="flex items-center justify-center gap-0.5 group/rowCtrl">
                      <span className="font-mono text-[10px] text-stone-400 group-hover/rowCtrl:hidden">
                        {rIdx + 1}
                      </span>
                      <div className="hidden group-hover/rowCtrl:flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleAddRow(rIdx)}
                          className="p-0.5 hover:text-[#080F35] rounded cursor-pointer"
                          title="在此行下方插入新行"
                        >
                          <Plus size={10} />
                        </button>
                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(rIdx)}
                            className="p-0.5 hover:text-[#080F35] rounded cursor-pointer"
                            title="删除该行"
                          >
                            <Trash2 size={10} />
                          </button>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* 自适应换行单元格 + 跨格拖拽框选 + 色彩智能预览 */}
                  {row.map((cell, cIdx) => {
                    const hexColor = extractHexColor(cell);
                    const customColWidth = tableData.colWidths?.[cIdx];
                    const cellStyle = tableData.cellStyles?.[`${rIdx}-${cIdx}`];
                    const isSelected = isCellInRange(rIdx, cIdx, selectionRange);

                    return (
                      <td
                        key={cIdx}
                        onMouseDown={(e) => {
                          if (e.shiftKey && focusedCell) {
                            e.preventDefault();
                            setSelectionRange({
                              start: focusedCell,
                              end: { r: rIdx, c: cIdx },
                            });
                            return;
                          }
                          dragModeRef.current = 'cell';
                          dragAnchorRef.current = { r: rIdx, c: cIdx };
                          setSelectionRange(null);
                        }}
                        onMouseEnter={() => {
                          if (dragModeRef.current === 'cell' && dragAnchorRef.current) {
                            const anchor = dragAnchorRef.current;
                            if (anchor.r !== rIdx || anchor.c !== cIdx) {
                              window.getSelection()?.removeAllRanges();
                              setSelectionRange({
                                start: anchor,
                                end: { r: rIdx, c: cIdx },
                              });
                            }
                          }
                        }}
                        style={{
                          width: customColWidth || undefined,
                          minWidth: customColWidth ? undefined : '56px',
                          ...(cellStyle?.bg ? { backgroundColor: cellStyle.bg } : {}),
                        }}
                        className={`p-1 border-r border-stone-200/55 last:border-r-0 align-top transition-shadow ${
                          isSelected
                            ? 'ring-2 ring-inset ring-[#0131CD]/80 bg-[#E8EFFF]/35'
                            : ''
                        }`}
                      >
                        <div className="relative flex items-start">
                          {hexColor && (
                            <span
                              className="left-2 top-2.5 absolute w-3.5 h-3.5 rounded-full border border-black/15 shadow-2xs pointer-events-none"
                              style={{ backgroundColor: hexColor }}
                            />
                          )}
                          <textarea
                            ref={(el) => {
                              cellRefs.current[`${rIdx}-${cIdx}`] = el;
                            }}
                            rows={1}
                            value={cell}
                            style={cellStyle?.text ? { color: cellStyle.text } : undefined}
                            onChange={(e) => {
                              e.target.style.height = 'auto';
                              e.target.style.height = `${e.target.scrollHeight}px`;
                              handleCellChange(rIdx, cIdx, e.target.value);
                            }}
                            onPaste={(e) => handleCellPaste(e, rIdx, cIdx)}
                            onKeyDown={(e) => handleCellKeyDown(e, rIdx, cIdx)}
                            onFocus={() => setFocusedCell({ r: rIdx, c: cIdx })}
                            placeholder={isHeaderRow ? `表头 ${cIdx + 1}` : '输入或粘贴...'}
                            className={`w-full py-1.5 ${
                              hexColor ? 'pl-7 pr-2' : 'px-2'
                            } rounded-lg border border-transparent hover:border-stone-200/80 focus:border-[#C9C5FF] focus:bg-white/80 focus:shadow-2xs bg-transparent outline-none transition-all resize-none overflow-hidden leading-relaxed ${fontSizeClass} ${
                              isHeaderRow ? 'font-bold text-stone-900' : 'text-stone-700'
                            }`}
                          />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 底部：轻量题注编辑与完成编辑栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="inline-flex items-center gap-2 max-w-[75%] flex-1">
          {caption && caption.trim() && (
            <span className="px-1.5 py-0.5 rounded-md bg-stone-100 text-stone-600 font-semibold text-xs shrink-0 select-none">
              {numberLabel}
            </span>
          )}
          <input
            type="text"
            value={caption}
            onChange={(e) => onUpdateCaption?.(e.target.value)}
            placeholder="添加表格标题说明（可选）..."
            className="text-sm text-stone-700 placeholder:text-stone-400 bg-transparent hover:bg-stone-50/70 focus:bg-white focus:border-[#C9C5FF] border border-transparent focus:border-stone-200 rounded-lg px-2 py-1 w-full max-w-md outline-none transition-all"
          />
        </div>

        {onFinishEdit && (
          <button
            type="button"
            onClick={onFinishEdit}
            className="px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs shadow-xs cursor-pointer flex items-center gap-1.5 transition-all shrink-0"
          >
            <Check size={12} strokeWidth={2.5} />
            <span>完成编辑</span>
          </button>
        )}
      </div>
    </div>
  );
};
