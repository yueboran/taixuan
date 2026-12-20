import {collectGithubRankingPage} from '../../../utils/githubRankingPage';
import {GithubCacheSettings} from './GithubCacheSettings';
import {readGithubCache,writeGithubCache,migrateGithubCaches,saveGithubFavorite,readGithubFavorites,matchesGithubCardSource} from '../../../utils/githubCache';
import { UniversalTreeSidebar, type BaseTreeFolder } from '../../common/UniversalTreeSidebar';
import { GithubReadme } from './GithubReadme';
import {GithubSearchPanel, useGithubSearch, type GithubSearchSort} from './GithubSearchPanel';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { translateMarkdownDocument, type TranslationProgress } from '../../../utils/markdownTranslator';
import {
  Github,
  ExternalLink,
  ShieldCheck,
  Flame,
  TrendingUp,
  Sparkles,
  RefreshCw,
  SlidersHorizontal,
  Filter,
  BookmarkPlus,
  Check,
  Key,
  Star,
  GitFork,
  Compass,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Languages,
  Clock,
  BookmarkCheck,
  FileText,
  Edit3,
  Trash2,
  X,
  Copy,
  Terminal,
  Eye,
  AlertCircle,
  Play,
  Layers,
  Code2,
  Scale,
  HardDrive,
  GitPullRequest,
  CheckCircle2,
  BookOpen,
  FolderTree,
  Search,
} from 'lucide-react';

export interface CustomSearchPreset {
  id: string;
  name: string;
  calendarDay?: boolean;
  publishedWithinDays: number; // X日内发布 (0 表示不限发布时间)
  velocityDays: number;        // X日的平均涨星数量 (1~365)
  sortBy: 'avg_daily_stars' | 'stars_gained' | 'acceleration';
  minStars: number;
  pageSize: number;
}

const PRESETS_STORAGE_KEY = 'bailieluobu_github_search_presets_v1';
const ACTIVE_PRESET_STORAGE_KEY = 'bailieluobu_github_active_preset_v1';

function publicationLabel(p: CustomSearchPreset) {
  if (p.publishedWithinDays === 1) return p.calendarDay ? '今日零点至今（北京时间）' : '最近 24 小时';
  return p.publishedWithinDays > 0 ? `${p.publishedWithinDays} 日内发布` : '发布时间不限';
}

const DEFAULT_SEARCH_PRESETS: CustomSearchPreset[] = [
  {
    id: 'preset_today_rocket',
    name: '今日极速飙升',
    publishedWithinDays: 1,
    velocityDays: 1,
    sortBy: 'avg_daily_stars',
    minStars: 20,
    pageSize: 100,
  },
  {
    id: 'preset_7d_newborn',
    name: '7日新秀爆发',
    publishedWithinDays: 7,
    velocityDays: 7,
    sortBy: 'avg_daily_stars',
    minStars: 20,
    pageSize: 100,
  },
  {
    id: 'preset_30d_growth',
    name: '30日潜力黑马',
    publishedWithinDays: 30,
    velocityDays: 15,
    sortBy: 'avg_daily_stars',
    minStars: 30,
    pageSize: 100,
  },
  {
    id: 'preset_global_accel',
    name: '全网加速成长榜',
    publishedWithinDays: 0,
    velocityDays: 30,
    sortBy: 'acceleration',
    minStars: 50,
    pageSize: 100,
  },
];

export interface GithubRepoItem {
  name: string;
  url: string;
  description: string;
  stars: number;
  star_velocity_per_day: number;
  stars_gained?: number;
  avg_daily_stars?: number;
  acceleration?: number;
  is_estimated?: boolean;
  rank?: number;
  language?: string;
  topics?: string[];
  created_at?: string;
  days_active?: number;
  score?: number;
  source_tool?: 'hybrid' | 'github-discover' | 'gh-momentum' | 'octokit' | 'snapshot-v2';
  is_dual_engine?: boolean;
  captured_by?: string[];
}

export interface RepoDetailData {
  name: string;
  full_name?: string;
  url?: string;
  description?: string;
  stars?: number | null;
  license?: string;
  readme?: string;
  homepage?: string;
  clone_url?: string;
  fetched_via?: string;
  [key: string]: any;
}

// 格式化 Star 与动量数字（例如 1.2k, 18.5k, 120）
function formatStars(num: number | undefined | null): string {
  if (num === undefined || num === null || isNaN(num)) return '0';
  if (num >= 1000) {
    const k = num / 1000;
    return k >= 10 ? `${Math.round(k)}k` : `${k.toFixed(1)}k`;
  }
  return num.toLocaleString();
}

// 1:1 复刻并升阶为浅色精致科技风：金/银/铜三色精致月桂麦穗花环排名奖牌（带微科技质感底座）

// 格式化真实的上线时间与天数 (例如: 1天前, 3个月前(90天), 7年前(2879天))
function formatRepoAge(daysActive?: number, createdAt?: string): string {
  let days = daysActive;
  if ((days === undefined || days === null || isNaN(days)) && createdAt) {
    try {
      const ms = Date.now() - new Date(createdAt).getTime();
      days = Math.max(1, Math.floor(ms / (1000 * 60 * 60 * 24)));
    } catch {
      days = 1;
    }
  }
  if (!days || days <= 1) return '上线 1 天';
  if (days < 30) return `上线 ${days} 天`;
  if (days < 365) return `上线 ${Math.floor(days / 30)} 个月 (${days}天)`;
  const years = (days / 365).toFixed(1);
  return `上线 ${years} 年 (${days}天)`;
}

function RankLaurelMedal({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <div className="relative w-12 h-12 flex items-center justify-center shrink-0 select-none" title="第 1 名">
        <svg viewBox="0 0 60 60" className="w-12 h-12 overflow-visible">
          <defs>
            {/* 浅金高精科技底座渐变 */}
            <linearGradient id="rankBgGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E8EFFF" />
              <stop offset="100%" stopColor="#C9C5FF" />
            </linearGradient>
            <linearGradient id="rankGoldGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#C9C5FF" />
              <stop offset="50%" stopColor="#C9C5FF" />
              <stop offset="100%" stopColor="#080F35" />
            </linearGradient>
          </defs>
          {/* 精致圆角科技底座卡 */}
          <rect x="2" y="2" width="56" height="56" rx="16" fill="url(#rankBgGold)" stroke="#C9C5FF" strokeWidth="1.2" />
          {/* 同心微光装饰环 */}
          <circle cx="30" cy="30" r="23" fill="none" stroke="#C9C5FF" strokeWidth="0.8" strokeDasharray="3 2" opacity="0.6" />
          {/* 金色月桂麦穗左枝 */}
          <g fill="#080F35" opacity="0.95">
            <path d="M14 38 C11 33, 11 24, 16 18 C17 19, 16 23, 15 27 Z" />
            <path d="M11 30 C8 26, 9 20, 15 16 C15 18, 14 22, 13 25 Z" />
            <path d="M12 22 C10 18, 13 12, 19 11 C18 14, 16 17, 14 20 Z" />
            <path d="M16 15 C15 11, 20 7, 25 8 C23 11, 20 13, 18 14 Z" />
            <path d="M15 40 C13 43, 15 46, 19 47 C18 45, 17 42, 17 40 Z" />
            <path d="M19 47 C23 49, 27 50, 30 50 C27 49, 23 47, 21 46 Z" />
          </g>
          {/* 金色月桂麦穗右枝 */}
          <g fill="#080F35" opacity="0.95" transform="translate(60, 0) scale(-1, 1)">
            <path d="M14 38 C11 33, 11 24, 16 18 C17 19, 16 23, 15 27 Z" />
            <path d="M11 30 C8 26, 9 20, 15 16 C15 18, 14 22, 13 25 Z" />
            <path d="M12 22 C10 18, 13 12, 19 11 C18 14, 16 17, 14 20 Z" />
            <path d="M16 15 C15 11, 20 7, 25 8 C23 11, 20 13, 18 14 Z" />
            <path d="M15 40 C13 43, 15 46, 19 47 C18 45, 17 42, 17 40 Z" />
            <path d="M19 47 C23 49, 27 50, 30 50 C27 49, 23 47, 21 46 Z" />
          </g>
          {/* 金黄色圆形奖章 */}
          <circle cx="30" cy="30" r="14.5" fill="url(#rankGoldGrad)" stroke="#ffffff" strokeWidth="1.2" />
          <text x="30" y="35.5" textAnchor="middle" fill="#ffffff" fontSize="15" fontWeight="900" fontFamily="system-ui, -apple-system, sans-serif">1</text>
        </svg>
      </div>
    );
  }
  if (rank === 2) {
    return (
      <div className="relative w-12 h-12 flex items-center justify-center shrink-0 select-none" title="第 2 名">
        <svg viewBox="0 0 60 60" className="w-12 h-12 overflow-visible">
          <defs>
            {/* 银灰色科技底座渐变 */}
            <linearGradient id="rankBgSilver" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E8EFFF" />
              <stop offset="100%" stopColor="#C9C5FF" />
            </linearGradient>
            <linearGradient id="rankSilverGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgba(8, 15, 53, 0.45)" />
              <stop offset="50%" stopColor="rgba(8, 15, 53, 0.58)" />
              <stop offset="100%" stopColor="rgba(8, 15, 53, 0.72)" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="56" height="56" rx="16" fill="url(#rankBgSilver)" stroke="#C9C5FF" strokeWidth="1.2" />
          <circle cx="30" cy="30" r="23" fill="none" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="0.8" strokeDasharray="3 2" opacity="0.6" />
          {/* 银灰色月桂麦穗左枝 */}
          <g fill="rgba(8, 15, 53, 0.58)" opacity="0.95">
            <path d="M14 38 C11 33, 11 24, 16 18 C17 19, 16 23, 15 27 Z" />
            <path d="M11 30 C8 26, 9 20, 15 16 C15 18, 14 22, 13 25 Z" />
            <path d="M12 22 C10 18, 13 12, 19 11 C18 14, 16 17, 14 20 Z" />
            <path d="M16 15 C15 11, 20 7, 25 8 C23 11, 20 13, 18 14 Z" />
            <path d="M15 40 C13 43, 15 46, 19 47 C18 45, 17 42, 17 40 Z" />
            <path d="M19 47 C23 49, 27 50, 30 50 C27 49, 23 47, 21 46 Z" />
          </g>
          {/* 银灰色月桂麦穗右枝 */}
          <g fill="rgba(8, 15, 53, 0.58)" opacity="0.95" transform="translate(60, 0) scale(-1, 1)">
            <path d="M14 38 C11 33, 11 24, 16 18 C17 19, 16 23, 15 27 Z" />
            <path d="M11 30 C8 26, 9 20, 15 16 C15 18, 14 22, 13 25 Z" />
            <path d="M12 22 C10 18, 13 12, 19 11 C18 14, 16 17, 14 20 Z" />
            <path d="M16 15 C15 11, 20 7, 25 8 C23 11, 20 13, 18 14 Z" />
            <path d="M15 40 C13 43, 15 46, 19 47 C18 45, 17 42, 17 40 Z" />
            <path d="M19 47 C23 49, 27 50, 30 50 C27 49, 23 47, 21 46 Z" />
          </g>
          {/* 银灰色圆形奖章 */}
          <circle cx="30" cy="30" r="14.5" fill="url(#rankSilverGrad)" stroke="#ffffff" strokeWidth="1.2" />
          <text x="30" y="35.5" textAnchor="middle" fill="#ffffff" fontSize="15" fontWeight="900" fontFamily="system-ui, -apple-system, sans-serif">2</text>
        </svg>
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div className="relative w-12 h-12 flex items-center justify-center shrink-0 select-none" title="第 3 名">
        <svg viewBox="0 0 60 60" className="w-12 h-12 overflow-visible">
          <defs>
            {/* 琥珀古铜科技底座渐变 */}
            <linearGradient id="rankBgBronze" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E8EFFF" />
              <stop offset="100%" stopColor="#E8EFFF" />
            </linearGradient>
            <linearGradient id="rankBronzeGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#080F35" />
              <stop offset="50%" stopColor="#080F35" />
              <stop offset="100%" stopColor="#080F35" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="56" height="56" rx="16" fill="url(#rankBgBronze)" stroke="#C9C5FF" strokeWidth="1.2" />
          <circle cx="30" cy="30" r="23" fill="none" stroke="#080F35" strokeWidth="0.8" strokeDasharray="3 2" opacity="0.6" />
          {/* 琥珀古铜色月桂麦穗左枝 */}
          <g fill="#080F35" opacity="0.95">
            <path d="M14 38 C11 33, 11 24, 16 18 C17 19, 16 23, 15 27 Z" />
            <path d="M11 30 C8 26, 9 20, 15 16 C15 18, 14 22, 13 25 Z" />
            <path d="M12 22 C10 18, 13 12, 19 11 C18 14, 16 17, 14 20 Z" />
            <path d="M16 15 C15 11, 20 7, 25 8 C23 11, 20 13, 18 14 Z" />
            <path d="M15 40 C13 43, 15 46, 19 47 C18 45, 17 42, 17 40 Z" />
            <path d="M19 47 C23 49, 27 50, 30 50 C27 49, 23 47, 21 46 Z" />
          </g>
          {/* 琥珀古铜色月桂麦穗右枝 */}
          <g fill="#080F35" opacity="0.95" transform="translate(60, 0) scale(-1, 1)">
            <path d="M14 38 C11 33, 11 24, 16 18 C17 19, 16 23, 15 27 Z" />
            <path d="M11 30 C8 26, 9 20, 15 16 C15 18, 14 22, 13 25 Z" />
            <path d="M12 22 C10 18, 13 12, 19 11 C18 14, 16 17, 14 20 Z" />
            <path d="M16 15 C15 11, 20 7, 25 8 C23 11, 20 13, 18 14 Z" />
            <path d="M15 40 C13 43, 15 46, 19 47 C18 45, 17 42, 17 40 Z" />
            <path d="M19 47 C23 49, 27 50, 30 50 C27 49, 23 47, 21 46 Z" />
          </g>
          {/* 古铜圆形奖章 */}
          <circle cx="30" cy="30" r="14.5" fill="url(#rankBronzeGrad)" stroke="#ffffff" strokeWidth="1.2" />
          <text x="30" y="35.5" textAnchor="middle" fill="#ffffff" fontSize="15" fontWeight="900" fontFamily="system-ui, -apple-system, sans-serif">3</text>
        </svg>
      </div>
    );
  }

  // 第 4 名及之后的月桂麦穗花环奖牌：精致浅灰蓝科技底座
  const fontSize = rank > 99 ? 11 : rank > 9 ? 13 : 15;
  const textY = rank > 99 ? 34.5 : rank > 9 ? 35 : 35.5;

  return (
    <div className="relative w-12 h-12 flex items-center justify-center shrink-0 select-none" title={`第 ${rank} 名`}>
      <svg viewBox="0 0 60 60" className="w-12 h-12 overflow-visible">
        <defs>
          <linearGradient id="rankBgOther" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E8EFFF" />
            <stop offset="100%" stopColor="#E8EFFF" />
          </linearGradient>
          <linearGradient id="rankGrayGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(8, 15, 53, 0.45)" />
            <stop offset="50%" stopColor="rgba(8, 15, 53, 0.58)" />
            <stop offset="100%" stopColor="rgba(8, 15, 53, 0.72)" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="56" height="56" rx="16" fill="url(#rankBgOther)" stroke="#C9C5FF" strokeWidth="1.2" />
        <circle cx="30" cy="30" r="23" fill="none" stroke="#C9C5FF" strokeWidth="0.8" strokeDasharray="3 2" opacity="0.5" />
        {/* 灰色月桂麦穗左枝 */}
        <g fill="rgba(8, 15, 53, 0.45)" opacity="0.9">
          <path d="M14 38 C11 33, 11 24, 16 18 C17 19, 16 23, 15 27 Z" />
          <path d="M11 30 C8 26, 9 20, 15 16 C15 18, 14 22, 13 25 Z" />
          <path d="M12 22 C10 18, 13 12, 19 11 C18 14, 16 17, 14 20 Z" />
          <path d="M16 15 C15 11, 20 7, 25 8 C23 11, 20 13, 18 14 Z" />
          <path d="M15 40 C13 43, 15 46, 19 47 C18 45, 17 42, 17 40 Z" />
          <path d="M19 47 C23 49, 27 50, 30 50 C27 49, 23 47, 21 46 Z" />
        </g>
        {/* 灰色月桂麦穗右枝 */}
        <g fill="rgba(8, 15, 53, 0.45)" opacity="0.9" transform="translate(60, 0) scale(-1, 1)">
          <path d="M14 38 C11 33, 11 24, 16 18 C17 19, 16 23, 15 27 Z" />
          <path d="M11 30 C8 26, 9 20, 15 16 C15 18, 14 22, 13 25 Z" />
          <path d="M12 22 C10 18, 13 12, 19 11 C18 14, 16 17, 14 20 Z" />
          <path d="M16 15 C15 11, 20 7, 25 8 C23 11, 20 13, 18 14 Z" />
          <path d="M15 40 C13 43, 15 46, 19 47 C18 45, 17 42, 17 40 Z" />
          <path d="M19 47 C23 49, 27 50, 30 50 C27 49, 23 47, 21 46 Z" />
        </g>
        {/* 灰色圆形奖章 */}
        <circle cx="30" cy="30" r="14.5" fill="url(#rankGrayGrad)" stroke="#ffffff" strokeWidth="1.2" />
        <text
          x="30"
          y={textY}
          textAnchor="middle"
          fill="#ffffff"
          fontSize={fontSize}
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          {rank}
        </text>
      </svg>
    </div>
  );
}

