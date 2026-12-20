/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 个人日记与工作复盘数据类型定义
 */

import type { KnowledgeAttachment } from './knowledgeClip';

export type MoodType = 'excited' | 'happy' | 'peaceful' | 'tired' | 'stressed';
export type WeatherType = 'sunny' | 'cloudy' | 'rainy' | 'snowy' | 'windy';
export type JournalCategory = 'work' | 'life' | 'reflection' | 'milestone' | 'idea';

export interface MoodConfig {
  id: MoodType;
  label: string;
  emoji: string;
  color: string;
}

export interface WeatherConfig {
  id: WeatherType;
  label: string;
  emoji: string;
}

export interface JournalCategoryConfig {
  id: JournalCategory;
  label: string;
  color: string;
  badgeClass: string;
}

export const MOOD_CONFIGS: MoodConfig[] = [
  { id: 'excited', label: '充满干劲', emoji: '🚀', color: '#0131CD' },
  { id: 'happy', label: '心情愉悦', emoji: '😊', color: '#B9FC01' },
  { id: 'peaceful', label: '宁静专注', emoji: '🌿', color: '#080F35' },
  { id: 'tired', label: '略感疲惫', emoji: '☕', color: '#080F35' },
  { id: 'stressed', label: '高压攻坚', emoji: '🔥', color: '#080F35' },
];

export const WEATHER_CONFIGS: WeatherConfig[] = [
  { id: 'sunny', label: '晴朗', emoji: '☀️' },
  { id: 'cloudy', label: '多云', emoji: '⛅' },
  { id: 'rainy', label: '细雨', emoji: '🌧️' },
  { id: 'windy', label: '清风', emoji: '🍃' },
  { id: 'snowy', label: '初雪', emoji: '❄️' },
];

export const JOURNAL_CATEGORIES: JournalCategoryConfig[] = [
  { id: 'work', label: '工作复盘', color: '#0131CD', badgeClass: 'bg-[#E8EFFF] text-[#0131CD] border-[#C9C5FF]' },
  { id: 'reflection', label: '深度复盘', color: '#0131CD', badgeClass: 'bg-[#C9C5FF] text-[#0131CD] border-[#C9C5FF]' },
  { id: 'idea', label: '灵感火花', color: '#080F35', badgeClass: 'bg-[#E8EFFF] text-[#080F35] border-[#E8EFFF]' },
  { id: 'milestone', label: '里程碑', color: '#080F35', badgeClass: 'bg-[#B9FC01] text-[#080F35] border-[#B9FC01]' },
  { id: 'life', label: '生活日常', color: '#080F35', badgeClass: 'bg-[#C9C5FF] text-[#080F35] border-[#C9C5FF]' },
];

export interface JournalFolder {
  id: string;
  name: string;
  parentId?: string | null;
  createdAt: number;
  isExpanded?: boolean;
}

export interface JournalEntry {
  id: string;
  title: string;
  content: string;
  date: string; // YYYY-MM-DD
  category: JournalCategory;
  mood?: MoodType;
  weather?: WeatherType;
  tags: string[];
  isPinned: boolean;
  attachments?: KnowledgeAttachment[];
  attachmentPosition?: 'top' | 'bottom';
  createdAt: number;
  updatedAt: number;
  aiReflection?: string; // AI 智能复盘与鼓励建议
  folderId?: string | null;
  blocks?: import('./cardBlock').CardBlock[];
  globalFontSize?: import('./cardBlock').FontSizeLevel;
}
