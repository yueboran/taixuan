/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 性格与心理测试聚合大厅 (支持多测评聚合、快速转发、独立 Frame 页面打开)
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  Brain,
  Search,
  Star,
  Share2,
  Play,
  CheckCircle2,
  Compass,
  Target,
  Zap,
  Briefcase,
  Award,
  ChevronDown,
  Tag,
  Clock,
  Sparkles,
  ExternalLink,
  Users,
  RotateCcw,
} from 'lucide-react';
import {
  TEST_CATALOG,
  type TestMeta,
  type TestCategory,
  type TestCategoryFilter,
} from '../../types/personality';
import { usePersonalityTest } from '../../hooks/usePersonalityTest';
import { StandaloneTestFrame } from './personality/StandaloneTestFrame';
import { TestShareModal } from './personality/TestShareModal';

export const PersonalityTestView: React.FC = () => {
  // 从 URL Hash 中解析初始化参数 (如 #personality-test?testId=mbti&view=frame)
  const getInitialParams = () => {
    if (typeof window === 'undefined') return { testId: null, isFrame: false };
    const hash = window.location.hash || '';
    const queryIdx = hash.indexOf('?');
    if (queryIdx >= 0) {
      const search = new URLSearchParams(hash.slice(queryIdx + 1));
      return {
        testId: search.get('testId'),
        isFrame: search.get('view') === 'frame',
      };
    }
    return { testId: null, isFrame: false };
  };

  const initial = getInitialParams();
  const [urlFrameMode, setUrlFrameMode] = useState<boolean>(initial.isFrame);

  const {
    activeTestId,
    currentTestMeta,
    questions,
    totalQuestions,
    currentQuestion,
    currentStep,
    answers,
    testCompleted,
    activeProfile,
    favorites,
    isFavorite,
    selectTest,
    exitToCatalog,
    selectOption,
    prevQuestion,
    restartTest,
    toggleFavorite,
  } = usePersonalityTest(initial.testId);

  // 监听浏览器 Hash 变动，支持前进后退与外部独立嵌入
  useEffect(() => {
    const handleHashChange = () => {
      const params = getInitialParams();
      if (params.testId && params.testId !== activeTestId) {
        selectTest(params.testId);
      } else if (!params.testId && activeTestId) {
        exitToCatalog();
      }
      setUrlFrameMode(params.isFrame);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [activeTestId, selectTest, exitToCatalog]);

  // 当选择或退出测试时，同步更新 Hash
  const handleSelectTest = (testId: string, asFrame = false) => {
    selectTest(testId);
    if (asFrame) {
      window.location.hash = `#personality-test?testId=${testId}&view=frame`;
      setUrlFrameMode(true);
    } else {
      window.location.hash = `#personality-test?testId=${testId}`;
      setUrlFrameMode(false);
    }
  };

  const handleExitToCatalog = () => {
    exitToCatalog();
    window.location.hash = '#personality-test';
    setUrlFrameMode(false);
  };

  // 大厅过滤与搜索状态
  const [activeCategory, setActiveCategory] = useState<TestCategory>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'recommended' | 'rating' | 'participants' | 'questions'>('recommended');
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);

  // 转发弹窗状态
  const [sharingTest, setSharingTest] = useState<TestMeta | null>(null);

  // 热门探索推荐标签
  const HOT_TAGS = [
    '#MBTI 16型人格',
    '#职场DISC',
    '#大五人格',
    '#情商心智',
    '#霍兰德职业兴趣',
    '#九型人格',
    '#认知模型',
    '#团队协作',
    '#抗压韧性',
  ];

  // 计算各分类数量
  const categoryFilters: TestCategoryFilter[] = useMemo(() => {
    return [
      { id: 'all', label: '全部合集', count: TEST_CATALOG.length },
      { id: 'personality', label: '人格特质', count: TEST_CATALOG.filter((t) => t.category === 'personality').length },
      { id: 'career', label: '职场潜能', count: TEST_CATALOG.filter((t) => t.category === 'career').length },
      { id: 'mind', label: '心智情商', count: TEST_CATALOG.filter((t) => t.category === 'mind').length },
    ];
  }, []);

  // 过滤后的测试列表
  const filteredTests = useMemo(() => {
    let list = TEST_CATALOG.filter((t) => {
      // 分类筛选
      if (activeCategory !== 'all' && t.category !== activeCategory) {
        return false;
      }
      // 收藏筛选
      if (onlyFavorites && !favorites.includes(t.id)) {
        return false;
      }
      // 关键词搜索
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase().replace(/^#/, '');
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchSubtitle = t.subtitle.toLowerCase().includes(q);
        const matchTags = t.tags.some((tag) => tag.toLowerCase().includes(q));
        const matchDimensions = t.dimensions.some((dim) => dim.toLowerCase().includes(q));
        if (!matchTitle && !matchSubtitle && !matchTags && !matchDimensions) {
          return false;
        }
      }
      return true;
    });

    // 排序逻辑
    return list.sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'participants') return b.participantsCount - a.participantsCount;
      if (sortBy === 'questions') return a.questionsCount - b.questionsCount;
      return 0;
    });
  }, [activeCategory, onlyFavorites, favorites, searchQuery, sortBy]);

  // 获取卡片对应图标
  const renderCardIcon = (iconName: string) => {
    switch (iconName) {
      case 'Brain':
        return <Brain size={20} className="text-[#0131CD]" />;
      case 'Compass':
        return <Compass size={20} className="text-[#0131CD]" />;
      case 'Target':
        return <Target size={20} className="text-[#0131CD]" />;
      case 'Zap':
        return <Zap size={20} className="text-[#0131CD]" />;
      case 'Briefcase':
        return <Briefcase size={20} className="text-[#0131CD]" />;
      case 'Award':
      default:
        return <Award size={20} className="text-[#0131CD]" />;
    }
  };

  // ==========================================================================
  // 若当前为独立 Frame 模式，或已选定具体测试，则渲染 Frame 页面
  // ==========================================================================
  if (activeTestId && currentTestMeta) {
    return (
      <StandaloneTestFrame
        test={currentTestMeta}
        questions={questions}
        currentStep={currentStep}
        totalQuestions={totalQuestions}
        currentQuestion={currentQuestion}
        answers={answers}
        testCompleted={testCompleted}
        activeProfile={activeProfile}
        onSelectOption={selectOption}
        onPrevQuestion={prevQuestion}
        onRestartTest={restartTest}
        onBackToCatalog={handleExitToCatalog}
        isStandaloneFrame={urlFrameMode}
      />
    );
  }

  // ==========================================================================
  // 聚合大厅视图 (严格对齐用户提供的视觉参考图规范)
  // ==========================================================================
  return (
    <div className="page-container relative min-h-screen bg-[#E8EFFF] p-3 sm:p-5 space-y-4">
      {/* 1. 大厅顶部环境说明与标题 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#080F35] tracking-tight flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] flex items-center justify-center text-[#0131CD] shadow-2xs">
              <Brain size={20} />
            </div>
            <span>性格与心理测评聚合大厅</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#080F35]/58 mt-1">
            聚合多项经典权威心理学与职场量表，每个测试均支持独立 Frame 沉浸作答与一键社群快速转发
          </p>
        </div>
      </div>

      {/* 2. 核心聚合筛选与工具栏 (1:1 严格对齐图中的横向白卡浮岛规范) */}
      <section
        aria-label="测评分类与检索工具"
        className="rounded-[22px] bg-white border border-[#C9C5FF] p-3.5 sm:p-4.5 shadow-2xs space-y-3.5"
      >
        {/* 第一行：左侧分类 Tab 药丸组 + 右侧搜索框/排序/收藏 */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          {/* 左侧分类药丸组 (深色激活态 + 浅色未激活态，内嵌数量徽标) */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1 lg:pb-0" role="tablist">
            {categoryFilters.map((tab) => {
              const isActive = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-[#080F35] text-white shadow-sm ring-1 ring-slate-800'
                      : 'bg-white hover:bg-slate-50 text-[#080F35]/86 border border-[#C9C5FF]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-mono font-bold ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#080F35]/58'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 右侧工具区：搜索框 + 排序下拉 + 标星收藏切换 */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* 搜索框 */}
            <div className="relative min-w-[240px] sm:min-w-[280px] flex-1 sm:flex-none">
              <Search
                size={14}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索测试名称、关键词或标签..."
                className="w-full min-h-[38px] pl-9 pr-3.5 rounded-full border border-[#C9C5FF] bg-[#E8EFFF] text-xs sm:text-sm text-[#080F35] placeholder-slate-400 outline-none focus:border-[#C9C5FF] focus:bg-white transition-all shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-700"
                >
                  ✕
                </button>
              )}
            </div>

            {/* 排序下拉 */}
            <div className="relative">
              <select
                aria-label="排序方式"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="appearance-none min-h-[38px] pl-3.5 pr-8 rounded-full border border-[#C9C5FF] bg-white text-xs sm:text-sm font-semibold text-[#080F35]/86 outline-none focus:border-[#C9C5FF] cursor-pointer shadow-2xs"
              >
                <option value="recommended">推荐优先</option>
                <option value="rating">评分最高</option>
                <option value="participants">测试热度</option>
                <option value="questions">题数最少</option>
              </select>
              <ChevronDown
                size={14}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
            </div>

            {/* 标星收藏切换按钮 */}
            <button
              type="button"
              onClick={() => setOnlyFavorites(!onlyFavorites)}
              className={`min-h-[38px] px-3.5 rounded-full border text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                onlyFavorites
                  ? 'border-[#C9C5FF] bg-[#C9C5FF] text-[#080F35]'
                  : 'border-[#C9C5FF] bg-white hover:bg-slate-50 text-[#080F35]/86'
              }`}
            >
              <Star
                size={14}
                className={onlyFavorites ? 'fill-[#0131CD] text-[#080F35]' : 'text-slate-400'}
              />
              <span>标星收藏</span>
              {favorites.length > 0 && (
                <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 font-mono">
                  {favorites.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 第二行：热门探索快捷标签行 (严格对齐图中的 #AI Agent #商业思维 标签排布) */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#C9C5FF]/80 text-xs">
          <span className="text-[#080F35]/58 font-semibold flex items-center gap-1">
            <Tag size={13} className="text-[#0131CD]" />
            <span>热门探索：</span>
          </span>
          {HOT_TAGS.map((tag, idx) => {
            const isMatched = searchQuery === tag.replace(/^#/, '');
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSearchQuery(isMatched ? '' : tag.replace(/^#/, ''))}
                className={`px-3 py-1 rounded-full font-medium transition-all cursor-pointer ${
                  isMatched
                    ? 'bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF] font-bold shadow-2xs'
                    : 'bg-[#E8EFFF] hover:bg-[#E8EFFF] text-slate-600 border border-[#C9C5FF]'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. 测评卡片网格列表 */}
      <section aria-label="测评列表" className="space-y-3">
        {filteredTests.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#C9C5FF] bg-white p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E8EFFF] text-[#0131CD] mx-auto flex items-center justify-center">
              <Search size={22} />
            </div>
            <h3 className="text-base font-bold text-[#080F35]">未找到匹配的测评内容</h3>
            <p className="text-xs text-[#080F35]/58">可尝试更换关键词、取消标签筛选或切换至“全部合集”。</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
                setOnlyFavorites(false);
              }}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-xs font-bold text-white shadow-xs cursor-pointer transition-all"
            >
              重置所有筛选
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {filteredTests.map((test) => {
              const isFav = isFavorite(test.id);
              return (
                <article
                  key={test.id}
                  className="rounded-3xl border border-[#C9C5FF] bg-white p-5 hover:border-[#C9C5FF] hover:shadow-md transition-all duration-200 flex flex-col justify-between group relative overflow-hidden"
                >
                  {/* 卡片顶部：分类胶囊 + 星标评分 + 收藏小按钮 */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]">
                          {test.categoryLabel}
                        </span>
                        {test.highlightTag && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]">
                            {test.highlightTag}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#080F35] flex items-center gap-1">
                          <Star size={13} className="fill-[#C9C5FF] text-[#080F35]" />
                          <span>{test.rating} 分</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(test.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-[#080F35] transition-colors cursor-pointer"
                          title={isFav ? '取消收藏' : '标星收藏'}
                        >
                          <Star
                            size={16}
                            className={isFav ? 'fill-[#C9C5FF] text-[#080F35]' : 'text-slate-300'}
                          />
                        </button>
                      </div>
                    </div>

                    {/* 测试标题与副标题 */}
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-[#080F35] leading-snug group-hover:text-[#0131CD] transition-colors line-clamp-1">
                        {test.title}
                      </h3>
                      <p className="text-xs text-[#080F35]/58 mt-1.5 line-clamp-2 leading-relaxed">
                        {test.subtitle}
                      </p>
                    </div>

                    {/* 热门标签 */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {test.tags.slice(0, 3).map((tag, tIdx) => (
                        <span
                          key={tIdx}
                          className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#E8EFFF] text-slate-600 border border-[#C9C5FF]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    {/* 统计指标行：题数 · 耗时 · 已测人数 */}
                    <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-[#C9C5FF]/80 font-medium">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <Clock size={12} className="text-[#0131CD]" />
                          <span>{test.questionsCount} 题 ({test.durationMinutes}分钟)</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <Users size={12} className="text-slate-400" />
                          <span className="tabular-nums">{(test.participantsCount / 10000).toFixed(1)}万人已测</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 卡片底部操作按钮：左【快速转发】 + 右【开始测评】 */}
                  <div className="flex items-center justify-between gap-2.5 pt-4 mt-3 border-t border-[#C9C5FF]">
                    <button
                      type="button"
                      onClick={() => setSharingTest(test)}
                      className="flex-1 min-h-[38px] px-3 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#0131CD] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Share2 size={13} />
                      <span>快速转发</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectTest(test.id, false)}
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Play size={13} className="fill-white" />
                      <span>开始测评</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. 快速转发弹窗 (可在卡片上直接唤起并复制直达链接与文案) */}
      {sharingTest && (
        <TestShareModal
          test={sharingTest}
          isOpen={!!sharingTest}
          onClose={() => setSharingTest(null)}
        />
      )}
    </div>
  );
};
