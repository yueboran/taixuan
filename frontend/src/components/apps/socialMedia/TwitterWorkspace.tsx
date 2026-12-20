import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  ShieldCheck,
  Flame,
  Sparkles,
  RefreshCw,
  BookmarkPlus,
  BookmarkCheck,
  Check,
  Compass,
  ArrowUpRight,
  Clock,
  Languages,
  Repeat2,
  Heart,
  Send,
  FileText,
  Edit3,
  Trash2,
  X as CloseIcon,
  ChevronLeft,
  ChevronRight,
  Share2,
  BarChart3,
  RotateCw,
  Eye,
  TrendingUp,
  Search,
  CheckCircle2,
  AlertCircle,
  Play,
  SlidersHorizontal,
  Square,
  Globe,
  User,
  Hash,
  Terminal,
  Bookmark,
  Palette,
} from 'lucide-react';
import { WorkbenchTabIcon } from '../../brand/PlatformLogos';
import { MediaPublisherView, type PublisherSession } from '../mediaPublisher/MediaPublisherView';
import { AccountAnalytics } from './AccountAnalytics';
import { ContentDesignStudio } from './ContentDesignStudio';

// 二级导航 Tab 定义（信息处理台 / 内容设计台 / 一键发布 / 数据看板）
const SUB_TABS = [
  { id: 'discover', label: '信息处理台', icon: WorkbenchTabIcon },
  { id: 'design', label: '内容设计台', icon: Palette },
  { id: 'publish', label: '一键发布', icon: Share2 },
  { id: 'dashboard', label: '数据看板', icon: BarChart3 },
] as const;

export type TwitterSubTab = (typeof SUB_TABS)[number]['id'];

export interface TweetItem {
  id: string;
  author: string;
  handle: string;
  avatar?: string;
  avatarText?: string;
  isVerified?: boolean;
  content: string;
  url: string;
  retweets: number;
  likes: number;
  views: number;
  velocityPerDay: number;
  publishedAt?: string;
  dateRaw?: string;
  category?: string;
  tags?: string[];
  status: 'pending' | 'approved' | 'favorited' | 'ignored';
  instructions?: string;
  images?: string[];
}

interface WorkflowTask {
  status: 'idle' | 'running' | 'done' | 'failed';
  progress: number;
  total: number;
  message: string;
  startedAt: string | null;
  rules: any;
  logs: string[];
}

/** 3D 推特科技灵感矢量插画 */
function TwitterDiscoveryIllustration() {
  return (
    <div className="hidden md:block absolute right-2 lg:right-6 top-1/2 -translate-y-1/2 w-48 h-36 pointer-events-none select-none opacity-85 z-0">
      <svg viewBox="0 0 220 150" className="w-full h-full drop-shadow-sm" fill="none">
        <defs>
          <linearGradient id="twDocGrad1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#E8EFFF" stopOpacity="0.7" />
          </linearGradient>
          <linearGradient id="twDocGrad2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E8EFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#C9C5FF" stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id="twGlassGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C9C5FF" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#0131CD" stopOpacity="0.25" />
          </linearGradient>
          <linearGradient id="twRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C9C5FF" />
            <stop offset="100%" stopColor="#080F35" />
          </linearGradient>
        </defs>

        {/* 柔和天青微光晕 */}
        <circle cx="115" cy="75" r="48" fill="#C9C5FF" fillOpacity="0.15" filter="blur(16px)" />

        {/* 漂浮卡片 1 */}
        <g transform="rotate(-8 100 70)">
          <rect x="62" y="32" width="76" height="90" rx="14" fill="url(#twDocGrad1)" stroke="#FFFFFF" strokeWidth="2.5" />
          <line x1="76" y1="50" x2="114" y2="50" stroke="#C9C5FF" strokeWidth="3" strokeLinecap="round" />
          <line x1="76" y1="62" x2="124" y2="62" stroke="#C9C5FF" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="76" y1="74" x2="108" y2="74" stroke="#C9C5FF" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* 漂浮主卡片 */}
        <g transform="rotate(5 120 75)">
          <rect x="82" y="34" width="82" height="94" rx="16" fill="url(#twDocGrad2)" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="104" cy="54" r="8" fill="#0131CD" fillOpacity="0.3" />
          <line x1="118" y1="54" x2="148" y2="54" stroke="#0131CD" strokeWidth="3" strokeLinecap="round" />
          <line x1="96" y1="72" x2="150" y2="72" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.7" />
          <line x1="96" y1="84" x2="140" y2="84" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.7" />
          <line x1="96" y1="96" x2="128" y2="96" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.7" />
        </g>

        {/* 3D 探测雷达透镜 */}
        <g transform="translate(22, -4)">
          <circle cx="125" cy="74" r="28" fill="url(#twGlassGrad)" stroke="url(#twRing)" strokeWidth="4" />
          <path d="M108,61 A21,21 0 0,1 136,53" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.9" />
          <rect x="144" y="93" width="9" height="34" rx="4.5" transform="rotate(-45 144 93)" fill="#080F35" stroke="#080F35" strokeWidth="1.5" />
          <rect x="145" y="94" width="3" height="30" rx="1.5" transform="rotate(-45 144 93)" fill="#C9C5FF" fillOpacity="0.85" />
        </g>

        {/* 悬浮晶芒 */}
        <circle cx="48" cy="45" r="3" fill="#C9C5FF" fillOpacity="0.8" />
        <circle cx="180" cy="58" r="3" fill="#0131CD" fillOpacity="0.8" />
      </svg>
    </div>
  );
}

