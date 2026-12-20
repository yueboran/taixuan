/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 商业MVP工作台 · 信息来源体系与 QuestMobile 研报数据中心
 * 建立由专业数据库、行业研究机构、创业公司数据库和官方数据平台组成的四维认知底座
 */

import React, { useState, useMemo } from 'react';
import {
  Database,
  BarChart3,
  TrendingUp,
  Building2,
  Landmark,
  ExternalLink,
  Search,
  Sparkles,
  Layers,
  CheckCircle2,
  FileText,
  Clock,
  ArrowUpRight,
  Bookmark,
  Share2,
  ChevronRight,
  Filter,
  Flame,
  HelpCircle,
  Copy,
  PlusCircle,
  Lightbulb,
} from 'lucide-react';
import {
  DataSourceCategory,
  DataSourceItem,
  QuestMobileAppRank,
  QuestMobileTrackData,
  QuestMobileMarketOpportunity,
  BusinessProject,
} from './businessMvpTypes';
import {
  DATA_SOURCE_CATEGORY_MAP,
  INITIAL_DATA_SOURCES,
  QUEST_MOBILE_2026_Q3_REPORT,
} from './businessMvpData';
import { BusinessIntelIcon } from './BusinessBrandIcons';

interface MarketIntelligenceViewProps {
  projects: BusinessProject[];
  activeSection?: 'all' | 'reports' | 'databases';
  onLinkSourceToProject?: (sourceTitle: string, projectId: string, notes: string) => void;
  onCreateIdeaFromOpportunity?: (opp: QuestMobileMarketOpportunity) => void;
}

type QuestViewSubTab = 'ranking' | 'tracks' | 'trends' | 'opportunities';

