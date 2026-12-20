/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 藏知快速编辑与草稿箱核心类型定义
 */

import type { CardBlock, TitleFontSizeLevel, FontSizeLevel } from './cardBlock';
import type { KnowledgeAttachment } from './knowledgeClip';

/** 草稿箱内部暂存数据模型 */
export interface KnowledgeDraftState {
  id: string;
  title: string;
  titleFontSize?: TitleFontSizeLevel;
  content?: string;
  blocks: CardBlock[];
  tags: string[];
  isPinned?: boolean;
  date: string;
  updatedAt: number;
  targetKbId?: string; // 拟存入的目标知识库 ID，如 'kb-work'
  attachments?: KnowledgeAttachment[];
  globalFontSize?: FontSizeLevel;
}

/** 嵌入与展示模式 */
export type KnowledgeDraftEmbedMode = 'fullscreen' | 'embedded' | 'modal' | 'card' | 'drawer';

/** 可复用草稿箱主组件属性规范 */
export interface ReusableKnowledgeDraftProps {
  /** 嵌入模式：modal 弹窗, embedded 容器嵌入, fullscreen 全屏, card 紧凑卡片, drawer 抽屉 */
  mode?: KnowledgeDraftEmbedMode;
  /** 容器自定义样式名 */
  className?: string;
  /** 容器内联样式 */
  style?: React.CSSProperties;
  /** 标题栏标题（默认：“藏知速记 · 随手草稿箱”） */
  title?: string;
  /** 本地自动暂存存储键（默认：starmap_knowledge_draft_scratch_v1） */
  storageKey?: string;
  /** 初始草稿数据（可选，未传则读取本地暂存） */
  initialDraft?: Partial<KnowledgeDraftState>;
  /** 默认选中的目标知识库 ID（可选） */
  defaultKbId?: string;
  /** 存入知识库成功后的回调 */
  onSavedToKnowledgeBase?: (docId: string, kbId: string) => void;
  /** 是否显示右上角关闭按钮 */
  showClose?: boolean;
  /** 关闭回调 */
  onClose?: () => void;
  /** 路由跳转回调 */
  onNavigate?: (tabName: string) => void;
  /** 自定义操作插槽（可选） */
  extraActions?: React.ReactNode;
}

/** 弹窗草稿箱组件属性规范 */
export interface KnowledgeDraftModalProps extends Omit<ReusableKnowledgeDraftProps, 'mode'> {
  /** 弹窗显隐控制 */
  isOpen: boolean;
  /** 关闭弹窗 */
  onClose: () => void;
  /** 弹窗宽度，默认 90vw 或 1100px */
  width?: string | number;
  /** 弹窗高度，默认 88vh */
  height?: string | number;
}
