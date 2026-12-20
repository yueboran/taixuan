import React, { useState } from 'react';
import { AccountAnalytics } from './AccountAnalytics';
import { Share2, BarChart3, ArrowUpRight, RotateCw, Palette } from 'lucide-react';
import { WorkbenchTabIcon } from '../../brand/PlatformLogos';
import { MediaPublisherView, type PublisherSession } from '../mediaPublisher/MediaPublisherView';
import { ContentDesignStudio } from './ContentDesignStudio';

const tabs = [
  { id: 'discover', label: '信息处理台', icon: WorkbenchTabIcon },
  { id: 'design', label: '内容设计台', icon: Palette },
  { id: 'publish', label: '一键发布', icon: Share2 },
  { id: 'dashboard', label: '数据看板', icon: BarChart3 },
] as const;
type Tab = typeof tabs[number]['id'];

export function XiaohongshuWorkspace({ children, session, initialTab = 'discover' }: { children: React.ReactNode; session: PublisherSession; initialTab?: Tab }) {
  const [active, setActive] = useState<Tab>(initialTab);
  const [publisherVisited, setPublisherVisited] = useState(initialTab === 'publish');
  const [designVisited, setDesignVisited] = useState(initialTab === 'design');
  const select = (tab: Tab) => {
    setActive(tab);
    if (tab === 'publish') setPublisherVisited(true);
    if (tab === 'design') setDesignVisited(true);
  };

  return (
    <div className="xhs-workspace">
      <div className="xhs-workspace-toolbar">
        <div
          className="xhs-workspace-tabs"
          role="tablist"
          aria-label="小红书工作区"
          onKeyDown={(event) => {
            const index = tabs.findIndex((t) => t.id === active);
            const next =
              event.key === 'ArrowRight'
                ? (index + 1) % tabs.length
                : event.key === 'ArrowLeft'
                ? (index + tabs.length - 1) % tabs.length
                : event.key === 'Home'
                ? 0
                : event.key === 'End'
                ? tabs.length - 1
                : -1;
            if (next < 0) return;
            event.preventDefault();
            select(tabs[next].id);
            document.getElementById(`xhs-workspace-tab-${tabs[next].id}`)?.focus();
          }}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = active === tab.id;
            return (
              <button
                key={tab.id}
                id={`xhs-workspace-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`xhs-workspace-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => select(tab.id)}
                className={`xhs-subnav-btn ${isSelected ? 'is-active' : ''}`}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="xhs-workspace-auth">
          <div className="xhs-auth-divider" aria-hidden="true" />
          <span role="status" className="xhs-auth-label">
            授权状态：
            <strong
              className={`auth-status-tag ${
                session.auth.status === 'logged-in'
                  ? 'is-logged-in'
                  : session.auth.status === 'checking'
                  ? 'is-checking'
                  : session.auth.status === 'unknown'
                  ? 'is-unknown'
                  : 'is-not-logged-in'
              }`}
            >
              {session.auth.status === 'logged-in'
                ? ((session.auth as any).user ? `已登录 (${(session.auth as any).user})` : '已登录')
                : session.auth.status === 'checking'
                ? '正在检测…'
                : session.auth.status === 'unknown'
                ? '暂无法确认'
                : '未登录'}
            </strong>
          </span>

          {/* 授权登录胶囊按钮（对齐图1淡蓝紫背景高光胶囊） */}
          <button
            type="button"
            onClick={session.open}
            disabled={session.opening}
            className="xhs-auth-login-pill"
          >
            <span>{session.opening ? '正在打开…' : '授权登录'}</span>
            <ArrowUpRight size={14} className="shrink-0" />
          </button>

          {/* 重新检测胶囊按钮（对齐图1白底圆角边框胶囊） */}
          <button
            type="button"
            onClick={session.refresh}
            className="xhs-auth-refresh-pill"
          >
            <RotateCw size={13} className="shrink-0 text-[#080F35]/58" />
            <span>重新检测</span>
          </button>
        </div>
      </div>

      {session.auth.desktopUrl?.startsWith('/browser-desktop/') && (
        <p className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] px-4 py-3 text-sm text-[#0131CD]">
          <a href={session.auth.desktopUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
            打开浏览器桌面
          </a>
          <span className="ml-3 text-[#080F35]/58">在桌面中完成扫码登录或验证码，登录状态会自动保存。</span>
        </p>
      )}
      {session.auth.status === 'unknown' && (
        <p role="status" className="rounded-xl border border-[#C9C5FF] bg-[#C9C5FF] px-4 py-3 text-sm text-[#080F35]">
          {session.auth.message}
        </p>
      )}

      {tabs.map((tab) => (
        <section
          key={tab.id}
          id={`xhs-workspace-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`xhs-workspace-tab-${tab.id}`}
          hidden={active !== tab.id}
        >
          {tab.id === 'discover' ? (
            children
          ) : tab.id === 'design' ? (
            designVisited && <ContentDesignStudio session={session} onNavigateToPublish={() => select('publish')} />
          ) : tab.id === 'publish' ? (
            publisherVisited && <MediaPublisherView embedded session={session} />
          ) : (
            <AccountAnalytics active={active === 'dashboard'} session={session} />
          )}
        </section>
      ))}
    </div>
  );
}
