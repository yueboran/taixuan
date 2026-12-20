import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RedditCommunity,
  RedditPostItem,
  RedditFetchRules,
  RedditViewMode,
} from './redditTypes';
import { RedditDiscoveryIllustration } from './RedditIllustration';
import { RedditPostCard } from './RedditPostCard';
import { RedditDetailReview } from './RedditDetailReview';
import {
  Search,
  Filter,
  Play,
  RotateCw,
  Plus,
  Sparkles,
  SlidersHorizontal,
  Flame,
  Clock,
  ArrowUpRight,
  TrendingUp,
  Inbox,
  ThumbsDown,
  CheckCircle2,
  Bookmark,
  Languages,
  Check,
  ChevronRight,
  X,
  Hash,
  RefreshCw,
  HelpCircle,
} from 'lucide-react';
import { translateMarkdownDocument } from '../../../../utils/markdownTranslator';

const DEFAULT_COMMUNITIES: RedditCommunity[] = [
  { id: 'coolgithubprojects', name: 'r/coolgithubprojects', title: '发现新颖 GitHub 开源项目', desc: '发现新颖 GitHub 开源项目，汇聚全球极客最新公开、有趣实用的奇妙项目与工具库' },
  { id: 'SideProject', name: 'r/SideProject', title: '发现个人开发者新发布的产品', desc: '发现个人开发者新发布的产品，展示 MVP 原型、副业变现验证与发布复盘' },
  { id: 'LocalLLaMA', name: 'r/LocalLLaMA', title: '跟踪最新开源 AI 模型及工具', desc: '跟踪最新开源 AI 模型及工具，量化推理 (GGUF/AWQ)、vLLM、Ollama 与消费级硬件部署调优' },
  { id: 'selfhosted', name: 'r/selfhosted', title: '发现可部署、可改造的开源软件', desc: '发现可部署、可改造的开源软件，NAS 智能中枢、Docker 容器编排与私有化替代方案' },
  { id: 'arduino', name: 'r/arduino', title: '观察电子创客的新作品', desc: '观察电子创客的新作品，单片机控制、嵌入式传感器交互与机器人原型设计' },
  { id: 'esp32', name: 'r/esp32', title: '发现低成本智能硬件项目', desc: '发现低成本智能硬件项目，乐鑫 ESP32/ESP32-S3 边缘计算与微型物联网硬件制作' },
  { id: 'InternetIsBeautiful', name: 'r/InternetIsBeautiful', title: '寻找创新网页产品与交互设计', desc: '寻找创新网页产品与交互设计，全球最具创意、绝美视觉与新奇交互体验' },
  { id: 'singularity', name: 'r/singularity', title: '关注 AI 突破和前沿科技信息', desc: '关注 AI 突破和前沿科技信息，前沿通用人工智能 (AGI)、类人具身智能与技术奇点加速' },
];

