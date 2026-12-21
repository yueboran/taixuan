/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 现代玄门问道与太玄风格应用卡片组件 (Taixuan Modern App Card)
 * 采用全站一致的浅灰基底、天青微光晕、毛玻璃质感、微渐变视觉舱与即时交互反馈
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Trophy,
  MoreVertical,
  Bookmark,
  Copy,
  Play,
  ArrowRight,
  ExternalLink,
  Sparkles,
  Activity,
  Layers,
  Cpu,
} from 'lucide-react';
import type { MarketAppItem, FeaturedItem } from '../../data/marketplaceData';

interface KaggleAppCardProps {
  item: MarketAppItem | (FeaturedItem & { author?: string; updatedAt?: string; category?: string });
  index: number;
  isFeatured?: boolean;
  onOpenApp: (item: any) => void;
  renderAppIcon: (iconName: string, size?: number) => React.ReactNode;
  onShowToast?: (msg: string) => void;
}

// 6 种与玄门问道及系统整体风格一致的高雅科技感微渐变底纹
export function renderKaggleBanner(index: number, customId: string) {
  const variant = index % 6;

  // 统一采用微光优雅的高端渐变色阶（天青、深玄、翠绿、琥珀金、星空紫、冷青灰）
  const gradients = [
    'from-[#0131CD]/15 via-[#0131CD]/5 to-slate-50/50',
    'from-slate-700/15 via-[#0131CD]/5 to-slate-50/50',
    'from-[#0131CD]/15 via-[#C9C5FF]/5 to-slate-50/50',
    'from-[#E8EFFF] via-[#B9FC01]/5 to-slate-50/50',
    'from-[#C9C5FF]/15 via-[#C9C5FF]/5 to-slate-50/50',
    'from-[#0131CD]/15 via-[#0131CD]/5 to-slate-50/50',
  ];

  return (
    <div className={`w-full h-full bg-gradient-to-br ${gradients[variant]} relative overflow-hidden`}>
      {/* 极简网格微底纹 */}
      <div
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage: 'radial-gradient(rgba(8, 15, 53, 0.58) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      />
      {/* 柔和微透环境光环 */}
      <div className="absolute -top-6 -right-6 w-28 h-28 rounded-full bg-white/40 blur-xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/3 w-32 h-16 rounded-full bg-[#E8EFFF]/20 blur-lg pointer-events-none" />
    </div>
  );
}

