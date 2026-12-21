import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  XiaohongshuBrandIcon,
  GithubBrandIcon,
  AlibabaBrandIcon,
  XianyuBrandIcon,
  TwitterXBrandIcon,
  BossZhipinBrandIcon,
  AiAgentsBrandIcon,
  RedditBrandIcon,
  WechatMpBrandIcon,
} from '../../brand/PlatformLogos';
import { GithubWorkspace } from './GithubWorkspace';
import { AlibabaWorkspace } from './AlibabaWorkspace';
import { XianyuWorkspace } from './XianyuWorkspace';
import { TwitterWorkspace } from './TwitterWorkspace';
import { BossWorkspace } from './BossWorkspace';
import { AiHubWorkspace } from './AiHubWorkspace';
import { RedditWorkspace } from './reddit/RedditWorkspace';
import { WechatWorkspace } from './WechatWorkspace';
import { BrowserNetworkSettings } from './BrowserNetworkSettings';

// 多平台工作台矩阵定义（引入高保真彩色品牌图标）
const platforms = [
  { id: 'xiaohongshu', name: '小红书', icon: XiaohongshuBrandIcon, description: '标记我的生活、小红书笔记灵感发现与智能审核', connected: true },
  { id: 'ai-agents', name: 'AI聚合', icon: AiAgentsBrandIcon, description: '前沿大模型代理矩阵、前沿热点AI资讯与全域工具AI导航聚合中枢', connected: true },
  { id: 'github', name: 'GitHub', icon: GithubBrandIcon, description: '双引擎技术热点猎捕、星速分析与独立沙箱', connected: true },
  { id: 'reddit', name: 'Reddit', icon: RedditBrandIcon, description: '全球前沿极客社区情报猎捕、Subreddit 分类研判与本地混元精译审批工作台', connected: true },
  { id: '1688', name: '1688', icon: AlibabaBrandIcon, description: '源头厂牌货源猎捕、爆品代发比价与利润率核算', connected: true },
  { id: 'xianyu', name: '闲鱼', icon: XianyuBrandIcon, description: '二手爆款捡漏猎捕、公允差价溢价与极速转卖', connected: true },
  { id: 'x', name: 'X (Twitter)', icon: TwitterXBrandIcon, description: '全球前沿AI科技推文情报猎捕与大V动向追踪', connected: true },
  { id: 'boss', name: 'BOSS直聘', icon: BossZhipinBrandIcon, description: '基于大模型与浏览器代理的招聘岗位智能猎捕与求职追踪', connected: true },
  { id: 'wechat', name: '微信公众号', icon: WechatMpBrandIcon, description: '微信公众号文章抓取、图文内容编辑与定时快速代理发布', connected: true },
] as const;

type PlatformId = (typeof platforms)[number]['id'];
const storageKey = 'social-workbench-platforms-v2';

function readTabs(): PlatformId[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]');
    const defaultTabs: PlatformId[] = ['xiaohongshu', 'ai-agents', 'github', 'reddit', '1688', 'xianyu', 'x', 'boss', 'wechat'];
    if (Array.isArray(saved) && saved.length > 0) {
      // 保持核心工作台始终可用
      const merged = Array.from(new Set([...defaultTabs, ...(saved as PlatformId[]).filter((id) => platforms.some((p) => p.id === id))]));
      return merged as PlatformId[];
    }
    return defaultTabs;
  } catch {
    return ['xiaohongshu', 'ai-agents', 'github', 'reddit', '1688', 'xianyu', 'x', 'boss', 'wechat'];
  }
}

