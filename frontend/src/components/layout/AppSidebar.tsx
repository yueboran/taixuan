/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 现代浅色通透玻璃拟态侧边栏组件 (Light Glassmorphism Sidebar)
 * 具备发光药丸胶囊选中态、14px标准字号、浅色微光升级卡片与晶莹磨砂质感
 */

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  LayoutGrid,
  ListTodo,
  Workflow,
  BookmarkPlus,
  Compass,
  Bot,
  ChevronDown,
  Brain,
  PenLine,
  Target,
  Boxes,
  Scroll,
  TrendingUp,
  Search,
  PanelLeftClose,
  PanelLeft,
  MapPin,
  Layout,
  BookOpen,
  Share2,
  Box,
  FlaskConical,
  FolderArchive,
  Terminal,
  Video,
  Image,
  Mic,
} from 'lucide-react';
import type { UserProfile } from '../../hooks/useAuth';
import { ShijuanLogo } from '../apps/pageStudio/ShijuanLogo';
import { CangzhiLogo } from '../brand/CangzhiLogo';
import { BailieluobuLogo } from '../apps/socialMedia/BailieluobuLogo';
import { TaixuanDadianLogo } from '../brand/TaixuanDadianLogo';
import { XuanmenWendaoLogo } from '../brand/XuanmenWendaoLogo';
import { TaixuanYanzhenLogo } from '../brand/TaixuanYanzhenLogo';
import { WanbaogeLogo } from '../brand/WanbaogeLogo';
import { TaixuanDaocangLogo } from '../brand/TaixuanDaocangLogo';
import { TaixuanMijingLogo } from '../brand/TaixuanMijingLogo';
import { AppLogo } from '../brand/AppLogo';
import { BrandLockup } from '../brand/BrandLockup';
import { AccountMenu } from './AccountMenu';

export interface SubNavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

export interface NavGroupItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  isGroup?: boolean;
  children?: SubNavItem[];
}

// 侧边栏导航结构配置
export const NAV_ITEMS: NavGroupItem[] = [
  { key: 'marketplace', label: '太玄大殿', icon: TaixuanDadianLogo },
  { key: 'agent-chat', label: '玄门问道', icon: XuanmenWendaoLogo },
  { key: 'free-canvas', label: '太玄演阵', icon: TaixuanYanzhenLogo },
  { key: 'personal-knowledge', label: '太玄手记', icon: CangzhiLogo },
  { key: 'todos', label: '事件跟踪', icon: Workflow },
  { key: 'prompt-skills', label: '太玄道藏', icon: TaixuanDaocangLogo },
  { key: 'business-mvp', label: '太玄秘境', icon: TaixuanMijingLogo },
  { key: 'page-studio', label: '拾卷', icon: ShijuanLogo },
  { key: 'social-media', label: '万象归枢', icon: BailieluobuLogo },
  { key: 'material-library', label: '万宝阁', icon: WanbaogeLogo },
  {
    key: 'apps',
    label: '应用合集',
    icon: Boxes,
    isGroup: true,
    children: [
      { key: 'footprint-map', label: '华夏足迹', icon: MapPin },
      { key: 'model-studio', label: '星维智模', icon: Box },
      { key: 'personality-test', label: '性格测试', icon: Brain },
      { key: 'video-studio', label: '视频生成测试', icon: Video },
      { key: 'image-studio', label: '图片生成测试', icon: Image },
      { key: 'voice-studio', label: '语音测试', icon: Mic },
    ],
  },
];

// 3D Text Flip 悬停翻转映射配置表 (默认名称 <-> 翻转功能名称)
export const NAV_FLIP_MAP: Record<string, string> = {
  'marketplace': '应用广场',
  'agent-chat': '对话智能体',
  'free-canvas': '自由画布',
  'personal-knowledge': '个人知识库',
  'prompt-skills': '提示词-工具-skills',
  'business-mvp': '商业分析实验室',
  'social-media': '自媒体工作台',
  'page-studio': '电子书工作台',
  'material-library': '素材库',
};


