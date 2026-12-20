/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 现代浅色高透玻璃拟态头部组件 (Light Glassmorphism Header)
 */

import React from 'react';
import { Search, Settings, Maximize2 } from 'lucide-react';
import type { UserProfile } from '../../hooks/useAuth';
import { ShijuanLogo } from '../apps/pageStudio/ShijuanLogo';
import type { PageStudioTab } from '../apps/pageStudio/PageStudioView';
import { CangzhiLogo } from '../brand/CangzhiLogo';
import { BailieluobuLogo } from '../apps/socialMedia/BailieluobuLogo';
import { AppLogo } from '../brand/AppLogo';

interface AppHeaderProps {
  activeTabTitle: string;
  currentUser?: UserProfile | null;
  onNavigate?: (tab: string) => void;
  onLogout?: () => void;
  onOpenSearch?: () => void;
  pageStudioTab?: PageStudioTab;
  onPageStudioCommand?: (detail: { command: string; view?: PageStudioTab }) => void;
}

const SHIJUAN_TABS: Array<{ key: PageStudioTab; label: string }> = [
  { key: 'shelf', label: '书架' },
  { key: 'capture', label: '抓取列表' },
  { key: 'reader', label: '阅读器' },
  { key: 'writer', label: '写作' },
];

export const AppHeader: React.FC<AppHeaderProps> = ({
  activeTabTitle,
  currentUser,
  onNavigate,
  onOpenSearch,
  pageStudioTab = 'shelf',
  onPageStudioCommand,
}) => {
  const isShijuan = activeTabTitle === '拾卷';
  const isTaixuanNotes = activeTabTitle === '太玄手记' || activeTabTitle === '藏知';
  const isDaozang = activeTabTitle === '太玄道藏';
  const isWanxiang = activeTabTitle === '百猎罗捕' || activeTabTitle === '万象归枢' || activeTabTitle === '自媒体工作台';
  const isMarketplace = activeTabTitle === '太玄大殿' || activeTabTitle === '应用广场';
  const isWanbao = activeTabTitle === '万宝阁';
  const isMijing = activeTabTitle === '太玄秘境';
  const avatarInitial = (currentUser?.username || 'Z').slice(0, 1).toUpperCase();

  return (
    <header className="h-[60px] px-6 bg-gradient-to-r from-[#0131CD] to-[#080F35] border-b border-[#C9C5FF]/25 shadow-[0_4px_18px_rgba(8,15,53,0.18)] flex items-center justify-between gap-4 sticky top-0 z-40 select-none box-border shrink-0">
      {/* 左侧品牌标识区 */}
      <div className="flex items-center gap-2 text-xs font-medium text-white/85 shrink-0">
        {isShijuan ? (
          <div className="flex items-center gap-2.5" aria-label="拾卷">
            <span className="w-8 h-8 rounded-full bg-white/15 text-white flex items-center justify-center">
              <ShijuanLogo size={20} />
            </span>
            <span className="text-lg font-bold tracking-tight text-white relative -top-[1px]">拾卷</span>
          </div>
        ) : activeTabTitle === '太玄手记' || activeTabTitle === '藏知' ? (
          <div className="flex items-center gap-2.5" aria-label="太玄手记">
            <span className="w-8 h-8 rounded-full bg-white/15 text-white flex items-center justify-center">
              <CangzhiLogo size={20} />
            </span>
            <span className="text-[20px] font-bold text-white leading-none flex items-center tracking-normal">太玄手记</span>
          </div>
        ) : isWanxiang ? (
          <div className="flex items-center gap-2" aria-label="万象归枢">
            <span className="w-8 h-8 rounded-full bg-white/15 text-white flex items-center justify-center">
              <BailieluobuLogo size={20} />
            </span>
            <span className="text-[18px] font-bold tracking-tight text-white relative -top-[0.5px]">万象归枢</span>
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate?.('marketplace')}
              className="flex items-center gap-2.5 hover:opacity-90 transition-opacity cursor-pointer group"
              title="太玄 (返回太玄大殿)"
            >
              <AppLogo size={34} />
              <span className="text-white font-bold text-[18px] tracking-tight relative -top-[0.5px]">太玄</span>
            </button>
            <span className="text-[#B9FC01] text-[16px] font-bold relative -top-[1px]">/</span>
            <span className="text-white font-bold text-[17px] tracking-tight relative -top-[1px]">{activeTabTitle}</span>
          </div>
        )}
      </div>

      {/* 拾卷专属：左侧紧邻品牌区的嵌入式功能导航 Tab */}
      {isShijuan && (
        <nav className="flex-1 min-w-0 flex items-center gap-1.5 h-full" role="tablist" aria-label="拾卷功能导航">
          {SHIJUAN_TABS.map((item) => {
            const active = pageStudioTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onPageStudioCommand?.({ command: 'switch-tab', view: item.key })}
                className={`relative h-[38px] px-3.5 rounded-lg text-[13.5px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  active
                    ? 'bg-white/18 text-white font-bold shadow-2xs'
                    : 'text-white/75 hover:text-white hover:bg-white/10 font-medium'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-2.5 right-2.5 -bottom-[11px] h-[2.5px] rounded-full bg-gradient-to-r from-[#38BDF8] to-[#B9FC01]"
                  />
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* 太玄手记专属：知识库空间选择、嵌入式 Tab 与右侧动态操作插槽 */}
      {isTaixuanNotes && (
        <div
          id="taixuan-header-portal"
          className="flex-1 min-w-0 h-full flex items-center justify-between gap-3"
        />
      )}

      {/* 太玄道藏专属：嵌入式 Tab 与右侧动态操作插槽 */}
      {isDaozang && (
        <div
          id="daozang-header-portal"
          className="flex-1 min-w-0 h-full flex items-center justify-between gap-3"
        />
      )}

      {/* 万象归枢专属：一级平台 Tab 与浏览器代理插槽 */}
      {isWanxiang && (
        <div
          id="wanxiang-header-portal"
          className="flex-1 min-w-0 h-full flex items-center justify-between gap-2"
        />
      )}

      {/* 太玄大殿专属：一级 Tab 与右侧动态操作插槽 */}
      {isMarketplace && (
        <div
          id="marketplace-header-portal"
          className="flex-1 min-w-0 h-full flex items-center justify-between gap-3"
        />
      )}

      {/* 万宝阁专属：资源分类 Tab 与右侧动态操作插槽 */}
      {isWanbao && (
        <div
          id="wanbao-header-portal"
          className="flex-1 min-w-0 h-full flex items-center justify-between gap-3"
        />
      )}

      {/* 太玄秘境专属：一级 Tab 与右侧动态操作插槽 */}
      {isMijing && (
        <div
          id="mijing-header-portal"
          className="flex-1 min-w-0 h-full flex items-center justify-between gap-3"
        />
      )}

      {/* 右侧动态操作区 + 太玄中枢停靠空间 */}
      <div className="flex items-center gap-2 shrink-0">
        {isShijuan && (
          <div className="flex items-center gap-1.5 mr-1">
            <button
              type="button"
              onClick={() => {
                if (pageStudioTab === 'capture') onOpenSearch?.();
                else onPageStudioCommand?.({ command: 'focus-search' });
              }}
              title={pageStudioTab === 'shelf' ? '搜索书架' : pageStudioTab === 'reader' ? '搜索目录' : '全局搜索'}
              aria-label="搜索"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/85 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Search size={15} />
            </button>

            <button
              type="button"
              onClick={() => {
                if (pageStudioTab === 'reader') onPageStudioCommand?.({ command: 'open-typography' });
                else onNavigate?.('settings');
              }}
              title={pageStudioTab === 'reader' ? '阅读排版设置' : '工作台设置'}
              aria-label="设置"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/85 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Settings size={15} />
            </button>

            {pageStudioTab === 'reader' && (
              <button
                type="button"
                onClick={() => onPageStudioCommand?.({ command: 'toggle-fullscreen' })}
                title="阅读部分页面全屏"
                aria-label="全屏阅读"
                className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Maximize2 size={15} />
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate?.('profile')}
              title={currentUser?.username || '个人中心'}
              aria-label="个人中心"
              className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 border border-white/30 text-white text-xs font-bold flex items-center justify-center overflow-hidden transition-colors cursor-pointer ml-0.5"
            >
              {currentUser?.avatarUrl ? (
                <img src={currentUser.avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                avatarInitial
              )}
            </button>
          </div>
        )}

        {/* 右侧预留太玄中枢专属停靠空间 */}
        <div className="w-[54px] h-[54px] shrink-0" aria-hidden="true" />
      </div>
    </header>
  );
};
