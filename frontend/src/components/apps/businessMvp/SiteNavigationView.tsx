/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 商业MVP工作台 · 信息来源「页面导航」
 * 全面采用太玄大殿现代东方科技美学：分割式异形卡片 (TaixuanSplitCapabilityCard)
 * 汇聚 19 大全球与本土科技创投、独家深度、硬核AI学术与战略咨询信源
 */

import React, { useState, useMemo } from 'react';
import {
  Compass,
  ExternalLink,
  Search,
  Sparkles,
  Bookmark,
  CheckCircle2,
  Globe2,
  TrendingUp,
  Layers,
  ArrowUpRight,
  Filter,
  Flame,
  Radio,
  BookOpen,
  Building,
  Cpu,
  ShieldCheck,
  Rocket,
  GraduationCap,
  LineChart,
  Laptop,
  Terminal,
  Activity,
  Briefcase,
  Award,
  Coins,
  BarChart2,
  X,
  Share2,
  FileText,
  Camera,
  MoreVertical,
  FolderPlus,
} from 'lucide-react';
import {
  NavigationSiteItem,
  SiteNavigationCategory,
  BusinessProject,
} from './businessMvpTypes';
import {
  NAVIGATION_SITES,
  SITE_CATEGORY_MAP,
} from './businessMvpData';
import { TaixuanSplitCapabilityCard } from '../../marketplace/TaixuanSplitCapabilityCard';

// 引入高保真科技业务场景图
import sceneWanxiang from '../../../assets/capability-scene-wanxiang.png';
import sceneMijing from '../../../assets/capability-scene-mijing.png';
import sceneXuanmen from '../../../assets/capability-scene-xuanmen.png';
import sceneDaozang from '../../../assets/capability-scene-daozang.png';
import sceneEvent from '../../../assets/capability-scene-event.png';
import sceneShijuan from '../../../assets/capability-scene-shijuan.png';
import sceneShouji from '../../../assets/capability-scene-shouji.png';
import sceneWanbao from '../../../assets/capability-scene-wanbao.png';
import sceneYanzhen from '../../../assets/capability-scene-yanzhen.png';

// 真实网站页面首屏截图映射表 (19 大全球与本土顶级情报站点真实页面截图，由 Vite 构建体系保证)
const rawRealScreenshots = import.meta.glob<string>(
  '../../../assets/screenshots/sites/*.png',
  { eager: true, import: 'default' }
);

const SITE_REAL_SCREENSHOTS: Record<string, string> = {};
for (const fullPath in rawRealScreenshots) {
  const fileKey = fullPath.split('/').pop()?.replace('.png', '');
  if (fileKey) {
    SITE_REAL_SCREENSHOTS[fileKey] = rawRealScreenshots[fullPath];
  }
}

// 备用科技场景图集 (后备降级)
const SITE_TECH_COVERS: Record<string, string> = {
  'site-techcrunch': 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=800&q=80', // 全球初创生态
  'site-the-information': 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80', // 独家深度调查
  'site-36kr': 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80', // 中国新经济摩天楼
  'site-qbitai': 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80', // 量子位与前沿算力
  'site-mckinsey': 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80', // 麦肯锡全球战略
  'site-crunchbase-news': 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80', // 创投估值数据图表
  'site-ycombinator': 'https://images.unsplash.com/photo-1559136555-9303baea8ebd?auto=format&fit=crop&w=800&q=80', // YC 孵化与代码
  'site-pedaily': 'https://images.unsplash.com/photo-1444653614773-995cb1ef9028?auto=format&fit=crop&w=800&q=80', // 投资界红筹资本
  'site-dealroom': 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80', // 欧洲创投数据平台
  'site-caict': 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80', // 信通院数字基础设施
  'site-stanford-hai': 'https://images.unsplash.com/photo-1507499739999-097706ad8914?auto=format&fit=crop&w=800&q=80', // 斯坦福以人为本AI
  'site-rest-of-world': 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=800&q=80', // 全球南方新科技
  'site-iresearch': 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=800&q=80', // 艾瑞行业研究
  'site-producthunt': 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=800&q=80', // 产品猎见创新
  'site-hackernews': 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80', // 黑客新闻极客矩阵
  'site-ithome': 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80', // IT之家极速快讯
  'site-ourworldindata': 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=800&q=80', // 宏观数据全景
  'site-bcg': 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80', // 波士顿咨询矩阵
  'site-bain': 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80', // 贝恩管理咨询
};

