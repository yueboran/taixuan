/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 网站快速导航与多账号持久化登录态切换管理面板 (SiteQuickNavTab)
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Plus,
  RefreshCw,
  ExternalLink,
  Search,
  UserCheck,
  UserX,
  UserPlus,
  Trash2,
  RotateCcw,
  ShieldCheck,
  Users,
  X,
  Edit2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Settings,
  ImagePlus,
} from 'lucide-react';
import { Modal } from '../ui/Modal';

export interface SiteNavAccount {
  id: string;
  label: string;
  createdAt?: number;
  status: 'logged-in' | 'logged-out' | 'unknown';
  message?: string;
  user?: string;
  browserActive?: boolean;
  browserGroupId?: string | null;
}

export interface SiteNavItem {
  id: string;
  name: string;
  url: string;
  category: 'overseas' | 'domestic' | 'custom' | string;
  description: string;
  bgImage?: string;
  hideAccounts?: boolean;
  isPreset?: boolean;
  activeAccountId: string | null;
  accounts: SiteNavAccount[];
}

interface SiteQuickNavTabProps {
  onToast?: (msg: string) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  all: '全部网站',
  overseas: '海外 AI 引擎',
  domestic: '国产大模型',
  custom: '自定义网站',
};

const ACCOUNT_STATUS_LABELS = {
  'logged-in': '已登录',
  'logged-out': '未登录',
  unknown: '待检查',
};

const PRESET_GRADIENTS: Record<string, string> = {
  gemini: 'from-[#0131CD]/25 via-[#C9C5FF]/15 to-white',
  chatgpt: 'from-[#E8EFFF] via-[#E8EFFF] to-white',
  claude: 'from-[#C9C5FF]/25 via-[#C9C5FF]/15 to-white',
  grok: 'from-slate-600/20 via-slate-300/15 to-white',
  deepseek: 'from-[#0131CD]/25 via-[#C9C5FF]/15 to-white',
  kimi: 'from-[#C9C5FF]/25 via-[#C9C5FF]/15 to-white',
  qianwen: 'from-[#C9C5FF]/25 via-[#C9C5FF]/15 to-white',
  doubao: 'from-[#0131CD]/25 via-[#C9C5FF]/15 to-white',
};

const FALLBACK_GRADIENTS = [
  'from-[#0131CD]/25 via-[#C9C5FF]/15 to-white',
  'from-[#0131CD]/25 via-[#C9C5FF]/15 to-white',
  'from-[#E8EFFF] via-[#E8EFFF] to-white',
  'from-[#080F35]/20 via-[#C9C5FF]/15 to-white',
  'from-[#C9C5FF]/25 via-[#C9C5FF]/15 to-white',
];

