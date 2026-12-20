import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Check,
  ExternalLink,
  FileEdit,
  Globe,
  LoaderCircle,
  PenLine,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { WechatMpBrandIcon } from '../../brand/PlatformLogos';

type SubTab = 'collect' | 'edit' | 'publish';

export type WechatArticle = {
  id: string;
  url: string;
  title: string;
  accountName: string;
  author: string;
  cover?: string;
  digest?: string;
  contentHtml?: string;
  contentText: string;
  publishTime: string;
  fetchedAt: string;
};

export type WechatDraft = {
  id: string;
  title: string;
  author: string;
  digest: string;
  cover: string;
  content: string;
  contentFormat: 'markdown' | 'html';
  theme: 'minimal-blue' | 'midnight';
  renderedHtml?: string;
  sourceUrl?: string;
  status: 'draft' | 'scheduled' | 'published';
  createdAt: string;
  updatedAt: string;
};

export type WechatSchedule = {
  id: string;
  draftId: string;
  draftTitle: string;
  mode: 'draft_box' | 'publish';
  scheduledAt: string;
  status: 'pending' | 'running' | 'published' | 'failed' | 'cancelled';
  resultMessage: string;
  remoteUrl?: string;
  executedAt?: string | null;
  createdAt: string;
};

type AuthState = {
  status: string;
  message: string;
  user?: string;
};

const subTabs: { id: SubTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: 'collect', label: '内容抓取', icon: Globe },
  { id: 'edit', label: '内容编辑', icon: FileEdit },
  { id: 'publish', label: '定时代理发布', icon: CalendarClock },
];

const scheduleStatusMeta: Record<
  WechatSchedule['status'],
  { label: string; badgeClass: string }
> = {
  pending: { label: '等待定时', badgeClass: 'border border-[#C9C5FF] bg-[#E8EFFF] text-[#080F35]' },
  running: { label: '代理发布中', badgeClass: 'bg-[#0131CD] text-white' },
  published: { label: '已执行', badgeClass: 'bg-[#B9FC01] text-[#080F35]' },
  failed: { label: '执行失败', badgeClass: 'bg-[#080F35] text-white' },
  cancelled: { label: '已取消', badgeClass: 'border border-[#C9C5FF] bg-white text-[#080F35]/58' },
};

const draftStatusMeta: Record<WechatDraft['status'], { label: string; badgeClass: string }> = {
  draft: { label: '草稿', badgeClass: 'border border-[#C9C5FF] bg-[#E8EFFF] text-[#080F35]' },
  scheduled: { label: '已安排发布', badgeClass: 'border border-[#C9C5FF] bg-[#C9C5FF]/45 text-[#080F35]' },
  published: { label: '已同步/发布', badgeClass: 'bg-[#B9FC01] text-[#080F35]' },
};