interface AppSidebarProps {
  activeTab: string;
  onNavigate: (tab: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  currentUser?: UserProfile | null;
  onOpenSearch?: () => void;
  onLogout: () => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeTab,
  onNavigate,
  collapsed,
  onToggleCollapse,
  currentUser,
  onOpenSearch,
  onLogout,
}) => {
  // 控制一级菜单展开状态（默认展开应用合集）
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    apps: true,
  });

  // 当外部导航到子项时，自动展开对应的一级分组
  useEffect(() => {
    NAV_ITEMS.forEach((item) => {
      if (item.isGroup && item.children) {
        if (item.children.some((child) => child.key === activeTab)) {
          setExpandedGroups((prev) => ({ ...prev, [item.key]: true }));
        }
      }
    });
  }, [activeTab]);

  const toggleGroup = (groupKey: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  return (
    <aside
      className={`app-sidebar ${
        collapsed ? 'collapsed' : ''
      } transition-all duration-200 border-r border-[#C9C5FF]/25 bg-gradient-to-b from-[#0131CD] via-[#0131CD] to-[#080F35] text-white flex flex-col justify-between select-none shrink-0 sticky top-0 h-screen z-40`}
      style={{
        width: collapsed ? '64px' : '276px',
      }}
    >
      {/* 顶部 Header：品牌标准横版组合标 (通透融入深蓝渐变顶栏) 与折叠侧边栏按钮 */}
      <div className="h-16 px-3 flex items-center justify-between border-b border-white/15 shrink-0 box-border">
        {!collapsed ? (
          <>
            {/* 品牌标准横版组合标 */}
            <button
              type="button"
              onClick={() => onNavigate('marketplace')}
              className="flex items-center px-1 py-1 rounded-xl hover:bg-white/8 transition-all cursor-pointer group"
              title="太玄 TAIXUAN (切换工作区 / 太玄大殿)"
            >
              <BrandLockup height={46} />
            </button>

            {/* 右侧：折叠侧边栏按钮 */}
            <button
              type="button"
              onClick={onToggleCollapse}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white/80 hover:text-[#B9FC01] hover:bg-white/12 transition-all cursor-pointer shrink-0"
              title="收起侧边栏"
            >
              <PanelLeftClose size={17} />
            </button>
          </>
        ) : (
          /* 折叠态顶部精致 Logo 与展开交互（直接裸放，不套外圆框） */
          <div className="w-full flex justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="p-1 rounded-xl hover:bg-white/10 transition-all cursor-pointer flex items-center justify-center"
              title="太玄 (点击展开侧边栏)"
            >
              <AppLogo size={34} />
            </button>
          </div>
        )}
      </div>

      {/* 导航菜单列表（优化图标基准尺寸：一级 22-25px，二级 20-22px，浅色微光发光药丸激活态） */}
      <div className="p-2.5 flex-1 overflow-y-auto flex flex-col gap-1 overflow-x-hidden">
        {/* 顶部直达导航项 */}
        {NAV_ITEMS.filter((item) => !item.isGroup).map((item) => {
          const Icon = item.icon;
          const isActive =
            activeTab === item.key ||
            (item.key === 'personal-knowledge' &&
              (['personal-knowledge', 'journal', 'knowledge-collector', 'biography', 'business-analysis'].includes(activeTab) || activeTab.startsWith('kb-')));

          // 统一使用纯白色线框图标规范：一级导航图标尺寸为 20px（与“应用合集”对齐）
          const iconSize = 20;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate(item.key)}
              title={NAV_FLIP_MAP[item.key] ? `${item.label} / ${NAV_FLIP_MAP[item.key]}` : item.label}
              className={`nav-item-btn w-full flex items-center ${
                collapsed ? 'justify-center px-0' : 'justify-start px-3'
              } py-2.5 rounded-xl transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-white text-[#0131CD] font-bold shadow-[0_6px_18px_rgba(8, 15, 53, 0.26)] border border-white relative before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[4px] before:bg-[#B9FC01] before:rounded-r'
                  : 'text-white/90 hover:bg-white/12 hover:text-white font-semibold border border-transparent'
              }`}
            >
              <div
                className={`w-7 h-7 shrink-0 flex items-center justify-center rounded-full transition-colors ${
                  isActive
                    ? 'bg-[#E8EFFF] text-[#0131CD]'
                    : 'bg-white/15 text-white'
                }`}
              >
                <Icon size={iconSize} />
              </div>
              {!collapsed && (
                NAV_FLIP_MAP[item.key] ? (
                  /* 3D Text Flip：默认正面显示东方意境名称，悬停沿 X 轴翻面显示业务功能名称 */
                  <div className="ml-3 flex-1 min-w-0 flip-text-container h-6 leading-6 text-[16px] font-semibold tracking-tight">
                    <span className="flip-text-front whitespace-nowrap font-semibold">{item.label}</span>
                    <span
                      className={`flip-text-back whitespace-nowrap font-bold ${
                        isActive ? 'text-[#0131CD]' : 'text-[#C9C5FF]'
                      }`}
                    >
                      {NAV_FLIP_MAP[item.key]}
                    </span>
                  </div>
                ) : (
                  <span className="ml-3 flex-1 min-w-0 text-left whitespace-nowrap leading-6 text-[16px] font-semibold tracking-tight">{item.label}</span>
                )
              )}
            </button>
          );
        })}

        {/* 一级菜单与应用合集分组间距 */}
        {!collapsed && <div className="my-1.5 border-t border-white/15" />}

        {NAV_ITEMS.filter((item) => item.isGroup).map((item) => {
          const Icon = item.icon;
          const isChildActive = item.children?.some((c) => c.key === activeTab) ?? false;
          const isExpanded = expandedGroups[item.key] ?? false;

          return (
            <div key={item.key} className="flex flex-col gap-0.5 my-0.5">
              {/* 分组展开/折叠主按钮 */}
              <button
                type="button"
                onClick={() => {
                  if (collapsed) {
                    onToggleCollapse();
                    setExpandedGroups((prev) => ({ ...prev, [item.key]: true }));
                  } else {
                    toggleGroup(item.key);
                  }
                }}
                title={item.label}
                className={`w-full flex items-center ${
                  collapsed ? 'justify-center px-0' : 'justify-between px-3'
                } py-2.5 rounded-xl transition-colors duration-150 cursor-pointer ${
                  isChildActive
                    ? 'text-white font-bold bg-white/12'
                    : 'text-white/90 hover:bg-white/12 hover:text-white font-semibold'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={`w-7 h-7 shrink-0 flex items-center justify-center rounded-full ${
                      isChildActive ? 'bg-[#B9FC01] text-[#080F35]' : 'bg-white/15 text-white'
                    }`}
                  >
                    <Icon size={20} />
                  </div>
                  {!collapsed && (
                    <span className="whitespace-nowrap leading-6 text-[16px] font-semibold tracking-tight">{item.label}</span>
                  )}
                </div>

                {!collapsed && (
                  <div className="text-white/75 transition-transform duration-200">
                    <ChevronDown
                      size={16}
                      className={`transform transition-transform duration-200 ${
                        isExpanded ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </div>
                )}
              </button>

              {/* 二级子菜单列表 */}
              {!collapsed && isExpanded && item.children && (
                <div className="ml-3 pl-2.5 py-0.5 flex flex-col gap-1 border-l-2 border-white/25 my-0.5">
                  {item.children.map((child) => {
                    const ChildIcon = child.icon;
                    const isSubActive = activeTab === child.key;
                    const isSubBrand = ['business-mvp', 'page-studio', 'social-media', 'material-library'].includes(child.key);
                    const childIconSize = isSubBrand ? 22 : 18;

                    return (
                      <button
                        key={child.key}
                        type="button"
                        onClick={() => onNavigate(child.key)}
                        title={NAV_FLIP_MAP[child.key] ? `${child.label} / ${NAV_FLIP_MAP[child.key]}` : child.label}
                        className={`nav-item-btn w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl transition-all duration-150 cursor-pointer ${
                          isSubActive
                            ? 'bg-white text-[#0131CD] font-bold shadow-sm border border-white relative before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3.5px] before:bg-[#B9FC01] before:rounded-r'
                            : 'text-white/85 hover:bg-white/12 hover:text-white font-semibold border border-transparent'
                        }`}
                      >
                        <div
                          className={`w-6 h-6 shrink-0 flex items-center justify-center rounded-full ${
                            isSubActive ? 'bg-[#E8EFFF] text-[#0131CD]' : 'bg-white/15 text-white'
                          }`}
                        >
                          <ChildIcon size={childIconSize} />
                        </div>
                        {NAV_FLIP_MAP[child.key] ? (
                          <div className="flex-1 min-w-0 flip-text-container h-5 leading-5 text-[15.5px] font-semibold tracking-tight">
                            <span className="flip-text-front whitespace-nowrap font-semibold">{child.label}</span>
                            <span
                              className={`flip-text-back whitespace-nowrap font-bold ${
                                isSubActive ? 'text-[#0131CD]' : 'text-[#C9C5FF]'
                              }`}
                            >
                              {NAV_FLIP_MAP[child.key]}
                            </span>
                          </div>
                        ) : (
                          <span className="flex-1 min-w-0 text-left whitespace-nowrap leading-5 text-[15.5px] font-semibold tracking-tight">{child.label}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 底部功能区：开发日志与账号菜单 */}
      <div className="p-2.5 border-t border-white/15 shrink-0 flex flex-col gap-1.5">
        {/* 临时按钮：开发日志 */}
        <button
          type="button"
          onClick={() => onNavigate('dev-changelog')}
          title="开发日志与演进时光轴"
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-0' : 'justify-start px-2.5'
          } py-2 rounded-xl transition-all duration-150 cursor-pointer ${
            activeTab === 'dev-changelog'
              ? 'bg-white text-[#0131CD] font-bold shadow-sm border border-white'
              : 'text-white/90 hover:bg-white/12 hover:text-white font-semibold border border-dashed border-white/30 hover:border-[#B9FC01]/70'
          }`}
        >
          <div
            className={`w-6 h-6 shrink-0 flex items-center justify-center ${
              activeTab === 'dev-changelog' ? 'text-[#0131CD]' : 'text-[#B9FC01]'
            }`}
          >
            <Terminal size={17} />
          </div>
          {!collapsed && (
            <div className="ml-2 flex items-center justify-between flex-1 min-w-0">
              <span className="text-[14px] tracking-tight truncate">开发日志</span>
              <span className="text-[10px] text-[#080F35] bg-[#B9FC01] px-1.5 py-0.2 rounded font-mono font-bold">
                Dev
              </span>
            </div>
          )}
        </button>

        <AccountMenu currentUser={currentUser} collapsed={collapsed} onNavigate={onNavigate} onLogout={onLogout}/>
      </div>
    </aside>
  );
};