export function SocialWorkspaceTabs({ children, initialPlatform = 'xiaohongshu' }: { children: React.ReactNode; initialPlatform?: PlatformId }) {
  const [tabs] = useState<PlatformId[]>(() => {
    const initial = readTabs();
    if (!initial.includes(initialPlatform) && platforms.some(p => p.id === initialPlatform)) {
      return [...initial, initialPlatform];
    }
    return initial;
  });
  const [active, setActive] = useState<PlatformId>(initialPlatform);
  const [headerPortal, setHeaderPortal] = useState<HTMLElement | null>(null);
  const tablist = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // 定位顶部蓝色标题栏的万象归枢 Portal 容器
  useEffect(() => {
    const resolvePortal = () => setHeaderPortal(document.getElementById('wanxiang-header-portal'));
    resolvePortal();
    const rafId = window.requestAnimationFrame(resolvePortal);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // 鼠标按住拖拽滑动 (Drag to Scroll) 状态控制
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);
  const dragDistanceRef = useRef(0);
  const [isGrabbing, setIsGrabbing] = useState(false);

  const handleMouseDown = (e: React.MouseEvent) => {
    // 仅响应鼠标左键拖拽
    if (e.button !== 0 || !scrollContainerRef.current) return;
    isDraggingRef.current = true;
    startXRef.current = e.pageX - scrollContainerRef.current.offsetLeft;
    scrollLeftRef.current = scrollContainerRef.current.scrollLeft;
    dragDistanceRef.current = 0;
    setIsGrabbing(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !scrollContainerRef.current) return;
    const x = e.pageX - scrollContainerRef.current.offsetLeft;
    const walk = x - startXRef.current;
    dragDistanceRef.current = Math.abs(walk);
    scrollContainerRef.current.scrollLeft = scrollLeftRef.current - walk;
  };

  const handleMouseUpOrLeave = () => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      setIsGrabbing(false);
    }
  };

  // 支持鼠标滚轮横向滑动
  const handleWheel = (e: React.WheelEvent) => {
    if (!scrollContainerRef.current) return;
    if (e.deltaY !== 0) {
      scrollContainerRef.current.scrollLeft += e.deltaY;
    }
  };

  function handleKeys(event: React.KeyboardEvent) {
    let index = tabs.indexOf(active);
    if (event.key === 'ArrowRight') index = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') index = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = tabs.length - 1;
    else return;
    event.preventDefault();
    setActive(tabs[index]);
    tablist.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
  }

  // 顶部蓝色标题栏嵌入式一级 Tab 与右侧动态操作（浏览器代理）
  const portalPlatformBar = (
    <div className="flex items-center justify-between gap-2 w-full h-full min-w-0">
      <div
        ref={scrollContainerRef}
        className={`flex-1 min-w-0 h-full flex items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          isGrabbing ? 'cursor-grabbing select-none' : 'cursor-grab'
        }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        onWheel={handleWheel}
      >
        <div
          className="flex items-center gap-1 h-full"
          ref={tablist}
          role="tablist"
          aria-label="自媒体平台"
          onKeyDown={handleKeys}
        >
          {tabs.map((id) => {
            const platform = platforms.find((p) => p.id === id);
            if (!platform) return null;
            const Icon = platform.icon;
            const isSelected = active === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`social-platform-${id}`}
                aria-controls={`social-platform-panel-${id}`}
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={(e) => {
                  // 如果拖拽位移大于 5 像素，判定为拖动滚动，不触发标签切换
                  if (dragDistanceRef.current > 5) {
                    e.preventDefault();
                    return;
                  }
                  setActive(id);
                }}
                className={`relative h-[38px] px-3.5 rounded-lg text-[13.5px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
                  isSelected
                    ? 'bg-white/18 text-white font-bold shadow-2xs'
                    : 'text-white/75 hover:text-white hover:bg-white/10 font-medium'
                }`}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{platform.name}</span>
                {!platform.connected && (
                  <small className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-white/80 font-normal">
                    待接入
                  </small>
                )}
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute left-2.5 right-2.5 -bottom-[11px] h-[2.5px] rounded-full bg-gradient-to-r from-[#38BDF8] to-[#B9FC01]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 右侧动态操作区：浏览器代理按钮 */}
      <div className="flex items-center gap-2 shrink-0 pl-2 border-l border-white/15">
        <BrowserNetworkSettings label="浏览器代理" variant="header" />
      </div>
    </div>
  );

  return (
    <>
      {headerPortal ? (
        createPortal(portalPlatformBar, headerPortal)
      ) : (
        <div className="social-platform-bar">
          {/* 左侧可拖拽滑动的 Tab 列表容器：超出区域时可鼠标按住拖拽滑动或滚轮平移 */}
          <div
            ref={scrollContainerRef}
            className={`social-platform-scroll-area ${isGrabbing ? 'is-grabbing' : ''}`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
            onWheel={handleWheel}
          >
            <div className="social-platform-tabs" ref={tablist} role="tablist" aria-label="自媒体平台" onKeyDown={handleKeys}>
              {tabs.map((id) => {
                const platform = platforms.find((p) => p.id === id);
                if (!platform) return null;
                const Icon = platform.icon;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`social-platform-${id}`}
                    aria-controls={`social-platform-panel-${id}`}
                    aria-selected={active === id}
                    tabIndex={active === id ? 0 : -1}
                    onClick={(e) => {
                      // 如果拖拽位移大于 5 像素，判定为拖动滚动，不触发标签切换
                      if (dragDistanceRef.current > 5) {
                        e.preventDefault();
                        return;
                      }
                      setActive(id);
                    }}
                    className={`social-platform-tab-item ${active === id ? 'is-active' : ''}`}
                  >
                    <Icon size={21} aria-hidden="true" />
                    <span className="platform-name">{platform.name}</span>
                    {active === id && <small className="platform-badge">{platform.connected ? '信息处理台' : '待接入'}</small>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 右侧固定区域：浏览器代理按钮在最右端固定，左侧带有精致的分界竖线 */}
          <div className="social-platform-fixed-right">
            <div className="social-platform-divider" aria-hidden="true" />
            <BrowserNetworkSettings label="浏览器代理" />
          </div>
        </div>
      )}

      {platforms
        .filter((p) => tabs.includes(p.id))
        .map((platform) => (
          <section
            key={platform.id}
            role="tabpanel"
            id={`social-platform-panel-${platform.id}`}
            aria-labelledby={`social-platform-${platform.id}`}
            hidden={active !== platform.id}
            tabIndex={0}
          >
            {platform.id === 'github' ? (
              <GithubWorkspace active={active === 'github'} />
            ) : platform.id === 'reddit' ? (
              <RedditWorkspace active={active === 'reddit'} />
            ) : platform.id === '1688' ? (
              <AlibabaWorkspace active={active === '1688'} />
            ) : platform.id === 'xianyu' ? (
              <XianyuWorkspace active={active === 'xianyu'} />
            ) : platform.id === 'x' ? (
              <TwitterWorkspace active={active === 'x'} />
            ) : platform.id === 'boss' ? (
              <BossWorkspace active={active === 'boss'} />
            ) : platform.id === 'wechat' ? (
              <WechatWorkspace active={active === 'wechat'} />
            ) : platform.id === 'ai-agents' ? (
              <AiHubWorkspace active={active === 'ai-agents'} />
            ) : platform.connected ? (
              children
            ) : (
              <div className="social-platform-placeholder">
                <platform.icon size={28} aria-hidden="true" />
                <h2>{platform.name}工作台</h2>
                <p>平台尚未接入，暂不支持采集与发布。接入后将在此展示对应工作台。</p>
                <button type="button" className="workbench-text-action" onClick={() => setActive('xiaohongshu')}>
                  返回小红书工作台
                </button>
              </div>
            )}
          </section>
        ))}
    </>
  );
}
