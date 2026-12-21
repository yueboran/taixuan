/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 知识收集数据类型定义
 */

export type ClipCategory =
  | 'tech'       // 技术片段
  | 'design'     // 架构设计
  | 'insight'    // 灵感洞察
  | 'resource'   // 优质资源
  | 'article'    // 待研读文章
  | 'other';     // 随手随记

export interface ClipCategoryConfig {
  id: ClipCategory;
  label: string;
  badgeClass: string;
  bgLight: string;
  color: string;
}

export const CLIP_CATEGORIES: ClipCategoryConfig[] = [
  {
    id: 'tech',
    label: '技术片段',
    badgeClass: 'border-[#0131CD]/30 text-[#0131CD] bg-[#E8EFFF]',
    bgLight: '#E8EFFF',
    color: '#0131CD',
  },
  {
    id: 'design',
    label: '架构设计',
    badgeClass: 'border-[#C9C5FF]/30 text-[#0131CD] bg-[#C9C5FF]',
    bgLight: '#C9C5FF',
    color: '#0131CD',
  },
  {
    id: 'insight',
    label: '灵感洞察',
    badgeClass: 'border-[#0131CD]/30 text-[#080F35] bg-[#E8EFFF]',
    bgLight: '#E8EFFF',
    color: '#080F35',
  },
  {
    id: 'resource',
    label: '优质资源',
    badgeClass: 'border-[#B9FC01]/30 text-[#080F35] bg-[#B9FC01]',
    bgLight: '#B9FC01',
    color: '#080F35',
  },
  {
    id: 'article',
    label: '待研读文章',
    badgeClass: 'border-[#C9C5FF]/30 text-[#080F35] bg-[#C9C5FF]',
    bgLight: '#C9C5FF',
    color: '#080F35',
  },
  {
    id: 'other',
    label: '随手随记',
    badgeClass: 'border-[#080F35]/30 text-[#080F35]/72 bg-[#E8EFFF]',
    bgLight: '#E8EFFF',
    color: 'rgba(8, 15, 53, 0.72)',
  },
];

export type AttachmentType = 'image' | 'html' | 'document' | 'other';

export interface KnowledgeAttachment {
  id: string;
  name: string; // 文件名，如 "架构分层图.png" 或 "interactive-demo.html"
  type: AttachmentType; // 附件分类
  size?: number; // 字节大小
  url?: string; // 数据 DataURL 或 Blob 链接
  content?: string; // 针对 html 或文本文件保存其原始代码，用于沙箱渲染
  thumbnail?: string; // 缩略图
  createdAt: number;
}

export interface KnowledgeFolder {
  id: string;
  name: string;
  parentId?: string | null;
  createdAt: number;
  isExpanded?: boolean;
}

export interface KnowledgeClip {
  id: string;
  title: string;
  content: string;
  category: ClipCategory;
  tags: string[];
  sourceUrl?: string;
  isPinned: boolean;
  folderId?: string | null;
  attachments?: KnowledgeAttachment[]; // 卡片附件列表（图片、HTML文件等）
  attachmentPosition?: 'top' | 'bottom'; // 附件未内嵌时相对于正文的位置（默认 'bottom'）
  createdAt: number;
  updatedAt: number;
  aiSummary?: string;
  blocks?: import('./cardBlock').CardBlock[]; // 块编辑器节点树
  globalFontSize?: import('./cardBlock').FontSizeLevel; // 全局正文字号
  titleFontSize?: import('./cardBlock').TitleFontSizeLevel; // 主标题字号
}