// 太玄水墨规范：4 联指标卡右侧平滑上升趋势微图 (Sparkline - 橙金/天青)
function SparklineTrend({ color }: { color: 'orange' | 'cyan' | 'purple' }) {
  const isOrange = color === 'orange';
  const strokeColor = isOrange ? '#C9C5FF' : '#0131CD';
  const gradId = isOrange ? 'sparkline-orange-grad' : 'sparkline-cyan-grad';

  return (
    <svg className="w-16 h-7 shrink-0 overflow-visible" viewBox="0 0 64 28">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.25" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path
        d={isOrange ? 'M 2 24 Q 18 22, 28 17 T 48 10 T 62 4 L 62 26 L 2 26 Z' : 'M 2 22 Q 18 20, 30 18 T 46 12 T 62 5 L 62 26 L 2 26 Z'}
        fill={`url(#${gradId})`}
      />
      <path
        d={isOrange ? 'M 2 24 Q 18 22, 28 17 T 48 10 T 62 4' : 'M 2 22 Q 18 20, 30 18 T 46 12 T 62 5'}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// 智能提取开源项目的海报/封面图片：仅从抓取到的 README 中提取第一张图片；未抓取时返回空 (null)
function getRepoCoverImage(repoName: string, readmeText?: string): string | null {
  // 如果没有抓取 Readme 或内容为空，直接返回 null，卡片方块空白显示
  if (!readmeText || typeof readmeText !== 'string' || !readmeText.trim()) {
    return null;
  }

  // 过滤 badge/shields 持续集成徽标类图片
  const isBadge = (url: string) => {
    return /shields\.io|badge\.svg|actions\/workflows|travis-ci|circleci|codecov|img\.shields/i.test(url);
  };

  // 1. 正则匹配 Markdown 图片语法: ![alt](url)
  const mdImgRegex = /!\[.*?\]\((https?:\/\/[^\s\)]+|[^\s\)]+\.(?:png|jpg|jpeg|webp|gif|svg))\)/gi;
  let mdMatch;
  while ((mdMatch = mdImgRegex.exec(readmeText)) !== null) {
    const rawUrl = mdMatch[1];
    if (rawUrl && !isBadge(rawUrl)) {
      if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
        return rawUrl;
      }
      return `https://raw.githubusercontent.com/${repoName}/HEAD/${rawUrl.replace(/^\.?\//, '')}`;
    }
  }

  // 2. 正则匹配 HTML <img> 标签语法: <img src="url" ...>
  const htmlImgRegex = /<img[^>]+src=["'](https?:\/\/[^"']+|[^"']+\.(?:png|jpg|jpeg|webp|gif|svg))["']/gi;
  let htmlMatch;
  while ((htmlMatch = htmlImgRegex.exec(readmeText)) !== null) {
    const rawUrl = htmlMatch[1];
    if (rawUrl && !isBadge(rawUrl)) {
      if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
        return rawUrl;
      }
      return `https://raw.githubusercontent.com/${repoName}/HEAD/${rawUrl.replace(/^\.?\//, '')}`;
    }
  }

  return null;
}


// 二级过滤：上线时间区间配置与类型
export type AgeIntervalKey = 'all' | 'newborn' | 'subnew' | 'growing' | 'steady' | 'mature';

export interface AgeIntervalConfig {
  key: AgeIntervalKey;
  label: string;
  minDays: number;
  maxDays: number;
  badge?: string;
}

export const AGE_INTERVALS: AgeIntervalConfig[] = [
  { key: 'all', label: '全部上线时间', minDays: 0, maxDays: Infinity },
  { key: 'newborn', label: '< 7天 (新诞生)', minDays: 0, maxDays: 7, badge: '新星' },
  { key: 'subnew', label: '7-30天 (次新)', minDays: 7, maxDays: 30, badge: '次新' },
  { key: 'growing', label: '1-6个月 (成长期)', minDays: 30, maxDays: 180, badge: '成长' },
  { key: 'steady', label: '6个月-1年 (稳健期)', minDays: 180, maxDays: 365, badge: '稳健' },
  { key: 'mature', label: '> 1年 (成熟经典)', minDays: 365, maxDays: Infinity, badge: '经典' },
];


