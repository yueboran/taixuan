/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * AI 导航与前沿工具库视图组件
 */

import React, { useMemo, useState } from 'react';
import {
  Compass,
  Search,
  ExternalLink,
  Sparkles,
  Flame,
  Bookmark,
  Check,
  Tag,
  Share2,
  Bot,
  Code,
  FileText,
  Layers,
  X,
  Eye,
  Star,
  Globe,
  Copy,
} from 'lucide-react';
import { AI_CATEGORIES, AI_TOOLS_DATA } from '../../data/aiToolsData';
import type { AiCategory, AiToolItem } from '../../types/aiNavigation';
import { FloatingNav, type FloatingNavItem } from '../ui/floating-navbar';

export const AiNavigationView: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<AiCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Toast 提示状态
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('hk_bookmarked_ai_tools_v1');
      return stored ? JSON.parse(stored) : ['deepseek', 'cursor', 'dify'];
    } catch {
      return ['deepseek', 'cursor', 'dify'];
    }
  });

  const toggleBookmark = (id: string, name?: string) => {
    setBookmarkedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      const isBookmarking = !prev.includes(id);
      showToast(isBookmarking ? `已收藏《${name || id}》` : `已取消收藏`);
      try {
        localStorage.setItem('hk_bookmarked_ai_tools_v1', JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
  };

  // 处理次要按钮操作（如“用 Apifox 打开”或“复制链接”）
  const handleSecondaryAction = (tool: AiToolItem) => {
    if (tool.secondaryActionTitle?.includes('Apifox')) {
      navigator.clipboard.writeText(tool.url);
      showToast(`已复制《${tool.name}》接口文档链接，可在 Apifox 中快捷导入！`);
    } else {
      navigator.clipboard.writeText(tool.url);
      showToast(`已复制《${tool.name}》访问地址至剪贴板！`);
    }
  };

  // 提取所有标签
  const allTags = useMemo(() => {
    const set = new Set<string>();
    AI_TOOLS_DATA.forEach((t) => t.tags.forEach((tag) => set.add(tag)));
    return Array.from(set);
  }, []);

  // 为分类配置对应的现代语义图标
  const getCategoryIcon = (id: string) => {
    switch (id) {
      case 'llm':
        return <Bot className="h-3.5 w-3.5" />;
      case 'code':
        return <Code className="h-3.5 w-3.5" />;
      case 'design':
        return <Sparkles className="h-3.5 w-3.5" />;
      case 'office':
        return <FileText className="h-3.5 w-3.5" />;
      case 'agent':
        return <Layers className="h-3.5 w-3.5" />;
      case 'deep':
        return <Flame className="h-3.5 w-3.5" />;
      case 'all':
      default:
        return <Compass className="h-3.5 w-3.5" />;
    }
  };

  // 构造 FloatingNav 胶囊导航数据项
  const navItems: FloatingNavItem[] = useMemo(() => {
    return AI_CATEGORIES.map((cat) => {
      const count =
        cat.id === 'all'
          ? AI_TOOLS_DATA.length
          : AI_TOOLS_DATA.filter((t) => t.category === cat.id).length;
      return {
        id: cat.id,
        name: cat.label,
        count,
        icon: getCategoryIcon(cat.id),
      };
    });
  }, []);

  // 过滤计算
  const filteredTools = useMemo(() => {
    return AI_TOOLS_DATA.filter((tool) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = tool.name.toLowerCase().includes(q);
        const matchDesc = tool.description.toLowerCase().includes(q);
        const matchTags = tool.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchName && !matchDesc && !matchTags) return false;
      }
      if (activeCategory !== 'all' && tool.category !== activeCategory) {
        return false;
      }
      if (selectedTag && !tool.tags.includes(selectedTag)) {
        return false;
      }
      return true;
    });
  }, [searchQuery, activeCategory, selectedTag]);

  // 渲染品牌高精度矢量Logo (复刻图1中的知名API品牌Logo)
  const renderBrandLogo = (key?: string, fallbackEmoji?: string, bgClass?: string) => {
    switch (key) {
      case 'openai':
        return (
          <div className="w-11 h-11 rounded-2xl bg-[#0131CD] flex items-center justify-center text-white shadow-2xs shrink-0 p-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
              <path d="M12 2a4 4 0 0 1 4 4v1.5a4 4 0 0 1 3.5 2 4 4 0 0 1-.5 4.5 4 4 0 0 1-2 3.5V18a4 4 0 0 1-4 4 4 4 0 0 1-3.5-2 4 4 0 0 1-4-4v-1.5a4 4 0 0 1-3.5-2 4 4 0 0 1 .5-4.5 4 4 0 0 1 2-3.5V6a4 4 0 0 1 4-4z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
        );
      case 'wechat-work':
        return (
          <div className="w-11 h-11 rounded-2xl bg-white border border-slate-100 flex items-center justify-center shadow-2xs shrink-0 p-1.5">
            <svg viewBox="0 0 40 40" className="w-full h-full">
              {/* 企微大蓝气泡 */}
              <circle cx="18" cy="19" r="11" fill="none" stroke="#0131CD" strokeWidth="3" />
              <path d="M12,27 L8,31 L12,28" fill="none" stroke="#0131CD" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {/* 企微三色小气泡 */}
              <circle cx="27" cy="23" r="5" fill="#C9C5FF" />
              <circle cx="23" cy="27" r="4.5" fill="#B9FC01" />
              <circle cx="29" cy="28" r="4" fill="#080F35" />
            </svg>
          </div>
        );
      case 'apifox':
        return (
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#C9C5FF] to-[#0131CD] flex items-center justify-center shadow-2xs shrink-0 p-1.5">
            <svg viewBox="0 0 36 36" className="w-full h-full" fill="none">
              <circle cx="18" cy="18" r="14" stroke="#ffffff" strokeWidth="3" strokeDasharray="60 20" />
              <circle cx="14" cy="14" r="2.5" fill="#ffffff" />
              <path d="M12,22 Q18,28 24,20" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </div>
        );
      case 'deepseek':
        return (
          <div className="w-11 h-11 rounded-2xl bg-[#0131CD] flex items-center justify-center shadow-2xs shrink-0 p-2">
            <svg viewBox="0 0 36 36" fill="#ffffff" className="w-full h-full">
              <path d="M7,19 C7,13 13,9 21,9 C25,9 29,11 31,14 C27,15 25,18 24,21 C23,24 24,27 27,29 C24,30 20,31 16,30 C11,28 7,24 7,19 Z" />
              <circle cx="14" cy="15" r="1.8" fill="#0131CD" />
              <path d="M28,11 Q32,8 34,10 Q32,13 29,13 Z" />
            </svg>
          </div>
        );
      case 'dingtalk':
        return (
          <div className="w-11 h-11 rounded-2xl bg-[#0131CD] flex items-center justify-center shadow-2xs shrink-0 p-2">
            <svg viewBox="0 0 36 36" fill="#ffffff" className="w-full h-full">
              <path d="M7,12 L22,7 L29,15 L20,18 L26,22 L17,25 L21,29 L8,24 Z" />
            </svg>
          </div>
        );
      case 'feishu':
        return (
          <div className="w-11 h-11 rounded-2xl bg-white border border-slate-100 flex items-center justify-center shadow-2xs shrink-0 p-1.5">
            <svg viewBox="0 0 36 36" className="w-full h-full">
              <path d="M9,22 C13,10 24,9 29,12 C24,19 16,21 11,28 Z" fill="#0131CD" />
              <path d="M12,23 C18,15 26,14 28,15 C23,23 18,25 14,29 Z" fill="#0131CD" opacity="0.9" />
            </svg>
          </div>
        );
      case 'qwen':
        return (
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0131CD] to-[#0131CD] flex items-center justify-center shadow-2xs shrink-0 p-2">
            <svg viewBox="0 0 36 36" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
              <polygon points="18,5 29,12 29,24 18,31 7,24 7,12" />
              <polygon points="18,11 24,15 24,21 18,25 12,21 12,15" />
            </svg>
          </div>
        );
      case 'doubao':
        return (
          <div className="w-11 h-11 rounded-2xl bg-white border border-slate-100 flex items-center justify-center shadow-2xs shrink-0 p-1.5">
            <svg viewBox="0 0 36 36" className="w-full h-full">
              <path d="M11,18 C11,12 17,9 22,11 C25,12 27,15 26,18 C25,23 20,25 15,25 C12,25 11,22 11,18 Z" fill="#C9C5FF" />
              <path d="M25,18 C25,24 19,27 14,25 C11,24 9,21 10,18 C11,13 16,11 21,11 C24,11 25,14 25,18 Z" fill="#B9FC01" opacity="0.85" />
            </svg>
          </div>
        );
      default:
        return (
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg text-white shadow-2xs shrink-0 ${bgClass || 'bg-slate-800'}`}
          >
            {fallbackEmoji || '⚡'}
          </div>
        );
    }
  };

  return (
    <div className="page-container animate-in fade-in duration-300 py-2 relative">
      {/* 浮动 Toast 轻提示 */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900/90 text-white text-xs px-4 py-2 rounded-full shadow-lg backdrop-blur-sm animate-in fade-in slide-in-from-top-2 duration-150 flex items-center gap-1.5 font-medium">
          <Check size={13} className="text-[#080F35]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. 最上方一行：Aceternity UI 风格 FloatingNav 胶囊浮动导航栏 */}
      <div className="mb-4 sticky top-16 pt-2 pb-1 z-20">
        <FloatingNav
          navItems={navItems}
          activeId={activeCategory}
          onSelect={(item) => setActiveCategory((item.id as AiCategory) || 'all')}
          rightContent={
            <div className="relative w-52 sm:w-64">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="搜索工具、标签..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-neutral-100/90 dark:bg-neutral-800/90 border border-neutral-200/50 rounded-full focus:outline-hidden focus:ring-1 focus:ring-neutral-400 text-neutral-800 dark:text-neutral-200 placeholder-neutral-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          }
        />
      </div>

      {/* 2. 热门标签轻量胶囊筛选 */}
      <div className="mb-5 flex items-center gap-1.5 overflow-x-auto scrollbar-refined pb-2 text-xs select-none">
        <span className="text-[#080F35]/45 flex items-center gap-1 shrink-0 font-medium pl-1 mr-1">
          <Tag size={12} /> 热门标签:
        </span>
        {allTags.map((tag) => {
          const isActive = selectedTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(isActive ? null : tag)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer shrink-0 border ${
                isActive
                  ? 'bg-[#080F35] text-white border-[#080F35] shadow-xs'
                  : 'bg-white text-[#080F35]/72 border-[#C9C5FF] hover:bg-slate-100 hover:text-[#080F35]'
              }`}
            >
              #{tag}
            </button>
          );
        })}
        {selectedTag && (
          <button
            type="button"
            onClick={() => setSelectedTag(null)}
            className="text-[11px] text-[#080F35] hover:underline shrink-0 ml-1 cursor-pointer font-medium"
          >
            重置
          </button>
        )}
      </div>

      {/* 3. AI 工具卡片网格 (完整复刻图1与图2：大圆角Logo、统计指标、常态标签、悬停滑入双操作按钮) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4.5">
        {filteredTools.map((tool) => {
          return (
            <div
              key={tool.id}
              className="relative bg-white rounded-2xl border border-slate-150/70 hover:border-[#C9C5FF] shadow-[0_1px_4px_rgba(8, 15, 53,0.03)] hover:shadow-[0_8px_20px_-3px_rgba(8, 15, 53,0.08)] transition-all duration-200 p-4.5 flex flex-col justify-between group overflow-hidden min-h-[162px]"
            >
              <div>
                {/* 顶部行：Logo + 标题 + 统计指标 (眼睛浏览量 + 星星收藏量) */}
                <div className="flex items-start gap-3">
                  {renderBrandLogo(tool.logoSvgKey, tool.iconEmoji, tool.iconBg)}

                  <div className="min-w-0 flex-1">
                    <h3
                      onClick={() => window.open(tool.url, '_blank')}
                      className="text-[14px] font-bold text-slate-800 group-hover:text-[#0131CD] transition-colors truncate tracking-tight cursor-pointer"
                      title={tool.name}
                    >
                      {tool.name}
                    </h3>

                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-400 font-normal select-none">
                      <span className="flex items-center gap-1">
                        <Eye size={12} className="text-slate-400 shrink-0" />
                        <span>{(tool.views || 68000).toLocaleString()}</span>
                      </span>

                      <span className="flex items-center gap-1">
                        <Star size={12} className="text-slate-400 shrink-0" />
                        <span>{(tool.stars || 3200).toLocaleString()}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* 中部描述：浅灰文字、两行截断 */}
                <p className="text-xs text-slate-400 leading-relaxed line-clamp-2 mt-2.5 h-[34px] font-normal">
                  {tool.description}
                </p>
              </div>

              {/* 底部区域：常态显示分类标签 (图1)，悬停浮现双操作按钮 (图2) */}
              <div className="relative mt-3.5 pt-1 h-7.5 flex items-center">
                {/* 默认常态标签 (图1) */}
                <div className="transition-opacity duration-150 group-hover:opacity-0 group-hover:pointer-events-none">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-50 text-slate-400 text-[11px] font-normal border border-slate-100 select-none">
                    <Globe size={11} className="text-slate-400 shrink-0" />
                    <span>{tool.categoryBadge || 'AI'}</span>
                  </span>
                </div>

                {/* 悬停滑入双操作按钮 (图2) */}
                <div className="absolute inset-y-0 left-0 right-0 flex items-center gap-2 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-200 transform translate-y-1 group-hover:translate-y-0">
                  <a
                    href={tool.url}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-[#0131CD] hover:bg-[#0131CD] text-white text-xs font-medium px-3.5 py-1.5 rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1 cursor-pointer no-underline shrink-0"
                  >
                    <span>在线文档</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => handleSecondaryAction(tool)}
                    className="bg-white border border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium px-3 py-1.5 rounded-lg shadow-2xs transition-colors flex items-center justify-center gap-1 cursor-pointer shrink-0 truncate max-w-[130px]"
                    title={tool.secondaryActionTitle || '用 Apifox 打开'}
                  >
                    <span className="truncate">{tool.secondaryActionTitle || '用 Apifox 打开'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