function getSiteGradient(siteId: string): string {
  if (PRESET_GRADIENTS[siteId]) return PRESET_GRADIENTS[siteId];
  let hash = 0;
  for (let i = 0; i < siteId.length; i += 1) {
    hash = (hash * 31 + siteId.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_GRADIENTS[hash % FALLBACK_GRADIENTS.length];
}

// 将本地图片读取并等比压缩为 DataURL，避免超大图导致存储膨胀
function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片文件失败'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (file.size <= 350 * 1024) {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const maxWidth = 720;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/webp', 0.86));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const SiteQuickNavTab: React.FC<SiteQuickNavTabProps> = ({ onToast }) => {
  const [sites, setSites] = useState<SiteNavItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // 添加网站弹窗
  const [showAddSiteModal, setShowAddSiteModal] = useState(false);
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteUrl, setNewSiteUrl] = useState('');
  const [newSiteCategory, setNewSiteCategory] = useState<'overseas' | 'domestic' | 'custom'>('custom');
  const [newSiteDesc, setNewSiteDesc] = useState('');
  const [newSiteBgImage, setNewSiteBgImage] = useState('');
  const [newSiteHideAccounts, setNewSiteHideAccounts] = useState(false);

  // 管理卡片弹窗（修改名称、简介、替换背景图、设置不显示账号列表）
  const [manageSiteTarget, setManageSiteTarget] = useState<SiteNavItem | null>(null);
  const [manageSiteName, setManageSiteName] = useState('');
  const [manageSiteDesc, setManageSiteDesc] = useState('');
  const [manageSiteBgImage, setManageSiteBgImage] = useState('');
  const [manageSiteHideAccounts, setManageSiteHideAccounts] = useState(false);

  // 新增账号弹窗
  const [addAccountSite, setAddAccountSite] = useState<SiteNavItem | null>(null);
  const [newAccountLabel, setNewAccountLabel] = useState('');

  // 编辑账号名称弹窗
  const [editAccountTarget, setEditAccountTarget] = useState<{
    site: SiteNavItem;
    account: SiteNavAccount;
  } | null>(null);
  const [editAccountLabel, setEditAccountLabel] = useState('');
  const [editModalError, setEditModalError] = useState('');

  // 卡片纵向展开的账号列表状态（默认全部收起）
  const [expandedSiteIds, setExpandedSiteIds] = useState<Record<string, boolean>>({});
  const toggleSiteExpanded = (siteId: string) => {
    setExpandedSiteIds((prev) => ({ ...prev, [siteId]: !prev[siteId] }));
  };

  // 点击账号列表外部区域时自动收起已展开的账号列表
  const hasExpandedSite = Object.values(expandedSiteIds).some(Boolean);
  useEffect(() => {
    if (!hasExpandedSite) return;
    const handleOutsideMouseDown = (event: MouseEvent) => {
      // 操作新增或编辑账号弹窗时不收起背景列表
      if (addAccountSite || editAccountTarget) return;
      const target = event.target;
      if (target instanceof Element && target.closest('[data-account-dropdown-root]')) {
        return;
      }
      setExpandedSiteIds({});
    };
    document.addEventListener('mousedown', handleOutsideMouseDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideMouseDown);
    };
  }, [hasExpandedSite, addAccountSite, editAccountTarget]);

  // 使用 ref 持有最新 onToast，避免父组件 Toast 状态变更导致 fetchState 重复触发整页重载闪烁
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;
  const notify = useCallback((msg: string) => {
    onToastRef.current?.(msg);
  }, []);

  const applySiteUpdate = useCallback((payload: any) => {
    if (Array.isArray(payload?.sites)) {
      setSites(payload.sites);
    } else if (Array.isArray(payload?.state?.sites)) {
      setSites(payload.state.sites);
    } else if (payload?.site?.id) {
      setSites((prev) => prev.map((s) => (s.id === payload.site.id ? payload.site : s)));
    }
  }, []);

  const fetchState = useCallback(async (silent = false, deep = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const url = deep ? '/social-app/api/site-nav/state?deep=1' : '/social-app/api/site-nav/state';
      const res = await fetch(url, {
        headers: { 'x-social-request': '1' },
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.sites)) {
        setSites(data.sites);
      } else if (!silent) {
        notify(data?.error || '获取网站导航状态失败');
      }
    } catch {
      if (!silent) notify('本地持久化浏览器服务未就绪，请检查前端服务状态');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [notify]);

  useEffect(() => {
    void fetchState(false);
    const refreshOnFocus = () => void fetchState(true);
    window.addEventListener('focus', refreshOnFocus);
    return () => window.removeEventListener('focus', refreshOnFocus);
  }, [fetchState]);

  const openSites = sites.filter(site => site.accounts.some(account => account.browserActive));
  const browserRows = new Map<string, Map<string, SiteNavAccount>>([['shared', new Map()]]);
  for (const site of openSites) {
    for (const account of site.accounts) {
      if (!account.browserActive) continue;
      const group = account.browserGroupId || `${site.id}::${account.id}`;
      if (!browserRows.has(group)) browserRows.set(group, new Map());
      browserRows.get(group)?.set(site.id, account);
    }
  }
  const openBrowsers = [...browserRows].filter(([, tabs]) => tabs.size > 0);

  const filteredSites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sites.filter((site) => {
      const matchCat = activeCategory === 'all' || site.category === activeCategory;
      const matchSearch =
        !q ||
        site.name.toLowerCase().includes(q) ||
        site.url.toLowerCase().includes(q) ||
        (site.description || '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [sites, activeCategory, searchQuery]);

  // 切换分类 Tab 或搜索词时重置轮播索引，过滤数量变化时自动钳位
  useEffect(() => {
    setActiveCardIndex(0);
  }, [activeCategory, searchQuery]);

  const safeCardIndex =
    filteredSites.length === 0 ? 0 : Math.min(activeCardIndex, filteredSites.length - 1);

  const handlePrevCard = useCallback(() => {
    if (filteredSites.length <= 1) return;
    setActiveCardIndex((prev) => (prev - 1 + filteredSites.length) % filteredSites.length);
  }, [filteredSites.length]);

  const handleNextCard = useCallback(() => {
    if (filteredSites.length <= 1) return;
    setActiveCardIndex((prev) => (prev + 1) % filteredSites.length);
  }, [filteredSites.length]);

  // 打开指定网站与账号的持久化浏览器
  const handleOpenAccount = async (site: SiteNavItem, accountId?: string | null) => {
    const targetAccId = accountId || site.activeAccountId || undefined;
    const key = `open:${site.id}:${targetAccId || 'new'}`;
    setBusyKey(key);
    try {
      const res = await fetch('/social-app/api/site-nav/accounts/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ siteId: site.id, accountId: targetAccId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '打开标签页失败');
      applySiteUpdate(data);
      notify(`已打开「${site.name}」标签页`);
    } catch (err) {
      notify(err instanceof Error ? err.message : '打开浏览器失败');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCloseTab = async (site: SiteNavItem, account: SiteNavAccount) => {
    setBusyKey(`close:${site.id}:${account.id}`);
    try {
      const res = await fetch('/social-app/api/site-nav/tabs/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ siteId: site.id, accountId: account.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '关闭标签页失败');
      applySiteUpdate(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : '关闭标签页失败');
    } finally {
      setBusyKey(null);
    }
  };

  // 重命名账号
  const handleRenameAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAccountTarget) return;
    const trimmed = editAccountLabel.trim();
    if (!trimmed) {
      setEditModalError('请输入账号名称');
      notify('请输入账号名称');
      return;
    }
    setEditModalError('');
    const { site, account } = editAccountTarget;
    const key = `rename-acc:${site.id}:${account.id}`;
    setBusyKey(key);
    try {
      const res = await fetch('/social-app/api/site-nav/accounts/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ siteId: site.id, accountId: account.id, label: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '编辑账号名称失败');
      applySiteUpdate(data);
      notify(`已将账号重命名为【${trimmed}】`);
      setEditAccountTarget(null);
      setEditAccountLabel('');
      setEditModalError('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '编辑账号名称失败';
      setEditModalError(msg);
      notify(msg);
    } finally {
      setBusyKey(null);
    }
  };

  // 切换账号（乐观更新，0ms 响应）
  const handleSwitchAccount = async (site: SiteNavItem, accountId: string) => {
    if (site.activeAccountId === accountId) return;
    const prevActiveId = site.activeAccountId;
    setSites((prev) =>
      prev.map((s) => (s.id === site.id ? { ...s, activeAccountId: accountId } : s))
    );
    const accLabel = site.accounts.find((a) => a.id === accountId)?.label || accountId;
    notify(`已将「${site.name}」切换至【${accLabel}】`);

    try {
      const res = await fetch('/social-app/api/site-nav/accounts/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ siteId: site.id, accountId, openBrowser: false }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '切换账号失败');
      applySiteUpdate(data);
    } catch (err) {
      setSites((prev) =>
        prev.map((s) => (s.id === site.id ? { ...s, activeAccountId: prevActiveId } : s))
      );
      notify(err instanceof Error ? err.message : '切换账号失败');
    }
  };

  // 新建账号槽位
  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addAccountSite) return;
    const key = `create-acc:${addAccountSite.id}`;
    setBusyKey(key);
    try {
      const res = await fetch('/social-app/api/site-nav/accounts/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({
          siteId: addAccountSite.id,
          label: newAccountLabel.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '新增账号失败');
      applySiteUpdate(data);
      notify(`已为「${addAccountSite.name}」新增独立持久化账号【${data?.account?.label || '新账号'}】`);
      setAddAccountSite(null);
      setNewAccountLabel('');
    } catch (err) {
      notify(err instanceof Error ? err.message : '新增账号失败');
    } finally {
      setBusyKey(null);
    }
  };

  // 重置登录态
  const handleResetAccount = async (site: SiteNavItem, accountId: string) => {
    const key = `reset:${site.id}:${accountId}`;
    setBusyKey(key);
    try {
      const res = await fetch('/social-app/api/site-nav/accounts/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ siteId: site.id, accountId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '重置登录态失败');
      applySiteUpdate(data);
      notify(`已清空该账号的本地持久化登录会话`);
    } catch (err) {
      notify(err instanceof Error ? err.message : '重置登录态失败');
    } finally {
      setBusyKey(null);
    }
  };

  // 删除账号
  const handleDeleteAccount = async (site: SiteNavItem, accountId: string) => {
    const key = `del-acc:${site.id}:${accountId}`;
    setBusyKey(key);
    try {
      const res = await fetch('/social-app/api/site-nav/accounts/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ siteId: site.id, accountId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '删除账号失败');
      applySiteUpdate(data);
      notify(`已移除账号及其独立会话缓存`);
    } catch (err) {
      notify(err instanceof Error ? err.message : '删除账号失败');
    } finally {
      setBusyKey(null);
    }
  };

  // 添加自定义网站
  const handleAddSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('add-site');
    try {
      const res = await fetch('/social-app/api/site-nav/sites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({
          name: newSiteName,
          url: newSiteUrl,
          category: newSiteCategory,
          description: newSiteDesc,
          bgImage: newSiteBgImage,
          hideAccounts: newSiteHideAccounts,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '添加网站失败');
      if (Array.isArray(data?.sites)) setSites(data.sites);
      notify(`已添加「${newSiteName.trim()}」至快速导航`);
      setShowAddSiteModal(false);
      setNewSiteName('');
      setNewSiteUrl('');
      setNewSiteDesc('');
      setNewSiteBgImage('');
      setNewSiteHideAccounts(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : '添加网站失败');
    } finally {
      setBusyKey(null);
    }
  };

  // 打开卡片管理弹窗
  const openManageSite = (site: SiteNavItem) => {
    setManageSiteTarget(site);
    setManageSiteName(site.name);
    setManageSiteDesc(site.description || '');
    setManageSiteBgImage(site.bgImage || '');
    setManageSiteHideAccounts(Boolean(site.hideAccounts));
  };

  // 保存卡片管理配置
  const handleUpdateSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manageSiteTarget) return;
    const key = `update-site:${manageSiteTarget.id}`;
    setBusyKey(key);
    try {
      const res = await fetch('/social-app/api/site-nav/sites/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({
          siteId: manageSiteTarget.id,
          name: manageSiteName,
          description: manageSiteDesc,
          bgImage: manageSiteBgImage,
          hideAccounts: manageSiteHideAccounts,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '保存卡片设置失败');
      applySiteUpdate(data);
      notify(`已更新「${manageSiteName.trim()}」卡片设置`);
      setManageSiteTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存卡片设置失败');
    } finally {
      setBusyKey(null);
    }
  };

  // 删除自定义网站
  const handleDeleteSite = async (site: SiteNavItem) => {
    setBusyKey(`del-site:${site.id}`);
    try {
      const res = await fetch('/social-app/api/site-nav/sites/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify({ siteId: site.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || '删除网站失败');
      if (Array.isArray(data?.sites)) setSites(data.sites);
      notify(`已删除自定义网站「${site.name}」`);
    } catch (err) {
      notify(err instanceof Error ? err.message : '删除网站失败');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* 顶部控制栏 */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-[#E8EFFF] shadow-2xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveCategory(key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeCategory === key
                  ? 'bg-[#0131CD] text-white shadow-[0_4px_12px_rgba(8,15,53,0.22)]'
                  : 'bg-[#E8EFFF] text-[#080F35] hover:bg-[#C9C5FF]/45 hover:text-[#0131CD]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/45" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索 Gemini、ChatGPT 或网址..."
              className="pl-8 pr-3 py-1.5 w-56 rounded-xl border border-[#C9C5FF] bg-white focus:bg-white focus:border-2 focus:border-[#0131CD] focus:outline-none text-xs text-[#080F35]"
            />
          </div>

          <button
            type="button"
            onClick={() => void fetchState(true, true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C9C5FF]/60 bg-white hover:bg-[#E8EFFF] hover:border-[#0131CD]/40 text-xs font-medium text-[#080F35] hover:text-[#0131CD] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin text-[#0131CD]' : 'text-[#0131CD]'} />
            <span>刷新登录态</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddSiteModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#B9FC01] hover:bg-[#080F35] text-[#080F35] text-xs font-bold shadow-[0_4px_12px_rgba(185,252,1,0.3)] cursor-pointer transition-all"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span>添加常用网站</span>
          </button>
        </div>
      </div>

      {/* 说明条 */}
      <div className="bg-gradient-to-r from-[#E8EFFF] via-[#C9C5FF]/20 to-white rounded-2xl border border-[#C9C5FF]/45 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#080F35]/80">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} className="text-[#0131CD] shrink-0" />
          <span>
            共享窗口没有打开该网站的标签时，当前账号可以使用共享窗口。同一网站同时打开的账号使用独立会话。
          </span>
        </div>
        <span className="text-[11px] text-[#0131CD] font-semibold">
          共享窗口使用浏览器网络设置
        </span>
      </div>

      <section aria-label="已打开的标签页" className="min-w-0 space-y-2 text-xs">
        <h2 className="font-semibold text-slate-700">已打开的标签页</h2>
        {openBrowsers.length === 0 ? <p className="text-slate-500">暂无打开的标签页</p> : (
          <div className="max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-white/80">
            <table aria-label="浏览器与站点标签" className="w-max border-collapse text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-medium">浏览器</th>
                  {openSites.map(site => <th key={site.id} scope="col" className="px-2 py-2 font-medium">{site.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {openBrowsers.map(([group, tabs]) => (
                  <tr key={group} className="border-t border-slate-200">
                    <th scope="row" className="whitespace-nowrap px-3 py-2 font-medium text-slate-700">
                      {group === 'shared' ? '共享浏览器' : '独立浏览器'}
                    </th>
                    {openSites.map(site => {
                      const account = tabs.get(site.id);
                      return (
                        <td key={site.id} className="px-2 py-1.5">
                          {account && (
                            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                              <button type="button" disabled={Boolean(busyKey)} onClick={() => void handleOpenAccount(site, account.id)}
                                aria-label={`切换到 ${site.name} · ${account.label} 标签页`} title={account.label}
                                className="inline-flex min-w-0 items-center gap-1.5 px-2.5 py-1.5 text-slate-700 hover:text-[#0131CD] focus-visible:outline-2 focus-visible:outline-[#0131CD]">
                                <ExternalLink size={12} className="shrink-0" aria-hidden="true" />
                                <span className="max-w-56 truncate">{account.label}</span>
                              </button>
                              <button type="button" disabled={Boolean(busyKey)} onClick={() => void handleCloseTab(site, account)}
                                aria-label={`关闭 ${site.name} · ${account.label} 标签页`}
                                className="grid h-7 w-7 shrink-0 place-items-center rounded-r-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#0131CD]">
                                <X size={13} aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 站点卡片网格 */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-sm text-slate-500">
          正在加载网站快速导航与多账号持久化状态...
        </div>
      ) : filteredSites.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-sm text-slate-500">
          暂无匹配的网站，请尝试更换筛选条件或点击右上角「添加常用网站」。
        </div>
      ) : (
        <div
          className="relative rounded-3xl border border-[#C9C5FF]/70 bg-gradient-to-b from-[#F8FAFF] via-[#F3F6FF] to-[#E8EFFF]/80 px-3 pt-5 pb-5 overflow-hidden select-none"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.target as HTMLElement)?.closest('input, textarea')) return;
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              handlePrevCard();
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              handleNextCard();
            }
          }}
          aria-label="网站快速导航卡片轮播"
        >
          {/* 顶部总卡片数与当前位置提示 */}
          <div className="mb-3 flex items-center justify-between px-3 text-xs text-[#080F35]/70">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#080F35]">
              <span className="h-2 w-2 rounded-full bg-[#0131CD]" />
              <span>共 {filteredSites.length} 张卡片</span>
            </span>
            <span className="rounded-full border border-[#C9C5FF] bg-white/90 px-3 py-0.5 font-semibold text-[#0131CD] tabular-nums shadow-2xs">
              {safeCardIndex + 1} / {filteredSites.length}
            </span>
          </div>

          {/* 扇形错落卡片舞台 */}
          <div className="relative mx-auto flex min-h-[385px] w-full items-start justify-center pt-3">
            {filteredSites.map((site, idx) => {
              const total = filteredSites.length;
              let offset = idx - safeCardIndex;
              if (total > 2) {
                if (offset > total / 2) offset -= total;
                if (offset < -total / 2) offset += total;
              }
              const absOffset = Math.abs(offset);
              const isCenter = offset === 0;
              const isVisible = absOffset <= 3;

              const activeAcc =
                site.accounts.find((a) => a.id === site.activeAccountId) || site.accounts[0];
              const isLoggedIn = activeAcc?.status === 'logged-in';
              const isBrowserOpen = Boolean(activeAcc?.browserActive);
              const isOpeningThis = busyKey === `open:${site.id}:${activeAcc?.id || 'new'}`;
              const isBusy = busyKey?.includes(`:${site.id}:`);
              const isExpanded = isCenter && Boolean(expandedSiteIds[site.id]);
              const hideAccounts = Boolean(site.hideAccounts);

              const translateX = offset * 265;
              const translateY = absOffset * 18;
              const rotateDeg = offset * 4.2;
              const scale = isCenter ? 1.04 : Math.max(0.82, 1 - absOffset * 0.06);
              const zIndex = 30 - absOffset * 5;
              const opacity = !isVisible ? 0 : isCenter ? 1 : absOffset === 1 ? 0.94 : absOffset === 2 ? 0.78 : 0.45;

              return (
                <div
                  key={site.id}
                  data-carousel-active={isCenter ? 'true' : 'false'}
                  style={{
                    transform: `translate3d(${translateX}px, ${translateY}px, 0) rotate(${rotateDeg}deg) scale(${scale})`,
                    zIndex,
                    opacity,
                    transition:
                      'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease, box-shadow 320ms ease',
                  }}
                  onClickCapture={(e) => {
                    if (!isCenter) {
                      e.stopPropagation();
                      e.preventDefault();
                      setActiveCardIndex(idx);
                    }
                  }}
                  className={`absolute top-2 w-[284px] rounded-2xl overflow-hidden flex flex-col bg-white ${
                    isVisible ? 'pointer-events-auto' : 'pointer-events-none'
                  } ${
                    isCenter
                      ? 'border-2 border-[#0131CD] shadow-[0_24px_48px_-14px_rgba(1,49,205,0.34)] ring-4 ring-[#C9C5FF]/40'
                      : 'border border-[#C9C5FF]/80 shadow-[0_12px_28px_-10px_rgba(8,15,53,0.16)] cursor-pointer hover:border-[#0131CD]/60'
                  }`}
                >
                  {/* 中心卡片右上角精致斜角微饰 */}
                  {isCenter && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-0 top-0 z-20 h-4 w-4 bg-gradient-to-bl from-[#0131CD]/25 to-transparent"
                    />
                  )}

                  {/* 卡片上半部分：固定高度的半张渐变背景图区域，确保所有卡片的图文与按钮水平平齐 */}
                  <div className="relative h-[184px] shrink-0 px-3.5 pt-3 pb-2.5 flex flex-col justify-between overflow-hidden">
                    {site.bgImage ? (
                      <>
                        <img
                          src={site.bgImage}
                          alt=""
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-slate-900/10 via-white/35 to-white" />
                      </>
                    ) : (
                      <div
                        className={`absolute inset-0 bg-gradient-to-b ${getSiteGradient(site.id)}`}
                      />
                    )}

                    {/* 右上角状态与管理操作 */}
                    <div className="relative z-10 flex items-center justify-end gap-1">
                      {!hideAccounts && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold backdrop-blur-xs ${
                            isLoggedIn
                              ? 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/15 shadow-2xs'
                              : 'bg-white/95 text-[#080F35] border border-[#E8EFFF]'
                          }`}
                          title={activeAcc?.message || ''}
                        >
                          {isLoggedIn ? <UserCheck size={10} /> : <UserX size={10} />}
                          {ACCOUNT_STATUS_LABELS[activeAcc?.status || 'logged-out']}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => openManageSite(site)}
                        title={`管理「${site.name}」卡片`}
                        aria-label={`管理「${site.name}」卡片`}
                        className="p-1 rounded-lg bg-white/85 hover:bg-white text-slate-500 hover:text-[#0131CD] border border-slate-200/80 backdrop-blur-xs cursor-pointer transition-colors"
                      >
                        <Settings size={12} />
                      </button>

                      {!site.isPreset && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteSite(site)}
                          title="删除该自定义网站"
                          aria-label={`删除「${site.name}」`}
                          className="p-1 rounded-lg bg-white/85 hover:bg-[#E8EFFF] text-slate-500 hover:text-[#080F35] border border-slate-200/80 backdrop-blur-xs cursor-pointer transition-colors"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>

                    {/* 标题与简介置于柔和半透明纯白区域，整体下移并在上方留出背景图展示空间 */}
                    <div className="relative z-10 mt-14 rounded-xl px-2.5 py-1.5 bg-gradient-to-b from-white/75 via-white/88 to-white/95 backdrop-blur-[4px]">
                      <h3 className="text-[17px] font-bold tracking-tight text-slate-900 truncate" title={site.url}>
                        {site.name}
                      </h3>
                      <p className="text-[11.5px] text-slate-600 line-clamp-2 leading-snug mt-0.5 min-h-[32px]">
                        {site.description}
                      </p>
                    </div>
                  </div>

                  {/* 卡片下半部分：操作按钮与可选账号列表 */}
                  <div className="px-3.5 pb-3.5 pt-1 space-y-1.5">
                    <button
                      type="button"
                      disabled={isOpeningThis}
                      onClick={() => void handleOpenAccount(site, activeAcc?.id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#080F35] text-white text-xs font-semibold shadow-[0_4px_12px_rgba(8,15,53,0.24)] cursor-pointer transition-all disabled:opacity-50"
                    >
                      <ExternalLink size={12} className="text-[#B9FC01] shrink-0" />
                      <span className="truncate">
                        {isOpeningThis
                          ? '正在打开...'
                          : isBrowserOpen
                            ? '切换到标签页'
                            : !activeAcc && !hideAccounts
                              ? '添加账号并打开'
                              : '打开标签页'}
                      </span>
                    </button>

                    {hideAccounts ? (
                      <div className="h-[30px]" aria-hidden="true" />
                    ) : (
                      <div data-account-dropdown-root className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => toggleSiteExpanded(site.id)}
                          className="w-full h-[30px] flex items-center justify-between gap-1.5 px-2.5 rounded-xl bg-[#E8EFFF]/60 hover:bg-[#E8EFFF] border border-[#E8EFFF] text-[11px] text-[#080F35] transition-colors cursor-pointer"
                          title="展开或收起账号列表"
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Users size={11} className="text-[#0131CD] shrink-0" />
                            <span className="truncate font-medium">
                              {activeAcc ? activeAcc.label : '未添加账号'}
                            </span>
                            <span className="text-slate-400 shrink-0">({site.accounts.length})</span>
                          </span>
                          {isExpanded ? (
                            <ChevronUp size={12} className="text-slate-400 shrink-0" />
                          ) : (
                            <ChevronDown size={12} className="text-slate-400 shrink-0" />
                          )}
                        </button>

                        {/* 纵向可展开/收起的账号列表 */}
                        {isExpanded && (
                          <div className="pt-2 border-t border-slate-100 space-y-1.5 animate-in fade-in duration-150">
                            {site.accounts.length === 0 ? (
                              <div className="text-[11px] text-slate-400 text-center py-1">
                                暂无账号
                              </div>
                            ) : (
                              <div className="flex flex-col gap-1 max-h-32 overflow-y-auto">
                                {site.accounts.map((acc) => {
                                  const isCurrent = acc.id === site.activeAccountId;
                                  return (
                                    <div
                                      key={acc.id}
                                      className={`flex items-center justify-between gap-1 px-2 py-1 rounded-lg border text-[11px] transition-all ${
                                        isCurrent
                                          ? 'bg-[#E8EFFF] border-[#0131CD]/45 text-[#0131CD] font-semibold'
                                          : 'bg-[#E8EFFF] border-[#E8EFFF] text-[#080F35] hover:bg-[#E8EFFF]/70'
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => void handleSwitchAccount(site, acc.id)}
                                        className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                                        title={`${acc.label}（${ACCOUNT_STATUS_LABELS[acc.status]}，点击切换）`}
                                      >
                                        <span
                                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                            acc.browserActive
                                              ? 'bg-[#0131CD] animate-pulse'
                                              : acc.status === 'logged-in'
                                                ? 'bg-[#B9FC01]'
                                                : 'bg-slate-300'
                                          }`}
                                        />
                                        <span className="truncate">{acc.label}</span>
                                      </button>

                                      <div className="flex items-center gap-0.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditAccountTarget({ site, account: acc });
                                            setEditAccountLabel(acc.label);
                                            setEditModalError('');
                                          }}
                                          title={`编辑账号「${acc.label}」`}
                                          className="p-1 text-slate-400 hover:text-[#0131CD] cursor-pointer"
                                        >
                                          <Edit2 size={10} />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={Boolean(isBusy)}
                                          onClick={() => void handleResetAccount(site, acc.id)}
                                          title={`重置「${acc.label}」登录态`}
                                          className="p-1 text-slate-400 hover:text-[#080F35] cursor-pointer disabled:opacity-50"
                                        >
                                          <RotateCcw size={10} />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={Boolean(isBusy)}
                                          onClick={() => void handleDeleteAccount(site, acc.id)}
                                          title={`删除账号「${acc.label}」`}
                                          className="p-1 text-slate-400 hover:text-[#080F35] cursor-pointer disabled:opacity-50"
                                        >
                                          <X size={11} />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setAddAccountSite(site);
                                setNewAccountLabel('');
                              }}
                              className="w-full py-1 rounded-lg border border-dashed border-[#C9C5FF] bg-[#E8EFFF]/50 hover:bg-[#E8EFFF] text-[11px] font-semibold text-[#0131CD] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                            >
                              <UserPlus size={11} />
                              <span>新增账号</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 底部左右切换按钮与总卡片数指示器 */}
          <div className="mt-2 flex flex-col items-center gap-2.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handlePrevCard}
                disabled={filteredSites.length <= 1}
                aria-label="上一张卡片"
                title="上一张卡片 (←)"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9C5FF] bg-white text-[#080F35] shadow-xs transition-all hover:border-[#0131CD] hover:bg-[#E8EFFF] hover:text-[#0131CD] active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={18} />
              </button>

              <span className="min-w-[120px] text-center text-xs font-semibold text-[#080F35]/80 tabular-nums">
                第 {safeCardIndex + 1} / {filteredSites.length} 张（共 {filteredSites.length} 张）
              </span>

              <button
                type="button"
                onClick={handleNextCard}
                disabled={filteredSites.length <= 1}
                aria-label="下一张卡片"
                title="下一张卡片 (→)"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9C5FF] bg-white text-[#080F35] shadow-xs transition-all hover:border-[#0131CD] hover:bg-[#E8EFFF] hover:text-[#0131CD] active:scale-95 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            {filteredSites.length > 1 && filteredSites.length <= 15 && (
              <div className="flex items-center gap-1.5" role="tablist" aria-label="卡片进度指示">
                {filteredSites.map((site, idx) => {
                  const active = idx === safeCardIndex;
                  return (
                    <button
                      key={site.id}
                      type="button"
                      aria-label={`切换到 ${site.name}`}
                      aria-selected={active}
                      onClick={() => setActiveCardIndex(idx)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        active ? 'w-6 bg-[#0131CD]' : 'w-1.5 bg-[#C9C5FF] hover:bg-[#0131CD]/50'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 添加常用网站弹窗 */}
      {showAddSiteModal && (
        <Modal
          isOpen={true}
          onClose={() => setShowAddSiteModal(false)}
          title="添加网站至快速导航"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleAddSite} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-[#080F35] mb-1">
                网站名称 <span className="text-[#0131CD]">*</span>
              </label>
              <input
                type="text"
                required
                value={newSiteName}
                onChange={(e) => setNewSiteName(e.target.value)}
                placeholder="例如：Google AI Studio / Perplexity / Notion"
                className="w-full px-3 py-2 rounded-xl border border-[#C9C5FF] bg-white focus:border-2 focus:border-[#0131CD] disabled:bg-[#E8EFFF] outline-none text-[#080F35]"
                autoFocus
              />
            </div>

            <div>
              <label className="block font-semibold text-[#080F35] mb-1">
                网站地址 <span className="text-[#0131CD]">*</span>
              </label>
              <input
                type="text"
                required
                value={newSiteUrl}
                onChange={(e) => setNewSiteUrl(e.target.value)}
                placeholder="https://aistudio.google.com"
                className="w-full px-3 py-2 rounded-xl border border-[#C9C5FF] bg-white focus:border-2 focus:border-[#0131CD] disabled:bg-[#E8EFFF] outline-none font-mono text-[#080F35]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#080F35] mb-1">分类</label>
              <select
                value={newSiteCategory}
                onChange={(e) => setNewSiteCategory(e.target.value as 'overseas' | 'domestic' | 'custom')}
                className="w-full px-3 py-2 rounded-xl border border-[#C9C5FF] focus:border-2 focus:border-[#0131CD] outline-none bg-white text-[#080F35]"
              >
                <option value="overseas">海外 AI 引擎</option>
                <option value="domestic">国产大模型</option>
                <option value="custom">自定义网站</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#080F35] mb-1">简介说明（选填）</label>
              <input
                type="text"
                value={newSiteDesc}
                onChange={(e) => setNewSiteDesc(e.target.value)}
                placeholder="简述该网站的用途..."
                className="w-full px-3 py-2 rounded-xl border border-[#C9C5FF] bg-white focus:border-2 focus:border-[#0131CD] disabled:bg-[#E8EFFF] outline-none text-[#080F35]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#080F35] mb-1">卡片背景图片（选填）</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newSiteBgImage}
                  onChange={(e) => setNewSiteBgImage(e.target.value)}
                  placeholder="粘贴图片链接，或点击右侧上传本地图片"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#C9C5FF] bg-white focus:border-2 focus:border-[#0131CD] disabled:bg-[#E8EFFF] outline-none text-[#080F35]"
                />
                <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#C9C5FF]/70 bg-[#E8EFFF]/60 hover:bg-[#E8EFFF] text-[#080F35] font-semibold cursor-pointer shrink-0">
                  <ImagePlus size={13} />
                  <span>上传</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        setNewSiteBgImage(await readImageAsDataUrl(file));
                      } catch (err) {
                        notify(err instanceof Error ? err.message : '图片读取失败');
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={newSiteHideAccounts}
                onChange={(e) => setNewSiteHideAccounts(e.target.checked)}
                className="rounded border-slate-300 text-[#0131CD] focus:ring-[#0131CD]"
              />
              <span>不需要登录，不显示账号列表</span>
            </label>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddSiteModal(false)}
                className="px-3.5 py-1.5 rounded-xl border border-[#E8EFFF] text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={busyKey === 'add-site'}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#080F35] text-white font-semibold cursor-pointer disabled:opacity-50 transition-all"
              >
                确认添加
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 管理卡片弹窗（修改名称、简介、替换背景图片、不显示账号列表） */}
      {manageSiteTarget && (
        <Modal
          isOpen={true}
          onClose={() => setManageSiteTarget(null)}
          title={`管理卡片「${manageSiteTarget.name}」`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleUpdateSite} className="space-y-3 text-xs">
            {/* 实时预览半张渐变背景与局部纯白标题衬底效果 */}
            <div className="relative rounded-xl border border-slate-200 overflow-hidden min-h-[96px] px-3.5 py-2.5 flex flex-col justify-end">
              {manageSiteBgImage ? (
                <>
                  <img
                    src={manageSiteBgImage}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-slate-900/10 via-white/35 to-white" />
                </>
              ) : (
                <div
                  className={`absolute inset-0 bg-gradient-to-b ${getSiteGradient(manageSiteTarget.id)}`}
                />
              )}
              <div className="relative z-10 rounded-xl px-2.5 py-1.5 bg-gradient-to-b from-white/78 via-white/88 to-white/95 backdrop-blur-[4px]">
                <div className="text-[16px] font-bold tracking-tight text-slate-900 truncate">
                  {manageSiteName.trim() || manageSiteTarget.name}
                </div>
                <div className="text-[11px] text-slate-600 truncate mt-0.5">
                  {manageSiteDesc.trim() || manageSiteTarget.description}
                </div>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                卡片名称 <span className="text-[#080F35]">*</span>
              </label>
              <input
                type="text"
                required
                value={manageSiteName}
                onChange={(e) => setManageSiteName(e.target.value)}
                placeholder="输入网站显示名称"
                className="w-full px-3 py-2 rounded-xl border border-[#E8EFFF] focus:border-[#0131CD] outline-none text-[#080F35]"
                autoFocus
              />
            </div>

            <div>
              <label className="block font-semibold text-[#080F35] mb-1">简介说明（选填）</label>
              <input
                type="text"
                value={manageSiteDesc}
                onChange={(e) => setManageSiteDesc(e.target.value)}
                placeholder="简述该网站的用途..."
                className="w-full px-3 py-2 rounded-xl border border-[#E8EFFF] focus:border-[#0131CD] outline-none text-[#080F35]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-[#080F35]">卡片背景图片</label>
                {manageSiteBgImage && (
                  <button
                    type="button"
                    onClick={() => setManageSiteBgImage('')}
                    className="text-[11px] text-[#0131CD] hover:text-[#080F35] cursor-pointer font-medium"
                  >
                    恢复默认渐变
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={manageSiteBgImage}
                  onChange={(e) => setManageSiteBgImage(e.target.value)}
                  placeholder="输入图片链接，或点击右侧上传本地图片"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#E8EFFF] focus:border-[#0131CD] outline-none text-[#080F35]"
                />
                <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer shrink-0">
                  <ImagePlus size={13} />
                  <span>替换图片</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        setManageSiteBgImage(await readImageAsDataUrl(file));
                      } catch (err) {
                        notify(err instanceof Error ? err.message : '图片读取失败');
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={manageSiteHideAccounts}
                onChange={(e) => setManageSiteHideAccounts(e.target.checked)}
                className="rounded border-slate-300 text-[#0131CD] focus:ring-[#0131CD]"
              />
              <span>不需要登录，不显示账号列表</span>
            </label>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setManageSiteTarget(null)}
                className="px-3.5 py-1.5 rounded-xl border border-[#E8EFFF] text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={busyKey === `update-site:${manageSiteTarget.id}`}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#080F35] text-white font-semibold cursor-pointer disabled:opacity-50 transition-all"
              >
                保存设置
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 新增账号弹窗 */}
      {addAccountSite && (
        <Modal
          isOpen={true}
          onClose={() => setAddAccountSite(null)}
          title={`为「${addAccountSite.name}」新增独立账号`}
          maxWidth="max-w-sm"
        >
          <form onSubmit={handleCreateAccount} className="space-y-3 text-xs">
            <p className="text-slate-500 leading-relaxed">
              同一网站的账号分别保存登录会话。
            </p>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">账号备注名称</label>
              <input
                type="text"
                value={newAccountLabel}
                onChange={(e) => setNewAccountLabel(e.target.value)}
                placeholder="例如：工作号 / 美区主号 / 备用号（留空自动编号）"
                className="w-full px-3 py-2 rounded-xl border border-[#E8EFFF] focus:border-[#0131CD] outline-none text-[#080F35]"
                autoFocus
              />
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddAccountSite(null)}
                className="px-3.5 py-1.5 rounded-xl border border-[#E8EFFF] text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={busyKey?.startsWith('create-acc:')}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#080F35] text-white font-semibold cursor-pointer disabled:opacity-50 transition-all"
              >
                创建并切换
              </button>
            </div>
          </form>
        </Modal>
      )}
      {/* 编辑账号名称弹窗 */}
      {editAccountTarget && (
        <Modal
          isOpen={true}
          onClose={() => setEditAccountTarget(null)}
          title={`编辑「${editAccountTarget.site.name}」账号名称`}
          maxWidth="max-w-sm"
        >
          <form onSubmit={handleRenameAccount} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-[#080F35] mb-1">
                账号备注名称 <span className="text-[#0131CD]">*</span>
              </label>
              <input
                type="text"
                required
                value={editAccountLabel}
                onChange={(e) => setEditAccountLabel(e.target.value)}
                placeholder="例如：hrghvet86@yahoo.com / 工作号"
                className={`w-full px-3 py-2 rounded-xl bg-white outline-none text-[#080F35] ${
                  editModalError
                    ? 'border-2 border-dashed border-[#080F35]'
                    : 'border border-[#C9C5FF] focus:border-2 focus:border-[#0131CD]'
                }`}
                autoFocus
              />
            </div>
            {editModalError && (
              <p className="text-[11px] font-medium text-[#080F35] bg-[#E8EFFF] border border-dashed border-[#080F35] rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
                <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#080F35] text-white text-[9px] font-bold shrink-0">!</span>
                <span>{editModalError}</span>
              </p>
            )}
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditAccountTarget(null)}
                className="px-3.5 py-1.5 rounded-xl border border-[#E8EFFF] text-[#080F35] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={busyKey?.startsWith('rename-acc:')}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#0131CD] to-[#080F35] hover:from-[#0131CD] hover:to-[#080F35] text-white font-semibold cursor-pointer disabled:opacity-50 transition-all"
              >
                保存名称
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
