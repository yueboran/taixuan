import React, { useState } from 'react';
import { Bot, Flame, Compass, Sparkles, Activity, Layers } from 'lucide-react';
import { AIAgentsWorkspace } from './AIAgentsWorkspace';
import { AiNewsWorkspace } from './AiNewsWorkspace';
import { AiNavigationView } from '../../views/AiNavigationView';

// 二级 Tab 列表定义：AI代理、AI资讯、AI导航
const AI_HUB_TABS = [
  { id: 'agents', label: 'AI代理', icon: Bot, description: '8大主流前沿大模型圆桌协同与多浏览器代理矩阵' },
  { id: 'news', label: 'AI资讯', icon: Flame, description: '全球前沿AI动态、深度模型解读与突发快讯情报' },
  { id: 'navigation', label: 'AI导航', icon: Compass, description: '精选全领域AI工具库、生产力神兵与开发利器' },
] as const;

type AiHubTabId = (typeof AI_HUB_TABS)[number]['id'];

interface AiHubWorkspaceProps {
  active?: boolean;
  initialTab?: AiHubTabId;
}

/**
 * AI聚合工作台容器组件
 * 包含二级导航：AI代理、AI资讯、AI导航
 * 样式严格对齐图2规范（.xhs-workspace-toolbar + .xhs-workspace-tabs + .xhs-subnav-btn）
 */
export function AiHubWorkspace({ active = true, initialTab = 'agents' }: AiHubWorkspaceProps) {
  const [currentTab, setCurrentTab] = useState<AiHubTabId>(initialTab);
  
  // 保持子视图已访问状态缓存，避免频繁切换导致各工作台内部交互与滚动状态丢失
  const [newsVisited, setNewsVisited] = useState(initialTab === 'news');
  const [navVisited, setNavVisited] = useState(initialTab === 'navigation');

  const handleSelectTab = (tabId: AiHubTabId) => {
    setCurrentTab(tabId);
    if (tabId === 'news') setNewsVisited(true);
    if (tabId === 'navigation') setNavVisited(true);
  };

  return (
    <div className="xhs-workspace ai-hub-container">
      {/* 顶部二级导航工具条：严格对齐图2样式 */}
      <div className="xhs-workspace-toolbar">
        <div
          className="xhs-workspace-tabs"
          role="tablist"
          aria-label="AI聚合工作台二级导航"
          onKeyDown={(event) => {
            const index = AI_HUB_TABS.findIndex((t) => t.id === currentTab);
            const next =
              event.key === 'ArrowRight'
                ? (index + 1) % AI_HUB_TABS.length
                : event.key === 'ArrowLeft'
                ? (index + AI_HUB_TABS.length - 1) % AI_HUB_TABS.length
                : event.key === 'Home'
                ? 0
                : event.key === 'End'
                ? AI_HUB_TABS.length - 1
                : -1;
            if (next < 0) return;
            event.preventDefault();
            handleSelectTab(AI_HUB_TABS[next].id);
            document.getElementById(`ai-hub-tab-${AI_HUB_TABS[next].id}`)?.focus();
          }}
        >
          {AI_HUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const isSelected = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`ai-hub-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`ai-hub-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => handleSelectTab(tab.id)}
                className={`xhs-subnav-btn ${isSelected ? 'is-active' : ''}`}
                title={tab.description}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 右侧协同中枢状态与微件 */}
        <div className="xhs-workspace-auth">
          <div className="xhs-auth-divider" aria-hidden="true" />
          <span role="status" className="xhs-auth-label">
            矩阵协同：
            <strong className="auth-status-tag is-logged-in">
              8大模型就绪
            </strong>
          </span>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E8EFFF] border border-[#C9C5FF]/80 text-[12px] text-[#080F35]/58 font-medium">
            <Sparkles size={14} className="text-[#080F35] animate-pulse" />
            <span>AI生态聚合网</span>
          </div>
        </div>
      </div>

      {/* 二级 Tab 内容区 1：AI代理 */}
      <section
        id="ai-hub-panel-agents"
        role="tabpanel"
        aria-labelledby="ai-hub-tab-agents"
        hidden={currentTab !== 'agents'}
        className="ai-hub-tab-panel"
      >
        <AIAgentsWorkspace active={active && currentTab === 'agents'} />
      </section>

      {/* 二级 Tab 内容区 2：AI资讯 */}
      {newsVisited && (
        <section
          id="ai-hub-panel-news"
          role="tabpanel"
          aria-labelledby="ai-hub-tab-news"
          hidden={currentTab !== 'news'}
          className="ai-hub-tab-panel"
        >
          <AiNewsWorkspace />
        </section>
      )}

      {/* 二级 Tab 内容区 3：AI导航 */}
      {navVisited && (
        <section
          id="ai-hub-panel-navigation"
          role="tabpanel"
          aria-labelledby="ai-hub-tab-navigation"
          hidden={currentTab !== 'navigation'}
          className="ai-hub-tab-panel"
        >
          <div className="bg-white rounded-2xl border border-[#C9C5FF]/80 p-4 sm:p-6 shadow-sm min-h-[600px]">
            <AiNavigationView />
          </div>
        </section>
      )}
    </div>
  );
}