export function GithubWorkspace({ active }: { active: boolean }) {
  // 列表滚动锚点
  const listTopRef = useRef<HTMLDivElement>(null);

  // 浏览器与登录状态
  const [state, setState] = useState({
    status: 'checking',
    message: '正在检测 GitHub 浏览器状态…',
    persistence: 'local',
  });
  const [busy, setBusy] = useState(false);
  const [browserError, setBrowserError] = useState('');
  const [browserMessage, setBrowserMessage] = useState('');

  // 工具模式：hybrid (双引擎聚合并网)
  const [activeTool, setActiveTool] = useState<'hybrid' | 'github-discover' | 'gh-momentum'>('hybrid');

  // 四大生命周期时间窗口：today (今天) | week (7天内 2-7天) | month (7-30天) | established (30天以上)
    // 二级过滤状态：上线时间区间 (全部 / <7天 / 7-30天 / 1-6个月 / 6个月-1年 / >1年)
  const [selectedAgeInterval, setSelectedAgeInterval] = useState<AgeIntervalKey>('all');

  // 二级过滤校验守卫
  const isItemWithinAgeInterval = useCallback((repo: GithubRepoItem, intervalKey: AgeIntervalKey): boolean => {
    if (intervalKey === 'all') return true;
    const config = AGE_INTERVALS.find((cfg) => cfg.key === intervalKey);
    if (!config) return true;
    const days = typeof repo.days_active === 'number' && !isNaN(repo.days_active)
      ? repo.days_active
      : repo.created_at
      ? Math.max(1, Math.floor((Date.now() - new Date(repo.created_at).getTime()) / (1000 * 60 * 60 * 24)))
      : 30;
    return days >= config.minDays && days <= config.maxDays;
  }, []);

  const [discoverPeriod, setDiscoverPeriod] = useState<string>('today');

  // 自定义并列搜索模式列表与当前选中模式
  const [searchPresets, setSearchPresets] = useState<CustomSearchPreset[]>(() => {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_SEARCH_PRESETS;
  });
  const [activePresetId, setActivePresetId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_PRESET_STORAGE_KEY) || DEFAULT_SEARCH_PRESETS[0].id;
    } catch {
      return DEFAULT_SEARCH_PRESETS[0].id;
    }
  });
  const [showPresetSettings, setShowPresetSettings] = useState<boolean>(false);
  const [presetForm, setPresetForm] = useState<CustomSearchPreset>({
    id: '',
    name: '',
    publishedWithinDays: 7,
    velocityDays: 7,
    sortBy: 'avg_daily_stars',
    minStars: 20,
    pageSize: 100,
  });

  const activePreset = useMemo(
    () => searchPresets.find((p) => p.id === activePresetId) || searchPresets[0] || DEFAULT_SEARCH_PRESETS[0],
    [searchPresets, activePresetId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(searchPresets));
    } catch {
      /* ignore */
    }
  }, [searchPresets]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_PRESET_STORAGE_KEY, activePreset.id);
    } catch {
      /* ignore */
    }
  }, [activePreset.id]);

  // gh-momentum 与时间回溯参数
  const [momentumDays, setMomentumDays] = useState<number>(1);
  const [momentumMinVelocity, setMomentumMinVelocity] = useState<number>(30);
  const [minStars, setMinStars] = useState<number>(20);

  // 严格的时间窗口判定守卫函数 (今天:<=1.5天, 7天内:1~8天, 7-30天:7~31天, 30天以上:>30天)
  const sanitizeRepoItem = useCallback((repo: GithubRepoItem): GithubRepoItem => {
    let desc = repo.description || '';

    if (desc) {
      desc = desc.replace(/\s*[(（]\s*开源技术储备[^)）]*[)）]/gi, '').trim();
    }

    return {
      ...repo,
      description: desc,
    };
  }, []);

  // 恢复持久化榜单缓存数据 (页面刷新不重复抓取，并强制清洗脏数据)
  const initialCache = (() => {
    try {
      const raw =
        localStorage.getItem('bailieluobu_cache_today') ||
        localStorage.getItem('bailieluobu_cache_newborn') ||
        localStorage.getItem('bailieluobu_cached_rankings');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.items)) {
          parsed.items = parsed.items.map(sanitizeRepoItem);
        }
        if (parsed.is_fallback || !parsed.items?.length) return null;
        return parsed;
      }
    } catch {
      return null;
    }
    return null;
  })();

  // 多页翻页器与 V2 快照状态
  const [page, setPage] = useState<number>(() => initialCache?.page || 1);
  const [perPage, setPerPage] = useState<number>(100);
  const [snapshotId, setSnapshotId] = useState<string | null>(null);
  const [rankingSort, setRankingSort] = useState<'avg_daily_stars' | 'stars_gained' | 'acceleration'>('avg_daily_stars');
  const [crawlStatus, setCrawlStatus] = useState<{ status: string; processed: number; target: number; totalRepos: number } | null>(null);
  const [totalCount, setTotalCount] = useState<number>(() => initialCache?.total || 0);
  const [coverageNote, setCoverageNote] = useState('');
  const [totalPages, setTotalPages] = useState<number>(() => Math.max(initialCache?.totalPages || 1, (initialCache?.page || 1) + (initialCache?.hasNext ? 1 : 0)));
  const [hasNext, setHasNext] = useState<boolean>(() => Boolean(initialCache?.hasNext));
  const [hasPrev, setHasPrev] = useState<boolean>(() => Boolean(initialCache?.hasPrev));
  const [jumpPageInput, setJumpPageInput] = useState<string>('');

  // 公共筛选参数
  const [selectedLanguage, setSelectedLanguage] = useState<string>('');
  const [token, setToken] = useState<string>(() => {
    try {
      return localStorage.getItem('bailieluobu_github_token') || '';
    } catch {
      return '';
    }
  });
  const [showTokenInput, setShowTokenInput] = useState<boolean>(false);

  // 榜单数据与状态 (优先加载本地上次抓取的数据)
  const [repos, setRepos] = useState<GithubRepoItem[]>(() => initialCache?.items || []);
  const [loading, setLoading] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string>('');
  const [lastUpdated, setLastUpdated] = useState<string>(() => initialCache?.updatedAt || '');
  const [lastFetchTime, setLastFetchTime] = useState<string>(() => initialCache?.fetchTime || '');
  const [isCached, setIsCached] = useState<boolean>(() => Boolean(initialCache?.isCached));
  const [isFallback, setIsFallback] = useState<boolean>(false);

  // 主视图 Tab 切换：'current' (当前猎捕) | 'favorites' (我的收藏)
  const [activeTab, setActiveTab] = useState<'current' | 'favorites' | 'search' | 'dismissed'>('current');
  const [dismissedRepos, setDismissedRepos] = useState<Record<string, GithubRepoItem>>(() => {
    try { return JSON.parse(localStorage.getItem('bailieluobu_dismissed_repos') || '{}'); } catch { return {}; }
  });
  const isDismissed = (name: string) => Boolean(dismissedRepos[name.toLowerCase()]);
  const toggleDismissed = (repo: GithubRepoItem) => {
    if (isDismissed(repo.name)) {
      setRepos(previous => previous.some(item => item.name.toLowerCase() === repo.name.toLowerCase()) ? previous : [...previous, repo]);
    }
    setDismissedRepos(previous => {
      const next = {...previous};
      const key = repo.name.toLowerCase();
      if (next[key]) delete next[key]; else next[key] = repo;
      localStorage.setItem('bailieluobu_dismissed_repos', JSON.stringify(next));
      return next;
    });
  };
  const githubSearch = useGithubSearch(token);
  const isSearch = activeTab === 'search';

  // 当前选中的仓库名称（用于右侧深度研判看板）
  const [selectedRepoName, setSelectedRepoName] = useState<string>('');

  // 图1独有二级研判 Tab：只保留“项目概览”和“README”两大专属页面
  const [activeDetailTab, setActiveDetailTab] = useState<'项目概览' | 'README'>('项目概览');
  const [showDescExpanded, setShowDescExpanded] = useState<boolean>(false);
  const readmeSectionRef = useRef<HTMLDivElement>(null);
  const metricsSectionRef = useRef<HTMLDivElement>(null);
  const techSectionRef = useRef<HTMLDivElement>(null);
  const detailTabs = ['项目概览', 'README'] as const;

  // 仓库详情持久化缓存池：支持页面刷新/重开后秒级恢复，无需重复抓取已查过的 README 与封面图
  const [repoDetailsCache, setRepoDetailsCache] = useState<Record<string, RepoDetailData>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_repo_details_cache_v2');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const repoDetailsCacheRef = useRef(repoDetailsCache);
  repoDetailsCacheRef.current = repoDetailsCache;

  // 详情数据持久化存储（保留最多 120 个最新仓库详情，保证刷新后秒开）
  useEffect(() => {
    try {
      const keys = Object.keys(repoDetailsCache);
      if (keys.length > 0) {
        const trimmed: Record<string, RepoDetailData> = {};
        keys.slice(-120).forEach((k) => {
          trimmed[k] = repoDetailsCache[k];
        });
        localStorage.setItem('bailieluobu_repo_details_cache_v2', JSON.stringify(trimmed));
      }
    } catch (e) {
      console.warn('[Cache] 保存本地详情缓存异常:', e);
    }
  }, [repoDetailsCache]);

  const detailAttempts = useRef(new Set<string>());
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string>('');

  // 混元轻量翻译模型缓存 (Hy-MT2-1.8B)：专职负责 README 文档的全文快速翻译
  const [readmeTranslations, setReadmeTranslations] = useState<Record<string, string>>({});
  const readmeTranslationSources=useRef<Record<string,string>>({});
  const [showReadmeTranslation, setShowReadmeTranslation] = useState<Record<string, boolean>>({});
  const [translatingReadme, setTranslatingReadme] = useState<boolean>(false);
  const readmeJob = useRef<AbortController | null>(null);
  const [readmePreview, setReadmePreview] = useState<{
    repo: string; source: string; progress: TranslationProgress; error?: string;
  } | null>(null);

  // 代理与复制操作状态
  const [openingInLaya, setOpeningInLaya] = useState<boolean>(false);
  const [layaNotice, setLayaNotice] = useState<string>('');
  const [copiedClone, setCopiedClone] = useState<boolean>(false);

  // 已收藏项目的完整数据池 (持久化存储，脱离单次抓取周期仍可常驻查看)
  const [favoriteReposMap, setFavoriteReposMap] = useState<Record<string, GithubRepoItem>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_favorite_items');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // 本地文字记录笔记 (按仓库名存储私有评测笔记)
  const [repoNotes, setRepoNotes] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_repo_notes');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // 当前正在编辑笔记的项目名与输入缓冲
  const [editingNoteRepo, setEditingNoteRepo] = useState<string | null>(null);
  const [noteInputText, setNoteInputText] = useState<string>('');

  // 已“收藏”的仓库名集合
  const [capturedRepos, setCapturedRepos] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_captured_repos');
      return new Set(saved ? JSON.parse(saved) : []);
    } catch {
      return new Set();
    }
  });

  // 混元轻量翻译模型 (Hy-MT2-1.8B) 卡片标题与简介翻译状态管理 (支持本地缓存)
  const [translations, setTranslations] = useState<Record<string, { title?: string; description?: string; sourceKey?: string }>>({});
  const [showTranslation, setShowTranslation] = useState<Record<string, boolean>>({});
  const [translatingMap, setTranslatingMap] = useState<Record<string, boolean>>({});

  const [translationErrors,setTranslationErrors]=useState<Record<string,string>>({});
  const [translationWarnings,setTranslationWarnings]=useState<Record<string,string>>({});

  useEffect(()=>{if(active)void (async()=>{
    try{
      const saved=await readGithubFavorites();
      const legacy=JSON.parse(localStorage.getItem('bailieluobu_favorite_items')||'{}');
      const combined:Record<string,GithubRepoItem>=Object.fromEntries(saved.map((repo:GithubRepoItem)=>[repo.name,repo]));
      for(const repo of Object.values(legacy) as GithubRepoItem[]){if(!combined[repo.name]){await saveGithubFavorite(repo.name,true,repo);combined[repo.name]=repo;}}
      setFavoriteReposMap(combined);setCapturedRepos(new Set(Object.keys(combined)));
      localStorage.setItem('bailieluobu_favorite_items',JSON.stringify(combined));
      localStorage.setItem('bailieluobu_captured_repos',JSON.stringify(Object.keys(combined)));
    }catch{/* Keep the local favorite list available when the server is offline. */}
    await migrateGithubCaches();
  })();},[active]);

  // 1. 刷新浏览器会话状态
  const refreshBrowserState = useCallback(async () => {
    try {
      const response = await fetch('/social-app/api/github/state', {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(5000),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || '状态检测失败');
      setState(result);
    } catch {
      setState({
        status: 'unknown',
        message: 'GitHub 本机浏览器服务暂不可用，请重新检测。',
        persistence: 'error',
      });
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void refreshBrowserState();
    const timer = setInterval(() => {
      if (!document.hidden) void refreshBrowserState();
    }, 8000);
    return () => clearInterval(timer);
  }, [active, refreshBrowserState]);

  // 打开独立浏览器 / Laya 代理打开目标链接
  async function openBrowser(targetUrl?: string) {
    setBusy(true);
    setBrowserError('');
    setBrowserMessage('');
    if (targetUrl) {
      setOpeningInLaya(true);
    }
    try {
      const bodyPayload = targetUrl ? JSON.stringify({ url: targetUrl }) : undefined;
      const response = await fetch('/social-app/api/github/open', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-social-request': '1',
        },
        body: bodyPayload,
        signal: AbortSignal.timeout(80000),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || '浏览器打开失败');
      setBrowserMessage(result.message);
      if (targetUrl) {
        setLayaNotice('已成功在 Laya 浏览器代理打开该项目，实时代理浏览与就绪 Readme');
        setTimeout(() => setLayaNotice(''), 4000);
      }
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : '浏览器打开失败';
      setBrowserError(errMsg);
      if (targetUrl) {
        setLayaNotice('代理打开失败: ' + errMsg);
        setTimeout(() => setLayaNotice(''), 4000);
      }
    } finally {
      setBusy(false);
      setOpeningInLaya(false);
      void refreshBrowserState();
    }
  }

  // 2. 核心：按自定义搜索模式参数抓取并排序 GitHub 涨星排行榜（含翻页深挖与追加加载）
  const fetchRankings = useCallback(
    async (
      forceRefresh = false,
      targetPage = page,
      overridePeriod?: string,
      overrideDays?: number,
      append = false,
      overridePreset?: CustomSearchPreset
    ) => {
      setLoading(true);
      setFetchError('');
      try {
        const targetPreset = overridePreset || activePreset;
        const effectivePeriod = overridePeriod !== undefined ? overridePeriod : `${targetPreset.velocityDays}d`;
        const effectiveDays = overrideDays !== undefined ? overrideDays : targetPreset.velocityDays;

        let batchSnapshot = !forceRefresh && !overridePreset ? snapshotId : null;
        const fetchBatch = async (sourcePage: number) => {
          const v2Query = new URLSearchParams({
            period: `${Math.max(1, targetPreset.velocityDays || 7)}d`,
            sort: targetPreset.sortBy || 'avg_daily_stars',
            page: String(sourcePage),
            page_size: String(targetPreset.pageSize || perPage || 100),
            min_stars: String(targetPreset.minStars ?? 20),
          });
          if (targetPreset.publishedWithinDays > 0) {
            if (targetPreset.publishedWithinDays === 1 && targetPreset.calendarDay) v2Query.set('calendar_day', 'true');
            v2Query.set('published_within_days', String(targetPreset.publishedWithinDays));
          }
          if (batchSnapshot) {
            v2Query.set('snapshot_id', batchSnapshot);
          }
          if (selectedLanguage) v2Query.set('language', selectedLanguage);
          if (token) v2Query.set('token', token);
          if (forceRefresh && !batchSnapshot) v2Query.set('force_refresh', 'true');

          let res: Response | null = null;
          try {
            res = await fetch(`/api/github/rankings?${v2Query}`, {
              signal: AbortSignal.timeout(65000),
            });
          } catch {
            res = null;
          }
          if (!res || !res.ok) {
            res = await fetch(`/social-app/api/github/rankings?${v2Query}`, {
              headers: { 'x-social-request': '1' },
              signal: AbortSignal.timeout(65000),
            });
          }
          const data = await res.json();
          const batch = data.data || data;
          if (!res.ok || !Array.isArray(batch?.items)) throw new Error(data.message || data.error || '获取排行榜数据异常');
          if (batch.snapshot_id) {
            batchSnapshot = batch.snapshot_id;
            setSnapshotId(batch.snapshot_id);
          }
          const coverage = batch.search_coverage;
          if (coverage) {
            const pending = Number(coverage.unverified_top100_candidates || 0);
            const notes = [];
            if (coverage.issues?.some((issue: string) => issue !== 'missing_history')) notes.push('搜索范围未全部覆盖');
            if (pending) notes.push(`有 ${pending} 个仓库的涨星历史待核验，可能影响前 100 名`);
            else if (coverage.estimated_count) notes.push(`${coverage.estimated_count} 个仓库使用估算值`);
            setCoverageNote(notes.join(' · '));
          } else if (sourcePage === 1 && !batchSnapshot) setCoverageNote('');
          return batch;
        };
        const payload = Object.keys(dismissedRepos).length
          ? await collectGithubRankingPage<GithubRepoItem>(fetchBatch,
              item => !dismissedRepos[item.name.toLowerCase()], targetPage, targetPreset.pageSize || perPage)
          : await fetchBatch(targetPage);

        if (payload && Array.isArray(payload.items)) {
          const validItems = payload.items.map(sanitizeRepoItem);
          setRepos(prev => {
            if (!append) return validItems;
            const seen = new Set(prev.map(p => p.name.toLowerCase()));
            const incoming = validItems.filter(item => !seen.has(item.name.toLowerCase()));
            return [...prev, ...incoming];
          });
          const total = validItems.length;
          setTotalCount(total);
          const calculatedPages = Math.max(targetPage, Number(payload.total_pages) || Math.ceil(total / perPage), targetPage + (payload.has_next ? 1 : 0));
          setTotalPages(calculatedPages);
          setHasNext(payload.has_next !== undefined ? Boolean(payload.has_next) : targetPage < calculatedPages);
          setHasPrev(payload.has_prev !== undefined ? Boolean(payload.has_prev) : targetPage > 1);
          setIsCached(Boolean(payload.cached));
          setIsFallback(Boolean(payload.is_fallback));

          const now = new Date();
          const timeFormatted = now.toLocaleTimeString('zh-CN', { hour12: false });
          const fullTimeFormatted = `${now.getMonth() + 1}月${now.getDate()}日 ${timeFormatted}`;
          setLastFetchTime(fullTimeFormatted);
          setLastUpdated(fullTimeFormatted);

          // 持久化存储到本地缓存 (保证下次刷新页面不重复抓取)
          const cacheRecord = {
            items: validItems,
            total,
            totalPages: calculatedPages,
            hasNext: payload.has_next !== undefined ? Boolean(payload.has_next) : targetPage < calculatedPages,
            hasPrev: payload.has_prev !== undefined ? Boolean(payload.has_prev) : targetPage > 1,
            page: targetPage,
            period: effectivePeriod,
            days: effectiveDays,
            fetchTime: fullTimeFormatted,
            updatedAt: fullTimeFormatted,
            isCached: Boolean(payload.cached),
          };

          try {
            void writeGithubCache('content','rankings',effectivePeriod,cacheRecord);
          } catch (e) {
            console.warn('[Cache] 保存榜单缓存失败:', e);
          }
        } else {
          throw new Error('获取数据格式异常');
        }
      } catch (err) {
        setFetchError(err instanceof Error ? err.message : '获取排行榜失败，请稍后重试');
      } finally {
        setLoading(false);
      }
    },
    [
      activeTool,
      activePreset,
      dismissedRepos,
      discoverPeriod,
      momentumDays,
      minStars,
      page,
      perPage,
      rankingSort,
      snapshotId,
      selectedLanguage,
      token,
    ]
  );

  // 初次进入：若本地已有缓存数据绝不重新抓取；无任何缓存时才进行初始化拉取
  useEffect(() => {
    if (!active) return;
    if (repos.length > 0) return;

    try {
      const raw =
        localStorage.getItem(`bailieluobu_cache_${discoverPeriod}`) ||
        localStorage.getItem('bailieluobu_cache_today') ||
        localStorage.getItem('bailieluobu_cache_newborn') ||
        localStorage.getItem('bailieluobu_cached_rankings');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!parsed.is_fallback && Array.isArray(parsed?.items) && parsed.items.length > 0) {
          const validItems = parsed.items.map(sanitizeRepoItem);
          if (validItems.length > 0) {
            setRepos(validItems);
            setTotalCount(validItems.length);
            setPage(parsed.page || 1);
            setTotalPages(Math.max(parsed.totalPages || 1, (parsed.page || 1) + (parsed.hasNext ? 1 : 0)));
            setHasNext(Boolean(parsed.hasNext));
            setHasPrev(Boolean(parsed.hasPrev));
            setLastFetchTime(parsed.fetchTime || '');
            setLastUpdated(parsed.updatedAt || parsed.fetchTime || '');
            setIsCached(Boolean(parsed.isCached));
            return;
          }
        }
      }
    } catch {
      /* ignore */
    }

    // 只有在完全没有本地缓存记录时才拉取一次
    void fetchRankings(false, 1, discoverPeriod, momentumDays);
  }, [active]);

  // 页码切换与深潜探测处理函数 (解除硬性页数拦截，支持深度探测下一批与追加加载)
  const handlePageChange = (newPage: number, appendMode = false) => {
    if (newPage < 1) return;
    if (!appendMode && newPage === page) return;
    const targetP = newPage;
    setPage(targetP);
    void fetchRankings(false, targetP, undefined, undefined, appendMode);
    if (!appendMode) {
      setTimeout(() => {
        listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  };

  // 保存 Token 到 localStorage
  const handleSaveToken = (val: string) => {
    setToken(val);
    try {
      localStorage.setItem('bailieluobu_github_token', val);
    } catch {
      /* ignore */
    }
  };

  // 收藏 / 取消收藏 (支持本地乐观即时响应与双端持久化)
  const favoritePending = useRef(new Set<string>());
  const toggleCapture = async (repo: GithubRepoItem) => {
    if (!repo || !repo.name) return;
    const repoName = repo.name;
    const isNowCaptured = capturedRepos.has(repoName);
    if (favoritePending.current.has(repoName)) return;
    favoritePending.current.add(repoName);

    // 1. 本地优先乐观更新 (Optimistic Update，零延迟即时变色生效)
    setCapturedRepos((prev) => {
      const next = new Set(prev);
      if (isNowCaptured) {
        next.delete(repoName);
      } else {
        next.add(repoName);
      }
      try {
        localStorage.setItem('bailieluobu_captured_repos', JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });

    setFavoriteReposMap((prev) => {
      const next = { ...prev };
      if (isNowCaptured) {
        delete next[repoName];
      } else {
        next[repoName] = repo;
      }
      try {
        localStorage.setItem('bailieluobu_favorite_items', JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });

    if (isNowCaptured) {
      setTranslations((prev) => {
        const next = { ...prev };
        delete next[repoName];
        return next;
      });
      setReadmeTranslations((prev) => {
        const next = { ...prev };
        delete next[repoName];
        return next;
      });
      setRepoDetailsCache((prev) => {
        const next = { ...prev };
        delete next[repoName];
        return next;
      });
      setShowTranslation((prev) => ({ ...prev, [repoName]: false }));
      setShowReadmeTranslation((prev) => ({ ...prev, [repoName]: false }));
    }

    // 2. 异步同步到后端数据库 (容错降级，不阻断前端状态)
    try {
      await saveGithubFavorite(
        repoName,
        !isNowCaptured,
        repo,
        {
          detail: repoDetailsCacheRef.current[repoName],
          card: translations[repoName],
          readme: readmeTranslations[repoName] && readmeTranslationSources.current[repoName] === repoDetailsCacheRef.current[repoName]?.readme
            ? { source: repoDetailsCacheRef.current[repoName]?.readme, text: readmeTranslations[repoName] }
            : undefined,
        }
      );
    } catch (error) {
      console.warn('后端收藏同步离线或失败，已安全保留本地持久化:', error);
    } finally {
      favoritePending.current.delete(repoName);
    }
  };

  // 别名统一绑定，确保 toggleCaptureRepo 与 toggleCapture 无论何处调用均能精准生效
  const toggleCaptureRepo = toggleCapture;

  // 保存本地文字记录
  const handleSaveNote = (repoName: string) => {
    const text = noteInputText.trim();
    setRepoNotes((prev) => {
      const next = { ...prev };
      if (text) {
        next[repoName] = text;
      } else {
        delete next[repoName];
      }
      try {
        localStorage.setItem('bailieluobu_repo_notes', JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    setEditingNoteRepo(null);
    setNoteInputText('');
  };

  // 删除本地文字记录
  const handleDeleteNote = (repoName: string) => {
    setRepoNotes((prev) => {
      const next = { ...prev };
      delete next[repoName];
      try {
        localStorage.setItem('bailieluobu_repo_notes', JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    if (editingNoteRepo === repoName) {
      setEditingNoteRepo(null);
      setNoteInputText('');
    }
  };

  // 卡片内标题与简介一键快速翻译 (支持 forceShow 自动强制展示)
  const handleCardQuickTranslate = async (repo: GithubRepoItem, forceShow = false) => {
    const repoKey = repo.name;

    if (showTranslation[repoKey]) {
      if (!forceShow) {
        setShowTranslation((prev) => ({ ...prev, [repoKey]: false }));
      }
      return;
    }

    if (matchesGithubCardSource(translations[repoKey]?.sourceKey,repo.name,repo.description)) {
      setShowTranslation((prev) => ({ ...prev, [repoKey]: true }));
      return;
    }

    if(translatingMap[repoKey])return;
    setTranslationErrors(prev=>({...prev,[repoKey]:''}));
    setTranslationWarnings(prev=>({...prev,[repoKey]:''}));
    setTranslatingMap((prev) => ({ ...prev, [repoKey]: true }));
    try {
      const stored=await readGithubCache('translation','cards',repoKey);
      if(matchesGithubCardSource(stored?.sourceKey,repo.name,repo.description)){setTranslations(prev=>({...prev,[repoKey]:stored}));setShowTranslation(prev=>({...prev,[repoKey]:true}));return;}
      const rawTitle = repo.name.includes('/') ? repo.name.split('/')[1] : repo.name;
      const cleanTitle = rawTitle.replace(/[-_.]+/g, ' ').trim();
      const hasDesc = !!repo.description && repo.description !== '暂无详细描述' && repo.description !== '暂无项目描述';

      const textsToTranslate: string[] = [];
      const keys: ('title' | 'desc')[] = [];

      if (cleanTitle) {
        textsToTranslate.push(cleanTitle);
        keys.push('title');
      }
      if (hasDesc && repo.description) {
        textsToTranslate.push(repo.description);
        keys.push('desc');
      }

      if (textsToTranslate.length === 0) return;

      const payload = { repo:repo.name, texts: textsToTranslate, fields:keys.map(key=>key==='desc'?'description':'title'), target_lang: 'zh', max_new_tokens:256 };
      const res=await fetch('/social-app/api/translate/batch',{method:'POST',headers:{'Content-Type':'application/json','x-social-request':'1'},body:JSON.stringify(payload),signal:AbortSignal.timeout(120000)});
      const data=await res.json();
      if(!res.ok||data.code!==200)throw Error(data.error||data.message||`翻译服务 HTTP ${res.status}`);
      const items=data?.data?.items;
      if(!Array.isArray(items)||items.length!==textsToTranslate.length||items.some(item=>!item?.translated_text?.trim()||item.model==='Fallback-Passthrough'||item.error||item.warning))throw Error('翻译服务未返回完整有效译文');
      if(data.data.engine==='cloud-fallback')setTranslationWarnings(prev=>({...prev,[repoKey]:'已使用云端兜底；'+(data.data.warnings||[]).map((w:{message:string})=>w.message).join('；')}));
      let translatedTitle = '';
      let translatedDesc = '';

      keys.forEach((key, idx) => {
        const text = items[idx]?.translated_text || '';
        if (key === 'title') translatedTitle = items[idx]?.preserved?'':text;
        if (key === 'desc') translatedDesc = text;
      });

      if (items.length) {
        const card={sourceKey:JSON.stringify([repo.name,repo.description]),title:translatedTitle,description:translatedDesc||repo.description};
        setTranslations(prev=>({...prev,[repoKey]:card}));
        void writeGithubCache('translation','cards',repoKey,card);
        setShowTranslation((prev) => ({ ...prev, [repoKey]: true }));
        setLayaNotice(items.every(item=>item.preserved)?'项目名保留原名，无需另译。':`已成功翻译「${rawTitle}」的标题与简介`);
        setTimeout(() => setLayaNotice(''), 3000);
      }
    } catch (e) {
      console.warn('[Hy-MT2] 卡片快速翻译请求异常:', e);
      const msg = e instanceof Error
        ? (e.name === 'TimeoutError' ? '翻译请求超时，请确认本地混元模型已加载或稍后重试' : e.message)
        : '翻译失败，请重试';
      setTranslationErrors(prev=>({...prev,[repoKey]:msg}));
    } finally {
      setTranslatingMap((prev) => ({ ...prev, [repoKey]: false }));
    }
  };

  // 获取当前活跃列表与严格守卫过滤
  const filteredRepos = useMemo(() => {
    const rawList = repos.filter((r) =>
      isItemWithinAgeInterval(r, selectedAgeInterval) &&
      !dismissedRepos[r.name.toLowerCase()]
    );

    return rawList;
  }, [repos, selectedAgeInterval, isItemWithinAgeInterval, dismissedRepos]);

  // 2. 收藏项目队列：展示全部已收藏项目，不受探测窗口限制
  const favoriteList = useMemo(() => {
    return Object.values(favoriteReposMap).filter(repo => !dismissedRepos[repo.name.toLowerCase()]);
  }, [favoriteReposMap, dismissedRepos]);

  const isFav = activeTab === 'favorites';
  const isPass = activeTab === 'dismissed';
  const [favoriteSearchInput, setFavoriteSearchInput] = useState('');
  const [favoriteSearchQuery, setFavoriteSearchQuery] = useState('');
  const searchedFavorites = useMemo(() => {
    const terms = favoriteSearchQuery.normalize('NFKC').toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return (isPass ? Object.values(dismissedRepos) : favoriteList).filter(repo => {
      const translation = translations[repo.name];
      const text = [repo.name, repo.description, ...(repo.topics || []), translation?.title, translation?.description, repoNotes[repo.name]]
        .filter(Boolean).join(' ').normalize('NFKC').toLocaleLowerCase();
      return terms.every(term => text.includes(term));
    });
  }, [favoriteList, favoriteSearchQuery, translations, repoNotes, isPass, dismissedRepos]);
  const currentList = (isFav || isPass) ? searchedFavorites : isSearch ? githubSearch.result.items : filteredRepos;

  // 默认选中第一项
  useEffect(() => {
    if (currentList.length > 0 && (!selectedRepoName || !currentList.some((r) => r.name === selectedRepoName))) {
      setSelectedRepoName(currentList[0].name);
    }
  }, [currentList, selectedRepoName]);

  const selectedRepo = currentList.find((r) => r.name === selectedRepoName) || currentList[0] || null;
  const selectedShortName = selectedRepo
    ? (selectedRepo.name.includes('/')
        ? selectedRepo.name.split('/').pop()!
        : selectedRepo.name
      ).replace(/-(\d+)$/, '')
    : '';

  // 选中的卡片在 onClick 交互中已主动触发 handleCardQuickTranslate(repo, true)
  // 此处不重复在初次挂载时自动抢占发起翻译，以防与首屏静态加载发生冲突

  // README 交互状态
  const [copiedReadme, setCopiedReadme] = useState(false);
  const [readmeExpanded, setReadmeExpanded] = useState(false);

  // 收藏视图模式：'cards' (卡片模式) | 'tree' (类似太玄手记侧边栏分类树)
  const [favViewMode, setFavViewMode] = useState<'cards' | 'tree'>(() => {
    try {
      return (localStorage.getItem('bailieluobu_fav_view_mode') as 'cards' | 'tree') || 'cards';
    } catch {
      return 'cards';
    }
  });

  const handleSwitchFavViewMode = (mode: 'cards' | 'tree') => {
    setFavViewMode(mode);
    try {
      localStorage.setItem('bailieluobu_fav_view_mode', mode);
    } catch {
      /* 忽略持久化失败 */
    }
  };

  // 收藏分类树文件夹结构持久化
  const [favFolders, setFavFolders] = useState<BaseTreeFolder[]>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_fav_folders');
      if (saved) return JSON.parse(saved);
    } catch {
      /* 忽略解析错误 */
    }
    return [
      { id: 'fav_folder_ai', name: '🤖 AI 与大模型应用', parentId: null, createdAt: Date.now() - 3000, isExpanded: true },
      { id: 'fav_folder_tools', name: '🛠️ 极客与工程工具', parentId: null, createdAt: Date.now() - 2000, isExpanded: true },
      { id: 'fav_folder_media', name: '🎨 前端与多媒体', parentId: null, createdAt: Date.now() - 1000, isExpanded: true },
    ];
  });

  // 收藏条目归档路径与排序信息: repo.name -> { folderId, order }
  const [favItemMeta, setFavItemMeta] = useState<Record<string, { folderId?: string | null; order?: number }>>(() => {
    try {
      const saved = localStorage.getItem('bailieluobu_fav_item_meta');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const saveFavFolders = (folders: BaseTreeFolder[]) => {
    setFavFolders(folders);
    try {
      localStorage.setItem('bailieluobu_fav_folders', JSON.stringify(folders));
    } catch {
      /* 忽略 */
    }
  };

  const saveFavItemMeta = (meta: Record<string, { folderId?: string | null; order?: number }>) => {
    setFavItemMeta(meta);
    try {
      localStorage.setItem('bailieluobu_fav_item_meta', JSON.stringify(meta));
    } catch {
      /* 忽略 */
    }
  };

  // 分类目录操作回调
  const handleCreateFavFolder = (name: string, parentId?: string | null) => {
    const newFolder: BaseTreeFolder = {
      id: `fav_folder_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: name.trim() || '未命名分类',
      parentId: parentId || null,
      createdAt: Date.now(),
      isExpanded: true,
    };
    saveFavFolders([...favFolders, newFolder]);
  };

  const handleRenameFavFolder = (id: string, newName: string) => {
    saveFavFolders(favFolders.map((f) => (f.id === id ? { ...f, name: newName.trim() || f.name } : f)));
  };

  const handleDeleteFavFolder = (id: string) => {
    saveFavFolders(favFolders.filter((f) => f.id !== id && f.parentId !== id));
    const nextMeta = { ...favItemMeta };
    let changed = false;
    for (const key of Object.keys(nextMeta)) {
      if (nextMeta[key]?.folderId === id) {
        nextMeta[key] = { ...nextMeta[key], folderId: null };
        changed = true;
      }
    }
    if (changed) saveFavItemMeta(nextMeta);
  };

  const handleToggleFavFolderExpand = (id: string) => {
    saveFavFolders(
      favFolders.map((f) => (f.id === id ? { ...f, isExpanded: f.isExpanded === undefined ? false : !f.isExpanded } : f))
    );
  };

  const handleMoveFavItemToFolder = (itemId: string, targetFolderId: string | null) => {
    saveFavItemMeta({
      ...favItemMeta,
      [itemId]: {
        ...favItemMeta[itemId],
        folderId: targetFolderId,
      },
    });
  };

  const handleReorderFavItem = (sourceId: string, targetId: string, position: 'before' | 'after') => {
    const targetFolder = favItemMeta[targetId]?.folderId || null;
    const itemsInSameFolder = favoriteList.filter(
      (r) => (favItemMeta[r.name]?.folderId || null) === targetFolder
    );
    const orderList = itemsInSameFolder.map((r) => r.name);
    const sourceIdx = orderList.indexOf(sourceId);
    if (sourceIdx > -1) orderList.splice(sourceIdx, 1);
    const targetIdx = orderList.indexOf(targetId);
    const insertIdx = position === 'after' ? targetIdx + 1 : targetIdx;
    orderList.splice(Math.max(0, insertIdx), 0, sourceId);

    const nextMeta = { ...favItemMeta };
    orderList.forEach((name, idx) => {
      nextMeta[name] = {
        ...nextMeta[name],
        folderId: targetFolder,
        order: idx,
      };
    });
    saveFavItemMeta(nextMeta);
  };

  const handleReorderFavFolder = (sourceId: string, targetId: string, position: 'before' | 'after') => {
    const source = favFolders.find((f) => f.id === sourceId);
    const target = favFolders.find((f) => f.id === targetId);
    if (!source || !target) return;
    const parentId = target.parentId || null;
    const siblings = favFolders.filter((f) => (f.parentId || null) === parentId && f.id !== sourceId);
    const targetIdx = siblings.findIndex((f) => f.id === targetId);
    const insertIdx = position === 'after' ? targetIdx + 1 : targetIdx;
    siblings.splice(Math.max(0, insertIdx), 0, source);

    const otherFolders = favFolders.filter((f) => (f.parentId || null) !== parentId);
    saveFavFolders([...otherFolders, ...siblings]);
  };

  // 生成树形侧边栏所需的项目列表
  const favTreeItems = useMemo(() => {
    return favoriteList
      .map((repo) => {
        const meta = favItemMeta[repo.name];
        const shortName = repo.name.includes('/') ? repo.name.split('/').pop()! : repo.name;
        const translated = translations[repo.name]?.title;
        const displayTitle = translated ? `${shortName} (${translated})` : shortName;
        return {
          id: repo.name,
          title: displayTitle,
          folderId: meta?.folderId || null,
          order: meta?.order ?? 9999,
          repo,
        };
      })
      .sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
  }, [favoriteList, favItemMeta, translations]);

  const handleCopyReadme = (text: string) => {
    if (!text) return;
    void navigator.clipboard.writeText(text);
    setCopiedReadme(true);
    setTimeout(() => setCopiedReadme(false), 2000);
  };

  // 抓取并加载所选仓库的深度元数据与 README 核心文本
  const fetchSelectedRepoDetail = useCallback(
    async (repoName: string, force = false): Promise<RepoDetailData | null> => {
      if (!repoName) return null;

      // 1. 本地持久化缓存命中：非强制刷新时已有详情或 README 直接秒级返回，绝不重复网络探测
      if (!force && repoDetailsCacheRef.current[repoName]?.readme) {
        return repoDetailsCacheRef.current[repoName];
      }

      const attemptKey = JSON.stringify([token, repoName, 'zh-filename-v2']);
      // Missing README and request failures are settled attempts too. Only a
      // deliberate refresh may retry; updating the cache must not retrigger the effect.
      if (!force && detailAttempts.current.has(attemptKey)) return repoDetailsCacheRef.current[repoName] || null;
      detailAttempts.current.add(attemptKey);

      setLoadingDetail(true);
      setDetailError('');
      try {
        const query = new URLSearchParams({
          repo: repoName,
        });
        if (force) query.append('forceRefresh', 'true');

        const res = await fetch(`/social-app/api/github/repo-detail?${query.toString()}`, {
          headers: { 'x-social-request': '1' },
          signal: AbortSignal.timeout(150000),
        });

        const json = await res.json();
        if (!res.ok || json.status === 'error') {
          throw new Error(json.error || json.message || '获取仓库深度详情失败');
        }

        const data: RepoDetailData = json.data;
        setRepoDetailsCache((prev) => ({
          ...prev,
          [repoName]: data,
        }));
        if (force) {
          setLayaNotice(data.readme ? '已成功快速抓取 README 核心文档' : '已获取仓库技术画像');
          setTimeout(() => setLayaNotice(''), 3500);
        }
        return data;
      } catch (err) {
        setDetailError(err instanceof Error ? err.message : '获取仓库详情失败');
        // 遇到错误也缓存兜底，绝不重复发起循环重试导致频闪
        setRepoDetailsCache((prev) => ({
          ...prev,
          [repoName]: prev[repoName] || { name: repoName },
        }));
        return null;
      } finally {
        setLoadingDetail(false);
      }
    },
    [token]
  );

  // 点击“抓取更多信息”：快速抓取并呈现 README
  const handleFetchMoreInfo = async () => {
    if (!selectedRepo) return;
    await fetchSelectedRepoDetail(selectedRepo.name, true);
  };

  // 当选中的仓库发生变化时自动触发深度详情抓取
  useEffect(() => {
    if (active && selectedRepo?.name) {
      void fetchSelectedRepoDetail(selectedRepo.name);
    }
  }, [active, selectedRepo?.name, fetchSelectedRepoDetail]);

  // 混元大模型深度全文翻译：专职负责对抓取到的 README 内容进行快速汉化精译
  const currentReadmeKey = selectedRepo?.name;
  useEffect(() => {
    setReadmePreview(null);
    setTranslatingReadme(false);
    return () => {
      readmeJob.current?.abort();
      readmeJob.current = null;
    };
  }, [currentReadmeKey]);

  const handleTranslateReadme = async () => {
    if (!selectedRepo || readmeJob.current) return;
    const repoKey = selectedRepo.name;
    setActiveDetailTab('README');
    const controller = new AbortController();
    const { signal } = controller;
    readmeJob.current = controller;
    try {
      const source = repoDetailsCache[repoKey]?.readme || (await fetchSelectedRepoDetail(repoKey, true))?.readme;
      if (signal.aborted) return;
      if (!source) {
        setLayaNotice('尚未获取到该项目的 README 内容，请稍候重试');
        return;
      }
      if (readmeTranslationSources.current[repoKey] === source && readmeTranslations[repoKey]) {
        setShowReadmeTranslation(prev => ({ ...prev, [repoKey]: !prev[repoKey] }));
        return;
      }
      setTranslatingReadme(true);
      const saved = await readGithubCache('translation', 'readme', repoKey).catch(() => null);
      if (signal.aborted) return;
      const cached = saved?.version === 2 && saved.source === source && typeof saved.text === 'string' && saved.text;
      const result = cached || await translateMarkdownDocument(source, progress => {
        if (!signal.aborted) setReadmePreview({ repo: repoKey, source, progress });
      }, repoKey, signal);
      if (signal.aborted || repoDetailsCacheRef.current[repoKey]?.readme !== source) return;
      readmeTranslationSources.current[repoKey] = source;
      setReadmeTranslations(prev => ({ ...prev, [repoKey]: result }));
      setShowReadmeTranslation(prev => ({ ...prev, [repoKey]: true }));
      setReadmePreview(null);
      if (!cached) void writeGithubCache('translation', 'readme', repoKey, { version: 2, source, text: result });
    } catch (error) {
      if (!signal.aborted) {
        const message = error instanceof Error ? error.message : '翻译失败';
        setReadmePreview(prev => prev && { ...prev, error: message });
      }
    } finally {
      if (readmeJob.current === controller) {
        readmeJob.current = null;
        setTranslatingReadme(false);
      }
    }
  };

  const handleCopyClone = (cmd: string) => {
    if (!cmd) return;
    void navigator.clipboard.writeText(cmd);
    setCopiedClone(true);
    setTimeout(() => setCopiedClone(false), 2000);
  };

  // 编程语言与视觉Logo样式映射
  const getRepoLogoStyle = (lang?: string) => {
    const map: Record<string, { bg: string; text: string; label: string }> = {
      Python: { bg: 'bg-gradient-to-br from-[#0131CD] to-[#080F35]', text: 'text-white', label: 'Py' },
      TypeScript: { bg: 'bg-gradient-to-br from-[#0131CD] to-[#0131CD]', text: 'text-white', label: 'TS' },
      JavaScript: { bg: 'bg-gradient-to-br from-[#C9C5FF] to-[#080F35]', text: 'text-[#080F35]', label: 'JS' },
      Rust: { bg: 'bg-gradient-to-br from-[#0131CD] to-[#080F35]', text: 'text-white', label: 'Rs' },
      Go: { bg: 'bg-gradient-to-br from-[#0131CD] to-[#080F35]', text: 'text-white', label: 'Go' },
      'C++': { bg: 'bg-gradient-to-br from-[#080F35] to-[#080F35]', text: 'text-white', label: 'C++' },
      C: { bg: 'bg-gradient-to-br from-[#080F35] to-[#080F35]', text: 'text-white', label: 'C' },
      Java: { bg: 'bg-gradient-to-br from-[#080F35] to-[#080F35]', text: 'text-white', label: 'Ja' },
      Kotlin: { bg: 'bg-gradient-to-br from-[#0131CD] to-[#0131CD]', text: 'text-white', label: 'Kt' },
      Swift: { bg: 'bg-gradient-to-br from-[#080F35] to-[#080F35]', text: 'text-white', label: 'Sw' },
      Ruby: { bg: 'bg-gradient-to-br from-[#080F35] to-[#080F35]', text: 'text-white', label: 'Rb' },
      PHP: { bg: 'bg-gradient-to-br from-[#0131CD] to-[#0131CD]', text: 'text-white', label: 'PHP' },
      HTML: { bg: 'bg-gradient-to-br from-[#080F35] to-[#080F35]', text: 'text-white', label: 'HTML' },
      Vue: { bg: 'bg-gradient-to-br from-[#0131CD] to-[#080F35]', text: 'text-white', label: 'Vue' },
      Dart: { bg: 'bg-gradient-to-br from-[#0131CD] to-[#080F35]', text: 'text-white', label: 'Dart' },
      Shell: { bg: 'bg-gradient-to-br from-[#B9FC01] to-[#080F35]', text: 'text-[#080F35]', label: 'Sh' },
    };
    return map[lang || ''] || { bg: 'bg-[#080F35]', text: 'text-white', label: 'Git' };
  };

  const activeDetail = selectedRepo ? repoDetailsCache[selectedRepo.name] : null;
  const preview = readmePreview && readmePreview.repo === currentReadmeKey &&
    readmePreview.source === activeDetail?.readme ? readmePreview : null;
  const translateProgress = preview?.progress;
  const showCompleteReadme = !!currentReadmeKey && showReadmeTranslation[currentReadmeKey] &&
    readmeTranslationSources.current[currentReadmeKey] === activeDetail?.readme;
  const displayedReadme = preview?.progress.preview ||
    (showCompleteReadme && currentReadmeKey && readmeTranslations[currentReadmeKey]) || activeDetail?.readme || '';


  return (
    <div className="space-y-6">
      {/* 滚动锚点 */}
      <div ref={listTopRef} />

      {/* 1:1 对齐小红书图2标杆规范：GitHub 二级 Tab 切换与授权登录信息工具栏 */}
      <div className="xhs-workspace-toolbar">
        {/* 左侧：二级 Tab 栏 (对齐小红书高级胶囊与数量徽章) */}
        <div className="xhs-workspace-tabs" role="tablist" aria-label="GitHub工作区">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'current'}
            onClick={() => setActiveTab('current')}
            className={`xhs-subnav-btn ${activeTab === 'current' ? 'is-active' : ''}`}
          >
            <Compass size={17} />
            <span>项目快速搜索</span>
            <small>{totalCount}</small>
          </button>
          <button type="button" role="tab" aria-selected={isSearch} onClick={() => setActiveTab('search')} className={`xhs-subnav-btn ${isSearch ? 'is-active' : ''}`}>
            <Search size={17}/><span>GitHub 快速搜索</span>
            {githubSearch.submitted && <small>{githubSearch.result.total}</small>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'favorites'}
            onClick={() => setActiveTab('favorites')}
            className={`xhs-subnav-btn ${activeTab === 'favorites' ? 'is-active' : ''}`}
          >
            <BookmarkCheck size={17} />
            <span>我的收藏页</span>
            <small>{Object.keys(favoriteReposMap).length}</small>
          </button>
          <button type="button" role="tab" aria-selected={isPass} onClick={() => {setActiveTab('dismissed'); setFavoriteSearchInput(''); setFavoriteSearchQuery('');}} className={`xhs-subnav-btn ${isPass ? 'is-active' : ''}`}>不感兴趣<small>{Object.keys(dismissedRepos).length}</small></button>
        </div>

        {/* 右侧：授权状态与图2同款胶囊操作按钮 */}
        <div className="xhs-workspace-auth">
          <div className="xhs-auth-divider" aria-hidden="true" />
          <span role="status" className="xhs-auth-label">
            授权状态：
            <strong
              className={`auth-status-tag ${
                state.status === 'logged-in'
                  ? 'is-logged-in'
                  : state.status === 'checking'
                  ? 'is-checking'
                  : state.status === 'unknown'
                  ? 'is-unknown'
                  : 'is-not-logged-in'
              }`}
            >
              {state.status === 'logged-in' ? ((state as any).user ? `已登录 (${(state as any).user})` : '已登录') : state.status === 'checking' ? '正在检测…' : state.status === 'unknown' ? '暂无法确认' : '未登录'}
            </strong>
          </span>

          {/* 授权登录胶囊按钮 */}
          <button
            type="button"
            disabled={busy}
            onClick={() => openBrowser()}
            title="打开已保存登录状态的独立 GitHub 浏览器"
            className="xhs-auth-login-pill"
          >
            <span>{busy ? '正在打开…' : '授权登录'}</span>
            <ArrowUpRight size={14} className="shrink-0" />
          </button>

          {/* 重新检测胶囊按钮 */}
          <button
            type="button"
            onClick={refreshBrowserState}
            title="重新检测独立浏览器状态"
            className="xhs-auth-refresh-pill"
          >
            <RefreshCw size={13} className="shrink-0 text-[#080F35]/58" />
            <span>重新检测</span>
          </button>

          {/* 配置 Token 胶囊按钮 */}
          <button
            type="button"
            onClick={() => setShowTokenInput(!showTokenInput)}
            className={`xhs-auth-refresh-pill ${showTokenInput ? 'border-[#C9C5FF] bg-[#E8EFFF] text-[#0131CD]' : ''}`}
            title="配置 GitHub Token"
          >
            <Key size={13} className="shrink-0 text-[#080F35]/58" />
            <span>{token ? 'Token 已配置' : '配置 Token'}</span>
          </button>
        </div>
      </div>

      <GithubCacheSettings active={active}/>
      {isSearch && <GithubSearchPanel search={githubSearch}/>}

      {/* Token 输入折叠卡 (若点击配置Token时展示) */}
      {showTokenInput && (
        <div className="rounded-2xl border border-[#C9C5FF]/90 bg-white p-4 shadow-xs">
          <div className="p-3.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-xs space-y-2 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#080F35]/72">GitHub Personal Access Token (可选)：</span>
              <span className="text-[11px] text-[#080F35]/45">仅保存在当前浏览器本地，可提升 Search API 速率至 30次/分并支持深度翻页</span>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxx"
                value={token}
                onChange={(e) => handleSaveToken(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-xl border border-[#C9C5FF] bg-white text-xs font-mono focus:border-[#0131CD] focus:ring-2 focus:ring-[#0131CD]/15 focus:outline-none"
              />
              {token && (
                <button
                  type="button"
                  onClick={() => handleSaveToken('')}
                  className="px-2.5 py-1 text-xs text-[#080F35]/58 hover:text-[#080F35] cursor-pointer font-medium"
                >
                  清除
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* GitHub 自定义并列搜索模式控制栏：仅在「项目快速搜索」模式下展示 */}
      {activeTab === 'current' && (
        <div className="rounded-2xl border border-[#C9C5FF]/90 bg-white p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* 左侧：按设置顺序并列展示所有自定义搜索模式组合 */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#080F35]/72 flex items-center gap-1.5 mr-1">
                <Compass size={15} className="text-[#0131CD]" /> 搜索模式：
              </span>
              {searchPresets.map((preset) => {
                const isSelected = activePreset.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setActivePresetId(preset.id);
                      setDiscoverPeriod(`${preset.velocityDays}d`);
                      setMomentumDays(preset.velocityDays);
                      setRankingSort(preset.sortBy);
                      setPerPage(preset.pageSize || 100);
                      setMinStars(preset.minStars ?? 20);
                      setSelectedAgeInterval('all');
                      setSnapshotId(null);
                      setPage(1);
                      setActiveTab('current');
                      void fetchRankings(false, 1, `${preset.velocityDays}d`, preset.velocityDays, false, preset);
                    }}
                    title={`搜索 ${publicationLabel(preset)} · ${preset.velocityDays}日平均涨星`}
                    className={`px-3.5 py-1.5 text-xs lg:text-sm rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#0131CD] text-white font-bold shadow-xs'
                        : 'bg-white text-[#080F35]/72 border border-[#C9C5FF] hover:bg-[#E8EFFF] hover:text-[#0131CD] font-medium'
                    }`}
                  >
                    <span>{preset.name}</span>
                    <span
                      className={`text-[10.5px] font-mono px-1.5 py-0.5 rounded-md font-semibold ${
                        isSelected ? 'bg-[#B9FC01] text-[#080F35]' : 'bg-[#E8EFFF] text-[#080F35]/72'
                      }`}
                    >
                      {preset.publishedWithinDays === 1 ? (preset.calendarDay ? '自然日' : '24h') : preset.publishedWithinDays > 0 ? `${preset.publishedWithinDays}d内` : '全期'}/{preset.velocityDays}d均
                    </span>
                  </button>
                );
              })}

              {/* 打开自定义搜索模式设置弹窗 */}
              <button
                type="button"
                onClick={() => {
                  setPresetForm({ ...activePreset });
                  setShowPresetSettings(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-xl border border-dashed border-[#C9C5FF] bg-[#E8EFFF]/70 hover:bg-[#E8EFFF] text-[#0131CD] font-semibold cursor-pointer transition-colors"
                title="在设置中新增、编辑或调整搜索模式组合顺序"
              >
                <SlidersHorizontal size={13} />
                <span>模式设置</span>
              </button>
            </div>

            {/* 右侧：导出 + 上次抓取 + 立即搜索涨星榜 */}
            <div className="ml-auto flex flex-wrap items-center gap-2.5">
              <a
                href={`/api/github/rankings/export?format=csv&period=${activePreset.velocityDays}d&sort=${activePreset.sortBy}${
                  activePreset.publishedWithinDays > 0 ? `&published_within_days=${activePreset.publishedWithinDays}&calendar_day=${activePreset.calendarDay === true}&min_stars=${activePreset.minStars}` : ''
                }${snapshotId ? `&snapshot_id=${encodeURIComponent(snapshotId)}` : ''}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-xs font-medium text-[#080F35]/72"
                title="导出当前模式排行榜为 CSV"
              >
                导出 CSV
              </a>
              <a
                href={`/api/github/rankings/export?format=json&period=${activePreset.velocityDays}d&sort=${activePreset.sortBy}${
                  activePreset.publishedWithinDays > 0 ? `&published_within_days=${activePreset.publishedWithinDays}&calendar_day=${activePreset.calendarDay === true}&min_stars=${activePreset.minStars}` : ''
                }${snapshotId ? `&snapshot_id=${encodeURIComponent(snapshotId)}` : ''}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-xs font-medium text-[#080F35]/72"
                title="导出当前模式排行榜为 JSON"
              >
                导出 JSON
              </a>
              {lastFetchTime && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-xs text-[#080F35]/58 shadow-2xs font-mono">
                  <Clock size={13} className="text-[#080F35]/45 shrink-0" />
                  <span className="text-[#080F35]/45 font-sans">上次抓取:</span>
                  <strong className="text-[#080F35]/72 font-semibold">{lastFetchTime}</strong>
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setActiveTab('current');
                  setPage(1);
                  void fetchRankings(true, 1, `${activePreset.velocityDays}d`, activePreset.velocityDays, false, activePreset);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0131CD] hover:bg-[#080F35] text-white text-sm font-bold shadow-xs hover:shadow-sm transition-all cursor-pointer disabled:bg-[#0131CD] disabled:opacity-90 disabled:cursor-wait"
                title="根据当前搜索模式参数抓取并重新排列"
              >
                <RefreshCw size={14} className={`${loading ? 'animate-spin' : ''} text-[#B9FC01]`} />
                <span>{loading ? '正在按模式抓取…' : '立即搜索涨星榜'}</span>
              </button>
            </div>
          </div>

          {/* 当前选中模式参数摘要栏 */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E8EFFF] text-xs text-[#080F35]/58">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#080F35]/72">当前策略「{activePreset.name}」：</span>
              <span className="px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#080F35]/72">
                {publicationLabel(activePreset)}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]/70">
                统计 {activePreset.velocityDays} 日平均涨星
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]/70">
                {activePreset.sortBy === 'avg_daily_stars'
                  ? '按日均涨星降序'
                  : activePreset.sortBy === 'stars_gained'
                  ? '按周期总涨星降序'
                  : '按涨星加速度降序'}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#080F35]/58">
                {coverageNote && <strong className="text-amber-700">{coverageNote} · </strong>}最低 {activePreset.minStars} Star · 每页 {activePreset.pageSize} 条
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPresetForm({ ...activePreset });
                setShowPresetSettings(true);
              }}
              className="text-[#0131CD] hover:text-[#0131CD] font-medium cursor-pointer"
            >
              编辑当前组合参数 →
            </button>
          </div>
        </div>
      )}

      {/* 榜单数据内容区 */}
      <div className="space-y-4">
        {/* 错误警报 */}
        {!isSearch && fetchError && (
          <div className="p-4 rounded-xl bg-[#E8EFFF] border border-[#080F35] text-xs text-[#080F35] flex items-center justify-between">
            <span>{fetchError}</span>
            <button
              type="button"
              onClick={() => void fetchRankings(true, page)}
              className="font-medium underline hover:text-[#080F35] cursor-pointer"
            >
              重试
            </button>
          </div>
        )}

        {/* 加载中状态 (玄门天青微光水墨态) */}
        {!isSearch && loading && (
          <div className="p-4 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF]/80 flex items-center gap-3 text-xs text-[#0131CD] animate-pulse">
            <RefreshCw size={16} className="animate-spin text-[#0131CD] shrink-0" />
            <div>
              <p className="font-semibold">正在驱动双引擎深度探测、去重融合并准备呈现列表与中枢画像…</p>
              <p className="text-[11px] text-[#0131CD]/80 mt-0.5">全域发现流 + 赛道爆发动量流并发检索，支持左侧极速切换与右侧深度抓取研判。</p>
            </div>
          </div>
        )}

        {/* 收藏页专属空状态 */}
        {isFav && favoriteList.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#C9C5FF] bg-[#E8EFFF] p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#C9C5FF] text-[#080F35] flex items-center justify-center mx-auto border border-[#C9C5FF]">
              <BookmarkCheck size={24} />
            </div>
            <h3 className="text-sm font-bold text-[#080F35]">暂无收藏项目</h3>
            <p className="text-xs text-[#080F35]/58 max-w-sm mx-auto">
              在「项目快速搜索」浏览时，点击卡片上的【收藏】按钮，即可归集至此并撰写专属的本地研报记录与评测笔记。
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('current')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
            >
              <Compass size={13} />
              <span>前往项目快速搜索</span>
            </button>
          </div>
        )}

        {/* 快速搜索当前时间窗口无结果时的优雅空状态 */}
        {activeTab === 'current' && currentList.length === 0 && !loading && (
          <div className="rounded-2xl border border-dashed border-[#C9C5FF] bg-[#E8EFFF] p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center mx-auto border border-[#C9C5FF]">
              <Compass size={24} />
            </div>
            <h3 className="text-sm font-bold text-[#080F35]">
              当前模式「{activePreset.name}」暂无缓存数据
            </h3>
            <p className="text-xs text-[#080F35]/58 max-w-sm mx-auto">
              将按参数（{publicationLabel(activePreset)} · {activePreset.velocityDays}日平均涨星）立即抓取并排序。
            </p>
            <button
              type="button"
              onClick={() => void fetchRankings(true, 1, `${activePreset.velocityDays}d`, activePreset.velocityDays, false, activePreset)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
            >
              <RefreshCw size={13} className="text-[#C9C5FF]" />
              <span>立即按当前模式抓取</span>
            </button>
          </div>
        )}

        {/* 左右分栏核心区域：左侧单列滚动列表 + 右侧 Laya 代理直达与抓取信息/混元翻译中枢 (高度对齐，1:1 对齐小红书工作台左右双翼，左右外部高度同步增加) */}
        {(isPass || isSearch || (isFav && favoriteList.length > 0) || currentList.length > 0) && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch min-h-[880px] xl:h-[calc(100vh-190px)] max-h-[1200px]">
            {/* 左侧：完整一体化单列滚动大卡片 (占 5 列，等高拉伸，内部包含指标Header、项目流与底部翻页Footer) */}
            <div className="xl:col-span-5 flex flex-col rounded-2xl border border-[#C9C5FF]/90 bg-white shadow-xs overflow-hidden h-full">
              {/* 1. 列表头部指标栏 (常驻顶部，玄门水墨规范) */}
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E8EFFF] bg-white shrink-0 text-sm text-[#080F35]/58">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#080F35] flex items-center gap-1.5">
                    <TrendingUp size={15} className="text-[#0131CD]" />
                    <span>{isPass ? '不感兴趣项目' : isFav ? '已收藏项目队列' : isSearch ? '搜索结果' : '热点项目'}</span>
                    <span className="text-xs font-normal text-[#080F35]/45 font-mono">
                      ({currentList.length} 个项目{activeTab === 'current' && selectedAgeInterval !== 'all' ? ` · 已过滤: ${AGE_INTERVALS.find(i => i.key === selectedAgeInterval)?.label}` : ''})
                    </span>
                  </span>
                </div>
                {isSearch ? (
                  <label className="flex items-center gap-1.5 text-xs shrink-0">
                    <span className="sr-only">搜索结果排序</span>
                    <select aria-label="搜索结果排序" value={githubSearch.sort} onChange={e => githubSearch.changeSort(e.target.value as GithubSearchSort)} className="rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] px-2 py-1.5 text-xs text-[#080F35]/72">
                      <option value="relevance">相关性</option><option value="stars">总星数（从高到低）</option>
                    </select>
                  </label>
                ) : isFav ? (
                  <div className="flex items-center bg-[#E8EFFF] p-0.5 rounded-lg border border-[#C9C5FF]/80">
                    <button
                      type="button"
                      onClick={() => handleSwitchFavViewMode('cards')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                        favViewMode === 'cards'
                          ? 'bg-white text-[#080F35] shadow-xs font-semibold'
                          : 'text-[#080F35]/58 hover:text-[#080F35]'
                      }`}
                    >
                      卡片模式
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchFavViewMode('tree')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                        favViewMode === 'tree'
                          ? 'bg-white text-[#0131CD] shadow-xs font-semibold'
                          : 'text-[#080F35]/58 hover:text-[#080F35]'
                      }`}
                    >
                      手记分类树
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-[#080F35]/45">点击卡片切换右侧研判</span>
                )}
              </div>

              {(isPass || (isFav && favViewMode === 'cards')) && <form role="search" aria-label={isPass ? "搜索不感兴趣项目" : "搜索收藏项目"} onSubmit={event => {event.preventDefault(); setFavoriteSearchQuery(favoriteSearchInput.trim());}} className="shrink-0 border-b border-[#E8EFFF] px-4 py-3 space-y-2">
                <div className="flex items-center gap-2">
                  <input type="search" aria-label="收藏搜索关键词" placeholder="搜索标题、简介、标签、研报记录" value={favoriteSearchInput} onChange={event => {setFavoriteSearchInput(event.target.value); if (!event.target.value) setFavoriteSearchQuery('');}} className="min-w-0 flex-1 rounded-lg border border-[#C9C5FF] px-3 py-2 text-sm outline-none focus:border-[#0131CD] focus:ring-2 focus:ring-[#C9C5FF]"/>
                  <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-[#080F35] px-3 py-2 text-sm text-white focus-visible:outline-[#0131CD]"><Search size={14}/>搜索</button>
                  {favoriteSearchInput && <button type="button" onClick={() => {setFavoriteSearchInput(''); setFavoriteSearchQuery('');}} className="text-xs text-[#080F35]/58 hover:text-[#0131CD]">清空</button>}
                </div>
                {favoriteSearchQuery && <p role="status" className="text-xs text-[#080F35]/58">找到 {searchedFavorites.length} / {isPass ? Object.keys(dismissedRepos).length : favoriteList.length} 个{isPass ? "不感兴趣" : "收藏"}项目</p>}
              </form>}
              {/* 2. 内容呈现：若为收藏页且切到手记分类树，呈现 UniversalTreeSidebar；否则呈现精简卡片滚动流 */}
              {isFav && favViewMode === 'tree' ? (
                <div className="flex-1 min-h-0 overflow-hidden bg-white">
                  <UniversalTreeSidebar
                    items={favTreeItems}
                    folders={favFolders}
                    activeItemId={selectedRepo?.name}
                    onSelectItem={(id) => {
                      const repoName = typeof id === 'string' ? id : (id as any)?.id;
                      if (repoName) {
                        setSelectedRepoName(repoName);
                        const r = favoriteList.find((item) => item.name === repoName);
                        if (r) void handleCardQuickTranslate(r, true);
                      }
                    }}
                    onCreateFolder={handleCreateFavFolder}
                    onRenameFolder={handleRenameFavFolder}
                    onDeleteFolder={handleDeleteFavFolder}
                    onToggleFolderExpand={handleToggleFavFolderExpand}
                    onMoveItemToFolder={handleMoveFavItemToFolder}
                    onReorderItem={handleReorderFavItem}
                    onReorderFolder={handleReorderFavFolder}
                    onDeleteItem={(id) => {
                      const target = favoriteList.find((r) => r.name === id);
                      if (target) void toggleCaptureRepo(target);
                    }}
                    itemNoun="个项目"
                    searchPlaceholder="搜索收藏项目、标签或说明..."
                    createBtnText="新建手记分类"
                    onCreateNewItem={() => handleCreateFavFolder('新分类')}
                    renderItemIcon={() => <Github size={13} className="text-[#080F35]/58 shrink-0" />}
                    renderItemBadge={(item) => (
                      <span className="text-[10px] text-[#080F35] bg-[#C9C5FF] px-1.5 py-0.5 rounded font-mono font-medium border border-[#C9C5FF]/60 shrink-0">
                        ★ {formatStars(item.repo.stars ?? (item.repo as any).stargazers_count)}
                      </span>
                    )}
                    renderItemSubtext={(item) => (
                      <span className="text-[11px] text-[#080F35]/45 truncate block">
                        {showTranslation[item.id] && translations[item.id]?.description
                          ? translations[item.id]?.description
                          : item.repo.description || '暂无详细描述'}
                      </span>
                    )}
                  />
                </div>
              ) : (
                /* 单列卡片滚动流 (精简紧凑版) */
                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5 scrollbar-thin scrollbar-thumb-slate-200 hover:scrollbar-thumb-slate-300">
                  {isSearch && currentList.length === 0 && <div role="status" className="px-5 py-16 text-center text-sm text-[#080F35]/58 space-y-2">
                    {githubSearch.loading ? <><RefreshCw size={24} className="mx-auto animate-spin text-[#0131CD]"/><p>正在搜索 GitHub 仓库…</p></> : <><Search size={28} className="mx-auto text-[#080F35]/45"/><p>{githubSearch.error ? '搜索未完成，请在上方重试' : githubSearch.submitted ? '没有找到匹配的仓库' : '输入关键词，开始搜索 GitHub'}</p><p className="text-xs text-[#080F35]/45">{githubSearch.submitted ? '可调整关键词或放宽搜索参数' : '搜索结果显示在左侧，点击查看右侧详情与 README'}</p></>}
                  </div>}
                  {(isFav || isPass) && currentList.length === 0 && <div role="status" className="px-5 py-16 text-center text-sm text-[#080F35]/58">{isPass ? '暂无匹配的不感兴趣项目，可在卡片上标记或清空搜索。' : '没有找到匹配的收藏项目，请更换关键词或清空搜索。'}</div>}
                  {currentList.map((repo, idx) => {
                    const globalRank = (isFav || isPass) ? idx + 1 : isSearch ? (githubSearch.result.page - 1) * githubSearch.result.perPage + idx + 1 : (page - 1) * perPage + idx + 1;
                    const isCaptured = capturedRepos.has(repo.name);
                    const isSelected = selectedRepo?.name === repo.name;
                    const cleanRepo = sanitizeRepoItem(repo);
                    const coverUrl = getRepoCoverImage(cleanRepo.name, repoDetailsCache[cleanRepo.name]?.readme);
                    const ownerName = cleanRepo.name.includes('/') ? cleanRepo.name.split('/')[0] : '';
                    const rawShortName = cleanRepo.name.includes('/') ? cleanRepo.name.split('/').pop()! : cleanRepo.name;
                    const displayShortName = rawShortName.replace(/[-_.]+$/, '');

                    return (
                      <div
                        key={repo.name}
                        onClick={() => {
                          setSelectedRepoName(repo.name);
                          void handleCardQuickTranslate(repo, true);
                        }}
                        className={`relative rounded-2xl p-3.5 transition-all duration-200 cursor-pointer flex flex-col justify-between group overflow-hidden bg-gradient-to-br from-white via-[#FFFFFF] to-[#E8EFFF] ${
                          isSelected
                            ? 'border border-[#0131CD] shadow-[0_8px_28px_rgba(1, 49, 205,0.14)] ring-2 ring-[#0131CD]/25'
                            : 'border border-[#C9C5FF]/75 hover:border-[#C9C5FF] shadow-[0_4px_20px_-2px_rgba(1, 49, 205, 0.07),0_1px_3px_rgba(1, 49, 205,0.03)] hover:shadow-[0_8px_25px_rgba(1, 49, 205,0.12)]'
                        }`}
                      >
                        {/* 浅色精致科技：顶部左侧冰蓝能量刻度线 */}
                        <div
                          className={`absolute top-0 left-6 h-[2.5px] rounded-full transition-all duration-300 ${
                            isSelected
                              ? 'w-36 bg-gradient-to-r from-[#0131CD] via-[#C9C5FF] to-transparent shadow-[0_0_8px_#C9C5FF]'
                              : 'w-24 bg-gradient-to-r from-[#C9C5FF]/80 to-transparent group-hover:w-32'
                          }`}
                        />

                        {/* 右上角浅色科技微标尺装饰 */}
                        <div className="absolute top-2.5 right-2.5 pointer-events-none opacity-40 group-hover:opacity-85 transition-opacity flex items-center gap-1.5">
                          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                            <path d="M12 2h4v4" stroke="#C9C5FF" strokeWidth="1" />
                            <circle cx="5" cy="5" r="1.5" fill="#C9C5FF" />
                          </svg>
                        </div>

                        <div>
                          {/* 顶部行：序号徽章/麦穗奖牌 + 标题/统计指标 + 跟踪操作胶囊 */}
                          <div className="flex items-start justify-between gap-2.5">
                            {/* 左侧：精简序号徽章/奖牌与标题 */}
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              {isFav ? (
                                <span className="shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100 text-[#080F35]/72 font-bold text-sm flex items-center justify-center font-mono border border-[#C9C5FF]/90 shadow-2xs select-none">
                                  {globalRank}
                                </span>
                              ) : (
                                <RankLaurelMedal rank={globalRank} />
                              )}

                              <div className="min-w-0 flex-1 pt-0.5">
                                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                  {ownerName && (
                                    <span className="text-[11.5px] text-[#080F35]/45 font-mono tracking-tight truncate max-w-[120px]" title={ownerName}>
                                      {ownerName} /
                                    </span>
                                  )}
                                  <span
                                    className={`text-[14.5px] font-bold tracking-tight truncate leading-snug transition-colors ${
                                      isSelected ? 'text-[#080F35] font-extrabold' : 'text-[#080F35] group-hover:text-[#0131CD]'
                                    }`}
                                    title={repo.name}
                                  >
                                    {displayShortName}
                                  </span>

                                  {showTranslation[repo.name] && translations[repo.name]?.title && (
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0131CD] bg-[#E8EFFF] px-2 py-0.5 rounded-lg border border-[#E8EFFF] shadow-2xs truncate max-w-[150px]">
                                      <span className="w-1.5 h-1.5 rounded-full bg-[#C9C5FF] shrink-0 animate-pulse" />
                                      <span>{translations[repo.name]?.title}</span>
                                    </span>
                                  )}
                                </div>

                                {/* 紧凑指标 */}
                                <div className="flex items-center gap-2 text-[11px] text-[#080F35]/58 mt-1.5 flex-wrap">
                                  {repo.source_tool !== 'octokit' && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#080F35] bg-[#C9C5FF]/80 px-2 py-0.5 rounded-md border border-[#C9C5FF]/60 shadow-2xs">
                                      <Flame size={12} className="text-[#080F35] fill-[#0131CD]" />
                                      {repo.is_estimated ? "估算 " : ""}+{formatStars(repo.star_velocity_per_day ?? (repo as any).momentum)}/天
                                    </span>
                                  )}
                                  {repo.acceleration !== undefined && repo.acceleration > 1.05 && (
                                    <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[#080F35] bg-[#E8EFFF] px-1.5 py-0.5 rounded-md border border-[#080F35]/80 shadow-2xs" title="7日均涨星 ÷ 30日均涨星">
                                      <TrendingUp size={10} className="text-[#080F35]" />
                                      {repo.acceleration}x 加速
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#080F35]/58 bg-[#E8EFFF]/80 px-2 py-0.5 rounded-md border border-[#C9C5FF]/80 shadow-2xs">
                                    <Star size={11} className="text-[#080F35] fill-[#C9C5FF]" />
                                    {formatStars(repo.stars ?? (repo as any).stargazers_count)}
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-[#080F35] bg-[#E8EFFF] px-2 py-0.5 rounded-md border border-[#B9FC01] shadow-2xs">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#B9FC01] shrink-0" />
                                    <Calendar size={10} className="text-[#080F35] shrink-0" />
                                    <span title={repo.created_at ? `真实创建时间: ${new Date(repo.created_at).toLocaleDateString('zh-CN')}` : undefined}>
                                      {formatRepoAge(repo.days_active, repo.created_at)}
                                    </span>
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                              <button
                                type="button"
                                aria-pressed={isDismissed(repo.name)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleDismissed(repo);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all shadow-2xs ${
                                  isDismissed(repo.name)
                                    ? 'bg-[#E8EFFF] text-[#080F35] border-[#080F35]'
                                    : 'bg-white hover:bg-[#E8EFFF]/80 border-[#E8EFFF] hover:border-[#080F35] text-[#080F35]/58 hover:text-[#080F35]'
                                }`}
                              >
                                {isDismissed(repo.name) ? '取消不感兴趣' : '不感兴趣'}
                              </button>
                              {/* 收藏按钮 */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void toggleCaptureRepo(repo);
                                }}
                                className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer shadow-2xs ${
                                  isCaptured
                                    ? 'bg-[#C9C5FF]/90 text-[#080F35] border border-[#C9C5FF] shadow-[0_0_8px_rgba(8, 15, 53, 0.12)]'
                                    : 'bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35]/58 hover:text-[#0131CD] border border-[#E8EFFF] hover:border-[#C9C5FF]'
                                }`}
                              >
                                <BookmarkPlus size={12} className={isCaptured ? 'fill-[#0131CD] text-[#080F35]' : ''} />
                                <span>{isCaptured ? '已收藏' : '收藏'}</span>
                              </button>
                            </div>
                          </div>

                          {/* 描述与封面图（按照 06-image.svg 规范打磨） */}
                          <div className="flex items-start gap-3 mt-2.5">
                            <div className="flex-1 min-w-0 pt-0.5">
                              <p className="text-xs text-[#080F35]/58 leading-relaxed line-clamp-2 font-normal">
                                {(() => {
                                  const rawDesc = showTranslation[repo.name] && translations[repo.name]?.description
                                    ? translations[repo.name]?.description
                                    : cleanRepo.description || repo.description || '暂无详细描述';
                                  return rawDesc.replace(/\s*[(（]\s*开源技术储备[^)）]*[)）]/gi, '').trim();
                                })()}
                              </p>
                            </div>

                            <div className="relative shrink-0 w-16 h-16 rounded-2xl p-[3px] bg-gradient-to-br from-[#E8EFFF] to-[#E8EFFF] border border-[#C9C5FF] shadow-2xs flex items-center justify-center group/img">
                              <div className="w-full h-full rounded-[12px] overflow-hidden bg-[#080F35] flex items-center justify-center relative border border-white/70">
                                <img
                                  src={coverUrl || '/github-cover.svg'}
                                  alt={repo.name}
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  onError={(e) => {
                                    const target = e.currentTarget;
                                    if (!target.src.endsWith('/github-cover.svg')) {
                                      target.src = '/github-cover.svg';
                                    }
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 浅色科技分隔线 (07-divider.svg) */}
                        <div className="my-2.5 h-[1px] w-full bg-gradient-to-r from-[#E8EFFF] via-[#C9C5FF]/40 to-transparent" />

                        {/* 底部小区域：`#` 话题胶囊列表 + 翻译按钮 (08-tags.svg) */}
                        <div className="flex items-center gap-1.5 overflow-hidden flex-wrap text-xs">
                          {repo.topics && repo.topics.length > 0 ? (
                            repo.topics.slice(0, 3).map((topic) => (
                              <span
                                key={topic}
                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#080F35]/58 text-[10px] font-medium border border-[#E8EFFF] hover:bg-[#E8EFFF] hover:text-[#0131CD] hover:border-[#C9C5FF] transition-colors truncate max-w-[110px]"
                              >
                                #{topic}
                              </span>
                            ))
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#080F35]/58 text-[10px] font-medium border border-[#E8EFFF]">
                              #open-source
                            </span>
                          )}

                          {translationErrors[repo.name] && (
                            <p role="alert" className="text-xs text-[#080F35] break-words">
                              {translationErrors[repo.name]}
                            </p>
                          )}
                          {translationWarnings[repo.name] && (
                            <p role="status" className="text-xs text-[#080F35] break-words">
                              {translationWarnings[repo.name]}
                            </p>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleCardQuickTranslate(repo, false);
                            }}
                            disabled={translatingMap[repo.name]}
                            className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#080F35]/58 hover:text-[#0131CD] hover:bg-[#E8EFFF] border border-[#C9C5FF]/70 hover:border-[#C9C5FF] text-[11px] font-medium transition-all cursor-pointer"
                            title="翻译标题与简介（本地模型优先，云端免费模型兜底）"
                          >
                            <Languages size={11} className={translatingMap[repo.name] ? 'animate-spin text-[#0131CD]' : ''} />
                            <span>{translatingMap[repo.name] ? '翻译中…' : showTranslation[repo.name] ? '原文' : '翻译'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}


              {/* 3. 翻页器 Footer (100% 满宽贴合左侧大卡片底部，完美与上方卡片同宽) */}
              {isSearch && !githubSearch.loading && githubSearch.result.totalPages > 0 && <div className="shrink-0 border-t border-[#E8EFFF] bg-[#E8EFFF]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#080F35]/58">
                <span>第 {githubSearch.result.page} / {githubSearch.result.totalPages} 页</span>
                <div className="flex gap-2">
                  <button type="button" disabled={githubSearch.result.page <= 1} onClick={() => githubSearch.changePage(githubSearch.result.page - 1)} className="rounded-lg border border-[#C9C5FF] px-3 py-1.5 disabled:opacity-40">上一页</button>
                  <button type="button" disabled={githubSearch.result.page >= githubSearch.result.totalPages} onClick={() => githubSearch.changePage(githubSearch.result.page + 1)} className="rounded-lg bg-[#080F35] px-3 py-1.5 text-white disabled:opacity-40">下一页</button>
                </div>
              </div>}
              {/* 3. 翻页器与深潜探测 Footer (常驻左侧卡片底部，支持批次切换与追加加载更多) */}
              {!loading && activeTab === 'current' && (
                <div className="shrink-0 border-t border-[#E8EFFF] bg-[#E8EFFF]/80 backdrop-blur-xs px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#080F35]/58 w-full">
                  <div className="flex items-center gap-1.5 font-mono">
                    <span className="font-semibold text-[#0131CD] bg-[#E8EFFF] px-2 py-0.5 rounded-md border border-[#C9C5FF]">
                      第 {page} 批
                    </span>
                    <span className="text-[#080F35]/45">/ 共 {Math.max(totalPages, page + (hasNext ? 1 : 0))} 批</span>
                    <span className="text-[#080F35]/45 font-sans ml-1 text-[11px] hidden sm:inline">
                      (已载入 {currentList.length} 个)
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => handlePageChange(1)}
                      className="p-1 rounded-md border border-[#C9C5FF] text-[#080F35]/58 hover:bg-[#E8EFFF] disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                      title="返回第 1 批"
                    >
                      <ChevronsLeft size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => handlePageChange(page - 1)}
                      className="px-2 py-1 rounded-md border border-[#C9C5FF] text-[11px] font-medium text-[#080F35]/72 hover:bg-[#E8EFFF] disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                    >
                      <ChevronLeft size={12} className="inline mr-0.5" /> 上一批
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePageChange(page + 1, false)}
                      className="px-2.5 py-1 rounded-md bg-[#080F35] text-[11px] font-semibold text-white hover:bg-[#080F35] cursor-pointer transition-colors shadow-2xs flex items-center gap-1"
                      title="深潜向更深海域探测下一批项目"
                    >
                      <span>下一批深潜</span>
                      <ChevronRight size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePageChange(page + 1, true)}
                      className="px-2.5 py-1 rounded-md bg-[#E8EFFF] text-[11px] font-semibold text-[#0131CD] border border-[#C9C5FF] hover:bg-[#E8EFFF] cursor-pointer transition-colors flex items-center gap-1"
                      title="保持当前列表并在底部追加下一批项目"
                    >
                      <span>追加加载更多</span>
                      <TrendingUp size={11} className="text-[#0131CD]" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 右侧：完整一体化 Laya 代理与深度抓取中枢 (占 7 列，高度与左侧卡片 100% 相同) */}
            <div className="xl:col-span-7 flex flex-col rounded-2xl border border-[#C9C5FF]/90 bg-white shadow-xs overflow-hidden h-full">
              {selectedRepo ? (
                <div className="flex flex-col h-full">
                  {detailError && <p role="alert" className="m-4 rounded-lg bg-[#E8EFFF] p-3 text-sm text-[#080F35]">{detailError}，可点击“抓取更多信息”重试。</p>}

                  {/* 1. 顶部身份中枢与操作栏 (玄门水墨规范) */}
                  <div className="p-4 lg:p-5 border-b border-[#E8EFFF] bg-white shrink-0">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 flex-1 min-w-0">
                        {/* 统一显示官方 GitHub Logo */}
                        <div className="w-12 h-12 rounded-2xl bg-[#080F35] border border-[#080F35] flex items-center justify-center select-none shadow-sm shadow-slate-950/20 shrink-0 overflow-hidden">
                          <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" className="text-white" aria-label="GitHub">
                            <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                          </svg>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <a
                              href={selectedRepo.url ? selectedRepo.url.replace(/-(\d+)$/, '') : ''}
                              target="_blank"
                              rel="noreferrer"
                              className="text-lg lg:text-xl font-black text-[#080F35] hover:text-[#0131CD] tracking-tight truncate inline-flex items-center gap-1.5 group transition-colors cursor-pointer"
                              title={`在外部浏览器中打开 GitHub 仓库: ${selectedRepo.name ? selectedRepo.name.replace(/-(\d+)$/, '') : ''}`}
                            >
                              <span className="truncate group-hover:underline">{selectedShortName}</span>
                              <ExternalLink size={15} className="text-[#080F35]/45 group-hover:text-[#0131CD] shrink-0 transition-colors" />
                            </a>
                            {showTranslation[selectedRepo.name] && translations[selectedRepo.name]?.title && (
                              <span
                                className="text-xs lg:text-sm font-semibold text-[#0131CD] bg-[#E8EFFF] border border-[#C9C5FF] px-2.5 py-0.5 rounded-lg truncate max-w-[260px] select-none"
                                title={`中文翻译：${translations[selectedRepo.name].title}`}
                              >
                                {translations[selectedRepo.name].title}
                              </span>
                            )}
                            {selectedRepo.language && (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E8EFFF] text-[#080F35]/72 border border-[#C9C5FF]">
                                {selectedRepo.language}
                              </span>
                            )}
                            {activeDetail?.license && (
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25 flex items-center gap-1">
                                <Scale size={11} />
                                {activeDetail.license}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#080F35]/45 mt-1 truncate font-mono">
                            {selectedRepo.url ? selectedRepo.url.replace(/-(\d+)$/, '') : ''}
                          </p>
                        </div>
                      </div>

                      {/* 核心操作按钮组 */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {/* 复制 Git Clone 命令 */}
                        <button
                          type="button"
                          onClick={() => handleCopyClone(`git clone ${activeDetail?.clone_url || selectedRepo.url + '.git'}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#C9C5FF] text-sm font-semibold text-[#080F35]/72 bg-white hover:bg-[#E8EFFF] hover:text-[#0131CD] transition-colors cursor-pointer shadow-2xs"
                          title="复制 Git Clone 命令"
                        >
                          {copiedClone ? <Check size={14} className="text-[#080F35]" /> : <Copy size={14} />}
                          <span>{copiedClone ? '已复制' : 'Git Clone'}</span>
                        </button>

                        <button type="button" aria-pressed={isDismissed(selectedRepo.name)} onClick={() => toggleDismissed(selectedRepo)} className="rounded-xl border border-[#C9C5FF] px-3 py-2 text-sm text-[#080F35]/58 hover:border-[#080F35] hover:text-[#080F35]">{isDismissed(selectedRepo.name) ? '取消不感兴趣' : '不感兴趣'}</button>
                        {/* 收藏按钮 */}
                        <button
                          type="button"
                          onClick={() => toggleCapture(selectedRepo)}
                          title={capturedRepos.has(selectedRepo.name) ? '已收藏，点击取消收藏' : '收藏该项目'}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer shadow-2xs ${
                            capturedRepos.has(selectedRepo.name)
                              ? 'bg-[#C9C5FF] text-[#080F35] border-[#C9C5FF]/90'
                              : 'bg-white text-[#080F35]/72 border-[#C9C5FF] hover:bg-[#E8EFFF]'
                          }`}
                        >
                          {capturedRepos.has(selectedRepo.name) ? (
                            <>
                              <Check size={14} className="text-[#080F35]" />
                              <span>已收藏</span>
                            </>
                          ) : (
                            <>
                              <BookmarkPlus size={14} className="text-[#080F35]/45" />
                              <span>收藏</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Laya 代理状态反馈气泡 */}
                    {layaNotice && (
                      <div className="mt-2.5 p-3 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-sm text-[#0131CD] flex items-center gap-2 animate-in fade-in duration-200">
                        <CheckCircle2 size={15} className="text-[#0131CD] shrink-0" />
                        <span className="font-medium">{layaNotice}</span>
                      </div>
                    )}
                  </div>

                  {/* 横向二级导航 Tab 栏：只保留“项目概览”和“README” */}
                  <div className="flex items-center gap-6 px-5 border-b border-[#E8EFFF] bg-white shrink-0 text-sm">
                    {detailTabs.map((tab) => {
                      const isActive = activeDetailTab === tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setActiveDetailTab(tab)}
                          className={`py-3 font-semibold transition-all relative shrink-0 cursor-pointer ${
                            isActive
                              ? 'text-[#0131CD] font-bold'
                              : 'text-[#080F35]/58 hover:text-[#080F35]'
                          }`}
                        >
                          {tab}
                          {isActive && (
                            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0131CD] rounded-full" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* 2. 中间研判详情与笔记 (项目概览与 README 独立页面快速切换) */}
                  <div className="flex-1 min-h-0 overflow-y-auto p-4 lg:p-5 scrollbar-thin scrollbar-thumb-slate-200 hover:scrollbar-thumb-slate-300">
                    {activeDetailTab === '项目概览' ? (
                      <div className="space-y-5 animate-in fade-in duration-150">
                        {/* 区块 1：核心定位与简介 (玄门玉白卡片) */}
                        <div ref={techSectionRef} className="p-4 rounded-2xl bg-[#E8EFFF] border border-[#C9C5FF]/80 space-y-2">
                          <div className="text-xs lg:text-sm font-bold text-[#080F35] flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <BookOpen size={15} className="text-[#0131CD]" />
                              <span>核心定位与简介</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowDescExpanded((prev) => !prev)}
                              className="text-xs text-[#080F35]/58 hover:text-[#0131CD] flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>{showDescExpanded ? '收起' : '展开'}</span>
                              <ChevronDown size={13} className={`transition-transform ${showDescExpanded ? 'rotate-180' : ''}`} />
                            </button>
                          </div>
                          <p className={`text-sm lg:text-[15px] text-[#080F35]/72 leading-relaxed font-normal ${showDescExpanded ? '' : 'line-clamp-3'}`}>
                            {(() => {
                              const rawDesc = showTranslation[selectedRepo.name] && translations[selectedRepo.name]?.description
                                ? translations[selectedRepo.name]?.description
                                : activeDetail?.description || selectedRepo.description || '暂无详细描述';
                              return rawDesc.replace(/\s*[(（]\s*开源技术储备[^)）]*[)）]/gi, '').trim();
                            })()}
                          </p>
                          {activeDetail?.homepage && (
                            <div className="pt-2 flex items-center gap-1.5 text-xs lg:text-sm text-[#0131CD]">
                              <ExternalLink size={13} />
                              <span className="text-[#080F35]/58">官网/演示：</span>
                              <a
                                href={activeDetail.homepage}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:underline truncate"
                              >
                                {activeDetail.homepage}
                              </a>
                            </div>
                          )}
                        </div>

                        {/* 区块 2：多维技术与健康度画像 */}
                        <div ref={metricsSectionRef}>
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-bold text-[#080F35] flex items-center gap-1.5">
                              <Layers size={15} className="text-[#0131CD]" />
                              <span>多维技术与健康度画像</span>
                            </h3>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {/* 1. 增星速度 */}
                            <div className="p-3.5 rounded-2xl bg-white border border-[#C9C5FF]/90 shadow-2xs hover:shadow-xs transition-shadow">
                              <div className="flex items-center gap-1 text-xs text-[#080F35]/58">
                                <Flame size={13} className="text-[#080F35]" />
                                <span>涨幅速度</span>
                              </div>
                              <div className="mt-1.5 flex items-baseline justify-between">
                                <div className="text-lg lg:text-xl font-extrabold text-[#C9C5FF] tracking-tight">
                                  {selectedRepo.source_tool === 'octokit' ? '暂无数据' : `+${selectedRepo.star_velocity_per_day.toLocaleString()}`}
                                  <span className="text-xs font-normal text-[#080F35]/45 ml-1">#/天</span>
                                </div>
                                <SparklineTrend color="orange" />
                              </div>
                            </div>

                            {/* 2. 累计 Star */}
                            <div className="p-3.5 rounded-2xl bg-white border border-[#C9C5FF]/90 shadow-2xs hover:shadow-xs transition-shadow">
                              <div className="flex items-center gap-1 text-xs text-[#080F35]/58">
                                <Star size={13} className="text-[#080F35] fill-[#0131CD]" />
                                <span>累计星标</span>
                              </div>
                              <div className="mt-1.5 flex items-baseline justify-between">
                                <div className="text-lg lg:text-xl font-extrabold text-[#080F35] tracking-tight">
                                  {(activeDetail?.stars || selectedRepo.stars).toLocaleString()}
                                </div>
                                <SparklineTrend color="cyan" />
                              </div>
                            </div>

                            {/* 3. 开源协议 */}
                            <div className="p-3.5 rounded-2xl bg-white border border-[#C9C5FF]/90 shadow-2xs hover:shadow-xs transition-shadow">
                              <div className="flex items-center gap-1 text-xs text-[#080F35]/58">
                                <Scale size={13} className="text-[#080F35]" />
                                <span>开源协议</span>
                              </div>
                              <div className="mt-2 text-base font-bold text-[#080F35] truncate" title={activeDetail?.license || '开源协议'}>
                                {activeDetail?.license || 'MIT'}
                              </div>
                            </div>

                            {/* 4. 上线时间 (真实上线天数与创建日期) */}
                            <div className="p-3.5 rounded-2xl bg-white border border-[#C9C5FF]/90 shadow-2xs hover:shadow-xs transition-shadow"
                                 title={selectedRepo.created_at ? `真实建仓时间: ${new Date(selectedRepo.created_at).toLocaleString('zh-CN')}` : undefined}>
                              <div className="flex items-center gap-1 text-xs text-[#080F35]/58">
                                <Calendar size={13} className="text-[#080F35]/45" />
                                <span>上线时间</span>
                              </div>
                              <div className="mt-2 text-base font-bold text-[#080F35]">
                                {formatRepoAge(selectedRepo.days_active, selectedRepo.created_at)}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 区块 3：本地评测研报与私有笔记 (太玄手记同款“水墨手札”重塑) */}
                        <div className="pt-3.5 border-t border-[#E8EFFF]">
                          <div className="flex items-center justify-between mb-2.5">
                            <span className="text-sm font-bold text-[#080F35] flex items-center gap-1.5">
                              <FileText size={15} className="text-[#0131CD]" />
                              <span>本地评测心得与研报记录</span>
                            </span>
                            {repoNotes[selectedRepo.name] && editingNoteRepo !== selectedRepo.name && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingNoteRepo(selectedRepo.name);
                                    setNoteInputText(repoNotes[selectedRepo.name] || '');
                                  }}
                                  className="text-xs text-[#0131CD] hover:text-[#0131CD] font-semibold cursor-pointer"
                                >
                                  编辑
                                </button>
                                <span className="text-[#080F35]/45">·</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteNote(selectedRepo.name)}
                                  className="text-xs text-[#080F35] hover:text-[#080F35] font-semibold cursor-pointer"
                                >
                                  删除
                                </button>
                              </div>
                            )}
                          </div>

                          {editingNoteRepo === selectedRepo.name ? (
                            <div className="space-y-2.5 animate-in fade-in duration-150">
                              <textarea
                                autoFocus
                                rows={4}
                                value={noteInputText}
                                onChange={(e) => setNoteInputText(e.target.value)}
                                placeholder="记录收藏理由、业务结合点、本地试用与落地技术评测心得…"
                                className="w-full text-sm p-3.5 rounded-xl bg-white border border-[#C9C5FF] focus:border-[#0131CD] focus:ring-2 focus:ring-[#0131CD]/15 focus:outline-none text-[#080F35] placeholder-slate-400 resize-none transition-all leading-relaxed shadow-2xs"
                              />
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingNoteRepo(null);
                                    setNoteInputText('');
                                  }}
                                  className="px-3.5 py-1.5 text-xs text-[#080F35]/58 hover:text-[#080F35] font-medium cursor-pointer"
                                >
                                  取消
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveNote(selectedRepo.name)}
                                  className="px-4 py-1.5 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white font-bold text-xs shadow-xs cursor-pointer transition-colors"
                                >
                                  保存研报记录
                                </button>
                              </div>
                            </div>
                          ) : repoNotes[selectedRepo.name] ? (
                            <div className="bg-[#E8EFFF] border border-[#C9C5FF]/90 rounded-xl p-4 text-sm text-[#080F35] leading-relaxed whitespace-pre-wrap shadow-2xs">
                              {repoNotes[selectedRepo.name]}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteRepo(selectedRepo.name);
                                setNoteInputText('');
                              }}
                              className="w-full py-3 px-4 rounded-xl border border-dashed border-[#C9C5FF] hover:border-[#0131CD] bg-[#E8EFFF] hover:bg-[#E8EFFF] text-sm text-[#080F35]/58 hover:text-[#0131CD] font-medium flex items-center justify-center gap-2 transition-all cursor-pointer"
                            >
                              <FileText size={14} className="text-[#0131CD]" />
                              <span>+ 为当前项目撰写本地评测记录与业务落地笔记</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      /* README 专属页面 */
                      <div ref={readmeSectionRef} className="space-y-3.5 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-bold text-[#080F35] flex items-center gap-1.5">
                              <BookOpen size={15} className="text-[#0131CD]" />
                              <span>README 核心技术文档</span>
                            </h3>
                            {showCompleteReadme && (
                              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]">
                                混元中文精译版
                              </span>
                            )}
                            {preview?.error && <span role="alert" className="text-xs text-amber-700">{preview.error}，点击精译重试</span>}
                            {translatingReadme && translateProgress && (
                              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF] animate-pulse flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#0131CD] animate-ping inline-block" />
                                精译中 {translateProgress.percent}% ({translateProgress.currentChunk}/{translateProgress.totalChunks}) · 未译部分保留原文
                              </span>
                            )}
                            {activeDetail?.readme && (
                              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25">
                                {activeDetail.readme.length.toLocaleString()} 字符
                              </span>
                            )}
                            {activeDetail?.fetched_via && (
                              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[11px] text-[#080F35]/45 bg-[#E8EFFF]">
                                {activeDetail.fetched_via === 'browser-session'
                                  ? '浏览器会话读取'
                                  : activeDetail.fetched_via === 'fast-silent'
                                  ? '极速静默'
                                  : activeDetail.fetched_via}
                                {activeDetail.cached && ' · 缓存'}
                              </span>
                            )}
                          </div>

                          {activeDetail?.readme && (
                            <div className="flex items-center gap-2">
                              {/* 快速翻译按钮 (玄门天青胶囊) */}
                              <button
                                type="button"
                                disabled={translatingReadme}
                                onClick={handleTranslateReadme}
                                className={`text-xs font-semibold cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-colors ${
                                  showCompleteReadme
                                    ? 'bg-[#E8EFFF] text-[#0131CD] border-[#C9C5FF] hover:bg-[#E8EFFF]'
                                    : 'border-[#C9C5FF] text-[#080F35]/72 hover:bg-[#E8EFFF] hover:text-[#0131CD] bg-white'
                                }`}
                                title={showCompleteReadme ? '点击切回 README 英文原文' : '一键混元翻译 README 核心文档'}
                              >
                                <Languages size={12} className={translatingReadme ? 'animate-spin text-[#0131CD]' : 'text-[#0131CD]'} />
                                <span>
                                  {translatingReadme
                                    ? translateProgress
                                      ? `精译 ${translateProgress.percent}%`
                                      : '翻译中…'
                                    : showCompleteReadme
                                    ? '显示原文'
                                    : '快速翻译'}
                                </span>
                              </button>

                              {/* 复制文档按钮 */}
                              <button
                                type="button"
                                onClick={() => handleCopyReadme(displayedReadme)}
                                className="text-xs text-[#080F35]/58 hover:text-[#0131CD] font-medium cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-[#E8EFFF] border border-[#C9C5FF] transition-colors"
                                title={preview ? '复制当前显示的文档' : showCompleteReadme ? '复制 README 混元中文精译' : '复制 README Markdown 原文'}
                              >
                                {copiedReadme ? <Check size={12} className="text-[#080F35]" /> : <Copy size={12} />}
                                <span>{copiedReadme ? '已复制' : '复制文档'}</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {activeDetail?.fetched_at && <p className="text-xs text-[#080F35]/58">读取于 {new Date(activeDetail.fetched_at).toLocaleString()} · {activeDetail.readme_format === 'text' ? '页面可见正文' : '文档原文'}{activeDetail.readme_source && <a href={activeDetail.readme_source} target="_blank" rel="noreferrer" className="ml-2 text-[#0131CD]">查看来源</a>}</p>}
                        {activeDetail?.warning && <p role="status" className="text-xs text-[#080F35]">{activeDetail.warning}</p>}

                        {loadingDetail ? (
                          <div className="p-8 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/70 text-center space-y-2 animate-pulse">
                            <RefreshCw size={20} className="animate-spin text-[#0131CD] mx-auto" />
                            <p className="text-sm font-bold text-[#0131CD]">正在通过 GitHub 浏览器读取仓库与 README…</p>
                            <p className="text-xs text-[#0131CD]/80">使用独立浏览器现有登录态，读取仓库页面及其实际 README 文档</p>
                          </div>
                        ) : activeDetail?.readme ? (
                          <div className="rounded-xl border border-[#C9C5FF] bg-white p-4 lg:p-6 select-text shadow-2xs">
                            <GithubReadme content={displayedReadme} source={activeDetail.readme_source || selectedRepo.url + '/raw/HEAD/README.md'} fileUrl={activeDetail.readme_file_url} plainText={activeDetail.readme_format === 'text'} />
                          </div>
                        ) : (
                          <div className="p-8 rounded-xl border border-dashed border-[#C9C5FF] bg-[#E8EFFF] text-center flex flex-col items-center justify-center gap-3">
                            <span className="text-xs text-[#080F35]/58">
                              {activeDetail?.readme_status === 'empty' ? '仓库 README 文件内容为空。' : activeDetail?.readme_status === 'missing' ? '仓库页面未提供 README。' : activeDetail?.readme_status === 'failed' ? 'README 读取失败，请尝试重新读取。' : '尚未读取仓库 README 文档。'}
                            </span>
                            <button
                              type="button"
                              onClick={handleFetchMoreInfo}
                              className="px-4 py-2 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
                            >
                              立即读取 README
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center p-12 text-center text-[#080F35]/45 text-sm">
                  请从左侧列表选择一个开源项目查看其深度信息
                </div>
              )}
            </div>
          </div>
        )}

        {/* 空数据状态 */}
        {!loading && activeTab === 'current' && repos.length === 0 && !fetchError && (
          <div className="rounded-2xl border border-dashed border-[#C9C5FF] p-12 text-center space-y-3 bg-white">
            <Compass size={36} className="mx-auto text-[#080F35]/45" />
            <h3 className="text-sm font-semibold text-[#080F35]/72">暂未匹配到符合当前搜索模式的开源仓库</h3>
            <p className="text-xs text-[#080F35]/58 max-w-sm mx-auto">
              建议在模式设置中放宽发布天数或最低 Star 限制，或点击下方按钮重新抓取。
            </p>
            <button
              type="button"
              onClick={() => {
                setPage(1);
                void fetchRankings(true, 1, `${activePreset.velocityDays}d`, activePreset.velocityDays, false, activePreset);
              }}
              className="px-4 py-2 rounded-xl bg-[#080F35] text-white text-xs font-bold hover:bg-[#080F35] transition-colors cursor-pointer shadow-xs"
            >
              立即重新抓取
            </button>
          </div>
        )}
      </div>

      {/* 自定义搜索模式设置弹窗 */}
      {showPresetSettings && (
        <div className="fixed inset-0 z-50 bg-[#080F35]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white border border-[#C9C5FF] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8EFFF] bg-[#E8EFFF]/70">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={16} className="text-[#0131CD]" />
                <h3 className="text-sm font-bold text-[#080F35]">自定义并列搜索模式设置</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPresetSettings(false)}
                className="p-1.5 rounded-lg text-[#080F35]/45 hover:text-[#080F35]/72 hover:bg-[#E8EFFF] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 max-h-[75vh] overflow-y-auto">
              {/* 左侧：已配置组合列表（支持上下调整顺序、编辑、删除） */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#080F35]/72">已添加的搜索组合（按展示顺序）</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPresetForm({
                          id: '',
                          name: '',
                          publishedWithinDays: 7,
                          velocityDays: 7,
                          sortBy: 'avg_daily_stars',
                          minStars: 20,
                          pageSize: 100,
                        });
                      }}
                      className="text-xs font-semibold text-[#0131CD] hover:text-[#0131CD] cursor-pointer"
                    >
                      + 新建组合
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchPresets(DEFAULT_SEARCH_PRESETS);
                        setActivePresetId(DEFAULT_SEARCH_PRESETS[0].id);
                      }}
                      className="text-xs text-[#080F35]/45 hover:text-[#080F35]/58 cursor-pointer"
                    >
                      恢复默认
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {searchPresets.map((p, idx) => (
                    <div
                      key={p.id}
                      className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                        presetForm.id === p.id
                          ? 'border-[#0131CD] bg-[#E8EFFF]/50'
                          : 'border-[#C9C5FF] bg-white hover:border-[#C9C5FF]'
                      }`}
                    >
                      <div
                        className="min-w-0 flex-1 cursor-pointer"
                        onClick={() => setPresetForm({ ...p })}
                      >
                        <div className="text-xs font-bold text-[#080F35] truncate">{p.name}</div>
                        <div className="text-[11px] text-[#080F35]/58 mt-0.5">
                          {publicationLabel(p)} · {p.velocityDays}日均涨星 ·{' '}
                          {p.sortBy === 'avg_daily_stars' ? '日均降序' : p.sortBy === 'stars_gained' ? '总涨星降序' : '加速度降序'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            if (idx === 0) return;
                            setSearchPresets((prev) => {
                              const next = [...prev];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              return next;
                            });
                          }}
                          className="px-1.5 py-1 text-[11px] rounded border border-[#C9C5FF] text-[#080F35]/58 disabled:opacity-30 cursor-pointer"
                          title="上移顺序"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === searchPresets.length - 1}
                          onClick={() => {
                            if (idx >= searchPresets.length - 1) return;
                            setSearchPresets((prev) => {
                              const next = [...prev];
                              [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                              return next;
                            });
                          }}
                          className="px-1.5 py-1 text-[11px] rounded border border-[#C9C5FF] text-[#080F35]/58 disabled:opacity-30 cursor-pointer"
                          title="下移顺序"
                        >
                          ↓
                        </button>
                        {searchPresets.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchPresets((prev) => prev.filter((item) => item.id !== p.id));
                              if (activePresetId === p.id) {
                                const fallback = searchPresets.find((item) => item.id !== p.id);
                                if (fallback) setActivePresetId(fallback.id);
                              }
                            }}
                            className="p-1 text-[#080F35] hover:bg-[#E8EFFF] rounded cursor-pointer"
                            title="删除组合"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 右侧：组合参数表单 */}
              <div className="space-y-3 rounded-xl bg-[#E8EFFF]/80 border border-[#C9C5FF]/80 p-4">
                <div className="text-xs font-bold text-[#080F35]">
                  {presetForm.id ? '编辑搜索组合参数' : '添加新搜索组合'}
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-[#080F35]/58">组合名称</span>
                  <input
                    type="text"
                    value={presetForm.name}
                    onChange={(e) => setPresetForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="例如：5日新秀榜"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white focus:outline-none focus:border-[#0131CD]"
                  />
                </label>

                {presetForm.publishedWithinDays === 1 && (
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold">单日发布时间范围</span>
                    <select className="w-full rounded-lg border border-[#C9C5FF] bg-white px-3 py-2 text-xs"
                      value={presetForm.calendarDay ? 'calendar' : 'rolling'}
                      onChange={e => setPresetForm(f => ({ ...f, calendarDay: e.target.value === 'calendar' }))}>
                      <option value="rolling">滚动最近 24 小时</option>
                      <option value="calendar">自然日（北京时间今日零点至今）</option>
                    </select>
                  </label>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#080F35]/58">搜索 X 日内发布 (0=不限)</span>
                    <input
                      type="number"
                      min={0}
                      max={3650}
                      value={presetForm.publishedWithinDays}
                      onChange={(e) => setPresetForm((f) => ({ ...f, publishedWithinDays: Math.max(0, Number(e.target.value) || 0) }))}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white focus:outline-none focus:border-[#0131CD]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#080F35]/58">X 日平均涨星周期 (天)</span>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={presetForm.velocityDays}
                      onChange={(e) => setPresetForm((f) => ({ ...f, velocityDays: Math.max(1, Math.min(365, Number(e.target.value) || 1)) }))}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white focus:outline-none focus:border-[#0131CD]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#080F35]/58">排列顺序（排序指标）</span>
                    <select
                      value={presetForm.sortBy}
                      onChange={(e) => setPresetForm((f) => ({ ...f, sortBy: e.target.value as CustomSearchPreset['sortBy'] }))}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white"
                    >
                      <option value="avg_daily_stars">按日均涨星降序</option>
                      <option value="stars_gained">按周期总涨星降序</option>
                      <option value="acceleration">按涨星加速度降序</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#080F35]/58">每页展示条数</span>
                    <select
                      value={presetForm.pageSize}
                      onChange={(e) => setPresetForm((f) => ({ ...f, pageSize: Number(e.target.value) || 100 }))}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white"
                    >
                      <option value={100}>100 条/页</option>
                      <option value={200}>200 条/页</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-[#080F35]/58">最低累计 Star 门槛</span>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={presetForm.minStars}
                    onChange={(e) => setPresetForm((f) => ({ ...f, minStars: Math.max(0, Number(e.target.value) || 0) }))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white focus:outline-none focus:border-[#0131CD]"
                  />
                </label>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const cleanName = presetForm.name.trim() || `${presetForm.publishedWithinDays > 0 ? `${presetForm.publishedWithinDays}日内` : '全期'}·${presetForm.velocityDays}日均榜`;
                      if (presetForm.id) {
                        const updated = { ...presetForm, name: cleanName };
                        setSearchPresets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
                        if (activePresetId === updated.id) {
                          setSnapshotId(null);
                          void fetchRankings(false, 1, `${updated.velocityDays}d`, updated.velocityDays, false, updated);
                        }
                      } else {
                        const created: CustomSearchPreset = {
                          ...presetForm,
                          id: `preset_${Date.now()}`,
                          name: cleanName,
                        };
                        setSearchPresets((prev) => [...prev, created]);
                        setActivePresetId(created.id);
                        setSnapshotId(null);
                        void fetchRankings(false, 1, `${created.velocityDays}d`, created.velocityDays, false, created);
                      }
                      setShowPresetSettings(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white text-xs font-bold cursor-pointer"
                  >
                    {presetForm.id ? '保存并应用' : '添加并立即搜索'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}