export const MarketIntelligenceView: React.FC<MarketIntelligenceViewProps> = ({
  projects,
  activeSection = 'all',
  onLinkSourceToProject,
  onCreateIdeaFromOpportunity,
}) => {
  // 选中的信息分类过滤（'all' 或四大分类）
  const [selectedCategory, setSelectedCategory] = useState<DataSourceCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // QuestMobile 专栏子视图切换
  const [questSubTab, setQuestSubTab] = useState<QuestViewSubTab>('ranking');
  // App 排行榜排序模式：按月活 (mau) 或增长率 (growth)
  const [rankSortBy, setRankSortBy] = useState<'mau' | 'growth'>('mau');

  // 关联到项目弹窗状态
  const [linkingSource, setLinkingSource] = useState<{ title: string; desc: string } | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id || '');
  const [copySuccessToast, setCopySuccessToast] = useState<string | null>(null);

  // 触发气泡通知
  const showToast = (msg: string) => {
    setCopySuccessToast(msg);
    setTimeout(() => setCopySuccessToast(null), 2500);
  };

  // 过滤数据源列表
  const filteredSources = useMemo(() => {
    return INITIAL_DATA_SOURCES.filter((item) => {
      const matchCat = selectedCategory === 'all' || item.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q) ||
        item.bestFor.toLowerCase().includes(q) ||
        item.dataTypes.some((t) => t.toLowerCase().includes(q)) ||
        item.recommendedReports.some((r) => r.title.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });
  }, [selectedCategory, searchQuery]);

  // 各分类统计
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: INITIAL_DATA_SOURCES.length };
    INITIAL_DATA_SOURCES.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });
    return counts;
  }, []);

  // 排序后的 QuestMobile App 榜单
  const sortedAppRankings = useMemo(() => {
    const list = [...QUEST_MOBILE_2026_Q3_REPORT.appRankings];
    if (rankSortBy === 'growth') {
      return list.sort((a, b) => {
        const ga = parseFloat(a.growthRate.replace(/[^0-9.]/g, ''));
        const gb = parseFloat(b.growthRate.replace(/[^0-9.]/g, ''));
        return gb - ga;
      });
    }
    return list.sort((a, b) => b.mau - a.mau);
  }, [rankSortBy]);

  // 最大月活（用于进度条比例计算）
  const maxMau = useMemo(() => {
    return Math.max(...QUEST_MOBILE_2026_Q3_REPORT.appRankings.map((a) => a.mau));
  }, []);

  // 执行关联到项目
  const handleConfirmLink = () => {
    if (!linkingSource || !selectedProjectId) return;
    if (onLinkSourceToProject) {
      onLinkSourceToProject(
        linkingSource.title,
        selectedProjectId,
        `【信息来源参考】${linkingSource.desc}`
      );
    }
    showToast(`已成功将「${linkingSource.title}」引用至所选商业项目中！`);
    setLinkingSource(null);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 顶部全局提示气泡 */}
      {copySuccessToast && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#080F35] text-white text-xs shadow-xl animate-in fade-in slide-in-from-top-4 duration-200">
          <CheckCircle2 size={16} className="text-[#080F35]" />
          <span>{copySuccessToast}</span>
        </div>
      )}

      {/* 1. 顶部引导看板：四维信息来源底座定位 */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#080F35] via-[#080F35] to-[#080F35] text-white p-6 sm:p-8 shadow-sm border border-slate-800">
        <div className="absolute -right-16 -top-16 w-80 h-80 rounded-full bg-[#0131CD]/10 blur-3xl pointer-events-none" />
        <div className="absolute right-40 -bottom-20 w-60 h-60 rounded-full bg-[#0131CD]/15 blur-2xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0131CD]/20 border border-[#0131CD]/30 text-[#E8EFFF] text-xs font-semibold backdrop-blur-sm">
            <BusinessIntelIcon size={16} />
            <span>商业研究认知底座 · 四维信息源体系</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-3">
            <span>权威情报与数据中心</span>
            <span className="text-xs px-2.5 py-0.5 rounded bg-[#E8EFFF] text-[#E8EFFF] font-normal border border-[#080F35]/25/30">
              覆盖 2026 最新研报图表
            </span>
          </h2>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
            构建由<strong className="text-white font-medium">专业数据库、行业研究机构、创业公司数据库和官方数据平台</strong>组成的四维信息来源网络。杜绝无根据的空中楼阁，以真实设备数据、赛道渗透率、行业测算与政策口径辅助商业假设验证与风险规避。
          </p>

          {/* 四大支柱速览 */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
            <div className="bg-white/5 border border-white/10 rounded-xl p-3 backdrop-blur-xs">
              <div className="flex items-center gap-2 text-[#E8EFFF] text-xs font-medium mb-1">
                <Database size={14} />
                <span>专业数据库</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">QuestMobile、易观、Similarweb 等真实设备与流量量化</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3 backdrop-blur-xs">
              <div className="flex items-center gap-2 text-[#E8EFFF] text-xs font-medium mb-1">
                <BarChart3 size={14} />
                <span>行业研究机构</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">艾瑞咨询、Gartner、中国信通院等产业全景白皮书</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3 backdrop-blur-xs">
              <div className="flex items-center gap-2 text-[#E8EFFF] text-xs font-medium mb-1">
                <Building2 size={14} />
                <span>创业公司数据库</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">IT桔子、Crunchbase、Product Hunt 投融资与极客竞品</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-3 backdrop-blur-xs">
              <div className="flex items-center gap-2 text-[#E8EFFF] text-xs font-medium mb-1">
                <Landmark size={14} />
                <span>官方数据平台</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">CNNIC、国家统计局、工信部等国家级法定统计发布</p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. 【核心特写】QuestMobile 2026年三季度中国 AI 应用与互联网生态报告专栏 */}
      {activeSection !== 'databases' && (
        <div className="rounded-2xl border-2 border-[#0131CD]/40 bg-gradient-to-br from-white via-[#E8EFFF]/20 to-slate-50 shadow-sm overflow-hidden">
        {/* 专栏顶部徽标与介绍 */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-[#080F35] via-[#080F35] to-[#080F35] text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#C9C5FF] text-slate-950 shadow-2xs">
                <Flame size={12} className="fill-slate-950" />
                最适合研究中国互联网与 AI 产品
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white/15 text-[#E8EFFF]">
                QuestMobile 官方公开报告精选
              </span>
              <span className="text-xs text-slate-300">
                报告周期：{QUEST_MOBILE_2026_Q3_REPORT.period}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>{QUEST_MOBILE_2026_Q3_REPORT.reportTitle}</span>
            </h3>
            <p className="text-xs text-[#E8EFFF] leading-relaxed max-w-3xl">
              {QUEST_MOBILE_2026_Q3_REPORT.coreStatement}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://www.questmobile.com.cn/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-medium transition-colors cursor-pointer"
            >
              <span>访问 QuestMobile 官网</span>
              <ExternalLink size={13} />
            </a>
            <button
              type="button"
              onClick={() => {
                setLinkingSource({
                  title: 'QuestMobile 2026 Q3 中国 AI 应用行业研报',
                  desc: '国内 AI 原生 App 月活突破 2.18 亿，豆包、Kimi 领跑，垂直企业级知识库与硬件互联赛道存在关键结构性机会。',
                });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Bookmark size={13} />
              <span>引用研报至项目</span>
            </button>
          </div>
        </div>

        {/* 核心大盘 KPI 4联卡片 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-5 sm:p-6 bg-white border-b border-[#C9C5FF]">
          {QUEST_MOBILE_2026_Q3_REPORT.kpis.map((kpi, idx) => (
            <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100/80 flex flex-col justify-between">
              <span className="text-[11px] text-slate-500 font-medium">{kpi.label}</span>
              <div className="my-1.5 flex items-baseline gap-2">
                <span className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{kpi.value}</span>
                <span className="text-xs font-semibold text-[#080F35] bg-[#B9FC01] px-1.5 py-0.2 rounded border border-[#080F35]/25">
                  {kpi.change}
                </span>
              </div>
              <span className="text-[10px] text-slate-400">{kpi.note}</span>
            </div>
          ))}
        </div>

        {/* 专栏交互式多维视图切换导航 */}
        <div className="p-5 sm:p-6 bg-[#FFFFFF]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3 mb-5">
            <div className="flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl text-xs font-medium text-slate-600 w-fit">
              <button
                type="button"
                onClick={() => setQuestSubTab('ranking')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                  questSubTab === 'ranking' ? 'bg-white text-[#0131CD] font-bold shadow-2xs' : 'hover:text-slate-900'
                }`}
              >
                <TrendingUp size={14} />
                <span>AI 原生 App 月活与增速排行榜</span>
              </button>
              <button
                type="button"
                onClick={() => setQuestSubTab('tracks')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                  questSubTab === 'tracks' ? 'bg-white text-[#0131CD] font-bold shadow-2xs' : 'hover:text-slate-900'
                }`}
              >
                <Layers size={14} />
                <span>不同 AI 赛道规模与渗透趋势</span>
              </button>
              <button
                type="button"
                onClick={() => setQuestSubTab('trends')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                  questSubTab === 'trends' ? 'bg-white text-[#0131CD] font-bold shadow-2xs' : 'hover:text-slate-900'
                }`}
              >
                <Clock size={14} />
                <span>用户行为与使用趋势</span>
              </button>
              <button
                type="button"
                onClick={() => setQuestSubTab('opportunities')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                  questSubTab === 'opportunities' ? 'bg-white text-[#0131CD] font-bold shadow-2xs' : 'hover:text-slate-900'
                }`}
              >
                <Sparkles size={14} />
                <span>国内 AI 市场机会拆解 (4大商业切入点)</span>
              </button>
            </div>

            {/* 子视图内的快捷筛选/说明 */}
            {questSubTab === 'ranking' && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>排序指标：</span>
                <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setRankSortBy('mau')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      rankSortBy === 'mau' ? 'bg-[#0131CD] text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    按月活规模 (MAU)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRankSortBy('growth')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      rankSortBy === 'growth' ? 'bg-[#0131CD] text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    按同比增速
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 子视图 1：AI 原生 App 月活与增速排行榜 */}
          {questSubTab === 'ranking' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 px-2">
                <span>
                  来源：QuestMobile TRUTH 大数据 · 2026 年三季度最新监测（单位：万人）
                </span>
                <span className="text-slate-400">已过滤纯套壳与非 AI 原生产品</span>
              </div>

              <div className="space-y-3">
                {sortedAppRankings.map((app, idx) => {
                  const widthPercent = Math.max(12, Math.round((app.mau / maxMau) * 100));
                  return (
                    <div
                      key={app.name}
                      className="bg-white rounded-xl border border-slate-200/90 p-3.5 sm:p-4 hover:border-[#C9C5FF] hover:shadow-xs transition-all group"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${
                              idx === 0
                                ? 'bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]'
                                : idx === 1
                                ? 'bg-slate-100 text-slate-700 border border-slate-300'
                                : idx === 2
                                ? 'bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]'
                                : 'bg-slate-50 text-slate-500'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#0131CD] transition-colors">
                                {app.name}
                              </h4>
                              <span className="text-[11px] text-slate-500 font-normal">
                                （{app.company}）
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                                {app.category}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-xs shrink-0 pl-9 sm:pl-0">
                          <div>
                            <span className="text-slate-400 text-[10px] block">月活 MAU</span>
                            <span className="font-bold text-[#0131CD] text-sm">{app.mauDisplay}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] block">同比增速</span>
                            <span className="font-semibold text-[#080F35]">{app.growthRate}</span>
                          </div>
                          <div className="hidden sm:block">
                            <span className="text-slate-400 text-[10px] block">DAU/MAU 粘性</span>
                            <span className="font-medium text-slate-700">{app.dauMauRatio}</span>
                          </div>
                          <div className="hidden md:block">
                            <span className="text-slate-400 text-[10px] block">单日平均使用时长</span>
                            <span className="font-medium text-slate-700">{app.avgDailyDuration}</span>
                          </div>
                        </div>
                      </div>

                      {/* 可视化对比条 */}
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mb-2.5">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0131CD] to-[#0131CD] transition-all duration-500"
                          style={{ width: `${widthPercent}%` }}
                        />
                      </div>

                      {/* 研报洞察点评与标签 */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                        <p className="text-slate-600 text-[11px] leading-relaxed">
                          <span className="font-semibold text-slate-700">官方研报洞察：</span>
                          {app.highlights}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          {app.tags.map((tag) => (
                            <span
                              key={tag}
                              className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200/60"
                            >
                              {tag}
                            </span>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setLinkingSource({
                                title: `${app.name} (${app.company}) 研报指标`,
                                desc: `MAU: ${app.mauDisplay}，增长率: ${app.growthRate}，粘性比: ${app.dauMauRatio}。${app.highlights}`,
                              });
                            }}
                            className="text-[10px] text-[#0131CD] hover:text-[#0131CD] font-medium ml-1 cursor-pointer"
                          >
                            + 引用此竞品数据
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 子视图 2：不同 AI 赛道规模与渗透趋势 */}
          {questSubTab === 'tracks' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#E8EFFF]/70 border border-[#C9C5FF]/70 text-xs text-[#0131CD] leading-relaxed flex items-start gap-2.5">
                <HelpCircle size={16} className="text-[#0131CD] shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold">QuestMobile 赛道划分研报指引：</strong>
                  目前中国互联网 AI 赛道已从单一对话向五大场景分化。其中「端侧硬件互联」与「角色扮演/陪伴」处于高爆发期，而「办公效率与知识搜索」已进入规模化成长期，长尾商业化变现加速。
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {QUEST_MOBILE_2026_Q3_REPORT.tracks.map((track) => (
                  <div
                    key={track.trackName}
                    className="bg-white rounded-xl border border-slate-200/90 p-4 hover:border-[#C9C5FF] hover:shadow-xs transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <Layers size={14} className="text-[#0131CD]" />
                          <span>{track.trackName}</span>
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            track.commercialStage === '爆发期'
                              ? 'bg-[#E8EFFF] text-[#080F35] border border-[#080F35]'
                              : track.commercialStage === '成长期'
                              ? 'bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]'
                              : 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25'
                          }`}
                        >
                          {track.commercialStage}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-lg text-center mb-3 border border-slate-100">
                        <div>
                          <div className="text-[10px] text-slate-400">赛道用户规模</div>
                          <div className="text-xs font-bold text-slate-800">{track.userScale}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">全网渗透率</div>
                          <div className="text-xs font-bold text-[#0131CD]">{track.penetrationRate}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">年同比增速</div>
                          <div className="text-xs font-bold text-[#080F35]">{track.growthRate}</div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                        {track.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="text-slate-400">代表应用：</span>
                        {track.representativeApps.map((a) => (
                          <span key={a} className="font-medium text-slate-700 bg-slate-100 px-1.5 py-0.2 rounded">
                            {a}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setLinkingSource({
                            title: `QuestMobile 赛道监测：${track.trackName}`,
                            desc: `用户规模 ${track.userScale}，增速 ${track.growthRate}，阶段：${track.commercialStage}。代表应用：${track.representativeApps.join('、')}`,
                          });
                        }}
                        className="text-[#0131CD] hover:text-[#0131CD] text-[11px] font-semibold cursor-pointer shrink-0 ml-2"
                      >
                        引用此赛道
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 子视图 3：用户行为与使用趋势 */}
          {questSubTab === 'trends' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 城市分布 */}
                <div className="bg-white rounded-xl border border-slate-200/90 p-4">
                  <h4 className="text-xs font-bold text-slate-900 mb-3 flex items-center gap-1.5">
                    <Building2 size={14} className="text-[#0131CD]" />
                    <span>城市线级用户结构与下沉增速</span>
                  </h4>
                  <div className="space-y-3">
                    {QUEST_MOBILE_2026_Q3_REPORT.userDemographics.cityTiers.map((city) => (
                      <div key={city.tier} className="text-xs">
                        <div className="flex justify-between text-slate-700 mb-1">
                          <span>{city.tier}</span>
                          <span className="font-semibold">
                            {city.percentage}%{' '}
                            <span className="text-[10px] text-[#080F35] font-normal">
                              ({city.growth})
                            </span>
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-[#0131CD] h-full rounded-full"
                            style={{ width: `${city.percentage * 1.8}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-4 leading-relaxed pt-3 border-t border-slate-100">
                    💡 研报指出：二三线城市用户增速（+85%~132%）显著超越一线大盘，AI 工具正从极客群体走向泛大众。
                  </p>
                </div>

                {/* 年龄分布 */}
                <div className="bg-white rounded-xl border border-slate-200/90 p-4">
                  <h4 className="text-xs font-bold text-slate-900 mb-3 flex items-center gap-1.5">
                    <BarChart3 size={14} className="text-[#0131CD]" />
                    <span>年龄群体与核心偏好</span>
                  </h4>
                  <div className="space-y-3">
                    {QUEST_MOBILE_2026_Q3_REPORT.userDemographics.ageGroups.map((age) => (
                      <div key={age.range} className="text-xs">
                        <div className="flex justify-between text-slate-700 mb-1">
                          <span className="font-medium text-slate-800">{age.range}</span>
                          <span className="font-bold text-[#0131CD]">{age.percentage}%</span>
                        </div>
                        <div className="text-[10px] text-slate-500 line-clamp-1">{age.preference}</div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-4 leading-relaxed pt-3 border-t border-slate-100">
                    💡 25-35 岁职场人群是生产力软件核心付费主体，18-24 岁是高粘性互动与自传播主力。
                  </p>
                </div>

                {/* 活跃时段 */}
                <div className="bg-white rounded-xl border border-slate-200/90 p-4">
                  <h4 className="text-xs font-bold text-slate-900 mb-3 flex items-center gap-1.5">
                    <Clock size={14} className="text-[#080F35]" />
                    <span>全日三大使用高峰时段</span>
                  </h4>
                  <div className="space-y-3">
                    {QUEST_MOBILE_2026_Q3_REPORT.userDemographics.peakUsageHours.map((peak, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                        <div className="font-bold text-[#080F35] mb-1">{peak.period}</div>
                        <div className="text-[11px] text-slate-600 leading-snug">{peak.feature}</div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-4 leading-relaxed pt-3 border-t border-slate-100">
                    💡 规律呈现「日间生产力双峰 + 晚间情感陪伴高峰」双模态特征。
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 子视图 4：国内 AI 市场机会拆解 (4大商业切入点) */}
          {questSubTab === 'opportunities' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  基于 QuestMobile 官方公开报告披露的真实数据提炼，最适合独立开发者与中小微团队落地的商业突破口：
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {QUEST_MOBILE_2026_Q3_REPORT.marketOpportunities.map((opp) => {
                  const relatedProj = projects.find((p) => p.id === opp.relatedProjectId);

                  return (
                    <div
                      key={opp.id}
                      className="bg-white rounded-xl border border-slate-200/90 p-4 hover:border-[#C9C5FF] hover:shadow-xs transition-all flex flex-col justify-between group"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]">
                            {opp.targetDomain}
                          </span>
                          <span className="text-[11px] text-slate-400">实战商业契机</span>
                        </div>

                        <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#0131CD] transition-colors mb-2">
                          {opp.title}
                        </h4>

                        {/* 数据支撑 */}
                        <div className="p-2.5 rounded-lg bg-[#C9C5FF]/70 border border-[#C9C5FF]/60 mb-2.5 text-xs text-[#080F35] leading-relaxed">
                          <span className="font-semibold text-[#080F35]">📊 研报事实洞察：</span>
                          {opp.insight}
                        </div>

                        {/* 落地动作 */}
                        <div className="text-xs text-slate-700 mb-2.5 leading-relaxed">
                          <span className="font-semibold text-slate-900">🚀 落地切入点：</span>
                          {opp.actionableIdea}
                        </div>

                        <div className="space-y-1 text-[11px] text-slate-500 mb-3 bg-slate-50 p-2 rounded">
                          <div>
                            <span className="text-slate-400">目标客户：</span>
                            <span className="text-slate-700 font-medium">{opp.targetUser}</span>
                          </div>
                          <div>
                            <span className="text-slate-400">变现模式：</span>
                            <span className="text-[#0131CD] font-medium">{opp.revenueModel}</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                        {relatedProj ? (
                          <span className="text-[11px] text-[#080F35] font-medium flex items-center gap-1">
                            <CheckCircle2 size={12} />
                            <span>已关联项目: {relatedProj.name}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">尚未绑定商业项目</span>
                        )}

                        <div className="flex items-center gap-2">
                          {onCreateIdeaFromOpportunity && (
                            <button
                              type="button"
                              onClick={() => onCreateIdeaFromOpportunity(opp)}
                              className="text-xs font-semibold text-[#0131CD] hover:text-[#0131CD] cursor-pointer inline-flex items-center gap-1"
                            >
                              <Lightbulb size={12} />
                              <span>转为商业想法</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setLinkingSource({
                                title: opp.title,
                                desc: `【商业机会】${opp.insight} 落地切入：${opp.actionableIdea}，盈利模式：${opp.revenueModel}`,
                              });
                            }}
                            className="text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 transition-colors"
                          >
                            <Bookmark size={12} />
                            <span>引用到项目</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      {/* 3. 四大信息分类矩阵：专业数据库、行业研究机构、创业公司数据库、官方数据平台 */}
      {activeSection !== 'reports' && (
        <div className="space-y-4">
          {/* 分类过滤器与搜索栏 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-3 sm:p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          {/* 分类切换 Tab */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              全部数据源 ({categoryCounts.all})
            </button>

            {(Object.keys(DATA_SOURCE_CATEGORY_MAP) as DataSourceCategory[]).map((cat) => {
              const meta = DATA_SOURCE_CATEGORY_MAP[cat];
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#0131CD] text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <span>{meta.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      isSelected ? 'bg-[#0131CD] text-white' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {categoryCounts[cat] || 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 实时搜索框 */}
          <div className="relative min-w-[220px] max-w-sm">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索平台、报告名称或数据类型..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:border-[#0131CD] focus:ring-1 focus:ring-[#0131CD] transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* 数据源卡片列表 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSources.map((item) => {
            const catMeta = DATA_SOURCE_CATEGORY_MAP[item.category];

            return (
              <div
                key={item.id}
                className={`rounded-xl border bg-white p-4.5 hover:shadow-xs transition-all flex flex-col justify-between group ${
                  item.isFeatured ? 'border-[#0131CD]/80 ring-1 ring-[#0131CD]/20' : 'border-slate-200/90'
                }`}
              >
                <div>
                  {/* 卡片头部 */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded"
                        style={{
                          backgroundColor: catMeta.bgSoft,
                          color: catMeta.themeColor,
                          border: `1px solid ${catMeta.border}`,
                        }}
                      >
                        {catMeta.label}
                      </span>
                      {item.badge && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]">
                          {item.badge}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 text-[#080F35] text-xs">
                      <span>★</span>
                      <span className="text-[11px] font-semibold text-slate-700">{item.rating}.0</span>
                    </div>
                  </div>

                  {/* 平台主标题 */}
                  <div className="flex items-center justify-between mb-1.5">
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#0131CD] transition-colors">
                      {item.name}
                    </h3>
                    <a
                      href={item.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-slate-400 hover:text-[#0131CD] p-1 rounded hover:bg-slate-50 transition-colors"
                      title="打开官方网站/公开专区"
                    >
                      <ExternalLink size={13} />
                    </a>
                  </div>

                  {/* 定位与擅长 */}
                  <p className="text-xs font-medium text-slate-700 mb-2 leading-relaxed">
                    {item.tagline}
                  </p>

                  <p className="text-[11px] text-slate-500 mb-3 line-clamp-3 leading-relaxed">
                    {item.description}
                  </p>

                  {/* 最适合研究 */}
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-[11px] mb-3">
                    <div className="text-slate-400 text-[10px] font-medium mb-0.5">💡 最适合研究场景：</div>
                    <div className="text-slate-700 leading-snug">{item.bestFor}</div>
                  </div>

                  {/* 核心数据类型 */}
                  <div className="mb-3">
                    <div className="text-[10px] text-slate-400 mb-1.5">涵盖关键数据类型：</div>
                    <div className="flex flex-wrap gap-1">
                      {item.dataTypes.map((type, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200/50"
                        >
                          {type}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 推荐研报 */}
                  {item.recommendedReports.length > 0 && (
                    <div className="mb-3">
                      <div className="text-[10px] text-slate-400 mb-1 flex items-center gap-1">
                        <FileText size={11} />
                        <span>推荐公开权威研报：</span>
                      </div>
                      <div className="space-y-1">
                        {item.recommendedReports.slice(0, 2).map((rep, idx) => (
                          <div
                            key={idx}
                            className="text-[11px] bg-[#E8EFFF]/40 p-1.5 rounded border border-[#C9C5FF]/60 text-slate-700"
                          >
                            <div className="font-semibold text-[#0131CD] line-clamp-1">{rep.title}</div>
                            <div className="text-[10px] text-slate-500 line-clamp-1">{rep.highlight}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 卡片底部操作与渠道 */}
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="line-clamp-1 text-[10px] text-slate-400 max-w-[170px]" title={item.accessMethod}>
                    {item.accessMethod}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setLinkingSource({
                          title: item.name,
                          desc: `${item.tagline}。最适合：${item.bestFor}。获取方式：${item.accessMethod}（${item.officialUrl}）`,
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-[#E8EFFF] hover:text-[#0131CD] text-slate-600 transition-colors cursor-pointer text-xs font-medium"
                    >
                      <Bookmark size={12} />
                      <span>引用</span>
                    </button>
                    <a
                      href={item.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-[#0131CD] hover:text-[#0131CD] font-semibold text-xs"
                    >
                      <span>直达</span>
                      <ArrowUpRight size={12} />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 暂无搜索结果状态 */}
        {filteredSources.length === 0 && (
          <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
            <Search size={32} className="mx-auto text-slate-300 mb-2" />
            <h4 className="text-sm font-bold text-slate-700">未找到相关数据源或研报</h4>
            <p className="text-xs text-slate-400 mt-1">请尝试更换关键字或切换至「全部数据源」查看。</p>
          </div>
        )}
      </div>
      )}

      {/* 4. 模态弹窗：将数据源/研报引用至商业项目 */}
      {linkingSource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-2xs">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bookmark size={15} className="text-[#0131CD]" />
                <span>引用数据源至商业项目</span>
              </h3>
              <button
                type="button"
                onClick={() => setLinkingSource(null)}
                className="text-slate-400 hover:text-slate-600 text-sm p-1 rounded"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div className="p-3 rounded-lg bg-[#E8EFFF]/60 border border-[#C9C5FF] text-xs">
                <div className="font-bold text-[#0131CD] mb-1">{linkingSource.title}</div>
                <div className="text-slate-600 text-[11px] leading-relaxed">{linkingSource.desc}</div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  选择接收引用的商业项目：
                </label>
                {projects.length > 0 ? (
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-200 p-2.5 bg-white focus:outline-hidden focus:border-[#0131CD]"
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
                引用后，该数据源及其核心论据将自动记录到该项目的研究备忘（notes）与事实支撑库中，便于后续推演商业模式与对标竞品。
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setLinkingSource(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmLink}
                disabled={!selectedProjectId}
                className="px-4 py-1.5 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-xs text-white font-semibold shadow-xs cursor-pointer disabled:opacity-50"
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