function getDefaultScheduleInput() {
  const dt = new Date(Date.now() + 30 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function renderPreviewBlocks(content: string, theme: 'minimal-blue' | 'midnight') {
  const accent = theme === 'midnight' ? '#080F35' : '#0131CD';
  const lines = String(content || '').replace(/\r\n?/g, '\n').split('\n');
  return lines
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((line, index) => {
      if (line.startsWith('### ')) {
        return (
          <h4
            key={index}
            className="my-4 pl-2.5 text-[15.5px] font-bold text-[#080F35]"
            style={{ borderLeft: `4px solid ${accent}` }}
          >
            {line.slice(4)}
          </h4>
        );
      }
      if (line.startsWith('## ')) {
        return (
          <h3
            key={index}
            className="my-5 border-b-2 border-[#E8EFFF] pb-1.5 text-[17.5px] font-extrabold"
            style={{ color: accent }}
          >
            {line.slice(3)}
          </h3>
        );
      }
      if (line.startsWith('# ')) {
        return (
          <h2 key={index} className="my-5 text-[19px] font-extrabold text-[#080F35]">
            {line.slice(2)}
          </h2>
        );
      }
      if (line.startsWith('> ')) {
        return (
          <blockquote
            key={index}
            className="my-3 rounded-lg bg-[#E8EFFF] px-3.5 py-2.5 text-[14px] leading-relaxed text-[#080F35]"
            style={{ borderLeft: `4px solid ${accent}` }}
          >
            {line.slice(2)}
          </blockquote>
        );
      }
      if (line.startsWith('- ') || line.startsWith('* ')) {
        return (
          <p key={index} className="my-1.5 pl-3 text-[14.5px] leading-[1.8] text-[#080F35]">
            • {line.slice(2)}
          </p>
        );
      }
      return (
        <p key={index} className="my-2.5 text-[14.5px] leading-[1.85] text-[#080F35]">
          {line}
        </p>
      );
    });
}

/** 微信公众号三合一工作台：内容抓取、内容编辑与定时快速代理发布 */
export function WechatWorkspace({ active = true }: { active?: boolean }) {
  const [subTab, setSubTab] = useState<SubTab>('collect');
  const [auth, setAuth] = useState<AuthState>({ status: 'checking', message: '正在检测…' });
  const [openingAuth, setOpeningAuth] = useState(false);

  const [articles, setArticles] = useState<WechatArticle[]>([]);
  const [drafts, setDrafts] = useState<WechatDraft[]>([]);
  const [schedules, setSchedules] = useState<WechatSchedule[]>([]);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // 内容抓取状态
  const [urlInput, setUrlInput] = useState('');
  const [collecting, setCollecting] = useState(false);
  const [articleQuery, setArticleQuery] = useState('');
  const [selectedArticleId, setSelectedArticleId] = useState('');

  // 内容编辑状态
  const [editingDraftId, setEditingDraftId] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftAuthor, setDraftAuthor] = useState('');
  const [draftDigest, setDraftDigest] = useState('');
  const [draftCover, setDraftCover] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftTheme, setDraftTheme] = useState<'minimal-blue' | 'midnight'>('minimal-blue');
  const [draftSourceUrl, setDraftSourceUrl] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(true);

  // 定时代理发布状态
  const [publishDraftId, setPublishDraftId] = useState('');
  const [publishMode, setPublishMode] = useState<'draft_box' | 'publish'>('draft_box');
  const [scheduledAt, setScheduledAt] = useState(getDefaultScheduleInput);
  const [scheduling, setScheduling] = useState(false);
  const [runningScheduleId, setRunningScheduleId] = useState('');

  const checkingRef = useRef(false);

  const refreshAuth = useCallback(async () => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    try {
      const res = await fetch('/social-app/api/wechat/state', {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error();
      setAuth(await res.json());
    } catch {
      setAuth({ status: 'unknown', message: '无法检测' });
    } finally {
      checkingRef.current = false;
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch('/social-app/api/wechat/data', {
        headers: { 'x-social-request': '1' },
      });
      if (!res.ok) return;
      const data = await res.json();
      setArticles(Array.isArray(data.articles) ? data.articles : []);
      setDrafts(Array.isArray(data.drafts) ? data.drafts : []);
      setSchedules(Array.isArray(data.schedules) ? data.schedules : []);
    } catch {
      // 忽略首次加载瞬时错误
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void refreshAuth();
    void loadData();
    const timer = window.setInterval(() => {
      void loadData();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [active, refreshAuth, loadData]);

  const handleOpenAuth = async () => {
    setOpeningAuth(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/social-app/api/wechat/open', {
        method: 'POST',
        headers: { 'x-social-request': '1' },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '打开微信公众号代理窗口失败');
      setNotice(data.message || '已打开微信公众平台代理窗口，请扫码登录');
    } catch (err) {
      setError(err instanceof Error ? err.message : '打开代理窗口失败');
    } finally {
      setOpeningAuth(false);
      await refreshAuth();
    }
  };

  const filteredArticles = useMemo(() => {
    const q = articleQuery.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter((a) =>
      [a.title, a.accountName, a.author, a.digest, a.contentText].some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [articles, articleQuery]);

  const selectedArticle = useMemo(
    () => filteredArticles.find((a) => a.id === selectedArticleId) || filteredArticles[0] || null,
    [filteredArticles, selectedArticleId]
  );

  useEffect(() => {
    if (!publishDraftId && drafts.length) {
      setPublishDraftId(drafts[0].id);
    }
  }, [drafts, publishDraftId]);

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    const urls = urlInput
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!urls.length) {
      setError('请输入至少一条微信公众号文章链接（如 https://mp.weixin.qq.com/s/...）');
      return;
    }
    setCollecting(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/social-app/api/wechat/collect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ urls }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '抓取公众号文章失败');
      setArticles(data.articles || []);
      if (data.articles?.length) setSelectedArticleId(data.articles[0].id);
      setUrlInput('');
      setNotice(`抓取完成：新增 ${data.added ?? 0} 篇，更新 ${data.updated ?? 0} 篇`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '抓取失败');
    } finally {
      setCollecting(false);
    }
  };

  const handleDeleteArticle = async (id: string) => {
    setError('');
    try {
      const res = await fetch('/social-app/api/wechat/articles/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok) setArticles(data.articles || []);
    } catch {
      setError('删除文章失败');
    }
  };

  const loadDraftIntoEditor = (draft: WechatDraft) => {
    setEditingDraftId(draft.id);
    setDraftTitle(draft.title);
    setDraftAuthor(draft.author || '');
    setDraftDigest(draft.digest || '');
    setDraftCover(draft.cover || '');
    setDraftContent(draft.content);
    setDraftTheme(draft.theme || 'minimal-blue');
    setDraftSourceUrl(draft.sourceUrl || '');
    setSubTab('edit');
  };

  const importArticleToEditor = (article: WechatArticle) => {
    setEditingDraftId('');
    setDraftTitle(article.title);
    setDraftAuthor(article.accountName || article.author || '');
    setDraftDigest(article.digest || '');
    setDraftCover(article.cover || '');
    setDraftContent(article.contentText || '');
    setDraftTheme('minimal-blue');
    setDraftSourceUrl(article.url);
    setSubTab('edit');
    setNotice(`已导入《${article.title}》到内容编辑器`);
  };

  const resetEditor = () => {
    setEditingDraftId('');
    setDraftTitle('');
    setDraftAuthor('');
    setDraftDigest('');
    setDraftCover('');
    setDraftContent('');
    setDraftTheme('minimal-blue');
    setDraftSourceUrl('');
  };

  const insertSnippet = (snippet: string) => {
    setDraftContent((prev) => (prev ? `${prev}\n${snippet}` : snippet));
  };

  const handleSaveDraft = async (): Promise<WechatDraft | null> => {
    if (!draftTitle.trim() || !draftContent.trim()) {
      setError('请填写文章标题与正文后再保存草稿');
      return null;
    }
    setSavingDraft(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/social-app/api/wechat/drafts/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({
          id: editingDraftId || undefined,
          title: draftTitle.trim(),
          author: draftAuthor.trim(),
          digest: draftDigest.trim(),
          cover: draftCover.trim(),
          content: draftContent,
          contentFormat: 'markdown',
          theme: draftTheme,
          sourceUrl: draftSourceUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '保存草稿失败');
      setDrafts(data.drafts || []);
      if (data.draft) {
        setEditingDraftId(data.draft.id);
        setPublishDraftId(data.draft.id);
      }
      setNotice('草稿已保存至本地微信公众号内容库');
      return data.draft || null;
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存草稿失败');
      return null;
    } finally {
      setSavingDraft(false);
    }
  };

  const handleDeleteDraft = async (id: string) => {
    try {
      const res = await fetch('/social-app/api/wechat/drafts/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok) {
        setDrafts(data.drafts || []);
        if (editingDraftId === id) resetEditor();
      }
    } catch {
      setError('删除草稿失败');
    }
  };

  const handleCreateSchedule = async (immediate: boolean) => {
    if (!publishDraftId) {
      setError('请先选择或创建一篇公众号草稿');
      return;
    }
    setScheduling(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/social-app/api/wechat/schedules/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({
          draftId: publishDraftId,
          mode: publishMode,
          scheduledAt: immediate ? undefined : new Date(scheduledAt).toISOString(),
          immediate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '创建代理发布任务失败');
      setSchedules(data.schedules || []);
      if (data.drafts) setDrafts(data.drafts);
      setNotice(
        immediate
          ? data.schedule?.resultMessage || '已完成快速代理发布'
          : '已加入定时代理发布队列，到期将自动执行'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '发布任务失败');
      await loadData();
    } finally {
      setScheduling(false);
    }
  };

  const handleRunScheduleNow = async (id: string) => {
    setRunningScheduleId(id);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/social-app/api/wechat/schedules/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '执行代理发布失败');
      setSchedules(data.schedules || []);
      if (data.drafts) setDrafts(data.drafts);
      setNotice(data.schedule?.resultMessage || '代理发布执行成功');
    } catch (err) {
      setError(err instanceof Error ? err.message : '执行失败');
      await loadData();
    } finally {
      setRunningScheduleId('');
    }
  };

  const handleCancelSchedule = async (id: string) => {
    setError('');
    try {
      const res = await fetch('/social-app/api/wechat/schedules/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok) setSchedules(data.schedules || []);
      else setError(data.error || '取消失败');
    } catch {
      setError('取消定时任务失败');
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    try {
      const res = await fetch('/social-app/api/wechat/schedules/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok) setSchedules(data.schedules || []);
    } catch {
      setError('删除任务失败');
    }
  };

  const authBadgeText =
    auth.status === 'logged-in'
      ? `已登录${auth.user ? ` · ${auth.user}` : ''}`
      : auth.status === 'logged-out'
      ? '未登录'
      : auth.status === 'checking'
      ? '检测中…'
      : '暂无法确认';

  return (
    <div className="space-y-4">
      {/* 顶部子导航与公众号授权控制栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C9C5FF] bg-white px-4 py-2.5 shadow-2xs">
        <div role="tablist" aria-label="微信公众号功能模块" className="flex flex-wrap items-center gap-2">
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const activeTab = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`wechat-subtab-${tab.id}`}
                aria-selected={activeTab}
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
                  activeTab
                    ? 'bg-[#0131CD] text-white shadow-xs'
                    : 'border border-transparent text-[#080F35] hover:border-[#C9C5FF] hover:bg-[#E8EFFF] hover:text-[#0131CD]'
                }`}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#080F35]/72">
            <span>授权状态:</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                auth.status === 'logged-in'
                  ? 'bg-[#B9FC01] text-[#080F35]'
                  : auth.status === 'logged-out'
                  ? 'bg-[#080F35] text-white'
                  : 'border border-[#C9C5FF] bg-[#E8EFFF] text-[#080F35]'
              }`}
            >
              {authBadgeText}
            </span>
          </div>
          <button
            type="button"
            disabled={openingAuth}
            onClick={() => void handleOpenAuth()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0131CD] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#080F35] disabled:opacity-50 cursor-pointer transition-colors"
          >
            <span>{openingAuth ? '正在打开…' : '授权登录 ↗'}</span>
          </button>
          <button
            type="button"
            onClick={() => void refreshAuth()}
            className="inline-flex items-center gap-1 rounded-xl border border-[#C9C5FF] bg-white px-3 py-1.5 text-xs font-semibold text-[#080F35] hover:border-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
          >
            <RefreshCw size={13} />
            <span>重新检测</span>
          </button>
        </div>
      </div>

      {/* 全局错误与操作提示 */}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#080F35] bg-[#080F35] px-4 py-2.5 text-xs font-medium text-white"
        >
          <span>{error}</span>
          <button type="button" aria-label="关闭提示" onClick={() => setError('')} className="cursor-pointer opacity-80 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#080F35]/15 bg-[#B9FC01] px-4 py-2.5 text-xs font-semibold text-[#080F35]"
        >
          <span className="flex items-center gap-1.5">
            <Check size={14} />
            {notice}
          </span>
          <button type="button" aria-label="关闭通知" onClick={() => setNotice('')} className="cursor-pointer opacity-75 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      {/* 子 Tab 1: 内容抓取 */}
      {subTab === 'collect' && (
        <div role="tabpanel" aria-labelledby="wechat-subtab-collect" className="space-y-4">
          <form
            onSubmit={handleCollect}
            className="rounded-2xl border border-[#C9C5FF] bg-white p-4 shadow-2xs space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <WechatMpBrandIcon size={36} />
                <div>
                  <h2 className="text-base font-extrabold text-[#080F35]">公众号文章发现与内容抓取</h2>
                  <p className="text-xs text-[#080F35]/58">
                    输入微信公众号文章链接（支持每行一条批量抓取），自动提取标题、公众号、正文与排版信息入库。
                  </p>
                </div>
              </div>
              <button
                type="submit"
                disabled={collecting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0131CD] px-4 py-2 text-xs font-bold text-white hover:bg-[#080F35] disabled:opacity-50 cursor-pointer transition-colors"
              >
                {collecting ? <LoaderCircle size={14} className="animate-spin" /> : <Play size={14} />}
                <span>{collecting ? '正在抓取…' : '开始代理抓取'}</span>
              </button>
            </div>
            <textarea
              aria-label="公众号文章链接"
              rows={2}
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="粘贴公众号文章 URL，例如：https://mp.weixin.qq.com/s/xxxxxx（可换行批量输入）"
              className="w-full rounded-xl border border-[#C9C5FF] bg-white px-3.5 py-2.5 text-xs text-[#080F35] placeholder:text-[#080F35]/45 focus:border-2 focus:border-[#0131CD] focus:outline-none"
            />
          </form>

          <div className="grid gap-4 lg:grid-cols-[minmax(300px,35%)_1fr] lg:items-stretch">
            {/* 左侧文章列表 */}
            <section className="flex flex-col rounded-2xl border border-[#C9C5FF] bg-white p-4 shadow-2xs lg:h-[68vh] lg:min-h-[500px]">
              <div className="flex shrink-0 items-center justify-between pb-3">
                <h3 className="text-[15px] font-bold text-[#080F35]">已抓取文章库</h3>
                <span className="rounded-full bg-[#E8EFFF] px-2.5 py-0.5 text-xs font-bold text-[#0131CD] tabular-nums">
                  {filteredArticles.length} 篇
                </span>
              </div>
              <div className="relative mb-3 shrink-0">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/45" />
                <input
                  aria-label="搜索已抓取文章"
                  value={articleQuery}
                  onChange={(e) => setArticleQuery(e.target.value)}
                  placeholder="搜索标题、公众号或正文…"
                  className="w-full rounded-xl border border-[#C9C5FF] bg-white py-2 pl-8 pr-3 text-xs text-[#080F35] placeholder:text-[#080F35]/45 focus:border-2 focus:border-[#0131CD] focus:outline-none"
                />
              </div>
              <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
                {filteredArticles.map((art) => {
                  const isSelected = selectedArticle?.id === art.id;
                  return (
                    <li
                      key={art.id}
                      className={`rounded-xl border transition-all ${
                        isSelected
                          ? 'border-[#0131CD] bg-[#E8EFFF]/65 shadow-2xs'
                          : 'border-[#C9C5FF] bg-white hover:border-[#0131CD]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedArticleId(art.id)}
                        className="w-full px-3.5 py-3 text-left cursor-pointer"
                      >
                        <p className="line-clamp-2 text-sm font-bold text-[#080F35]">{art.title}</p>
                        <p className="mt-1 text-[11.5px] font-medium text-[#0131CD]">
                          {art.accountName} · {new Date(art.fetchedAt).toLocaleDateString()}
                        </p>
                      </button>
                      <div className="flex items-center justify-end gap-2 border-t border-[#E8EFFF] px-3 py-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => importArticleToEditor(art)}
                          className="rounded px-2 py-0.5 font-semibold text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer"
                        >
                          导入编辑
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteArticle(art.id)}
                          className="rounded px-2 py-0.5 text-[#080F35]/72 hover:bg-[#080F35] hover:text-white cursor-pointer"
                        >
                          删除
                        </button>
                      </div>
                    </li>
                  );
                })}
                {!filteredArticles.length && (
                  <li className="py-10 text-center text-xs text-[#080F35]/58">
                    暂无已抓取的公众号文章，请在上方输入文章链接开始抓取。
                  </li>
                )}
              </ul>
            </section>

            {/* 右侧文章阅读预览 */}
            <article className="min-w-0 flex flex-col overflow-hidden rounded-2xl border border-[#C9C5FF] bg-white shadow-2xs lg:h-[68vh] lg:min-h-[500px]">
              {selectedArticle ? (
                <>
                  <header className="shrink-0 border-b border-[#C9C5FF] bg-gradient-to-b from-[#E8EFFF]/70 to-white px-5 py-4 sm:px-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="break-words text-xl font-extrabold text-[#080F35]">{selectedArticle.title}</h2>
                        <p className="mt-1 text-xs font-semibold text-[#080F35]/72">
                          公众号：{selectedArticle.accountName}
                          {selectedArticle.author && selectedArticle.author !== selectedArticle.accountName
                            ? ` · 作者：${selectedArticle.author}`
                            : ''}
                          {' · '}采集于 {new Date(selectedArticle.fetchedAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => importArticleToEditor(selectedArticle)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#B9FC01] px-3.5 py-1.5 text-xs font-bold text-[#080F35] hover:opacity-90 cursor-pointer"
                        >
                          <PenLine size={13} />
                          <span>导入到编辑器</span>
                        </button>
                        <a
                          href={selectedArticle.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-[#C9C5FF] bg-white px-3 py-1.5 text-xs font-semibold text-[#0131CD] hover:bg-[#E8EFFF]"
                        >
                          <span>查看原文</span>
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    </div>
                  </header>
                  <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
                    {selectedArticle.digest && (
                      <div className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/60 px-4 py-3 text-xs leading-relaxed text-[#080F35]">
                        <strong className="mr-2 text-[#0131CD]">文章摘要</strong>
                        <span>{selectedArticle.digest}</span>
                      </div>
                    )}
                    <div className="rounded-2xl border border-[#C9C5FF] bg-white p-5">
                      <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.85] text-[#080F35]">
                        {selectedArticle.contentText}
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C9C5FF] bg-[#E8EFFF] text-[#0131CD]">
                    <Sparkles size={22} />
                  </div>
                  <p className="text-sm font-bold text-[#080F35]">选择左侧文章查看完整采集内容</p>
                  <p className="max-w-sm text-xs text-[#080F35]/58">
                    抓取后的公众号文章支持一键导入到「内容编辑」进行二创排版，并安排定时快速代理发布。
                  </p>
                </div>
              )}
            </article>
          </div>
        </div>
      )}

      {/* 子 Tab 2: 内容编辑 */}
      {subTab === 'edit' && (
        <div role="tabpanel" aria-labelledby="wechat-subtab-edit" className="grid gap-4 lg:grid-cols-[minmax(260px,28%)_1fr] lg:items-stretch">
          {/* 左侧草稿列表 */}
          <section className="flex flex-col rounded-2xl border border-[#C9C5FF] bg-white p-4 shadow-2xs lg:h-[75vh] lg:min-h-[540px]">
            <div className="flex shrink-0 items-center justify-between pb-3">
              <h3 className="text-[15px] font-bold text-[#080F35]">本地草稿库</h3>
              <button
                type="button"
                onClick={resetEditor}
                className="inline-flex items-center gap-1 rounded-xl bg-[#0131CD] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#080F35] cursor-pointer"
              >
                <Plus size={13} />
                <span>新建草稿</span>
              </button>
            </div>
            <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
              {drafts.map((d) => {
                const isSelected = editingDraftId === d.id;
                const meta = draftStatusMeta[d.status] || draftStatusMeta.draft;
                return (
                  <li
                    key={d.id}
                    className={`rounded-xl border transition-all ${
                      isSelected ? 'border-[#0131CD] bg-[#E8EFFF]/65' : 'border-[#C9C5FF] bg-white hover:border-[#0131CD]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadDraftIntoEditor(d)}
                      className="w-full px-3.5 py-2.5 text-left cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-sm font-bold text-[#080F35]">{d.title}</p>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#080F35]/58">
                        更新于 {new Date(d.updatedAt).toLocaleString()}
                      </p>
                    </button>
                    <div className="flex items-center justify-end gap-2 border-t border-[#E8EFFF] px-3 py-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setPublishDraftId(d.id);
                          setSubTab('publish');
                        }}
                        className="rounded px-2 py-0.5 font-semibold text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer"
                      >
                        去发布
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteDraft(d.id)}
                        className="rounded px-2 py-0.5 text-[#080F35]/72 hover:bg-[#080F35] hover:text-white cursor-pointer"
                      >
                        删除
                      </button>
                    </div>
                  </li>
                );
              })}
              {!drafts.length && (
                <li className="py-10 text-center text-xs text-[#080F35]/58">
                  暂无草稿，点击右上角「新建草稿」或从「内容抓取」导入文章开始编辑。
                </li>
              )}
            </ul>
          </section>

          {/* 右侧编辑器 + 手机排版预览 */}
          <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#C9C5FF] bg-white shadow-2xs lg:h-[75vh] lg:min-h-[540px]">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#C9C5FF] bg-[#E8EFFF]/55 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold text-[#080F35]">
                  {editingDraftId ? '编辑公众号图文' : '新建公众号图文'}
                </span>
                <select
                  aria-label="排版配色主题"
                  value={draftTheme}
                  onChange={(e) => setDraftTheme(e.target.value as 'minimal-blue' | 'midnight')}
                  className="rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1 text-xs font-semibold text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none"
                >
                  <option value="minimal-blue">极简宝蓝排版</option>
                  <option value="midnight">午夜深蓝排版</option>
                </select>
                <button
                  type="button"
                  onClick={() => setShowMobilePreview((v) => !v)}
                  className="rounded-lg border border-[#C9C5FF] bg-white px-2.5 py-1 text-xs font-semibold text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer"
                >
                  {showMobilePreview ? '隐藏实时预览' : '开启实时预览'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={savingDraft}
                  onClick={() => void handleSaveDraft()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0131CD] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#080F35] disabled:opacity-50 cursor-pointer"
                >
                  <Check size={14} />
                  <span>{savingDraft ? '保存中…' : '保存草稿'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const saved = await handleSaveDraft();
                    if (saved) {
                      setPublishDraftId(saved.id);
                      setSubTab('publish');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#B9FC01] px-4 py-1.5 text-xs font-bold text-[#080F35] hover:opacity-90 cursor-pointer"
                >
                  <Send size={13} />
                  <span>保存并定时发布</span>
                </button>
              </div>
            </header>

            <div className={`grid min-h-0 flex-1 ${showMobilePreview ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
              {/* 编辑表单区 */}
              <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-4 border-b lg:border-b-0 lg:border-r border-[#E8EFFF]">
                <label className="space-y-1 text-xs font-bold text-[#080F35]">
                  <span>文章标题</span>
                  <input
                    aria-label="文章标题"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="输入公众号文章标题（建议 64 字以内）"
                    className="w-full rounded-xl border border-[#C9C5FF] bg-white px-3 py-2 text-sm font-bold text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs font-bold text-[#080F35]">
                    <span>作者 / 公众号署名</span>
                    <input
                      aria-label="作者署名"
                      value={draftAuthor}
                      onChange={(e) => setDraftAuthor(e.target.value)}
                      placeholder="例如：星图研究院"
                      className="w-full rounded-xl border border-[#C9C5FF] bg-white px-3 py-1.5 text-xs text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-bold text-[#080F35]">
                    <span>封面图链接（可选）</span>
                    <input
                      aria-label="封面图链接"
                      value={draftCover}
                      onChange={(e) => setDraftCover(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-xl border border-[#C9C5FF] bg-white px-3 py-1.5 text-xs text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none"
                    />
                  </label>
                </div>
                <label className="space-y-1 text-xs font-bold text-[#080F35]">
                  <span>文章摘要（可选，留空自动截取正文前 120 字）</span>
                  <input
                    aria-label="文章摘要"
                    value={draftDigest}
                    onChange={(e) => setDraftDigest(e.target.value)}
                    placeholder="简述文章核心观点，用于分享卡片展示"
                    className="w-full rounded-xl border border-[#C9C5FF] bg-white px-3 py-1.5 text-xs text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-[#080F35]/58">快捷排版:</span>
                  {[
                    { label: '二级标题', snippet: '## 核心观点' },
                    { label: '三级小节', snippet: '### 要点拆解' },
                    { label: '重点引用', snippet: '> 这里是金句或核心结论摘要。' },
                    { label: '列表项', snippet: '- 关键要点描述' },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => insertSnippet(item.snippet)}
                      className="rounded-lg border border-[#C9C5FF] bg-[#E8EFFF]/70 px-2 py-0.5 text-[11px] font-semibold text-[#0131CD] hover:bg-[#0131CD] hover:text-white cursor-pointer transition-colors"
                    >
                      + {item.label}
                    </button>
                  ))}
                </div>

                <label className="flex min-h-[240px] flex-1 flex-col space-y-1 text-xs font-bold text-[#080F35]">
                  <span>文章正文（支持 Markdown 基础语法自动转公众号富文本）</span>
                  <textarea
                    aria-label="文章正文"
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    placeholder="在此撰写或粘贴公众号正文内容…"
                    className="min-h-[220px] flex-1 resize-none rounded-xl border border-[#C9C5FF] bg-white p-3.5 text-[13.5px] leading-relaxed text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none"
                  />
                </label>
              </div>

              {/* 手机端实时排版预览 */}
              {showMobilePreview && (
                <div className="min-h-0 overflow-y-auto bg-[#E8EFFF]/45 p-4">
                  <div className="mx-auto max-w-[420px] rounded-2xl border border-[#C9C5FF] bg-white p-5 shadow-xs">
                    <p className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-[#0131CD]">
                      微信公众号实时排版预览
                    </p>
                    <h2 className="text-[19px] font-extrabold leading-snug text-[#080F35]">
                      {draftTitle.trim() || '在此显示公众号文章标题'}
                    </h2>
                    <p className="mt-1.5 text-xs font-medium text-[#080F35]/58">
                      {draftAuthor.trim() || '公众号署名'} · 刚刚
                    </p>
                    <div className="mt-4 border-t border-[#E8EFFF] pt-3">
                      {draftContent.trim() ? (
                        renderPreviewBlocks(draftContent, draftTheme)
                      ) : (
                        <p className="py-12 text-center text-xs text-[#080F35]/45">
                          在左侧输入正文内容，这里将实时呈现微信公众号排版效果。
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* 子 Tab 3: 定时代理发布 */}
      {subTab === 'publish' && (
        <div role="tabpanel" aria-labelledby="wechat-subtab-publish" className="space-y-4">
          <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#080F35]">微信公众号定时与快速代理发布</h2>
                <p className="text-xs text-[#080F35]/58">
                  通过已扫码登录的微信公众平台代理浏览器自动填充图文并保存草稿或触发发表，支持立即执行与定时队列自动触发。
                </p>
              </div>
              <span className="rounded-full border border-[#C9C5FF] bg-[#E8EFFF] px-3 py-1 text-xs font-bold text-[#0131CD]">
                调度轮询：每 15 秒自动检测到期任务
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <label className="space-y-1.5 text-xs font-bold text-[#080F35]">
                <span>选择待发布草稿</span>
                <select
                  aria-label="选择待发布草稿"
                  value={publishDraftId}
                  onChange={(e) => setPublishDraftId(e.target.value)}
                  className="w-full rounded-xl border border-[#C9C5FF] bg-white px-3 py-2 text-xs font-semibold text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none"
                >
                  <option value="">{drafts.length ? '请选择草稿…' : '暂无可用草稿，请先在内容编辑创建'}</option>
                  {drafts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 text-xs font-bold text-[#080F35]">
                <span>代理发布目标模式</span>
                <select
                  aria-label="代理发布目标模式"
                  value={publishMode}
                  onChange={(e) => setPublishMode(e.target.value as 'draft_box' | 'publish')}
                  className="w-full rounded-xl border border-[#C9C5FF] bg-white px-3 py-2 text-xs font-semibold text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none"
                >
                  <option value="draft_box">同步保存至微信草稿箱（推荐）</option>
                  <option value="publish">填充并提交立即发表</option>
                </select>
              </label>

              <label className="space-y-1.5 text-xs font-bold text-[#080F35]">
                <span>定时执行时间</span>
                <input
                  type="datetime-local"
                  aria-label="定时执行时间"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full rounded-xl border border-[#C9C5FF] bg-white px-3 py-1.5 text-xs font-semibold text-[#080F35] focus:border-2 focus:border-[#0131CD] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E8EFFF] pt-3">
              <button
                type="button"
                disabled={scheduling || !publishDraftId}
                onClick={() => void handleCreateSchedule(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#B9FC01] px-4 py-2 text-xs font-extrabold text-[#080F35] hover:opacity-90 disabled:opacity-45 cursor-pointer"
              >
                <CalendarClock size={14} />
                <span>加入定时发布队列</span>
              </button>
              <button
                type="button"
                disabled={scheduling || !publishDraftId}
                onClick={() => void handleCreateSchedule(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0131CD] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#080F35] disabled:opacity-45 cursor-pointer"
              >
                {scheduling ? <LoaderCircle size={14} className="animate-spin" /> : <Send size={14} />}
                <span>立即快速代理发布</span>
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-[#C9C5FF] bg-white p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-[#080F35]">定时与代理发布任务队列</h3>
              <span className="rounded-full bg-[#E8EFFF] px-2.5 py-0.5 text-xs font-bold text-[#0131CD] tabular-nums">
                {schedules.length} 条任务
              </span>
            </div>

            <ul className="space-y-2.5">
              {schedules.map((item) => {
                const meta = scheduleStatusMeta[item.status] || scheduleStatusMeta.pending;
                const isRunning = item.status === 'running' || runningScheduleId === item.id;
                return (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C9C5FF] bg-white px-4 py-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                        <span className="rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] px-2 py-0.5 text-[11px] font-semibold text-[#0131CD]">
                          {item.mode === 'publish' ? '立即发表' : '存草稿箱'}
                        </span>
                        <strong className="truncate text-sm font-bold text-[#080F35]">{item.draftTitle}</strong>
                      </div>
                      <p className="text-xs text-[#080F35]/72">
                        预定时间：{new Date(item.scheduledAt).toLocaleString()}
                        {item.executedAt ? ` · 执行时间：${new Date(item.executedAt).toLocaleString()}` : ''}
                      </p>
                      <p className="text-xs font-medium text-[#080F35]">{item.resultMessage}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {(item.status === 'pending' || item.status === 'failed') && (
                        <button
                          type="button"
                          disabled={isRunning}
                          onClick={() => void handleRunScheduleNow(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0131CD] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#080F35] disabled:opacity-50 cursor-pointer"
                        >
                          {isRunning ? <LoaderCircle size={13} className="animate-spin" /> : <Play size={13} />}
                          <span>立即执行</span>
                        </button>
                      )}
                      {item.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void handleCancelSchedule(item.id)}
                          className="rounded-lg border border-[#C9C5FF] bg-white px-3 py-1.5 text-xs font-semibold text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer"
                        >
                          取消定时
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="删除任务"
                        onClick={() => void handleDeleteSchedule(item.id)}
                        className="rounded-lg border border-[#C9C5FF] bg-white p-1.5 text-[#080F35]/72 hover:bg-[#080F35] hover:text-white cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </li>
                );
              })}
              {!schedules.length && (
                <li className="rounded-xl border border-dashed border-[#C9C5FF] bg-[#E8EFFF]/40 py-10 text-center text-xs text-[#080F35]/58">
                  暂无定时或快速代理发布任务，请在上方选择草稿后立即发布或加入定时队列。
                </li>
              )}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