export function RedditWorkspace({ active = true }: { active?: boolean }) {
  // 1. 社区管理状态（支持用户自定义扩展关注）
  const [communities, setCommunities] = useState<RedditCommunity[]>(() => {
    try {
      const saved = localStorage.getItem('starmap-reddit-communities-v2');
      if (saved) return JSON.parse(saved);
      const oldSaved = localStorage.getItem('starmap-reddit-communities');
      if (oldSaved) {
        const parsed = JSON.parse(oldSaved);
        const customComms = Array.isArray(parsed) ? parsed.filter((c: any) => c.custom) : [];
        const merged = [...DEFAULT_COMMUNITIES, ...customComms];
        localStorage.setItem('starmap-reddit-communities-v2', JSON.stringify(merged));
        return merged;
      }
      return DEFAULT_COMMUNITIES;
    } catch {
      return DEFAULT_COMMUNITIES;
    }
  });
  const [activeCommunityId, setActiveCommunityId] = useState<string>('coolgithubprojects');
  const [isAddCommunityModalOpen, setIsAddCommunityModalOpen] = useState(false);
  const [newSubredditInput, setNewSubredditInput] = useState('');

  // 2. 采集参数配置
  const [rules, setRules] = useState<RedditFetchRules>({
    sort: 'hot',
    limit: 10,
    minUpvotes: 50,
    minComments: 10,
    keyword: '',
  });
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchNotice, setFetchNotice] = useState('');

  // 3. 帖子列表与审批状态
  const [postsBySubreddit, setPostsBySubreddit] = useState<Record<string, RedditPostItem[]>>({});
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<RedditViewMode>('pending');
  const [searchKeyword, setSearchKeyword] = useState('');

  // 4. 本地混元 Hy-MT2 翻译状态
  const [translatingMap, setTranslatingMap] = useState<Record<string, boolean>>({});
  const [showTranslationMap, setShowTranslationMap] = useState<Record<string, boolean>>({});
  const [fullTranslating, setFullTranslating] = useState(false);
  const [translateProgress, setTranslateProgress] = useState('');

  const showTranslationMapRef = useRef(showTranslationMap);
  showTranslationMapRef.current = showTranslationMap;
  const translatingMapRef = useRef(translatingMap);
  translatingMapRef.current = translatingMap;

  // 5. 真实 Reddit 独立浏览器会话状态与持久化授权检测 (与小红书/X UI规范完全一致)
  const [authState, setAuthState] = useState<{ status: string; message: string; desktopUrl?: string; user?: string }>({
    status: 'checking',
    message: '正在检测 Reddit 独立浏览器授权状态…',
  });
  const [isOpeningBrowser, setIsOpeningBrowser] = useState(false);
  const [browserNotice, setBrowserNotice] = useState('');

  const refreshAuthState = useCallback(async () => {
    try {
      const res = await fetch('/social-app/api/reddit/state', {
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
      setAuthState({ status: 'unknown', message: '浏览器未连接或正在启动' });
    }
  }, []);

  const handleOpenBrowser = async () => {
    setIsOpeningBrowser(true);
    setBrowserNotice('');
    try {
      const res = await fetch('/social-app/api/reddit/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ url: 'https://www.reddit.com/login' }),
        signal: AbortSignal.timeout(65000),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setBrowserNotice('启动浏览器提醒: ' + (data.error || data.message || '启动异常'));
      } else {
        setBrowserNotice(data.message || 'Reddit 独立浏览器已启动并置前');
      }
    } catch (e: any) {
      setBrowserNotice('启动浏览器失败: ' + (e.message || '请检查环境'));
    } finally {
      setIsOpeningBrowser(false);
      await refreshAuthState();
      setTimeout(refreshAuthState, 2000);
    }
  };

  useEffect(() => {
    if (active) {
      refreshAuthState();
      const timer = setInterval(refreshAuthState, 6000);
      return () => clearInterval(timer);
    }
  }, [active, refreshAuthState]);

  // 当前社区的全部帖子
  const currentCommunityPosts = useMemo(() => {
    return postsBySubreddit[activeCommunityId] || [];
  }, [postsBySubreddit, activeCommunityId]);

  // 当前选中的社区对象
  const activeCommunity = useMemo(() => {
    return communities.find((c) => c.id === activeCommunityId) || communities[0];
  }, [communities, activeCommunityId]);

  // 统计指标数字 (待审批、审批通过、不感兴趣、已收藏)
  const stats = useMemo(() => {
    const list = currentCommunityPosts;
    return {
      pending: list.filter((p) => p.status === 'pending').length,
      approved: list.filter((p) => p.status === 'approved').length,
      ignored: list.filter((p) => p.status === 'ignored').length,
      favorited: list.filter((p) => p.status === 'favorited').length,
      total: list.length,
    };
  }, [currentCommunityPosts]);

  // 筛选后的帖子流
  const filteredPosts = useMemo(() => {
    return currentCommunityPosts.filter((post) => {
      // 状态过滤
      if (viewMode !== 'all' && post.status !== viewMode) return false;
      // 搜索词过滤
      if (searchKeyword.trim()) {
        const q = searchKeyword.toLowerCase();
        const inTitle = post.title.toLowerCase().includes(q) || (post.translatedTitle && post.translatedTitle.toLowerCase().includes(q));
        const inContent = post.content.toLowerCase().includes(q) || (post.translatedContent && post.translatedContent.toLowerCase().includes(q));
        const inAuthor = post.author.toLowerCase().includes(q);
        if (!inTitle && !inContent && !inAuthor) return false;
      }
      return true;
    });
  }, [currentCommunityPosts, viewMode, searchKeyword]);

  // 当前查看的选中帖子
  const selectedPost = useMemo(() => {
    if (!selectedPostId) return filteredPosts[0] || currentCommunityPosts[0] || null;
    return currentCommunityPosts.find((p) => p.id === selectedPostId) || filteredPosts[0] || currentCommunityPosts[0] || null;
  }, [selectedPostId, currentCommunityPosts, filteredPosts]);

  // 首次加载或切换社区时，拉取对应社区的内容池
  const loadCommunityPosts = useCallback(async (communityId: string) => {
    try {
      const res = await fetch(`/social-app/api/reddit/posts?community=${encodeURIComponent(communityId)}`, {
        headers: { 'x-social-request': '1' },
      });
      if (res.ok) {
        const data = await res.json();
        setPostsBySubreddit((prev) => ({
          ...prev,
          [communityId]: data.posts || [],
        }));
      }
    } catch (e) {
      console.warn('[Reddit] 获取社区帖子异常:', e);
    }
  }, []);

  useEffect(() => {
    if (active) {
      loadCommunityPosts(activeCommunityId);
    }
  }, [active, activeCommunityId, loadCommunityPosts]);

  // 保存社区列表
  useEffect(() => {
    try {
      localStorage.setItem('starmap-reddit-communities-v2', JSON.stringify(communities));
    } catch {}
  }, [communities]);

  // 添加自定义社区
  const handleAddCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSubredditInput.trim().replace(/^r\//, '');
    if (!clean) return;

    const exists = communities.find((c) => c.id.toLowerCase() === clean.toLowerCase());
    if (exists) {
      setActiveCommunityId(exists.id);
      setIsAddCommunityModalOpen(false);
      setNewSubredditInput('');
      return;
    }

    const newComm: RedditCommunity = {
      id: clean,
      name: `r/${clean}`,
      title: `${clean} 极客社区`,
      desc: `用户自定义 Reddit 社区情报源`,
      custom: true,
    };

    try {
      await fetch('/social-app/api/reddit/communities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify(newComm),
      });
    } catch {}

    setCommunities((prev) => [...prev, newComm]);
    setActiveCommunityId(clean);
    setIsAddCommunityModalOpen(false);
    setNewSubredditInput('');
  };

  // 触发当前社区的信息抓取
  const handleStartFetch = async () => {
    setIsFetching(true);
    setFetchNotice('');
    try {
      const res = await fetch('/social-app/api/reddit/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({
          community: activeCommunityId,
          options: {
            sort: rules.sort,
            limit: rules.limit,
            minUpvotes: rules.minUpvotes,
            minComments: rules.minComments,
          },
        }),
        signal: AbortSignal.timeout(300000),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const newPosts = data.posts || [];
        setPostsBySubreddit((prev) => ({
          ...prev,
          [activeCommunityId]: newPosts,
        }));
        // 自动切换到待审批视图，让创作者第一时间审核新猎捕内容
        setViewMode('pending');
        // 自动选中最新抓取的第一篇帖子
        if (newPosts.length > 0) {
          setSelectedPostId(newPosts[0].id);
        }
        setFetchNotice(data.message || `成功在 r/${activeCommunityId} 采集到 ${data.fetchedCount} 篇帖子！`);
      } else {
        setFetchNotice(data.error || '抓取已执行，但社区返回为空。');
      }
    } catch (e: any) {
      setFetchNotice(`真实抓取失败：${e instanceof Error ? e.message : '网络请求异常'}，未生成替代数据。`);
    } finally {
      setIsFetching(false);
    }
  };

  // 审批流转操作 (通过、收藏、不感兴趣、指示)
  const handleReview = async (
    postId: string,
    status: 'approved' | 'ignored' | 'favorited' | 'pending',
    instructions?: string
  ) => {
    // 乐观更新
    setPostsBySubreddit((prev) => {
      const list = prev[activeCommunityId] || [];
      const updated = list.map((p) =>
        p.id === postId ? { ...p, status, instructions: instructions !== undefined ? instructions : p.instructions } : p
      );
      return { ...prev, [activeCommunityId]: updated };
    });

    try {
      await fetch('/social-app/api/reddit/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({
          community: activeCommunityId,
          id: postId,
          status,
          instructions,
        }),
      });
    } catch (e) {
      console.warn('[Reddit] 提交审批状态失败:', e);
    }
  };

  // 卡片级快速混元翻译 (标题与摘要，支持 forceShow 自动强制展示，对齐 GitHub 卡片体验)
  const handleQuickTranslate = useCallback(async (post: RedditPostItem, e?: React.MouseEvent, forceShow = false) => {
    if (e) e.stopPropagation();
    const postId = post.id;

    // 若已经有翻译结果，根据 forceShow 决定是保持展示还是切换展示
    if (showTranslationMapRef.current[postId]) {
      if (!forceShow) {
        setShowTranslationMap((prev) => ({ ...prev, [postId]: false }));
      }
      return;
    }

    if (post.translatedTitle) {
      setShowTranslationMap((prev) => ({ ...prev, [postId]: true }));
      return;
    }

    if (translatingMapRef.current[postId]) return;
    setTranslatingMap((prev) => ({ ...prev, [postId]: true }));
    try {
      const textsToTranslate = [post.title, post.content ? post.content.slice(0, 300) : ''];
      const res = await fetch('/social-app/api/translate/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({
          repo: `reddit-${post.subreddit || activeCommunityId}`,
          texts: textsToTranslate,
          fields: ['title', 'content'],
          target_lang: 'zh',
          max_new_tokens: 512,
        }),
        signal: AbortSignal.timeout(35000),
      });

      const data = await res.json();
      if (res.ok && data.code === 200 && Array.isArray(data.data?.items)) {
        const transTitle = data.data.items[0]?.translated_text || post.title;
        const transContent = data.data.items[1]?.translated_text || '';
        const engine = data.data.engine === 'cloud-fallback' ? 'cloud-fallback' : 'local-hunyuan';

        setPostsBySubreddit((prev) => {
          const sub = post.subreddit || activeCommunityId;
          const list = prev[sub] || [];
          return {
            ...prev,
            [sub]: list.map((p) =>
              p.id === postId
                ? {
                    ...p,
                    translatedTitle: transTitle,
                    translatedContent: transContent,
                    translationEngine: engine,
                  }
                : p
            ),
          };
        });
        setShowTranslationMap((prev) => ({ ...prev, [postId]: true }));
      }
    } catch (err) {
      console.warn('[Reddit] 混元快速翻译失败:', err);
    } finally {
      setTranslatingMap((prev) => ({ ...prev, [postId]: false }));
    }
  }, [activeCommunityId]);

  // 和 GitHub 卡片机制一致：选中卡片后自动执行一次标题和简介翻译
  useEffect(() => {
    if (selectedPost && active) {
      void handleQuickTranslate(selectedPost, undefined, true);
    }
  }, [selectedPost?.id, active, handleQuickTranslate]);

  // 详情页整篇全文并发精译 (参考 GitHub 翻译流水线)
  const handleFullTranslate = async (post: RedditPostItem) => {
    setFullTranslating(true);
    setTranslateProgress('正在准备本地混元并发流水线…');
    try {
      // 1. 先翻译标题与正文
      const texts = [post.title, post.content];
      const res = await fetch('/social-app/api/translate/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({
          repo: `reddit-detail-${post.subreddit}`,
          texts,
          fields: ['title', 'content'],
          target_lang: 'zh',
          max_new_tokens: 1024,
        }),
        signal: AbortSignal.timeout(90000),
      });

      const data = await res.json();
      if (res.ok && data.code === 200 && Array.isArray(data.data?.items)) {
        const translatedTitle = data.data.items[0]?.translated_text || post.title;
        const translatedContent = data.data.items[1]?.translated_text || post.content;
        const engine = data.data.engine === 'cloud-fallback' ? 'cloud-fallback' : 'local-hunyuan';

        setPostsBySubreddit((prev) => {
          const list = prev[activeCommunityId] || [];
          return {
            ...prev,
            [activeCommunityId]: list.map((p) =>
              p.id === post.id
                ? {
                    ...p,
                    translatedTitle,
                    translatedContent,
                    translationEngine: engine,
                  }
                : p
            ),
          };
        });
        setShowTranslationMap((prev) => ({ ...prev, [post.id]: true }));
      }
    } catch (err) {
      console.warn('[Reddit] 详情精译失败:', err);
    } finally {
      setFullTranslating(false);
      setTranslateProgress('');
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. 顶部工作区工具栏：社区分类切换 + 授权状态与独立浏览器控制 (严格对齐小红书/X UI规范) */}
      <div className="xhs-workspace-toolbar">
        {/* 左侧社区分类胶囊标签列表 */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0">
          {communities.map((comm) => {
            const isSelected = activeCommunityId === comm.id;
            return (
              <button
                key={comm.id}
                type="button"
                onClick={() => {
                  setActiveCommunityId(comm.id);
                  setSelectedPostId(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#0131CD] to-[#080F35] text-white shadow-xs'
                    : 'bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 border border-[#C9C5FF]/80 shadow-2xs'
                }`}
              >
                <Hash size={13} className={isSelected ? 'text-white' : 'text-[#080F35]/45'} />
                <span>{comm.name}</span>
              </button>
            );
          })}

          {/* 新增自定义 Subreddit 社区按钮 */}
          <button
            type="button"
            onClick={() => setIsAddCommunityModalOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-dashed border-[#C9C5FF] hover:border-[#080F35] text-[#080F35]/58 hover:text-[#080F35] text-xs font-medium transition-colors bg-white cursor-pointer whitespace-nowrap"
          >
            <Plus size={13} />
            <span>添加社区</span>
          </button>
        </div>

        {/* 右侧授权状态与独立浏览器控制胶囊（1:1 复刻小红书与X推特） */}
        <div className="xhs-workspace-auth shrink-0">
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
                ? ((authState as any).user ? `已登录 (${(authState as any).user})` : '已登录')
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
            title="启动真实的独立 Reddit 浏览器以保持持久化登录态"
          >
            <span>{isOpeningBrowser ? '正在启动…' : '授权登录'}</span>
            <ArrowUpRight size={14} className="shrink-0" />
          </button>

          {/* 重新检测胶囊按钮 */}
          <button
            type="button"
            onClick={refreshAuthState}
            className="xhs-auth-refresh-pill cursor-pointer"
            title="重新检测 Reddit 浏览器登录状态"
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
      {authState.desktopUrl && (
        <p className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] px-4 py-2.5 text-xs text-[#0131CD]">
          <a href={authState.desktopUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
            打开浏览器桌面
          </a>
          <span className="ml-3 text-[#080F35]/58">在桌面中完成账号登录，Reddit 登录态会自动保存到本地会话中。</span>
        </p>
      )}

      {/* 2. 信息处理与采集配置横幅 (1:1 对齐小红书信息处理台顶部配置卡) */}
      <div className="relative rounded-2xl border border-[#C9C5FF] bg-gradient-to-r from-white via-[#C9C5FF]/20 to-[#E8EFFF]/30 p-4 sm:p-5 shadow-2xs overflow-hidden">
        <RedditDiscoveryIllustration />

        <div className="relative z-10 max-w-2xl space-y-2.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-[#080F35] text-white shadow-2xs">
              <Hash size={16} />
            </span>
            <h2 className="text-base sm:text-lg font-bold text-[#080F35] tracking-tight">
              {activeCommunity.name} · {activeCommunity.title}
            </h2>
          </div>

          <p className="text-xs sm:text-[13px] text-[#080F35]/58 leading-relaxed max-w-xl">
            {activeCommunity.desc}
          </p>

          {/* 参数胶囊标签与初筛配置 */}
          <div className="flex items-center gap-2 flex-wrap pt-1 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#C9C5FF]/80 text-[#080F35]/72 font-medium">
              排序: <strong className="text-[#080F35] uppercase">{rules.sort}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#C9C5FF]/80 text-[#080F35]/72 font-medium">
              上限: <strong className="text-[#080F35]">{rules.limit} 篇</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-white border border-[#C9C5FF]/80 text-[#080F35]/72 font-medium">
              门槛: <strong className="text-[#080F35]">赞≥{rules.minUpvotes} · 评≥{rules.minComments}</strong>
            </span>

            {/* 采集参数配置抽屉按钮 */}
            <button
              type="button"
              onClick={() => setIsConfigModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/58 font-medium transition-colors cursor-pointer"
            >
              <SlidersHorizontal size={12} />
              <span>采集参数配置</span>
            </button>

            {/* 开始采集核心主按钮 */}
            <button
              type="button"
              onClick={handleStartFetch}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50 ml-auto"
            >
              <Play size={13} className={isFetching ? 'animate-spin' : 'fill-white'} />
              <span>{isFetching ? '正在深度抓取…' : '开始采集情报'}</span>
            </button>
          </div>

          {fetchNotice && (
            <div className={`mt-2.5 flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-xl animate-fade-in shadow-2xs border ${
              fetchNotice.includes('未成功') || fetchNotice.includes('失败') || fetchNotice.includes('异常') || fetchNotice.includes('未连通')
                ? 'text-[#080F35] bg-[#C9C5FF] border-[#C9C5FF]/90'
                : 'text-[#080F35] bg-gradient-to-r from-[#B9FC01] via-[#B9FC01] to-[#B9FC01] border border-[#080F35]/25/90'
            }`}>
              <Sparkles size={14} className={fetchNotice.includes('未成功') || fetchNotice.includes('失败') || fetchNotice.includes('未连通') ? 'text-[#080F35] shrink-0' : 'text-[#080F35] shrink-0'} />
              <span>{fetchNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* 3. 四大审批状态流转看板指标卡 (待审批、审批通过、不感兴趣、已收藏) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* 待审批 */}
        <button
          type="button"
          onClick={() => setViewMode('pending')}
          className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer ${
            viewMode === 'pending'
              ? 'bg-[#E8EFFF]/80 border-[#C9C5FF] ring-2 ring-[#C9C5FF] shadow-2xs'
              : 'bg-white border-[#C9C5FF] hover:border-[#C9C5FF]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-[#E8EFFF] text-[#0131CD]">
              <Inbox size={18} />
            </span>
            <div className="text-left">
              <span className="text-xs text-[#080F35]/58 font-medium block">待审批</span>
              <strong className="text-lg font-bold text-[#080F35]">{stats.pending}</strong>
            </div>
          </div>
          <ChevronRight size={14} className="text-[#080F35]/45" />
        </button>

        {/* 审批通过 */}
        <button
          type="button"
          onClick={() => setViewMode('approved')}
          className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer ${
            viewMode === 'approved'
              ? 'bg-[#E8EFFF] border-[#080F35]/25 ring-2 ring-[#C9C5FF] shadow-2xs'
              : 'bg-white border-[#C9C5FF] hover:border-[#C9C5FF]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-[#B9FC01] text-[#080F35]">
              <CheckCircle2 size={18} />
            </span>
            <div className="text-left">
              <span className="text-xs text-[#080F35]/58 font-medium block">审批通过</span>
              <strong className="text-lg font-bold text-[#080F35]">{stats.approved}</strong>
            </div>
          </div>
          <ChevronRight size={14} className="text-[#080F35]/45" />
        </button>

        {/* 不感兴趣 */}
        <button
          type="button"
          onClick={() => setViewMode('ignored')}
          className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer ${
            viewMode === 'ignored'
              ? 'bg-[#E8EFFF] border-[#C9C5FF] ring-2 ring-[#C9C5FF] shadow-2xs'
              : 'bg-white border-[#C9C5FF] hover:border-[#C9C5FF]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-[#E8EFFF] text-[#080F35]/58">
              <ThumbsDown size={18} />
            </span>
            <div className="text-left">
              <span className="text-xs text-[#080F35]/58 font-medium block">不感兴趣</span>
              <strong className="text-lg font-bold text-[#080F35]">{stats.ignored}</strong>
            </div>
          </div>
          <ChevronRight size={14} className="text-[#080F35]/45" />
        </button>

        {/* 已收藏 */}
        <button
          type="button"
          onClick={() => setViewMode('favorited')}
          className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer ${
            viewMode === 'favorited'
              ? 'bg-[#C9C5FF]/80 border-[#C9C5FF] ring-2 ring-[#C9C5FF] shadow-2xs'
              : 'bg-white border-[#C9C5FF] hover:border-[#C9C5FF]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-[#C9C5FF] text-[#080F35]">
              <Bookmark size={18} className="fill-[#0131CD]" />
            </span>
            <div className="text-left">
              <span className="text-xs text-[#080F35]/58 font-medium block">已收藏</span>
              <strong className="text-lg font-bold text-[#080F35]">{stats.favorited}</strong>
            </div>
          </div>
          <ChevronRight size={14} className="text-[#080F35]/45" />
        </button>
      </div>

      {/* 4. 双栏审批式内容流：左侧候选列表 + 右侧审核决策详情中枢 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* 左侧：候选内容列表 (5 列宽) */}
        <div className="lg:col-span-5 space-y-3">
          {/* 搜索与过滤切换小工具栏 */}
          <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-[#C9C5FF] shadow-2xs">
            <div className="flex items-center gap-2 flex-1 px-2.5 py-1 bg-[#E8EFFF] rounded-lg border border-[#C9C5FF]/60">
              <Search size={14} className="text-[#080F35]/45" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="搜索标题、作者或正文关键词…"
                className="w-full text-xs bg-transparent outline-none text-[#080F35] placeholder:text-[#080F35]/45"
              />
              {searchKeyword && (
                <button
                  type="button"
                  onClick={() => setSearchKeyword('')}
                  className="text-[#080F35]/45 hover:text-[#080F35]/58"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <select
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as RedditViewMode)}
              className="text-xs bg-[#E8EFFF] border border-[#C9C5FF] text-[#080F35]/72 font-semibold px-2 py-1.5 rounded-lg outline-none cursor-pointer"
            >
              <option value="pending">待审批 ({stats.pending})</option>
              <option value="approved">审批通过 ({stats.approved})</option>
              <option value="favorited">已收藏 ({stats.favorited})</option>
              <option value="ignored">不感兴趣 ({stats.ignored})</option>
              <option value="all">全部内容 ({stats.total})</option>
            </select>
          </div>

          {/* 候选帖子列表 */}
          <div className="space-y-2.5 max-h-[820px] overflow-y-auto pr-1">
            {filteredPosts.length === 0 ? (
              <div className="p-8 text-center bg-white rounded-2xl border border-[#C9C5FF]/80 space-y-2">
                <Inbox size={32} className="mx-auto text-[#080F35]/45" />
                <p className="text-xs font-semibold text-[#080F35]/58">
                  当前「{activeCommunity.name}」暂无符合条件的帖子
                </p>
                <p className="text-[11px] text-[#080F35]/45">
                  点击上方「开始采集情报」按钮，即刻拉取最新热点。
                </p>
              </div>
            ) : (
              filteredPosts.map((post) => (
                <RedditPostCard
                  key={post.id}
                  post={post}
                  isSelected={selectedPost?.id === post.id}
                  onSelect={() => {
                    setSelectedPostId(post.id);
                    void handleQuickTranslate(post, undefined, true);
                  }}
                  onQuickTranslate={(p, e) => handleQuickTranslate(p, e, false)}
                  isTranslating={translatingMap[post.id] || false}
                  showTranslation={showTranslationMap[post.id] || false}
                />
              ))
            )}
          </div>
        </div>

        {/* 右侧：内容审核与决策详情中枢 (7 列宽) */}
        <div className="lg:col-span-7 sticky top-4">
          {selectedPost ? (
            <RedditDetailReview
              post={selectedPost}
              onReview={handleReview}
              onFullTranslate={handleFullTranslate}
              isTranslating={fullTranslating}
              translateProgress={translateProgress}
            />
          ) : (
            <div className="p-12 text-center bg-white rounded-2xl border border-[#C9C5FF]/80 space-y-3">
              <Sparkles size={36} className="mx-auto text-[#080F35]/45" />
              <h3 className="text-sm font-bold text-[#080F35]/72">请选择左侧候选帖子进行审核</h3>
              <p className="text-xs text-[#080F35]/45 max-w-sm mx-auto">
                点击左侧任意帖子卡片，将在此展开完整 Markdown 正文、本地混元并发精译与审批决策流转。
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 5. 采集参数配置弹窗 */}
      {isConfigModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F35]/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#C9C5FF] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8EFFF] pb-3">
              <h3 className="text-sm font-bold text-[#080F35] flex items-center gap-2">
                <SlidersHorizontal size={15} className="text-[#080F35]" />
                <span>社区采集参数配置</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="text-[#080F35]/45 hover:text-[#080F35]/58"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-[#080F35]/72 block mb-1">
                  排序规则 (Sort Order)
                </label>
                <select
                  value={rules.sort}
                  onChange={(e) => setRules({ ...rules, sort: e.target.value as any })}
                  className="w-full p-2 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] font-medium"
                >
                  <option value="hot">Hot (当前热门讨论)</option>
                  <option value="top">Top (历史高赞榜单)</option>
                  <option value="new">New (实时最新发布)</option>
                  <option value="rising">Rising (潜力爆发上升帖)</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-[#080F35]/72 block mb-1">
                  抓取篇数上限 (Limit)
                </label>
                <input
                  type="number"
                  min={3}
                  max={25}
                  value={rules.limit}
                  onChange={(e) => setRules({ ...rules, limit: Number(e.target.value) || 10 })}
                  className="w-full p-2 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#080F35]/72 block mb-1">
                    初筛最低赞数 (Upvotes)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rules.minUpvotes}
                    onChange={(e) => setRules({ ...rules, minUpvotes: Number(e.target.value) || 0 })}
                    className="w-full p-2 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#080F35]/72 block mb-1">
                    初筛最低评论 (Comments)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rules.minComments}
                    onChange={(e) => setRules({ ...rules, minComments: Number(e.target.value) || 0 })}
                    className="w-full p-2 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E8EFFF]">
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#C9C5FF] text-xs font-semibold hover:bg-[#E8EFFF] cursor-pointer"
              >
                完成配置
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. 添加自定义 Subreddit 社区弹窗 */}
      {isAddCommunityModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F35]/40 backdrop-blur-xs p-4">
          <form
            onSubmit={handleAddCommunity}
            className="w-full max-w-sm bg-white rounded-2xl border border-[#C9C5FF] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E8EFFF] pb-3">
              <h3 className="text-sm font-bold text-[#080F35] flex items-center gap-1.5">
                <Plus size={15} className="text-[#080F35]" />
                <span>关注新的 Subreddit 社区</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddCommunityModalOpen(false)}
                className="text-[#080F35]/45 hover:text-[#080F35]/58"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <label className="font-semibold text-[#080F35]/72 block">
                社区名称 (Subreddit Name)
              </label>
              <div className="flex items-center rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] px-3 py-2 focus-within:border-[#080F35]">
                <span className="text-[#080F35]/45 font-semibold mr-1">r/</span>
                <input
                  type="text"
                  value={newSubredditInput}
                  onChange={(e) => setNewSubredditInput(e.target.value)}
                  placeholder="例如 ChatGPT, OpenAIGym, devops..."
                  className="w-full bg-transparent outline-none text-[#080F35] text-xs"
                  autoFocus
                />
              </div>
              <p className="text-[11px] text-[#080F35]/45">
                支持输入任意海外公开 Subreddit 标识符，添加后将独立建立情报抓取流水线。
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E8EFFF]">
              <button
                type="button"
                onClick={() => setIsAddCommunityModalOpen(false)}
                className="px-3 py-1.5 rounded-xl border border-[#C9C5FF] text-xs font-semibold hover:bg-[#E8EFFF] cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!newSubredditInput.trim()}
                className="px-4 py-1.5 rounded-xl bg-[#080F35] hover:bg-[#0131CD] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
              >
                确认添加
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
