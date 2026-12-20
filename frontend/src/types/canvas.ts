/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * BlockSuite / EdgelessEditor 规范数据模型定义
 * 支持无界画布、文字、图片、便签、日记卡片、图表、代码、自由画笔轨迹与节点连线
 */

import type { JournalEntry } from './journal';

export type CanvasItemType = 'text' | 'image' | 'journal' | 'sticky' | 'chart' | 'code' | 'pen';

export interface CanvasItemData {
  // 文本组件专属属性
  text?: string;
  fontSize?: number;
  fontColor?: string;
  bgColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  isBold?: boolean;

  // 图片组件专属属性
  imageUrl?: string;
  imageAlt?: string;
  objectFit?: 'cover' | 'contain';
  borderRadius?: number;

  // 日记卡片专属属性
  journalId?: string;
  journalEntry?: JournalEntry;

  // 便签贴纸专属属性
  noteColor?: string;
  noteText?: string;

  // 高级图表专属属性 (ECharts)
  chartType?: 'line' | 'bar' | 'pie' | 'radar';
  chartTitle?: string;
  chartData?: {
    categories: string[];
    series: { name: string; data: number[] }[];
  };

  // 代码高亮块专属属性
  codeContent?: string;
  codeLanguage?: string;

  // 自由画笔轨迹专属属性
  pathPoints?: { x: number; y: number }[];
  strokeColor?: string;
  strokeWidth?: number;
}

export interface CanvasItem {
  id: string;
  type: CanvasItemType;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  rotation?: number;
  data: CanvasItemData;
}

// 块间关系连线 (Connector)
export interface CanvasConnector {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  color?: string;
  style?: 'solid' | 'dashed' | 'smooth';
}

// 画布当前工具模式
export type EdgelessToolMode =
  | 'select'    // 选择/拖拽/缩放 (V)
  | 'hand'      // 画布平移漫游 (H)
  | 'text'      // 添加文字 (T)
  | 'sticky'    // 添加便签 (S)
  | 'image'     // 添加图片 (I)
  | 'pen'       // 自由涂鸦画笔 (P)
  | 'connector' // 连线工具 (C)
  | 'journal';  // 引入日记卡片

export interface CanvasState {
  items: CanvasItem[];
  connectors?: CanvasConnector[];
  zoom: number;
  panX: number;
  panY: number;
  snapToGrid: boolean;
  gridSize: number;
  updatedAt: number;
}

/** 多画布文档定义 (支持多画布列表、新建、重命名、删除与时间分组) */
export interface CanvasDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  state: CanvasState;
}

/** 画布展示与嵌入模式 */
export type CanvasEmbedMode = 'fullscreen' | 'embedded' | 'modal' | 'card';

/** 画布实例命令式控制器句柄 (Ref Handle) */
export interface CanvasHandle {
  /** 获取当前画布完整状态 */
  getState: () => CanvasState;
  /** 加载/覆盖画布状态 */
  setState: (state: CanvasState) => void;
  /** 动态向画布中添加一个元素块，返回生成的元素 ID */
  addItem: (item: Partial<CanvasItem>) => string;
  /** 根据 ID 删除画布元素 */
  deleteItem: (id: string) => void;
  /** 清空画布中的所有图元与连线 */
  clearCanvas: () => void;
  /** 重置视口缩放 (100%) 与平移坐标 (0, 0) */
  resetView: () => void;
  /** 导出当前画布内容为 PNG 图片 DataURL */
  exportAsPng: () => Promise<string>;
  /** 放大画布 */
  zoomIn: () => void;
  /** 缩小画布 */
  zoomOut: () => void;
}

/** 可复用画布主组件属性规范 */
export interface ReusableCanvasProps {
  /** 嵌入模式：fullscreen 全屏, embedded 容器嵌入, modal 弹窗模式, card 卡片模式 */
  mode?: CanvasEmbedMode;
  /** 容器自定义样式名 */
  className?: string;
  /** 容器内联样式 */
  style?: React.CSSProperties;
  /** 初始画布数据（非受控） */
  initialState?: CanvasState;
  /** 实时画布数据（受控模式） */
  value?: CanvasState;
  /** 画布数据变更回调 */
  onChange?: (state: CanvasState) => void;
  /** 触发手动保存时的回调 */
  onSave?: (state: CanvasState) => void;
  /** 画布业务 ID（用于隔离多画布本地缓存） */
  canvasId?: string;
  /** 本地缓存自定义 Key，如传入则优先使用此 Key 持久化 */
  storageKey?: string;
  /** 是否开启只读模式（禁用编辑、拖拽移动与添加图元） */
  readOnly?: boolean;
  /** 是否显示底部悬浮工具栏 */
  showToolbar?: boolean;
  /** 是否显示缩放/对齐辅助控制器 */
  showZoomControls?: boolean;
  /** 启用的工具模式子集，未传入则默认启用全部工具 */
  enabledTools?: EdgelessToolMode[];
  /** 自定义工具栏额外操作按钮（如“插入业务指标”、“生成商业模式”等） */
  extraToolbarActions?: React.ReactNode;
  /** 画布顶部标题（在 modal 或 card 模式下展示） */
  title?: string;
  /** 关闭画布回调（在 modal 或抽屉模式下使用） */
  onClose?: () => void;
  /** 日记列表（可选，用于插入日记卡片） */
  journalEntries?: JournalEntry[];
  /** 打开添加日记的回调 */
  onOpenAddJournal?: () => void;
}

/** 弹窗画板组件属性规范 */
export interface CanvasModalProps extends Omit<ReusableCanvasProps, 'mode'> {
  /** 弹窗显隐状态 */
  isOpen: boolean;
  /** 关闭弹窗 */
  onClose: () => void;
  /** 弹窗标题 */
  title?: string;
  /** 弹窗宽度，默认 90vw 或 1200px */
  width?: string | number;
  /** 弹窗高度，默认 85vh */
  height?: string | number;
}