export const KaggleAppCard: React.FC<KaggleAppCardProps> = ({
  item,
  index,
  isFeatured = false,
  onOpenApp,
  renderAppIcon,
  onShowToast,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // 点击空白区域关闭菜单
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [menuOpen]);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMenuOpen(false);
    const text = `【${item.title}】\n${item.desc}`;
    navigator.clipboard?.writeText(text);
    onShowToast?.(`已复制「${item.title}」应用介绍！`);
  };

  const handleToggleBookmark = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsBookmarked(!isBookmarked);
    setMenuOpen(false);
    onShowToast?.(isBookmarked ? `已取消收藏「${item.title}」` : `已收藏「${item.title}」到您的专属资产！`);
  };

  // 体验次数与作者
  const usageCount = 1280 + (index * 97) % 890;
  const authorName = 'author' in item && item.author ? item.author : '华鲲元启';
  const categoryLabel = 'category' in item && item.category ? item.category : item.tag || '知识加工';
  const iconName = 'icon' in item ? (item.icon as string) : 'Sparkles';
  const coverImage = 'coverImage' in item ? item.coverImage : undefined;

  // 根据分类为图标匹配精致的高质感背景渐变
  const getAppIconBackground = () => {
    if ('iconBg' in item && item.iconBg) return item.iconBg;
    const backgrounds = [
      'linear-gradient(135deg, #0131CD 0%, #0131CD 100%)', // 天青蓝
      'linear-gradient(135deg, #0131CD 0%, #0131CD 100%)', // 玄门靛蓝
      'linear-gradient(135deg, #0131CD 0%, #080F35 100%)', // 青松绿
      'linear-gradient(135deg, #0131CD 0%, #0131CD 100%)', // 灵光紫
      'linear-gradient(135deg, #080F35 0%, #080F35 100%)', // 暖金
      'linear-gradient(135deg, #0131CD 0%, #0131CD 100%)', // 科技蓝
    ];
    return backgrounds[index % backgrounds.length];
  };

  return (
    <div
      onClick={() => onOpenApp(item)}
      className="group relative flex flex-col bg-white rounded-2xl border border-slate-200/80 hover:border-[#C9C5FF] shadow-2xs hover:shadow-xl hover:shadow-[#0131CD]/5 transition-all duration-300 overflow-hidden cursor-pointer hover:-translate-y-1 text-left"
    >
      {/* 顶部现代轻奢微渐变舱 (Header Banner) */}
      <div className="h-[76px] w-full relative overflow-hidden bg-slate-50 flex items-center justify-center">
        {coverImage ? (
          <>
            <img
              src={coverImage}
              alt={item.title}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent pointer-events-none" />
          </>
        ) : (
          renderKaggleBanner(index, item.id)
        )}

        {/* 顶部右侧状态徽章与快捷操作 */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10">
          {isFeatured && (
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#0131CD]/95 text-white backdrop-blur-md shadow-2xs border border-[#C9C5FF]/40 flex items-center gap-1">
              <Sparkles size={10} />
              <span>官方精选</span>
            </span>
          )}

          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-white/85 text-slate-700 backdrop-blur-md border border-white/80 shadow-2xs">
            {item.tag || '微应用'}
          </span>

          {/* 三点更多操作菜单 */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(!menuOpen);
              }}
              className="p-1 rounded-full bg-white/80 hover:bg-white text-slate-500 hover:text-slate-800 backdrop-blur-md shadow-2xs transition-colors cursor-pointer"
              title="更多操作"
            >
              <MoreVertical size={13} />
            </button>

            {menuOpen && (
              <div
                className="absolute right-0 top-7 z-40 bg-white rounded-xl shadow-xl border border-slate-150 py-1.5 min-w-[160px] text-xs animate-in fade-in zoom-in-95 duration-100"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenApp(item);
                  }}
                  className="w-full px-3 py-2 text-left text-[#0131CD] font-semibold hover:bg-[#E8EFFF] flex items-center gap-2 cursor-pointer"
                >
                  <Play size={13} fill="currentColor" />
                  <span>立即启动应用</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleBookmark}
                  className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Bookmark
                    size={14}
                    className={isBookmarked ? 'text-[#080F35] fill-[#0131CD]' : 'text-slate-500'}
                  />
                  <span>{isBookmarked ? '已收藏应用' : '收藏到工作台'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <Copy size={14} className="text-slate-500" />
                  <span>复制应用说明</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 左下方悬浮 3D 微光 App 图标 */}
        <div className="absolute -bottom-4.5 left-4.5 z-10">
          <div
            className="w-11 h-11 rounded-2xl ring-2 ring-white shadow-md flex items-center justify-center font-bold text-white transition-all duration-300 group-hover:scale-105 group-hover:shadow-lg"
            style={{ background: getAppIconBackground() }}
          >
            {renderAppIcon(iconName, 20)}
          </div>
        </div>
      </div>

      {/* 卡片主体内容区 */}
      <div className="pt-6.5 p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* 标题 */}
          <h3
            className="text-[15px] font-bold text-slate-900 group-hover:text-[#0131CD] transition-colors leading-snug tracking-tight truncate"
            title={item.title}
          >
            {item.title}
          </h3>

          {/* 描述说明：两行自适应优雅截断 */}
          <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed min-h-[34px]">
            {item.desc}
          </p>

          {/* 运行指标数据 */}
          <div className="text-[11.5px] text-slate-400 mt-2.5 font-medium flex items-center gap-2 truncate">
            <span>{usageCount.toLocaleString()} 次调用</span>
            <span className="text-slate-300">·</span>
            <span className="truncate">开发者: {authorName}</span>
          </div>
        </div>
      </div>

      {/* 底部 Footer：领域标签与智能启停联动态 */}
      <div className="border-t border-slate-100/80 px-4 py-2.5 flex items-center justify-between mt-auto bg-slate-50/30 group-hover:bg-[#E8EFFF]/20 transition-colors">
        <span className="text-xs font-semibold text-slate-700 tracking-tight">
          {categoryLabel}
        </span>

        {/* 悬浮快捷行动：默认显示绿色就绪，Hover 显示平滑展开的立即启动 */}
        <div className="flex items-center">
          <div className="group-hover:hidden flex items-center gap-1.5 text-[11.5px] text-[#080F35] font-medium transition-all">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B9FC01] animate-pulse"></span>
            <span>运行就绪</span>
          </div>

          <div className="hidden group-hover:flex items-center gap-1 text-xs font-semibold text-[#0131CD] animate-in fade-in slide-in-from-right-1 duration-150">
            <span>启动</span>
            <ArrowRight size={13} />
          </div>
        </div>
      </div>
    </div>
  );
};