/** 富文本推文内容渲染：高亮 #话题 与 @提及 */
function FormattedTweetContent({ content }: { content: string }) {
  if (!content) return null;
  const parts = content.split(/(#[^\s#]+|@[a-zA-Z0-9_]+)/g);
  return (
    <div className="text-[15px] leading-relaxed text-[#080F35]/86 whitespace-pre-wrap break-words select-text">
      {parts.map((part, index) => {
        if (part.startsWith('#')) {
          return (
            <span key={index} className="text-[#0131CD] font-semibold hover:underline cursor-pointer mr-1 inline-block">
              {part}
            </span>
          );
        }
        if (part.startsWith('@')) {
          return (
            <span key={index} className="text-[#0131CD] font-semibold hover:underline cursor-pointer mr-1 inline-block">
              {part}
            </span>
          );
        }
        return <span key={index}>{part}</span>;
      })}
    </div>
  );
}

export function TwitterWorkspace({ active = true }: { active?: boolean }) {
  const [subTab, setSubTab] = useState<TwitterSubTab>('discover');
  const [publisherVisited, setPublisherVisited] = useState(false);
  const [designVisited, setDesignVisited] = useState(false);

  // 1. 真实浏览器状态与会话检测
  const [authState, setAuthState] = useState<{ status: string; message: string; desktopUrl?: string }>({
    status: 'checking',
    message: '正在检测 X (Twitter) 浏览器授权...',
  });
  const [isOpeningBrowser, setIsOpeningBrowser] = useState(false);
  const [browserNotice, setBrowserNotice] = useState('');

  // 2. 发现与抓取规则配置
  const [mode, setMode] = useState<'global' | 'search' | 'user'>('global');
  const [keyword, setKeyword] = useState('AI Agent');
  const [minLikes, setMinLikes] = useState(1000);
  const [minRetweets, setMinRetweets] = useState(200);
  const [limit, setLimit] = useState(8);

  // 3. 抓取任务与日志流
  const [task, setTask] = useState<WorkflowTask>({
    status: 'idle',
    progress: 0,
    total: 0,
    message: '就绪，等待启动情报猎捕',
    startedAt: null,
    rules: null,
    logs: [],
  });
  const [showLogViewer, setShowLogViewer] = useState(false);

  // 4. 数据池与推文浏览
  const [tweets, setTweets] = useState<TweetItem[]>([]);
  const [selectedTweetId, setSelectedTweetId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'favorited'>('all');
  const [listKeyword, setListKeyword] = useState('');
  const [instructionsInput, setInstructionsInput] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedMap, setTranslatedMap] = useState<Record<string, string>>({});

  // 刷新推特浏览器状态
  const refreshAuthState = useCallback(async () => {
    try {
      const res = await fetch('/social-app/api/x/state', {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = await res.json();
        setAuthState(data);
      } else {
        setAuthState({ status: 'unknown', message: '服务响应异常' });
      }
    } catch {
      setAuthState({ status: 'unknown', message: '代理网络未连接或正在启动' });
    }
  }, []);

  // 唤起真实 X 独立浏览器
  const handleOpenBrowser = async () => {
    setIsOpeningBrowser(true);
    setBrowserNotice('');
    try {
      const res = await fetch('/social-app/api/x/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ url: 'https://x.com/home' }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await res.json();
      setBrowserNotice(data.message || 'X (Twitter) 浏览器已启动并置前');
    } catch (e: any) {
      setBrowserNotice('打开浏览器失败: ' + (e.message || '请检查环境'));
    } finally {
      setIsOpeningBrowser(false);
      await refreshAuthState();
    }
  };

  // 获取推特数据池
  const refreshTweets = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterStatus !== 'all') params.set('status', filterStatus);
      if (listKeyword) params.set('keyword', listKeyword);

      const res = await fetch(`/social-app/api/x/tweets?${params.toString()}`, {
        headers: { 'x-social-request': '1' },
      });
      if (res.ok) {
        const data = await res.json();
        setTweets(data.tweets || []);
        if (data.tweets && data.tweets.length > 0 && !selectedTweetId) {
          setSelectedTweetId(data.tweets[0].id);
        }
      }
    } catch (e) {
      console.error('获取推文失败', e);
    }
  }, [filterStatus, listKeyword, selectedTweetId]);

  // 查询抓取工作流状态
  const refreshWorkflow = useCallback(async () => {
    try {
      const res = await fetch('/social-app/api/x/workflow', {
        headers: { 'x-social-request': '1' },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.task) setTask(data.task);
      }
    } catch (e) {
      // 忽略短轮询错误
    }
  }, []);

  // 初始加载与心跳
  useEffect(() => {
    if (!active) return;
    refreshAuthState();
    refreshTweets();
    refreshWorkflow();

    const timer = setInterval(() => {
      refreshWorkflow();
      if (task.status === 'running') {
        refreshTweets();
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [active, refreshAuthState, refreshTweets, refreshWorkflow, task.status]);

  // 启动抓取任务
  const handleStartCapture = async () => {
    try {
      const res = await fetch('/social-app/api/x/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({
          rules: {
            mode,
            keyword,
            limit,
            minLikes,
            minRetweets,
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.task) setTask(data.task);
        setShowLogViewer(true);
      }
    } catch (e: any) {
      alert('启动抓取失败: ' + e.message);
    }
  };

  // 停止抓取任务
  const handleStopCapture = async () => {
    try {
      const res = await fetch('/social-app/api/x/stop', {
        method: 'POST',
        headers: { 'x-social-request': '1' },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.task) setTask(data.task);
        await refreshTweets();
      }
    } catch (e) {
      console.error('停止失败', e);
    }
  };

  // 标记审阅推文（收藏、批准、批注）
  const handleReviewTweet = async (id: string, status: 'approved' | 'favorited' | 'pending' | 'ignored') => {
    try {
      const res = await fetch('/social-app/api/x/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ id, status, instructions: instructionsInput }),
      });
      if (res.ok) {
        await refreshTweets();
      }
    } catch (e: any) {
      alert('操作失败: ' + e.message);
    }
  };

  // 一键调用翻译服务
  const handleTranslate = async (tweet: TweetItem) => {
    if (translatedMap[tweet.id]) return;
    setIsTranslating(true);
    try {
      const res = await fetch('/social-app/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ text: tweet.content }),
      });
      if (res.ok) {
        const data = await res.json();
        const translated = data.translated_text || data.data?.translated_text || data.text;
        if (translated) {
          setTranslatedMap((prev) => ({ ...prev, [tweet.id]: translated }));
        }
      }
    } catch (e) {
      console.error('翻译出错', e);
    } finally {
      setIsTranslating(false);
    }
  };

  // 当前选中的推文
  const selectedTweet = tweets.find((t) => t.id === selectedTweetId) || tweets[0] || null;

  useEffect(() => {
    if (selectedTweet) {
      setInstructionsInput(selectedTweet.instructions || '');
    }
  }, [selectedTweet?.id]);

  const selectTab = (tab: TwitterSubTab) => {
    setSubTab(tab);
    if (tab === 'publish') setPublisherVisited(true);
    if (tab === 'design') setDesignVisited(true);
  };

  // 适配全媒异发会话
  const dummySession: PublisherSession = {
    auth: authState as any,
    refresh: refreshAuthState,
    open: handleOpenBrowser,
    opening: isOpeningBrowser,
  };

  return (
    <div className="xhs-workspace">
      {/* ====================================================================
          1. 顶部工作区工具栏：二级导航 Tab 切换 + 授权状态与独立浏览器控制
          ==================================================================== */}
      <div className="xhs-workspace-toolbar">
        <div
          className="xhs-workspace-tabs"
          role="tablist"
          aria-label="X 推特工作区"
          onKeyDown={(event) => {
            const index = SUB_TABS.findIndex((t) => t.id === subTab);
            const next =
              event.key === 'ArrowRight'
                ? (index + 1) % SUB_TABS.length
                : event.key === 'ArrowLeft'
                ? (index + SUB_TABS.length - 1) % SUB_TABS.length
                : event.key === 'Home'
                ? 0
                : event.key === 'End'
                ? SUB_TABS.length - 1
                : -1;
            if (next < 0) return;
            event.preventDefault();
            selectTab(SUB_TABS[next].id);
          }}
        >
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const isSelected = subTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`twitter-workspace-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                className={`xhs-subnav-btn ${isSelected ? 'is-active' : ''}`}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 右侧授权状态与独立浏览器控制胶囊 */}
        <div className="xhs-workspace-auth">
          <div className="xhs-auth-divider" aria-hidden="true" />
          <span role="status" className="xhs-auth-label">
            授权状态：
            <strong
              className={`auth-status-tag ${
                authState.status === 'logged-in'
                  ? 'is-logged-in'
                  : authState.status === 'checking'
                  ? 'is-checking'
                  : 'is-not-logged-in'
              }`}
            >
              {authState.status === 'logged-in'
                ? '已登录'
                : authState.status === 'checking'
                ? '正在检测…'
                : '未登录 (点击授权)'}
            </strong>
          </span>

          {/* 授权登录胶囊按钮 */}
          <button
            type="button"
            onClick={handleOpenBrowser}
            disabled={isOpeningBrowser}
            className="xhs-auth-login-pill cursor-pointer"
            title="启动真实的独立 X (Twitter) 浏览器以保持登录"
          >
            <span>{isOpeningBrowser ? '正在启动…' : '授权登录'}</span>
            <ArrowUpRight size={14} className="shrink-0" />
          </button>

          {/* 重新检测胶囊按钮 */}
          <button
            type="button"
            onClick={refreshAuthState}
            className="xhs-auth-refresh-pill cursor-pointer"
            title="重新检测浏览器代理连接"
          >
            <RotateCw size={13} className="shrink-0 text-[#080F35]/58" />
            <span>重新检测</span>
          </button>
        </div>
      </div>

      {browserNotice && (
        <p role="status" className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] px-4 py-2.5 text-xs font-semibold text-[#0131CD] shadow-2xs">
          {browserNotice}
        </p>
      )}

      {/* ====================================================================
          2. Tab 1：内容工作台（小红书同款 Discovery Configuration + 双翼协同浏览）
          ==================================================================== */}
      {subTab === 'discover' && (
        <div className="space-y-4">
          {/* ====================================================================
              顶部：情报发现与采集配置区 (Discovery Configuration)
              ==================================================================== */}
          <section className="discovery-configuration relative rounded-2xl p-4 sm:p-5 bg-white border border-[#C9C5FF] shadow-2xs overflow-hidden">
            <TwitterDiscoveryIllustration />

            <div className="relative z-10 max-w-3xl space-y-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#E8EFFF] border border-[#C9C5FF] flex items-center justify-center text-[#0131CD] shadow-2xs">
                  <Compass size={18} />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#080F35] leading-tight flex items-center gap-2">
                    X (Twitter) 全球科技推文情报猎捕
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]">
                      浏览器代理 + Laya 驱动
                    </span>
                  </h2>
                  <p className="text-xs text-[#080F35]/58 mt-0.5">
                    基于独立浏览器会话代理与页面视觉决策，自动抓取硅谷前沿 AI、大V推文与高潜开源技术动态
                  </p>
                </div>
              </div>

              {/* 模式选择与快捷标签 */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-bold text-[#080F35]/86 shrink-0">猎捕模式:</span>
                <button
                  type="button"
                  onClick={() => setMode('global')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    mode === 'global'
                      ? 'bg-[#080F35] text-white shadow-xs'
                      : 'bg-[#E8EFFF] text-[#080F35]/86 border border-[#C9C5FF] hover:bg-[#E8EFFF]'
                  }`}
                >
                  <Globe size={13} />
                  <span>全球前沿 AI 科技流</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('search')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    mode === 'search'
                      ? 'bg-[#080F35] text-white shadow-xs'
                      : 'bg-[#E8EFFF] text-[#080F35]/86 border border-[#C9C5FF] hover:bg-[#E8EFFF]'
                  }`}
                >
                  <Search size={13} />
                  <span>关键词精准猎捕</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('user')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    mode === 'user'
                      ? 'bg-[#080F35] text-white shadow-xs'
                      : 'bg-[#E8EFFF] text-[#080F35]/86 border border-[#C9C5FF] hover:bg-[#E8EFFF]'
                  }`}
                >
                  <User size={13} />
                  <span>大V博主深度追踪</span>
                </button>
              </div>

              {/* 输入框与规则门槛参数 */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
                <div className="md:col-span-5">
                  <label className="block text-xs font-semibold text-[#080F35]/86 mb-1">
                    {mode === 'global' ? '聚焦领域标签' : mode === 'search' ? '推特搜索关键词' : '大V作者 Handle'}
                  </label>
                  <input
                    type="text"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder={mode === 'user' ? '例如 @karpathy 或 @sama' : '例如 AI Agent, LLM, DeepSeek'}
                    className="w-full px-3 py-2 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] focus:border-[#C9C5FF] focus:bg-white text-xs text-[#080F35] outline-hidden shadow-2xs transition-all"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#080F35]/86 mb-1">最低点赞数</label>
                  <input
                    type="number"
                    value={minLikes}
                    onChange={(e) => setMinLikes(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] focus:border-[#C9C5FF] text-xs text-[#080F35] outline-hidden"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#080F35]/86 mb-1">最低转推数</label>
                  <input
                    type="number"
                    value={minRetweets}
                    onChange={(e) => setMinRetweets(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] focus:border-[#C9C5FF] text-xs text-[#080F35] outline-hidden"
                  />
                </div>

                <div className="md:col-span-3 flex items-end">
                  {task.status === 'running' ? (
                    <button
                      type="button"
                      onClick={handleStopCapture}
                      className="w-full py-2 px-4 rounded-full bg-[#080F35] hover:bg-[#080F35] active:scale-98 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                    >
                      <Square size={13} className="fill-current animate-pulse" />
                      <span>停止抓取 ({task.progress}/{task.total})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartCapture}
                      className="w-full py-2 px-4 rounded-full bg-[#080F35] hover:bg-[#080F35] active:bg-[#080F35] active:scale-98 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
                    >
                      <Play size={14} className="fill-current" />
                      <span>启动推特情报抓取</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 实时状态提示与日志切换 */}
              <div className="flex items-center justify-between text-xs text-[#080F35]/58 pt-1">
                <span className="flex items-center gap-1.5">
                  <Clock size={12} className="text-[#0131CD]" />
                  <span>{task.message}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowLogViewer(!showLogViewer)}
                  className="text-xs text-[#0131CD] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                >
                  <Terminal size={12} />
                  <span>{showLogViewer ? '收起终端日志' : '查看抓取日志'}</span>
                </button>
              </div>

              {/* 终端实时日志折叠面板 */}
              {showLogViewer && (
                <div className="mt-2 p-3 rounded-xl bg-[#080F35] text-[#E8EFFF] font-mono text-[11px] leading-relaxed max-h-36 overflow-y-auto space-y-1 scrollbar-thin">
                  {task.logs.length === 0 ? (
                    <p className="text-[#080F35]/58">暂无活动日志，点击“启动推特情报抓取”即可触发执行。</p>
                  ) : (
                    task.logs.map((log, index) => (
                      <p key={index} className="truncate">
                        {log}
                      </p>
                    ))
                  )}
                </div>
              )}
            </div>
          </section>

          {/* ====================================================================
              主体：双翼协同浏览（小红书同款左翼列表 + 右翼详情与决策中枢）
              ==================================================================== */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* ====================================================================
                左翼：推文卡片列表 (占 5 列)
                ==================================================================== */}
            <div className="xl:col-span-5 flex flex-col rounded-2xl border border-[#C9C5FF] bg-white p-3.5 shadow-2xs space-y-3">
              {/* 顶部过滤器与搜索 */}
              <div className="flex items-center justify-between gap-2 border-b border-[#C9C5FF] pb-3">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {(
                    [
                      ['all', '全部推文'],
                      ['pending', '待审阅'],
                      ['approved', '已入库'],
                      ['favorited', '已收藏'],
                    ] as const
                  ).map(([st, label]) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFilterStatus(st)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        filterStatus === st
                          ? 'bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]'
                          : 'text-[#080F35]/58 hover:text-[#080F35] hover:bg-[#E8EFFF]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <span className="text-xs font-semibold text-[#080F35]/58 whitespace-nowrap">
                  共 {tweets.length} 条
                </span>
              </div>

              {/* 列表关键字微筛选 */}
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/45" />
                <input
                  type="text"
                  value={listKeyword}
                  onChange={(e) => setListKeyword(e.target.value)}
                  placeholder="在抓取结果中搜索内容、作者或标签..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] focus:border-[#C9C5FF] text-xs text-[#080F35] outline-hidden placeholder:text-[#080F35]/45"
                />
              </div>

              {/* 滚动卡片列表 */}
              <div className="space-y-2 max-h-[calc(100vh-340px)] overflow-y-auto scrollbar-thin pr-1">
                {tweets.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#080F35]/45">
                    暂无匹配的推文情报，可点击上方“启动推特情报抓取”从 X 抓取最新内容。
                  </div>
                ) : (
                  tweets.map((item, idx) => {
                    const isSelected = item.id === (selectedTweet?.id || '');
                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelectedTweetId(item.id)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer relative ${
                          isSelected
                            ? 'bg-[#E8EFFF] border-[#C9C5FF] shadow-2xs'
                            : 'bg-white border-[#C9C5FF] hover:border-[#C9C5FF] hover:bg-[#E8EFFF]'
                        }`}
                      >
                        {/* 序号与作者栏 */}
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                idx < 3
                                  ? 'bg-[#080F35] text-white'
                                  : 'bg-[#E8EFFF] text-[#080F35]/58'
                              }`}
                            >
                              {idx + 1}
                            </span>

                            <div className="w-6 h-6 rounded-full overflow-hidden bg-[#E8EFFF] shrink-0">
                              {item.avatar ? (
                                <img src={item.avatar} alt={item.author} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-[#080F35]/58">
                                  {item.avatarText || 'X'}
                                </div>
                              )}
                            </div>

                            <span className="text-xs font-bold text-[#080F35] truncate">
                              {item.author}
                            </span>
                            <span className="text-[11px] text-[#080F35]/58 truncate">
                              {item.handle}
                            </span>
                          </div>

                          {/* 状态徽标 */}
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                              item.status === 'approved'
                                ? 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25'
                                : item.status === 'favorited'
                                ? 'bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]'
                                : 'bg-[#E8EFFF] text-[#080F35]/58'
                            }`}
                          >
                            {item.status === 'approved'
                              ? '已入库'
                              : item.status === 'favorited'
                              ? '已收藏'
                              : '待审阅'}
                          </span>
                        </div>

                        {/* 推文内容缩略 */}
                        <p className="text-xs text-[#080F35]/86 line-clamp-2 leading-relaxed mb-2">
                          {item.content}
                        </p>

                        {/* 数据互动胶囊组 */}
                        <div className="flex items-center justify-between text-[11px] text-[#080F35]/58 pt-1 border-t border-[#C9C5FF]/60">
                          <span className="flex items-center gap-1">
                            <Repeat2 size={12} className="text-[#0131CD]" />
                            {item.retweets.toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1">
                            <Heart size={12} className="text-[#080F35]" />
                            {item.likes.toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1">
                            <TrendingUp size={12} className="text-[#080F35]" />
                            +{item.velocityPerDay}/天
                          </span>
                          <span className="text-[10px] text-[#080F35]/45">{item.dateRaw || '近期'}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* ====================================================================
                右翼：推特原文卡片与 AI 决策中枢 (占 7 列)
                ==================================================================== */}
            <div className="xl:col-span-7 space-y-4">
              {selectedTweet ? (
                <>
                  {/* 富媒体推特原文详情卡片 */}
                  <div className="rounded-2xl border border-[#C9C5FF] bg-white p-5 shadow-2xs space-y-4">
                    {/* 顶部作者全景栏 */}
                    <div className="flex items-center justify-between border-b border-[#C9C5FF] pb-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-full overflow-hidden bg-[#E8EFFF] border-2 border-white shadow-2xs">
                          {selectedTweet.avatar ? (
                            <img src={selectedTweet.avatar} alt={selectedTweet.author} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-sm font-bold text-[#080F35]/58">
                              {selectedTweet.avatarText || 'X'}
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#080F35] text-sm sm:text-base">
                              {selectedTweet.author}
                            </span>
                            {selectedTweet.isVerified && (
                              <ShieldCheck size={16} className="text-[#0131CD] fill-[#0131CD] text-white" />
                            )}
                          </div>
                          <span className="text-xs text-[#080F35]/58">
                            {selectedTweet.handle} · {selectedTweet.dateRaw || '前沿科技推文'}
                          </span>
                        </div>
                      </div>

                      {/* 右侧外链与双语翻译按钮 */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleTranslate(selectedTweet)}
                          disabled={isTranslating}
                          className="px-3 py-1 rounded-full bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#0131CD] text-xs font-semibold flex items-center gap-1.5 border border-[#C9C5FF] cursor-pointer transition-all"
                        >
                          <Languages size={13} />
                          <span>{isTranslating ? '正在翻译…' : translatedMap[selectedTweet.id] ? '已显示译文' : '双语翻译'}</span>
                        </button>

                        <a
                          href={selectedTweet.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg text-[#080F35]/58 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors"
                          title="在 X (Twitter) 查看原推文"
                        >
                          <ExternalLink size={16} />
                        </a>
                      </div>
                    </div>

                    {/* 推文正文区 */}
                    <div className="space-y-3">
                      <FormattedTweetContent content={selectedTweet.content} />

                      {/* 翻译译文卡片 */}
                      {translatedMap[selectedTweet.id] && (
                        <div className="p-3.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] space-y-1">
                          <span className="text-[11px] font-bold text-[#0131CD] flex items-center gap-1">
                            <Languages size={12} />
                            中文深度译文对照
                          </span>
                          <p className="text-[14px] leading-relaxed text-[#080F35] select-text">
                            {translatedMap[selectedTweet.id]}
                          </p>
                        </div>
                      )}

                      {/* 媒体配图网格 */}
                      {selectedTweet.images && selectedTweet.images.length > 0 && (
                        <div className="grid grid-cols-1 gap-2 pt-1">
                          {selectedTweet.images.map((img, i) => (
                            <div key={i} className="rounded-xl overflow-hidden border border-[#C9C5FF] max-h-80 bg-[#E8EFFF]">
                              <img src={img} alt="推文配图" className="w-full h-full object-cover" />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 领域标签组 */}
                      {selectedTweet.tags && selectedTweet.tags.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {selectedTweet.tags.map((tag, i) => (
                            <span
                              key={i}
                              className="text-xs px-2.5 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] font-medium border border-[#C9C5FF]"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 4 宫格核心互动指标卡 */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                      <div className="p-2.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-center">
                        <span className="block text-[11px] text-[#080F35]/58 mb-0.5">转推数量</span>
                        <strong className="text-sm sm:text-base font-bold text-[#080F35]">
                          {selectedTweet.retweets.toLocaleString()}
                        </strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-center">
                        <span className="block text-[11px] text-[#080F35]/58 mb-0.5">点赞热度</span>
                        <strong className="text-sm sm:text-base font-bold text-[#080F35]">
                          {selectedTweet.likes.toLocaleString()}
                        </strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-center">
                        <span className="block text-[11px] text-[#080F35]/58 mb-0.5">全网浏览</span>
                        <strong className="text-sm sm:text-base font-bold text-[#080F35]">
                          {selectedTweet.views.toLocaleString()}
                        </strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-center">
                        <span className="block text-[11px] text-[#080F35]/58 mb-0.5">互动增速</span>
                        <strong className="text-sm sm:text-base font-bold text-[#080F35]">
                          +{selectedTweet.velocityPerDay}/天
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* AI 决策与跨平台发布工作流中枢 */}
                  <div className="rounded-2xl border border-[#C9C5FF] bg-white p-5 shadow-2xs space-y-3.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#080F35] flex items-center gap-1.5">
                        <Sparkles size={16} className="text-[#0131CD]" />
                        <span>情报决策与审阅中枢</span>
                      </h3>
                      <span className="text-xs text-[#080F35]/58">
                        当前状态：
                        <strong className="text-[#080F35] font-bold ml-1">
                          {selectedTweet.status === 'approved'
                            ? '已入库'
                            : selectedTweet.status === 'favorited'
                            ? '已收藏'
                            : '待审阅'}
                        </strong>
                      </span>
                    </div>

                    {/* 批注输入框 */}
                    <div>
                      <label className="block text-xs font-semibold text-[#080F35]/86 mb-1">
                        审阅批注与研究备忘：
                      </label>
                      <textarea
                        rows={2}
                        value={instructionsInput}
                        onChange={(e) => setInstructionsInput(e.target.value)}
                        placeholder="输入你对这条推文核心科技观点、业务启发或改编方向的备忘..."
                        className="w-full px-3 py-2 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] focus:border-[#C9C5FF] focus:bg-white text-xs text-[#080F35] outline-hidden shadow-2xs resize-none"
                      />
                    </div>

                    {/* 操作动作按钮群（小红书同款） */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleReviewTweet(selectedTweet.id, selectedTweet.status === 'favorited' ? 'pending' : 'favorited')}
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                          selectedTweet.status === 'favorited'
                            ? 'bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]'
                            : 'bg-[#E8EFFF] text-[#080F35]/86 border border-[#C9C5FF] hover:bg-[#E8EFFF]'
                        }`}
                      >
                        <Bookmark size={14} className={selectedTweet.status === 'favorited' ? 'fill-current' : ''} />
                        <span>{selectedTweet.status === 'favorited' ? '已收藏到智库' : '收藏到智库'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleReviewTweet(selectedTweet.id, 'approved')}
                        className={`px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                          selectedTweet.status === 'approved'
                            ? 'bg-[#B9FC01] text-[#080F35] shadow-xs'
                            : 'bg-[#080F35] hover:bg-[#080F35] text-white shadow-xs'
                        }`}
                      >
                        <Check size={14} />
                        <span>{selectedTweet.status === 'approved' ? '已审批入库' : '审批通过'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectTab('publish')}
                        className="px-3.5 py-2 rounded-full bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ml-auto"
                      >
                        <Share2 size={14} />
                        <span>一键转入发布</span>
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-[#C9C5FF] bg-white p-12 text-center text-[#080F35]/45">
                  请在左侧列表中点击选择一条推文进行浏览与决策。
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          2. Tab 2：内容设计台
          ==================================================================== */}
      {subTab === 'design' && designVisited && (
        <ContentDesignStudio session={dummySession} onNavigateToPublish={() => selectTab('publish')} />
      )}

      {/* ====================================================================
          3. Tab 3：一键发布
          ==================================================================== */}
      {subTab === 'publish' && publisherVisited && (
        <MediaPublisherView embedded session={dummySession} />
      )}

      {/* ====================================================================
          4. Tab 4：数据看板
          ==================================================================== */}
      {subTab === 'dashboard' && (
        <AccountAnalytics active={subTab === 'dashboard'} session={dummySession} />
      )}
    </div>
  );
}