interface SiteNavigationViewProps {
  projects: BusinessProject[];
  onLinkSiteToProject?: (siteTitle: string, projectId: string, notes: string) => void;
}

export const SiteNavigationView: React.FC<SiteNavigationViewProps> = ({
  projects,
  onLinkSiteToProject,
}) => {
  // 分类筛选与搜索
  const [selectedCategory, setSelectedCategory] = useState<SiteNavigationCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // 书签收藏状态持久化
  const [bookmarkedSiteIds, setBookmarkedSiteIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem('starmap_secret_site_bookmarks_v1');
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });

  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // 切换收藏
  const handleToggleBookmark = (id: string, name: string) => {
    setBookmarkedSiteIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        showToast(`已取消对《${name}》的收藏`);
      } else {
        next.add(id);
        showToast(`已将《${name}》添加至收藏！`);
      }
      try {
        localStorage.setItem('starmap_secret_site_bookmarks_v1', JSON.stringify([...next]));
      } catch {}
      return next;
    });
    setActiveMenuId(null);
  };

  // 复制链接
  const handleCopySiteUrl = (url: string, name: string) => {
    navigator.clipboard.writeText(url).then(() => {
      showToast(`已复制《${name}》主站链接！`);
    });
    setActiveMenuId(null);
  };

  // 详情弹窗与引用弹窗状态
  const [activeDetailSite, setActiveDetailSite] = useState<NavigationSiteItem | null>(null);
  const [linkingSite, setLinkingSite] = useState<NavigationSiteItem | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id || '');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // 过滤站点
  const filteredSites = useMemo(() => {
    return NAVIGATION_SITES.filter((site) => {
      const matchCat = selectedCategory === 'all' || site.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        site.name.toLowerCase().includes(q) ||
        (site.englishName && site.englishName.toLowerCase().includes(q)) ||
        site.tagline.toLowerCase().includes(q) ||
        site.intelligenceValue.toLowerCase().includes(q) ||
        site.recommendedTopics.some((t) => t.toLowerCase().includes(q)) ||
        site.channels.some((c) => c.name.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });
  }, [selectedCategory, searchQuery]);

  // 各分类数量统计
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: NAVIGATION_SITES.length };
    NAVIGATION_SITES.forEach((site) => {
      counts[site.category] = (counts[site.category] || 0) + 1;
    });
    return counts;
  }, []);

  // 执行关联商业项目
  const handleConfirmLink = () => {
    if (!linkingSite || !selectedProjectId) return;
    if (onLinkSiteToProject) {
      onLinkSiteToProject(
        linkingSite.name,
        selectedProjectId,
        `【推荐情报站点】${linkingSite.tagline}。情报利用价值：${linkingSite.intelligenceValue}（官网：${linkingSite.url}）`
      );
    }
    showToast(`已成功将「${linkingSite.name}」引用至商业项目中！`);
    setLinkingSite(null);
  };

  // 为每个站点匹配深色高科技场景封面图
  const getSiteCoverImage = (index: number) => {
    const scenes = [
      sceneWanxiang,
      sceneMijing,
      sceneXuanmen,
      sceneDaozang,
      sceneEvent,
      sceneShijuan,
      sceneShouji,
      sceneWanbao,
      sceneYanzhen,
    ];
    return scenes[index % scenes.length];
  };

  // 为每个站点定制悬浮 3D 拟真 LogoNode
  const renderSiteLogoNode = (site: NavigationSiteItem) => {
    switch (site.id) {
      case 'site-techcrunch':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-black text-xl shadow-xs select-none">
            TC
          </div>
        );
      case 'site-the-information':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-serif font-black text-2xl shadow-xs select-none">
            i
          </div>
        );
      case 'site-36kr':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#0131CD] to-[#0131CD] text-white font-extrabold text-xs tracking-tighter shadow-xs select-none">
            36Kr
          </div>
        );
      case 'site-qbitai':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#0131CD] to-[#0131CD] text-white font-black text-xl shadow-xs select-none">
            Q
          </div>
        );
      case 'site-mckinsey':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-[#C9C5FF] font-serif font-bold text-2xl shadow-xs select-none">
            M
          </div>
        );
      case 'site-crunchbase-news':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#0131CD] to-[#0131CD] text-white font-bold text-lg shadow-xs select-none">
            cb
          </div>
        );
      case 'site-ycombinator':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-black text-2xl shadow-xs select-none">
            Y
          </div>
        );
      case 'site-pedaily':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-bold text-base tracking-tight shadow-xs select-none">
            PE
          </div>
        );
      case 'site-dealroom':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-black text-2xl shadow-xs select-none">
            D
          </div>
        );
      case 'site-caict':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-[#E8EFFF] font-bold text-xs tracking-tighter shadow-xs select-none">
            CAICT
          </div>
        );
      case 'site-stanford-hai':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-serif font-black text-xs tracking-tighter shadow-xs select-none">
            HAI
          </div>
        );
      case 'site-rest-of-world':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-mono font-bold text-xs shadow-xs select-none">
            RoW
          </div>
        );
      case 'site-iresearch':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-extrabold text-xs shadow-xs select-none">
            艾瑞
          </div>
        );
      case 'site-producthunt':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-black text-2xl shadow-xs select-none">
            P
          </div>
        );
      case 'site-hackernews':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-mono font-black text-2xl shadow-xs select-none">
            Y
          </div>
        );
      case 'site-ithome':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-black text-xs tracking-tighter shadow-xs select-none">
            IT之家
          </div>
        );
      case 'site-ourworldindata':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-[#E8EFFF] font-serif font-black text-sm shadow-xs select-none">
            Data
          </div>
        );
      case 'site-bcg':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-serif font-extrabold text-sm shadow-xs select-none">
            BCG
          </div>
        );
      case 'site-bain':
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#080F35] to-[#080F35] text-white font-serif font-bold text-xs tracking-tighter shadow-xs select-none">
            BAIN
          </div>
        );
      default:
        return (
          <div className="w-full h-full flex items-center justify-center rounded-xl bg-gradient-to-br from-[#0131CD] to-[#0131CD] text-white font-bold text-base shadow-xs select-none">
            WEB
          </div>
        );
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 顶部全局提示气泡 */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#080F35] text-white text-xs shadow-xl animate-in fade-in slide-in-from-top-4 duration-200">
          <CheckCircle2 size={16} className="text-[#080F35]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. 顶部大标题与业务演化栏 (1:1 复刻图 2 太玄道藏规范: NEWS & INSIGHTS 浅色 Header) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">
              NEWS &amp; INSIGHTS
            </div>
            <div className="flex items-baseline gap-3 mt-0.5 flex-wrap">
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                前沿情报信源矩阵
              </h1>
              <span className="text-[13px] text-slate-500 font-normal">
                汇聚全球创投智库、独家深度调查与权威战略咨询，洞察产业变革与商业创新
              </span>
            </div>
          </div>

          {/* 右侧统计胶囊与直达 */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/80">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0131CD] text-white shadow-xs">
                <Compass size={13} />
                <span>精选情报源</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-white/20 text-white">
                  {NAVIGATION_SITES.length}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => showToast('已刷新 19 大前沿情报源直达索引')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Sparkles size={14} className="text-[#080F35]" />
              <span>智能巡检</span>
            </button>
          </div>
        </div>

        {/* 下方图 2 频道过滤条 (频道: 全部 创投 深度 本土 ...) 与搜索框 */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs flex-wrap">
            <span className="text-slate-400 font-semibold mr-1 text-[12px]">频道:</span>
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1 rounded-full text-[12.5px] transition-all cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#E8EFFF] text-[#0131CD] font-bold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-normal'
              }`}
            >
              全部 ({categoryCounts.all})
            </button>

            {(Object.keys(SITE_CATEGORY_MAP) as SiteNavigationCategory[]).map((cat) => {
              const meta = SITE_CATEGORY_MAP[cat];
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-full text-[12.5px] transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#E8EFFF] text-[#0131CD] font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-normal'
                  }`}
                >
                  {meta.label} ({categoryCounts[cat] || 0})
                </button>
              );
            })}
          </div>

          {/* 搜索框 (1:1 复刻图 2 规范) */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 w-full sm:w-64 focus-within:bg-white focus-within:border-[#0131CD] focus-within:ring-2 focus-within:ring-[#C9C5FF] transition-all">
            <Search size={14} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索站点名称、直达频道或议题..."
              className="w-full text-xs bg-transparent outline-none placeholder:text-slate-400 text-slate-800"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600">
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. 主体卡片瀑布流展示区 (1:1 复刻图 2 瀑布流布局与麦肯锡高级卡片样式) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="font-bold text-slate-800 flex items-center gap-1.5">
            <Compass size={14} className="text-[#0131CD]" />
            <span>前沿情报信源矩阵 (Sites · {filteredSites.length})</span>
          </span>
          <span>汇聚全球 &amp; 本土顶级科技智库，支持一键直达或引用至商业项目</span>
        </div>

        {filteredSites.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center text-slate-400 text-xs">
            未找到相关情报源，请尝试更换关键词
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 2xl:columns-4 gap-5">
            {filteredSites.map((site, index) => {
              const coverImg = SITE_REAL_SCREENSHOTS[site.id] || SITE_TECH_COVERS[site.id] || getSiteCoverImage(index);
              const isTall = index % 3 === 1;
              const isBookmarked = bookmarkedSiteIds.has(site.id);

              return (
                <div
                  key={site.id}
                  onClick={() => setActiveDetailSite(site)}
                  className="group break-inside-avoid inline-block w-full mb-5 bg-white rounded-xl border border-slate-200/90 hover:border-[#0131CD]/50 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer select-none overflow-hidden"
                >
                  {/* 1. 顶部科技摄影封面图 (1:1 图 2 瀑布流纯净摄影大图) */}
                  <div className={`relative w-full overflow-hidden bg-slate-100 shrink-0 ${
                    isTall ? 'h-48' : 'h-38'
                  }`}>
                    <img
                      src={coverImg}
                      alt={site.name}
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-out"
                    />

                    {/* 右上角麦肯锡风格微型半透明分类胶囊 */}
                    <div className="absolute top-2.5 right-2.5 z-10 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white text-[11px] font-semibold tracking-wide">
                      {site.categoryLabel}
                    </div>

                    {/* 悬停微型三点菜单 */}
                    <div className="absolute top-2.5 left-2.5 z-20" data-kaggle-menu>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(activeMenuId === site.id ? null : site.id);
                        }}
                        className="p-1 text-white/90 hover:text-white bg-black/50 hover:bg-black/80 backdrop-blur-md rounded-md opacity-0 group-hover:opacity-100 transition-all cursor-pointer shadow-xs"
                        title="更多操作"
                      >
                        <MoreVertical size={13} />
                      </button>
                      {activeMenuId === site.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-0 top-8 z-40 bg-white text-slate-800 rounded-xl shadow-2xl border border-slate-200 py-1.5 min-w-[175px] animate-in fade-in zoom-in-95 duration-100 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuId(null);
                              setActiveDetailSite(site);
                            }}
                            className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer font-medium"
                          >
                            <FileText size={14} className="text-[#0131CD]" />
                            <span>查看深度情报档案</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuId(null);
                              setLinkingSite(site);
                            }}
                            className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <FolderPlus size={14} className="text-slate-500" />
                            <span>引用至商业项目</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleBookmark(site.id, site.name)}
                            className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Bookmark size={14} className={isBookmarked ? 'text-[#080F35] fill-[#0131CD]' : 'text-slate-500'} />
                            <span>{isBookmarked ? '已收藏 (Saved)' : '收藏信源'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopySiteUrl(site.url, site.name)}
                            className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <ExternalLink size={14} className="text-slate-500" />
                            <span>复制主站链接</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 2. 下半部麦肯锡经典卡片排版内容区 */}
                  <div className="p-4 sm:p-5 flex flex-col bg-white">
                    {/* 小分类标签 (Case Study · 全球科技创投，悬停变蓝) */}
                    <div className="text-[11.5px] font-medium text-slate-400 group-hover:text-[#0131CD] transition-colors tracking-wide flex items-center justify-between">
                      <span>Intelligence · {site.categoryLabel}</span>
                      <span className="text-[11px] font-semibold text-slate-500">⭐ {site.rating.toFixed(1)}</span>
                    </div>

                    {/* 核心粗体大标题 + 麦肯锡向右粗箭头 › (悬停变为深海宝蓝加下划线) */}
                    <h3
                      className="text-[16px] sm:text-[17px] font-bold text-slate-900 group-hover:text-[#080F35] group-hover:underline underline-offset-4 decoration-2 leading-snug tracking-tight transition-colors mt-1.5 flex items-start justify-between gap-2"
                      title={site.name}
                    >
                      <span className="flex-1">{site.name}</span>
                      <span className="text-lg font-bold leading-none text-slate-300 group-hover:text-[#080F35] group-hover:translate-x-1 transition-all shrink-0">
                        ›
                      </span>
                    </h3>

                    {/* 描述文本 (定位与情报价值) */}
                    <p className="text-[12px] text-slate-600 leading-relaxed font-normal mt-2 line-clamp-2 transition-colors">
                      {site.tagline}
                    </p>

                    {/* 推荐议题微标签 */}
                    <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
                      {site.recommendedTopics.slice(0, 2).map((topic, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-1.5 py-0.2 rounded-md bg-slate-50 text-slate-500 border border-slate-200/60 font-normal"
                        >
                          #{topic}
                        </span>
                      ))}
                    </div>

                    {/* 底部麦肯锡 1:1 原版 Save & Share 操作栏 */}
                    <div className="pt-3 mt-3.5 border-t border-slate-100 flex items-center justify-between text-xs whitespace-nowrap transition-colors">
                      {/* 左侧 Save & Share 操作组 */}
                      <div className="flex items-center gap-3 text-[12px] shrink-0">
                        {/* Save 收藏 */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleBookmark(site.id, site.name);
                          }}
                          className={`flex items-center gap-1 font-medium transition-colors cursor-pointer shrink-0 ${
                            isBookmarked
                              ? 'text-[#080F35] font-semibold'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                          title="收藏本站点 (Save)"
                        >
                          <Bookmark size={13} className={isBookmarked ? 'fill-[#0131CD] text-[#080F35]' : ''} />
                          <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                        </button>

                        {/* Share / 访问官网 */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            window.open(site.url, '_blank');
                          }}
                          className="flex items-center gap-1 font-medium text-slate-500 hover:text-[#0131CD] transition-colors cursor-pointer shrink-0"
                          title="在新标签页访问官网"
                        >
                          <Share2 size={13} />
                          <span>访问官网</span>
                        </button>
                      </div>

                      {/* 右侧查看详情与地区 */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveDetailSite(site);
                          }}
                          className="flex items-center gap-1 font-medium text-[#0131CD] hover:text-[#0131CD] transition-colors cursor-pointer text-[11.5px] shrink-0"
                          title="查看深度情报"
                        >
                          <FileText size={12} />
                          <span>详情</span>
                        </button>
                        <span className="text-[11px] text-slate-300 font-light">·</span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {site.region}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. 站点深度情报与子专栏直达抽屉模态框 (点击「查看详情」触发) */}
      {activeDetailSite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-2xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-150">
            {/* 弹窗头部 */}
            <div className="flex items-center justify-between px-6 py-4.5 border-b border-slate-100 bg-gradient-to-r from-slate-900 to-[#080F35] text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 shadow-xs border border-white/20">
                  {renderSiteLogoNode(activeDetailSite)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white">{activeDetailSite.name}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#E8EFFF] text-[#E8EFFF] border border-[#080F35]/25/30">
                      {activeDetailSite.categoryLabel}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                      {activeDetailSite.region}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">{activeDetailSite.tagline}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetailSite(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* 弹窗正文滚动区 */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* 平台详述 */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 mb-1.5 flex items-center gap-1.5">
                  <FileText size={13} className="text-[#0131CD]" />
                  <span>站点简介与背景</span>
                </h4>
                <p className="text-slate-600 leading-relaxed text-[11px] sm:text-xs">
                  {activeDetailSite.description}
                </p>
              </div>

              {/* 商业情报利用价值 */}
              <div className="rounded-xl bg-gradient-to-r from-[#E8EFFF] via-[#E8EFFF] to-[#E8EFFF]/60 border border-[#080F35]/25/70 p-3.5 text-xs text-[#080F35] leading-relaxed">
                <div className="flex items-center gap-1.5 font-bold text-[#080F35] mb-1">
                  <Sparkles size={14} className="text-[#080F35]" />
                  <span>商业研究与情报利用价值（为什么必读）：</span>
                </div>
                <p className="text-[11px] sm:text-xs text-[#080F35] leading-relaxed font-normal">
                  {activeDetailSite.intelligenceValue}
                </p>
              </div>

              {/* 直达子频道专栏 */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                  <Layers size={13} className="text-[#0131CD]" />
                  <span>精选垂直专栏 / 核心子频道直达：</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeDetailSite.channels.map((chan, idx) => (
                    <a
                      key={idx}
                      href={chan.url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-3 rounded-xl bg-slate-50 hover:bg-[#E8EFFF]/50 border border-slate-200/80 hover:border-[#C9C5FF] transition-all flex flex-col justify-between group/c cursor-pointer"
                    >
                      <div className="flex items-center justify-between font-bold text-slate-800 group-hover/c:text-[#0131CD] mb-1 text-xs">
                        <span>{chan.name}</span>
                        <ArrowUpRight size={13} className="text-slate-400 group-hover/c:text-[#0131CD]" />
                      </div>
                      {chan.desc && (
                        <div className="text-[10px] text-slate-500 leading-normal">
                          {chan.desc}
                        </div>
                      )}
                    </a>
                  ))}
                </div>
              </div>

              {/* 重点议题标签与更新频次 */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-slate-400">重点关注议题：</span>
                  {activeDetailSite.recommendedTopics.map((topic, i) => (
                    <span
                      key={i}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200/60 font-medium"
                    >
                      #{topic}
                    </span>
                  ))}
                </div>
                <span className="text-slate-400 text-[10px]">
                  更新频次：{activeDetailSite.frequency}
                </span>
              </div>
            </div>

            {/* 弹窗底部操作栏 */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setLinkingSite(activeDetailSite);
                  setActiveDetailSite(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-[#B9FC01] hover:text-[#080F35] hover:border-[#080F35]/25 text-xs font-semibold transition-all cursor-pointer shadow-2xs"
              >
                <Bookmark size={13} />
                <span>引用此信源至商业项目</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveDetailSite(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  关闭
                </button>
                <a
                  href={activeDetailSite.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-[#0131CD] text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
                >
                  <span>访问官方主站</span>
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. 模态弹窗：将站点情报引用至商业项目 */}
      {linkingSite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-2xs animate-in fade-in duration-150">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bookmark size={15} className="text-[#080F35]" />
                <span>引用情报站点至商业项目</span>
              </h3>
              <button
                type="button"
                onClick={() => setLinkingSite(null)}
                className="text-slate-400 hover:text-slate-600 text-sm p-1 rounded"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div className="p-3 rounded-lg bg-[#E8EFFF] border border-[#080F35]/25 text-xs">
                <div className="font-bold text-[#080F35] mb-1">{linkingSite.name}</div>
                <div className="text-slate-600 text-[11px] leading-relaxed">
                  {linkingSite.tagline}。情报价值：{linkingSite.intelligenceValue}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  选择接收引用的商业项目：
                </label>
                {projects.length > 0 ? (
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-200 p-2.5 bg-white focus:outline-hidden focus:border-[#080F35]/25"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.oneLiner})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-slate-400">目前暂无商业项目，请先在工作台创建项目。</p>
                )}
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                引用后，该情报源的定位、子频道与分析指引将自动写入该商业项目的研究备忘（notes）中，作为后续竞品分析与商业模式论证的信源支撑。
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setLinkingSite(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmLink}
                disabled={!selectedProjectId}
                className="px-4 py-1.5 rounded-lg bg-[#B9FC01] hover:bg-[#B9FC01] text-xs text-[#080F35] font-semibold shadow-xs cursor-pointer disabled:opacity-50"
              >
                确认引用
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
