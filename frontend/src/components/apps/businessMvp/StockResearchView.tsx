import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Search,
  Plus,
  Star,
  ExternalLink,
  FileText,
  DollarSign,
  PieChart,
  BarChart3,
  Activity,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  X,
  Building2,
  Calendar,
  ShieldAlert,
  Zap,
  CheckCircle2,
  SlidersHorizontal,
  RefreshCw,
  Trash2,
  Loader2,
  FolderPlus,
  Edit3,
  Save,
  PlusCircle,
  Tag,
  FolderOpen,
} from 'lucide-react';
import {
  StockResearchItem,
  StockMarket,
  BusinessProject,
  StockPortfolio,
} from './businessMvpTypes';
import { FinancialSimulatorView } from './FinancialSimulatorView';
import {
  searchRealStocks,
  fetchRealStockQuotes,
  convertQuoteToStockItem,
  RealStockQuote,
  StockSearchResult,
} from '../../../services/stockService';

interface StockResearchViewProps {
  stocks: StockResearchItem[];
  projects: BusinessProject[];
  onUpdateStock?: (stock: StockResearchItem) => void;
  onAddStock?: (stock: StockResearchItem) => void;
  onDeleteStock?: (id: string) => void;
  activeSubTab?: 'watchlist' | 'benchmarks' | 'financials' | 'valuation';
}

export const StockResearchView: React.FC<StockResearchViewProps> = ({
  stocks = [],
  projects = [],
  onUpdateStock,
  onAddStock,
  onDeleteStock,
  activeSubTab = 'watchlist',
}) => {
  // 标的组合持久化与当前选中的组合
  const [portfolios, setPortfolios] = useState<StockPortfolio[]>(() => {
    try {
      const saved = localStorage.getItem('starmap_biz_workbench_v2_stock_portfolios');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('加载标的组合异常:', e);
    }
    return [
      { id: 'default', name: '默认自选池', description: '核心重点观察股票标的', createdAt: '2026-11-01' },
      { id: 'tech', name: 'A股硬科技龙头', description: '半导体与自主可控高端制造', createdAt: '2026-11-01' },
      { id: 'export', name: '出海与全球化', description: '新能源与高端供应链全球出海标杆', createdAt: '2026-11-01' },
    ];
  });

  // 持久化保存组合
  useEffect(() => {
    try {
      localStorage.setItem('starmap_biz_workbench_v2_stock_portfolios', JSON.stringify(portfolios));
    } catch (e) {
      console.error('保存标的组合异常:', e);
    }
  }, [portfolios]);

  // 当前激活的标的组合：'ALL' (全部) 或 portfolio.id
  const [activePortfolioId, setActivePortfolioId] = useState<string>('ALL');

  // 新建标的组合弹窗
  const [isNewPortfolioModalOpen, setIsNewPortfolioModalOpen] = useState(false);
  const [newPortfolioName, setNewPortfolioName] = useState('');
  const [newPortfolioDesc, setNewPortfolioDesc] = useState('');

  // 编辑/添加标的信息弹窗与暂存表单
  const [editingStock, setEditingStock] = useState<StockResearchItem | null>(null);
  const [newCatalystInput, setNewCatalystInput] = useState('');
  const [newRiskInput, setNewRiskInput] = useState('');

  // 市场分类筛选：全部 | 美股科技 | A股核心资产 | 港股互联网 | 行业指数ETF
  const [selectedMarket, setSelectedMarket] = useState<StockMarket | 'ALL'>('ALL');
  // 搜索关键字（代码或名称）
  const [searchQuery, setSearchQuery] = useState('');
  // 仅看自选标的开关
  const [onlyStarred, setOnlyStarred] = useState(false);
  // 当前正在查看的深度股票档案弹窗
  const [activeStockDetail, setActiveStockDetail] = useState<StockResearchItem | null>(null);
  // 新建股票标的弹窗开关
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  // 新增模式：真实股票智能检索 (默认优先) | 高级手动配置
  const [newMode, setNewMode] = useState<'SEARCH' | 'CUSTOM'>('SEARCH');

  // 真实股票搜索状态与结果
  const [realSearchInput, setRealSearchInput] = useState('');
  const [isSearchingReal, setIsSearchingReal] = useState(false);
  const [searchResults, setSearchResults] = useState<StockSearchResult[]>([]);
  const [selectedQuote, setSelectedQuote] = useState<RealStockQuote | null>(null);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [customThesisInput, setCustomThesisInput] = useState<string>('');

  // 实时行情批量刷新状态
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // 批量拉取真实盘中最新报价
  const handleRefreshAllQuotes = async () => {
    if (isRefreshing || stocks.length === 0) return;
    setIsRefreshing(true);
    setSyncFeedback(null);
    try {
      const codes = stocks.map((s) => s.ticker);
      const quotes = await fetchRealStockQuotes(codes);
      if (quotes.length > 0 && onUpdateStock) {
        let updatedCount = 0;
        quotes.forEach((q) => {
          const target = stocks.find(
            (s) =>
              s.ticker.toLowerCase().includes(q.code.toLowerCase()) ||
              q.ticker.toLowerCase().includes(s.ticker.toLowerCase()) ||
              s.name === q.name
          );
          if (target) {
            onUpdateStock({
              ...target,
              price: q.price,
              changeAmount: q.changeAmount,
              changePercent: q.changePercent,
              marketCap: q.marketCap,
              peTtm: q.peTtm > 0 ? q.peTtm : target.peTtm,
              pb: q.pb > 0 ? q.pb : target.pb,
              updatedAt: new Date().toISOString().split('T')[0],
            });
            updatedCount++;
          }
        });
        const nowStr = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setLastSyncTime(nowStr);
        setSyncFeedback(`成功同步 ${updatedCount} 只标的真实最新行情 (${nowStr})`);
        setTimeout(() => setSyncFeedback(null), 3500);
      } else {
        setSyncFeedback('当前标的行情已是最新');
        setTimeout(() => setSyncFeedback(null), 3000);
      }
    } catch (e) {
      console.error('刷新行情失败', e);
      setSyncFeedback('行情更新服务暂不可用，请稍后重试');
      setTimeout(() => setSyncFeedback(null), 3000);
    } finally {
      setIsRefreshing(false);
    }
  };

  // 检索真实 A 股/多市场标的
  const handleTriggerSearch = async (val: string) => {
    setRealSearchInput(val);
    if (!val.trim()) {
      setSearchResults([]);
      return;
    }
    setIsSearchingReal(true);
    try {
      const list = await searchRealStocks(val);
      setSearchResults(list);
    } finally {
      setIsSearchingReal(false);
    }
  };

  // 选定候选股票并抓取其实时行情
  const handleSelectSearchResult = async (item: StockSearchResult) => {
    setIsLoadingQuote(true);
    try {
      const quotes = await fetchRealStockQuotes([item.code]);
      if (quotes.length > 0) {
        setSelectedQuote(quotes[0]);
      } else {
        setSelectedQuote({
          ticker: item.ticker,
          code: item.code,
          name: item.name,
          market: item.market,
          marketLabel: item.marketLabel,
          currency: item.currency,
          price: 100.0,
          changeAmount: 0.0,
          changePercent: 0.0,
          marketCap: '¥1,000亿',
          peTtm: 20.0,
          pb: 2.5,
        });
      }
    } finally {
      setIsLoadingQuote(false);
    }
  };

  // 确认添加真实股票
  const handleConfirmAddRealStock = () => {
    if (!selectedQuote || !onAddStock) return;
    const item = convertQuoteToStockItem(
      selectedQuote,
      undefined,
      customThesisInput.trim() || undefined,
      selectedProjectId || undefined
    );
    onAddStock(item);
    setIsNewModalOpen(false);
    setSelectedQuote(null);
    setRealSearchInput('');
    setSearchResults([]);
    setCustomThesisInput('');
  };

  // 新建标的表单数据
  const [newStockForm, setNewStockForm] = useState<Partial<StockResearchItem>>({
    ticker: '',
    name: '',
    market: 'US',
    marketLabel: '美股科技',
    sector: '人工智能 / 云计算',
    price: 100,
    currency: '$',
    changePercent: 1.5,
    changeAmount: 1.5,
    marketCap: '$1,000亿',
    peTtm: 25.0,
    pb: 3.5,
    revenueGrowth: '+20%',
    grossMargin: '50%',
    roe: '18%',
    thesis: '',
    catalysts: [],
    risks: [],
    rating: 'BUY',
  });

  // 市场选项
  const marketFilters: { id: StockMarket | 'ALL'; label: string }[] = [
    { id: 'ALL', label: '全部标的' },
    { id: 'US', label: '美股科技' },
    { id: 'A_SHARE', label: 'A股核心资产' },
    { id: 'HK', label: '港股互联网' },
    { id: 'ETF', label: '行业指数ETF' },
  ];

  // 全市场 A 股智能直搜结果与加载状态
  const [globalSearchResults, setGlobalSearchResults] = useState<StockResearchItem[]>([]);
  const [isSearchingGlobal, setIsSearchingGlobal] = useState(false);

  // 标的过滤 (无搜索词时用于自选池与标的组合筛选)
  const filteredStocks = useMemo(() => {
    return stocks.filter((s) => {
      if (selectedMarket !== 'ALL' && s.market !== selectedMarket) return false;
      if (onlyStarred && !s.isStarred) return false;
      if (activePortfolioId !== 'ALL') {
        const itemPortId = s.portfolioId || 'default';
        if (itemPortId !== activePortfolioId) return false;
      }
      return true;
    });
  }, [stocks, selectedMarket, onlyStarred, activePortfolioId]);

  // 全市场真实 A 股/港美股防抖实时直搜 (解决用户输入任意代码或名称如“杭电”时无法搜到的问题)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setGlobalSearchResults([]);
      setIsSearchingGlobal(false);
      return;
    }

    let isMounted = true;
    setIsSearchingGlobal(true);
    const timer = setTimeout(async () => {
      try {
        const rawResults = await searchRealStocks(q);
        if (!isMounted) return;

        if (rawResults.length > 0) {
          // 批量获取真实盘中最新报价
          const codes = rawResults.map((r) => r.code);
          const quotes = await fetchRealStockQuotes(codes);
          if (!isMounted) return;

          const quotesMap = new Map<string, RealStockQuote>();
          quotes.forEach((item) => {
            quotesMap.set(item.code, item);
            quotesMap.set(item.ticker, item);
          });

          // 转换为标准标的卡片，并标记是否已在用户的自选池中
          const items: StockResearchItem[] = rawResults.map((res) => {
            const existing = stocks.find(
              (s) =>
                s.ticker.toLowerCase().includes(res.code.toLowerCase()) ||
                res.ticker.toLowerCase().includes(s.ticker.toLowerCase()) ||
                s.name === res.name
            );

            const quote = quotesMap.get(res.code) || {
              ticker: res.ticker,
              code: res.code,
              name: res.name,
              market: res.market,
              marketLabel: res.marketLabel,
              currency: res.currency,
              price: existing?.price || 10.0,
              changeAmount: existing?.changeAmount || 0.0,
              changePercent: existing?.changePercent || 0.0,
              marketCap: existing?.marketCap || '--',
              peTtm: existing?.peTtm || 20.0,
              pb: existing?.pb || 2.0,
            };

            const converted = convertQuoteToStockItem(quote);
            if (existing) {
              return {
                ...converted,
                id: existing.id,
                isStarred: existing.isStarred,
                linkedProjectId: existing.linkedProjectId,
                thesis: existing.thesis || converted.thesis,
              };
            }
            return {
              ...converted,
              isStarred: false, // 全市场新搜出的标的：空心星标，点击一键收入自选池
            };
          });

          // 遵循当前市场频道筛选 (若选了A股则只展示A股)
          const filtered = items.filter((it) => {
            if (selectedMarket !== 'ALL' && it.market !== selectedMarket) return false;
            return true;
          });

          setGlobalSearchResults(filtered);
        } else {
          // 本地已有标的快速模糊匹配兜底
          const localMatched = stocks.filter((s) => {
            const matchTicker = s.ticker.toLowerCase().includes(q.toLowerCase());
            const matchName = s.name.toLowerCase().includes(q.toLowerCase());
            const matchSector = s.sector.toLowerCase().includes(q.toLowerCase());
            return matchTicker || matchName || matchSector;
          });
          setGlobalSearchResults(localMatched);
        }
      } catch (err) {
        console.error('全市场股票直搜异常:', err);
      } finally {
        if (isMounted) setIsSearchingGlobal(false);
      }
    }, 280);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [searchQuery, stocks, selectedMarket]);

  // 当前激活展示的标的集合 (搜索状态 vs 自选池状态)
  const isSearchActive = !!searchQuery.trim();
  const displayStocks = isSearchActive ? globalSearchResults : filteredStocks;

  // 切换自选标的收藏与全市场新标的一键加入
  const handleToggleStar = (stock: StockResearchItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const existing = stocks.find((s) => s.id === stock.id || s.ticker === stock.ticker);
    if (existing) {
      if (onUpdateStock) {
        onUpdateStock({
          ...existing,
          isStarred: !existing.isStarred,
        });
      }
      setSyncFeedback(existing.isStarred ? `已将 ${stock.name} 移出自选` : `已将 ${stock.name} 设为自选`);
      setTimeout(() => setSyncFeedback(null), 2500);
    } else {
      // 搜索出的全市场真实股票：一键添加到自选标的池
      if (onAddStock) {
        const toAdd: StockResearchItem = {
          ...stock,
          isStarred: true,
        };
        onAddStock(toAdd);
        setSyncFeedback(`已成功将 ${stock.name} (${stock.ticker}) 加入自选标的池`);
        setTimeout(() => setSyncFeedback(null), 3000);
      }
    }
  };

  // 生成外部财经行情站直达链接（雪球 / Yahoo Finance / 东方财富）
  const getExternalFinanceUrl = (stock: StockResearchItem) => {
    if (stock.market === 'US' || stock.market === 'ETF') {
      const pureTicker = stock.ticker.split('.')[0];
      return `https://finance.yahoo.com/quote/${pureTicker}`;
    }
    if (stock.market === 'HK') {
      const pureTicker = stock.ticker.split('.')[0];
      return `https://xueqiu.com/S/${pureTicker}`;
    }
    // A股
    const pureCode = stock.ticker.split('.')[0];
    return `https://xueqiu.com/S/${stock.ticker.includes('SH') ? 'SH' : 'SZ'}${pureCode}`;
  };

  return (
    <div className="space-y-4">
      {/* 财报与成长指标计算模拟器 Tab */}
      {activeSubTab === 'financials' ? (
        <FinancialSimulatorView
          stocks={stocks}
          portfolios={portfolios}
          activePortfolioId={activePortfolioId}
          onSelectPortfolio={setActivePortfolioId}
          onOpenCreatePortfolioModal={() => {
            setNewPortfolioName('');
            setNewPortfolioDesc('');
            setIsNewPortfolioModalOpen(true);
          }}
          onSelectStockDetail={(stk) => setActiveStockDetail(stk)}
        />
      ) : (
        <>
          {/* 1. 顶部白色圆角 Header 规范 */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 transition-all">
        {/* 顶部副标与主标题栏 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                EQUITY RESEARCH &amp; PEERS
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#E8EFFF] text-[#080F35] border border-[#080F35]/60">
                <Activity size={10} />
                <span>全市场真实A股实时行情</span>
              </span>
            </div>

            <div className="flex items-baseline gap-3 mt-1.5 flex-wrap">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                股票研究与龙头对标中枢
              </h2>
              <p className="text-xs text-slate-500 font-normal">
                支持检索全市场真实 A 股行情代码，穿透财报底色，为孵化项目提供对标估值锚点
              </p>
            </div>
          </div>

          {/* 右侧操作胶囊群：仅保留行情同步与仅看自选，无需新增弹窗 */}
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              type="button"
              disabled={isRefreshing}
              onClick={handleRefreshAllQuotes}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 hover:border-[#0131CD] text-slate-700 hover:text-[#0131CD] shadow-2xs hover:bg-[#E8EFFF]/50 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              title="一键拉取最新真实A股与多市场实时报价"
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin text-[#0131CD]' : 'text-slate-500'} />
              <span>{isRefreshing ? '正在同步行情...' : '刷新实时行情'}</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyStarred(!onlyStarred)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-all cursor-pointer ${
                onlyStarred
                  ? 'bg-[#0131CD] text-white border-[#080F35] shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Star size={13} className={onlyStarred ? 'fill-white' : ''} />
              <span>{onlyStarred ? '已筛选自选标的' : '仅看自选'}</span>
            </button>
          </div>
        </div>

        {/* 实时行情刷新反馈提示条 */}
        {syncFeedback && (
          <div className="mt-3 px-3.5 py-2 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] text-xs font-medium text-[#0131CD] flex items-center gap-2 animate-in fade-in duration-200">
            <CheckCircle2 size={14} className="text-[#0131CD] shrink-0" />
            <span>{syncFeedback}</span>
          </div>
        )}

        {/* 下半部分：多市场横向药丸栏 + 全市场 A 股智能直搜框 */}
        <div className="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* 市场频道药丸 */}
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 no-scrollbar">
            <span className="text-xs font-medium text-slate-400 mr-1 shrink-0">市场:</span>
            {marketFilters.map((tab) => {
              const isSelected = selectedMarket === tab.id;
              const count =
                tab.id === 'ALL'
                  ? stocks.length
                  : stocks.filter((s) => s.market === tab.id).length;

              return (
                <button
                  key={tab.id}
                  onClick={() => setSelectedMarket(tab.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-all shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#0131CD] text-white font-semibold shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          {/* 全市场智能搜索框：直接输入代码或名称直搜全量真实股票 */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 w-full sm:w-80 focus-within:bg-white focus-within:border-[#0131CD] focus-within:ring-2 focus-within:ring-[#C9C5FF] transition-all">
            {isSearchingGlobal ? (
              <Loader2 size={14} className="animate-spin text-[#0131CD] shrink-0" />
            ) : (
              <Search size={14} className="text-slate-400 shrink-0" />
            )}
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索全市场A股代码(如 603618)、名称(如 杭电)..."
              className="w-full text-xs bg-transparent outline-none placeholder:text-slate-400 text-slate-800"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                title="清空搜索"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* 标的组合导航栏 (支持创建组合、切换组合与分类归类) */}
        <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 no-scrollbar">
            <span className="text-xs font-semibold text-slate-500 mr-1 shrink-0 flex items-center gap-1">
              <FolderOpen size={13} className="text-[#0131CD]" />
              <span>标的组合:</span>
            </span>

            {/* 全部组合 */}
            <button
              type="button"
              onClick={() => setActivePortfolioId('ALL')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer ${
                activePortfolioId === 'ALL'
                  ? 'bg-slate-900 text-white font-bold shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
              }`}
            >
              全部标的 ({stocks.length})
            </button>

            {/* 用户各标的组合 */}
            {portfolios.map((port) => {
              const isSelected = activePortfolioId === port.id;
              const count = stocks.filter((s) => (s.portfolioId || 'default') === port.id).length;
              return (
                <button
                  key={port.id}
                  onClick={() => setActivePortfolioId(port.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#0131CD] text-white font-bold shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                  }`}
                  title={port.description}
                >
                  <span>{port.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-500'}`}>
                    {count}
                  </span>
                </button>
              );
            })}

            {/* 新建标的组合按钮 */}
            <button
              type="button"
              onClick={() => {
                setNewPortfolioName('');
                setNewPortfolioDesc('');
                setIsNewPortfolioModalOpen(true);
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#0131CD] hover:text-[#0131CD] bg-[#E8EFFF]/80 hover:bg-[#E8EFFF]/80 border border-[#C9C5FF]/60 transition-all shrink-0 cursor-pointer flex items-center gap-1"
              title="创建自定义标的组合，如：新能源产业链、自主可控芯片、出海龙头"
            >
              <FolderPlus size={12} />
              <span>新建组合</span>
            </button>
          </div>

          {activePortfolioId !== 'ALL' && (
            <div className="text-[11px] text-slate-400 font-medium">
              当前组合：<span className="text-slate-700 font-semibold">{portfolios.find((p) => p.id === activePortfolioId)?.name}</span>
              {portfolios.find((p) => p.id === activePortfolioId)?.description && (
                <span className="ml-1.5 text-slate-400">({portfolios.find((p) => p.id === activePortfolioId)?.description})</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. 主体股票标的多列流式瀑布流展示区 */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="font-bold text-slate-800 flex items-center gap-1.5">
            <TrendingUp size={14} className="text-[#0131CD]" />
            <span>
              {isSearchActive
                ? `全市场真实 A 股检索结果 (共 ${displayStocks.length} 只标的) · 点击卡片右上角星标即可加入自选`
                : `自选对标资产池 (Stocks · ${displayStocks.length})`}
            </span>
          </span>
          <span className="hidden sm:inline">覆盖全市场 A 股、美股科技独角兽、港股平台经济与宏观 ETF</span>
        </div>

        {displayStocks.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center text-slate-400 text-xs">
            {isSearchingGlobal
              ? '正在全市场实时检索真实 A 股行情与财务数据，请稍候...'
              : isSearchActive
              ? `未在全市场检索到与“${searchQuery}”相关的标的，请尝试输入 6 位数字代码 (如 603618) 或公司简称 (如 杭电)`
              : '未找到相关股票研究标的，请调整市场筛选或尝试搜索其他股票代码'}
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 2xl:columns-4 gap-5">
            {displayStocks.map((stock, index) => {
              const isPositive = stock.changePercent >= 0;
              // 中国红涨绿跌习惯：红涨 isPositive 绿跌 !isPositive
              const trendColorClass = isPositive ? 'text-[#080F35]' : 'text-[#080F35]';
              const trendBgClass = isPositive ? 'bg-[#E8EFFF] border-[#080F35]/80' : 'bg-[#B9FC01] border-[#080F35]/25/80';
              const linkedProj = projects.find((p) => p.id === stock.linkedProjectId);

              return (
                <div
                  key={stock.id}
                  onClick={() => setActiveStockDetail(stock)}
                  className="group break-inside-avoid inline-block w-full mb-5 bg-white rounded-xl border border-slate-200/90 hover:border-[#0131CD]/50 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer select-none overflow-hidden"
                >
                  {/* 1. 顶部行情视觉看板 (深色科技微仪表盘) */}
                  <div className="relative w-full p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-[#080F35] text-white overflow-hidden shrink-0 border-b border-slate-100">
                    {/* 背景光影效果 */}
                    <div className="pointer-events-none absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-[#0131CD]/10 blur-xl" />

                    {/* 顶部市场胶囊与自选星标 */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-white/10 backdrop-blur-md border border-white/15 text-[10.5px] font-semibold text-slate-200">
                          {stock.marketLabel}
                        </span>
                        <span className="text-[10.5px] text-slate-400 font-mono tracking-wider">
                          {stock.ticker}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => handleToggleStar(stock, e)}
                          className="p-1 rounded-md hover:bg-white/10 text-slate-400 hover:text-[#080F35] transition-colors"
                          title={stock.isStarred ? '取消自选' : '加入自选'}
                        >
                          <Star
                            size={14}
                            className={stock.isStarred ? 'fill-[#C9C5FF] text-[#080F35]' : ''}
                          />
                        </button>

                        {onDeleteStock && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm(`确定将 ${stock.name} (${stock.ticker}) 从自选标的池中移出吗？`)) {
                                onDeleteStock(stock.id);
                              }
                            }}
                            className="p-1 rounded-md hover:bg-[#080F35]/20 text-slate-400 hover:text-[#080F35] transition-colors"
                            title="从自选标的池中移出"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 价格与涨跌幅大看板 */}
                    <div className="mt-3 flex items-baseline justify-between">
                      <div>
                        <div className="text-2xl font-black tracking-tight text-white font-mono flex items-baseline gap-1">
                          <span className="text-sm font-medium text-slate-400">{stock.currency}</span>
                          <span>{stock.price.toFixed(2)}</span>
                        </div>
                      </div>

                      <div className={`px-2 py-0.5 rounded-md border text-xs font-bold font-mono flex items-center gap-0.5 ${trendBgClass} ${trendColorClass}`}>
                        {isPositive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                        <span>
                          {isPositive ? '+' : ''}
                          {stock.changePercent.toFixed(2)}%
                        </span>
                      </div>
                    </div>

                    {/* 免费抓取的全景量化指标行：总市值、流通值、动态PE、换手率 */}
                    <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-300 font-mono">
                      <span>总值 {stock.marketCap}</span>
                      {stock.circulatingCap && stock.circulatingCap !== stock.marketCap && (
                        <span>流通 {stock.circulatingCap}</span>
                      )}
                      {stock.turnoverRate ? <span>换手 {stock.turnoverRate}%</span> : null}
                      <span>PE {stock.peTtm.toFixed(1)}x</span>
                    </div>
                  </div>

                  {/* 2. 下半部经典排版区 */}
                  <div className="p-4 sm:p-5 flex flex-col bg-white">
                    {/* 板块分类 */}
                    <div className="text-[11.5px] font-medium text-slate-400 group-hover:text-[#0131CD] transition-colors tracking-wide flex items-center justify-between">
                      <span className="truncate pr-2">{stock.sector}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E8EFFF] text-[#0131CD] font-bold shrink-0">
                        {stock.rating}
                      </span>
                    </div>

                    {/* 股票中文大标题 + 麦肯锡向右箭头 › */}
                    <h3
                      className="text-[16px] font-bold text-slate-900 group-hover:text-[#080F35] group-hover:underline underline-offset-4 decoration-2 leading-snug tracking-tight transition-colors mt-1.5 flex items-start justify-between gap-2"
                      title={stock.name}
                    >
                      <span className="flex-1 truncate">{stock.name}</span>
                      <span className="text-lg font-bold leading-none text-slate-300 group-hover:text-[#080F35] group-hover:translate-x-1 transition-all shrink-0">
                        ›
                      </span>
                    </h3>

                    {/* 核心财务指标四宫格 */}
                    <div className="grid grid-cols-3 gap-1.5 my-3 p-2 rounded-lg bg-slate-50 border border-slate-100 text-[11px]">
                      <div className="flex flex-col">
                        <span className="text-slate-400 text-[10px]">营收增速</span>
                        <span className="font-bold text-slate-700 font-mono">{stock.revenueGrowth}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-slate-400 text-[10px]">毛利率</span>
                        <span className="font-bold text-slate-700 font-mono">{stock.grossMargin}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-slate-400 text-[10px]">ROE</span>
                        <span className="font-bold text-[#0131CD] font-mono">{stock.roe}</span>
                      </div>
                    </div>

                    {/* 投资逻辑与护城河摘要 */}
                    <p className="text-[12px] text-slate-600 leading-relaxed font-normal line-clamp-2 transition-colors">
                      {stock.thesis}
                    </p>

                    {/* 所属标的组合与关联商业项目徽章 */}
                    <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                      {stock.portfolioId && stock.portfolioId !== 'default' && (
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]/60 flex items-center gap-1 font-medium">
                          <Tag size={10} />
                          <span>{portfolios.find((p) => p.id === stock.portfolioId)?.name || '标的组合'}</span>
                        </span>
                      )}
                      {linkedProj && (
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]/60 flex items-center gap-1 truncate font-medium">
                          <Building2 size={10} />
                          <span>对标项目: {linkedProj.name}</span>
                        </span>
                      )}
                    </div>

                    {/* 底部 Save & Share 操作栏 */}
                    <div className="pt-3 mt-3.5 border-t border-slate-100 flex items-center justify-between text-xs whitespace-nowrap transition-colors">
                      {/* 左侧操作 */}
                      <div className="flex items-center gap-3 text-[12px] shrink-0">
                        <button
                          type="button"
                          onClick={(e) => handleToggleStar(stock, e)}
                          className={`flex items-center gap-1 font-medium transition-colors cursor-pointer shrink-0 ${
                            stock.isStarred
                              ? 'text-[#080F35] font-semibold'
                              : 'text-slate-500 hover:text-slate-900'
                          }`}
                        >
                          <Star size={13} className={stock.isStarred ? 'fill-[#0131CD] text-[#080F35]' : ''} />
                          <span>{stock.isStarred ? '已自选' : '自选'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingStock(JSON.parse(JSON.stringify(stock)));
                          }}
                          className="flex items-center gap-1 font-medium text-slate-600 hover:text-[#0131CD] transition-colors cursor-pointer shrink-0"
                          title="完善投资逻辑、催化剂、风险点与归属标的组合"
                        >
                          <Edit3 size={12} />
                          <span>添加信息</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            window.open(getExternalFinanceUrl(stock), '_blank');
                          }}
                          className="flex items-center gap-1 font-medium text-slate-500 hover:text-[#0131CD] transition-colors cursor-pointer shrink-0"
                          title="在行情站查看完整 K 线与资金流向"
                        >
                          <ExternalLink size={12} />
                          <span>行情看板</span>
                        </button>
                      </div>

                      {/* 右侧查看详情 */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setActiveStockDetail(stock)}
                          className="flex items-center gap-1 font-medium text-[#0131CD] hover:text-[#0131CD] transition-colors cursor-pointer text-[11.5px] shrink-0"
                        >
                          <FileText size={12} />
                          <span>深度投研</span>
                        </button>
                        <span className="text-[11px] text-slate-300 font-light">·</span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {stock.market}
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
      </>
      )}

      {/* 3. 股票深度投研模态框抽屉 */}
      {activeStockDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-2xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 模态框顶部 */}
            <div className="p-5 bg-gradient-to-r from-slate-900 to-[#080F35] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0131CD]/30 border border-[#0131CD]/40 flex items-center justify-center font-mono font-black text-[#E8EFFF] text-lg">
                  {activeStockDetail.ticker.slice(0, 2)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-white">{activeStockDetail.name}</h3>
                    <span className="text-xs font-mono text-slate-300">({activeStockDetail.ticker})</span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] bg-[#0131CD]/20 text-[#E8EFFF] border border-[#0131CD]/30">
                      {activeStockDetail.marketLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{activeStockDetail.sector}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveStockDetail(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* 模态框滚动主体 */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-600">
              {/* 核心行情与估值卡片 (全量免费抓取指标) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                <div>
                  <span className="text-slate-400 block text-[11px]">最新价格</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-lg font-bold font-mono text-slate-900">
                      {activeStockDetail.currency}{activeStockDetail.price.toFixed(2)}
                    </span>
                    <span className={`text-xs font-mono font-bold ${activeStockDetail.changePercent >= 0 ? 'text-[#080F35]' : 'text-[#080F35]'}`}>
                      {activeStockDetail.changePercent >= 0 ? '+' : ''}{activeStockDetail.changePercent.toFixed(2)}%
                    </span>
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">总市值</span>
                  <span className="text-lg font-bold font-mono text-slate-900">
                    {activeStockDetail.marketCap}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">动态 PE(TTM)</span>
                  <span className="text-lg font-bold font-mono text-[#0131CD]">
                    {activeStockDetail.peTtm.toFixed(1)}x
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">市净率 PB</span>
                  <span className="text-lg font-bold font-mono text-[#0131CD]">
                    {activeStockDetail.pb.toFixed(2)}
                  </span>
                </div>

                {/* 第二排免费抓取量化指标 */}
                {activeStockDetail.circulatingCap && (
                  <div>
                    <span className="text-slate-400 block text-[11px]">流通市值</span>
                    <span className="text-sm font-bold font-mono text-slate-800">
                      {activeStockDetail.circulatingCap}
                    </span>
                  </div>
                )}
                {activeStockDetail.turnoverRate ? (
                  <div>
                    <span className="text-slate-400 block text-[11px]">今日换手率</span>
                    <span className="text-sm font-bold font-mono text-slate-800">
                      {activeStockDetail.turnoverRate}%
                    </span>
                  </div>
                ) : null}
                {activeStockDetail.turnover && (
                  <div>
                    <span className="text-slate-400 block text-[11px]">今日成交额</span>
                    <span className="text-sm font-bold font-mono text-slate-800">
                      {activeStockDetail.turnover}
                    </span>
                  </div>
                )}
                {activeStockDetail.amplitude ? (
                  <div>
                    <span className="text-slate-400 block text-[11px]">今日振幅</span>
                    <span className="text-sm font-bold font-mono text-slate-800">
                      {activeStockDetail.amplitude}%
                    </span>
                  </div>
                ) : null}
              </div>

              {/* 归属标的组合与对标项目栏 */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] text-slate-400">归属组合:</span>
                <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]/60 flex items-center gap-1">
                  <Tag size={11} />
                  <span>{portfolios.find((p) => p.id === activeStockDetail.portfolioId)?.name || '默认自选池'}</span>
                </span>
                {activeStockDetail.targetPrice ? (
                  <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25/60">
                    目标价: {activeStockDetail.currency}{activeStockDetail.targetPrice}
                  </span>
                ) : null}
              </div>

              {/* 投资逻辑与商业护城河 */}
              <div>
                <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5 mb-2">
                  <Sparkles size={14} className="text-[#080F35]" />
                  <span>核心商业逻辑与投资假设 (Investment Thesis)</span>
                </h4>
                <div className="p-3.5 rounded-xl bg-[#E8EFFF]/60 border border-[#C9C5FF] text-slate-700 leading-relaxed">
                  {activeStockDetail.thesis}
                </div>
              </div>

              {/* 催化剂与风险双栏 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-[#E8EFFF] border border-[#080F35]/25">
                  <h5 className="font-bold text-[#080F35] text-xs flex items-center gap-1 mb-2">
                    <Zap size={13} className="text-[#080F35]" />
                    <span>核心催化剂 (Catalysts)</span>
                  </h5>
                  <ul className="space-y-1.5 text-slate-700">
                    {activeStockDetail.catalysts.map((cat, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-[#080F35] font-bold shrink-0">✓</span>
                        <span>{cat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl bg-[#E8EFFF]/50 border border-[#080F35]">
                  <h5 className="font-bold text-[#080F35] text-xs flex items-center gap-1 mb-2">
                    <ShieldAlert size={13} className="text-[#080F35]" />
                    <span>潜在风险 (Risks)</span>
                  </h5>
                  <ul className="space-y-1.5 text-slate-700">
                    {activeStockDetail.risks.map((risk, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-[#080F35] font-bold shrink-0">!</span>
                        <span>{risk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* 模态框底部 */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => handleToggleStar(activeStockDetail)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
              >
                <Star
                  size={14}
                  className={activeStockDetail.isStarred ? 'fill-[#0131CD] text-[#080F35]' : ''}
                />
                <span>{activeStockDetail.isStarred ? '已加入自选' : '加入自选'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingStock(JSON.parse(JSON.stringify(activeStockDetail)));
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 hover:border-[#0131CD] text-slate-700 hover:text-[#0131CD] transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  title="完善该标的的投资逻辑、催化剂、风险点与归属标的组合"
                >
                  <Edit3 size={13} />
                  <span>添加/编辑信息</span>
                </button>

                {onDeleteStock && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`确定将 ${activeStockDetail.name} 从自选标的池中移出吗？`)) {
                        onDeleteStock(activeStockDetail.id);
                        setActiveStockDetail(null);
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#080F35] hover:bg-[#E8EFFF] border border-[#080F35] hover:border-[#080F35] transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>移出标的池</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.open(getExternalFinanceUrl(activeStockDetail), '_blank')}
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#0131CD] text-white hover:bg-[#0131CD] transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  <ExternalLink size={13} />
                  <span>在金融终端打开</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. 新增股票标的弹窗 (支持真实 A 股/港美股智能搜索一键回填与自定义录入) */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-2xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full p-6 space-y-4 animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 弹窗头部与模式切换 */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center font-bold">
                  <TrendingUp size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 leading-tight">
                    新增股票研究与对标标的
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    实时接入真实 A 股/港美股盘中数据，为商业矩阵注入量化估值锚点
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsNewModalOpen(false);
                  setSelectedQuote(null);
                  setSearchResults([]);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {/* 双模式切换胶囊 */}
            <div className="flex items-center p-1 rounded-xl bg-slate-100 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setNewMode('SEARCH')}
                className={`flex-1 py-1.5 rounded-lg text-center transition-all cursor-pointer ${
                  newMode === 'SEARCH'
                    ? 'bg-white text-[#0131CD] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                🔍 智能检索真实标的 (推荐)
              </button>
              <button
                type="button"
                onClick={() => setNewMode('CUSTOM')}
                className={`flex-1 py-1.5 rounded-lg text-center transition-all cursor-pointer ${
                  newMode === 'CUSTOM'
                    ? 'bg-white text-[#0131CD] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                ⚙️ 高级手动录入
              </button>
            </div>

            {/* 模式一：真实股票检索 */}
            {newMode === 'SEARCH' ? (
              <div className="space-y-4 text-xs">
                {/* 搜索输入与触发 */}
                <div>
                  <label className="block text-slate-700 font-semibold mb-1.5">
                    搜索 A 股 / 港美股股票代码或公司简称
                  </label>
                  <div className="relative flex items-center">
                    <Search size={15} className="absolute left-3 text-slate-400" />
                    <input
                      type="text"
                      value={realSearchInput}
                      onChange={(e) => handleTriggerSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          void handleTriggerSearch(realSearchInput);
                        }
                      }}
                      placeholder="输入代码或名称 (如: 600519、宁德时代、比亚迪、中芯国际、00700)..."
                      className="w-full pl-9 pr-20 py-2.5 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none text-xs text-slate-800 bg-slate-50 focus:bg-white transition-all"
                    />
                    <button
                      type="button"
                      disabled={isSearchingReal}
                      onClick={() => handleTriggerSearch(realSearchInput)}
                      className="absolute right-1.5 px-3 py-1.5 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white font-semibold text-xs flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {isSearchingReal ? <Loader2 size={12} className="animate-spin" /> : null}
                      <span>{isSearchingReal ? '搜索中' : '检索'}</span>
                    </button>
                  </div>

                  {/* 快捷推荐热词 */}
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    <span className="text-[11px] text-slate-400">热门 A 股:</span>
                    {['600519 贵州茅台', '300750 宁德时代', '002594 比亚迪', '688981 中芯国际', '300059 东方财富'].map((hot) => {
                      const [code] = hot.split(' ');
                      return (
                        <button
                          key={hot}
                          type="button"
                          onClick={() => {
                            setRealSearchInput(code);
                            void handleTriggerSearch(code);
                          }}
                          className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-[#E8EFFF] hover:text-[#0131CD] text-slate-600 text-[11px] transition-colors"
                        >
                          {hot}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 候选搜索建议列表 */}
                {searchResults.length > 0 && !selectedQuote && (
                  <div className="p-2 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1 max-h-48 overflow-y-auto">
                    <div className="text-[11px] text-slate-400 px-2 py-1 font-medium">
                      匹配到以下真实标的（点击选中查看盘中行情）:
                    </div>
                    {searchResults.map((item) => (
                      <div
                        key={`${item.market}-${item.code}`}
                        onClick={() => handleSelectSearchResult(item)}
                        className="px-3 py-2 rounded-lg bg-white hover:bg-[#E8EFFF] hover:border-[#C9C5FF] border border-slate-100 flex items-center justify-between cursor-pointer transition-colors group"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800 group-hover:text-[#0131CD]">
                            {item.name}
                          </span>
                          <span className="font-mono text-slate-400 text-[11px]">
                            {item.ticker}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                            {item.marketLabel}
                          </span>
                          {item.securityType && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#E8EFFF] text-[#0131CD] font-mono">
                              {item.securityType}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* 加载行情中提示 */}
                {isLoadingQuote && (
                  <div className="p-6 rounded-xl border border-dashed border-[#C9C5FF] bg-[#E8EFFF]/50 flex items-center justify-center gap-2 text-[#0131CD]">
                    <Loader2 size={16} className="animate-spin" />
                    <span className="font-medium">正在拉取真实盘中最新报价与核心财务指标...</span>
                  </div>
                )}

                {/* 真实行情选中预览仪表盘 */}
                {selectedQuote && !isLoadingQuote && (
                  <div className="p-4 rounded-xl border border-[#C9C5FF] bg-gradient-to-br from-slate-900 to-slate-800 text-white space-y-3 shadow-md">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#0131CD]/20 border border-[#0131CD]/30 text-[#E8EFFF] font-semibold text-[10.5px]">
                          {selectedQuote.marketLabel}
                        </span>
                        <span className="text-base font-bold text-white">
                          {selectedQuote.name}
                        </span>
                        <span className="text-slate-400 font-mono text-xs">
                          {selectedQuote.ticker}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedQuote(null)}
                        className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
                      >
                        重新选择
                      </button>
                    </div>

                    {/* 现价与涨跌幅 */}
                    <div className="flex items-baseline justify-between pt-1">
                      <div className="flex items-baseline gap-1.5 font-mono">
                        <span className="text-slate-400 text-sm font-sans">{selectedQuote.currency}</span>
                        <span className="text-3xl font-black text-white">{selectedQuote.price.toFixed(2)}</span>
                        <span className="text-xs text-slate-400 ml-1">
                          {selectedQuote.changeAmount >= 0 ? '+' : ''}{selectedQuote.changeAmount.toFixed(2)}
                        </span>
                      </div>

                      <div
                        className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold flex items-center gap-1 ${
                          selectedQuote.changePercent >= 0
                            ? 'bg-[#080F35]/20 text-[#E8EFFF] border border-[#080F35]/30'
                            : 'bg-[#E8EFFF] text-[#E8EFFF] border border-[#080F35]/25/30'
                        }`}
                      >
                        {selectedQuote.changePercent >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                        <span>{selectedQuote.changePercent >= 0 ? '+' : ''}{selectedQuote.changePercent.toFixed(2)}%</span>
                      </div>
                    </div>

                    {/* 指标三宫格 */}
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-slate-300 text-[11px]">
                      <div>
                        <span className="text-slate-400 block text-[10px]">总市值</span>
                        <span className="font-bold text-white font-mono">{selectedQuote.marketCap}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">动态 PE(TTM)</span>
                        <span className="font-bold text-white font-mono">{selectedQuote.peTtm.toFixed(1)}x</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">市净率 PB</span>
                        <span className="font-bold text-white font-mono">{selectedQuote.pb.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* 选定标的后的附加配置 (关联商业项目与投资逻辑) */}
                {selectedQuote && !isLoadingQuote && (
                  <div className="space-y-3 pt-1">
                    <div>
                      <label className="block text-slate-600 font-medium mb-1">
                        关联对标商业项目 (可选)
                      </label>
                      <select
                        value={selectedProjectId}
                        onChange={(e) => setSelectedProjectId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-[#0131CD] outline-none bg-white text-xs"
                      >
                        <option value="">-- 不关联项目 (独立作为宏观/行业标的) --</option>
                        {projects.map((proj) => (
                          <option key={proj.id} value={proj.id}>
                            {proj.name}{proj.targetMarket ? ` (${proj.targetMarket})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-600 font-medium mb-1">
                        核心投资逻辑 / 商业对标意义 (可微调)
                      </label>
                      <textarea
                        rows={2}
                        value={customThesisInput}
                        onChange={(e) => setCustomThesisInput(e.target.value)}
                        placeholder={`分析 ${selectedQuote.name} 的核心护城河，及其对商业项目的对标借鉴价值...`}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-[#0131CD] outline-none text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* 模式二：原有高级手动录入 */
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">股票代码 (如 NVDA.US / 600519.SH)</label>
                    <input
                      type="text"
                      value={newStockForm.ticker}
                      onChange={(e) => setNewStockForm({ ...newStockForm, ticker: e.target.value })}
                      placeholder="如: NVDA.US"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:border-[#0131CD] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">标的名称 (中文简称)</label>
                    <input
                      type="text"
                      value={newStockForm.name}
                      onChange={(e) => setNewStockForm({ ...newStockForm, name: e.target.value })}
                      placeholder="如: 英伟达 (NVIDIA)"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:border-[#0131CD] outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">所属市场</label>
                    <select
                      value={newStockForm.market}
                      onChange={(e) => {
                        const m = e.target.value as StockMarket;
                        const labels: Record<StockMarket, string> = {
                          US: '美股科技',
                          A_SHARE: 'A股核心资产',
                          HK: '港股互联网',
                          ETF: '行业指数ETF',
                        };
                        setNewStockForm({ ...newStockForm, market: m, marketLabel: labels[m] });
                      }}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:border-[#0131CD] outline-none bg-white"
                    >
                      <option value="US">美股科技</option>
                      <option value="A_SHARE">A股核心资产</option>
                      <option value="HK">港股互联网</option>
                      <option value="ETF">行业指数ETF</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">行业赛道 / 板块</label>
                    <input
                      type="text"
                      value={newStockForm.sector}
                      onChange={(e) => setNewStockForm({ ...newStockForm, sector: e.target.value })}
                      placeholder="如: AI算力 / 智能硬件"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:border-[#0131CD] outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">当前股价</label>
                    <input
                      type="number"
                      value={newStockForm.price}
                      onChange={(e) => setNewStockForm({ ...newStockForm, price: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:border-[#0131CD] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">总市值</label>
                    <input
                      type="text"
                      value={newStockForm.marketCap}
                      onChange={(e) => setNewStockForm({ ...newStockForm, marketCap: e.target.value })}
                      placeholder="如 $1,000亿"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:border-[#0131CD] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">市盈率 PE</label>
                    <input
                      type="number"
                      value={newStockForm.peTtm}
                      onChange={(e) => setNewStockForm({ ...newStockForm, peTtm: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 focus:border-[#0131CD] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 font-medium mb-1">核心投资逻辑 / 商业对标点</label>
                  <textarea
                    rows={3}
                    value={newStockForm.thesis}
                    onChange={(e) => setNewStockForm({ ...newStockForm, thesis: e.target.value })}
                    placeholder="分析该标的对商业项目的对标借鉴价值、商业模式护城河..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-[#0131CD] outline-none text-xs"
                  />
                </div>
              </div>
            )}

            {/* 弹窗底部操作按钮 */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setIsNewModalOpen(false);
                  setSelectedQuote(null);
                  setSearchResults([]);
                }}
                className="px-4 py-1.5 rounded-xl text-xs text-slate-600 hover:bg-slate-100 transition-colors"
              >
                取消
              </button>

              {newMode === 'SEARCH' ? (
                <button
                  type="button"
                  disabled={!selectedQuote}
                  onClick={handleConfirmAddRealStock}
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#0131CD] text-white hover:bg-[#0131CD] shadow-xs disabled:opacity-50 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>加入自选标的池</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!newStockForm.ticker || !newStockForm.name) {
                      alert('请填写代码和名称');
                      return;
                    }
                    if (onAddStock) {
                      const newItem: StockResearchItem = {
                        id: `stock-${Date.now()}`,
                        ticker: newStockForm.ticker,
                        name: newStockForm.name,
                        market: newStockForm.market || 'US',
                        marketLabel: newStockForm.marketLabel || '美股科技',
                        sector: newStockForm.sector || '科技',
                        price: newStockForm.price || 100,
                        currency: newStockForm.market === 'US' || newStockForm.market === 'ETF' ? '$' : newStockForm.market === 'HK' ? 'HK$' : '¥',
                        changePercent: newStockForm.changePercent || 0,
                        changeAmount: newStockForm.changeAmount || 0,
                        marketCap: newStockForm.marketCap || '$1,000亿',
                        peTtm: newStockForm.peTtm || 20,
                        pb: 3.0,
                        ps: 5.0,
                        revenueGrowth: newStockForm.revenueGrowth || '+15%',
                        grossMargin: newStockForm.grossMargin || '50%',
                        netMargin: '20%',
                        roe: '18%',
                        thesis: newStockForm.thesis || '自建研究标的',
                        catalysts: ['行业需求扩张', '新产品放量'],
                        risks: ['宏观周期下行'],
                        isStarred: true,
                        rating: 'BUY',
                        updatedAt: new Date().toISOString().split('T')[0],
                        quarterlyTrend: [10, 15, 20, 25, 30],
                      };
                      onAddStock(newItem);
                    }
                    setIsNewModalOpen(false);
                  }}
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#0131CD] text-white hover:bg-[#0131CD] shadow-xs"
                >
                  保存标的
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* 5. 新建标的组合弹窗 */}
      {isNewPortfolioModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-2xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <FolderPlus size={18} className="text-[#0131CD]" />
                <span>新建标的投资组合</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsNewPortfolioModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  组合名称 <span className="text-[#080F35]">*</span>
                </label>
                <input
                  type="text"
                  value={newPortfolioName}
                  onChange={(e) => setNewPortfolioName(e.target.value)}
                  placeholder="如: 新能源产业链、自主可控芯片、出海龙头..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none text-xs"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  组合定位与对标主题 (可选)
                </label>
                <textarea
                  rows={2}
                  value={newPortfolioDesc}
                  onChange={(e) => setNewPortfolioDesc(e.target.value)}
                  placeholder="简述该组合的核心投研逻辑、商业模式对标点或宏观赛道..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsNewPortfolioModalOpen(false)}
                className="px-4 py-1.5 rounded-xl text-xs text-slate-600 hover:bg-slate-100 transition-colors"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newPortfolioName.trim()) {
                    alert('请输入标的组合名称');
                    return;
                  }
                  const newPort: StockPortfolio = {
                    id: `port-${Date.now()}`,
                    name: newPortfolioName.trim(),
                    description: newPortfolioDesc.trim() || undefined,
                    createdAt: new Date().toISOString().split('T')[0],
                  };
                  setPortfolios((prev) => [...prev, newPort]);
                  setActivePortfolioId(newPort.id);
                  setIsNewPortfolioModalOpen(false);
                  setSyncFeedback(`成功创建标的组合: ${newPort.name}`);
                  setTimeout(() => setSyncFeedback(null), 3000);
                }}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#0131CD] text-white hover:bg-[#0131CD] shadow-xs cursor-pointer"
              >
                创建组合
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. 编辑/添加标的信息弹窗 (支持自定义投资逻辑、催化剂、风险点、组合归属与投研笔记) */}
      {editingStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-2xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full p-6 space-y-4 animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 弹窗头部 */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center font-bold">
                  <Edit3 size={16} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 leading-tight">
                    完善标的投研信息 · {editingStock.name}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                    {editingStock.ticker} · 现价 {editingStock.currency}{editingStock.price.toFixed(2)} · 市值 {editingStock.marketCap}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingStock(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {/* 表单内容 */}
            <div className="space-y-3.5 text-xs">
              {/* 组合归属与评级 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">归属标的组合</label>
                  <select
                    value={editingStock.portfolioId || 'default'}
                    onChange={(e) => setEditingStock({ ...editingStock, portfolioId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none bg-white text-xs"
                  >
                    {portfolios.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">投资评级</label>
                  <select
                    value={editingStock.rating}
                    onChange={(e) => setEditingStock({ ...editingStock, rating: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none bg-white text-xs font-semibold"
                  >
                    <option value="BUY">BUY · 买入 (强烈推荐对标)</option>
                    <option value="OVERWEIGHT">OVERWEIGHT · 增持 (重点跟踪)</option>
                    <option value="HOLD">HOLD · 中性 (持续观察)</option>
                    <option value="WATCH">WATCH · 观望 (防范风险)</option>
                  </select>
                </div>
              </div>

              {/* 关联商业项目与目标价 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">对标商业项目 (联动对标)</label>
                  <select
                    value={editingStock.linkedProjectId || ''}
                    onChange={(e) => setEditingStock({ ...editingStock, linkedProjectId: e.target.value || undefined })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none bg-white text-xs"
                  >
                    <option value="">-- 不关联商业项目 --</option>
                    {projects.map((proj) => (
                      <option key={proj.id} value={proj.id}>
                        {proj.name}{proj.targetMarket ? ` (${proj.targetMarket})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">个人目标价 ({editingStock.currency})</label>
                  <input
                    type="number"
                    value={editingStock.targetPrice || ''}
                    onChange={(e) => setEditingStock({ ...editingStock, targetPrice: parseFloat(e.target.value) || undefined })}
                    placeholder="如: 180.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none text-xs font-mono"
                  />
                </div>
              </div>

              {/* 核心商业护城河与投资逻辑 */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  核心投资逻辑与商业护城河 (Thesis)
                </label>
                <textarea
                  rows={3}
                  value={editingStock.thesis}
                  onChange={(e) => setEditingStock({ ...editingStock, thesis: e.target.value })}
                  placeholder="深入剖析该标的的商业模式、护城河（网络效应/高转换壁垒/技术专利）及对标意义..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none text-xs leading-relaxed"
                />
              </div>

              {/* 业务催化剂 (Catalysts) */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  核心业务催化剂 (Catalysts)
                </label>
                <div className="flex items-center gap-1.5 flex-wrap mb-2">
                  {editingStock.catalysts.map((cat, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25/60 text-xs flex items-center gap-1.5"
                    >
                      <span>{cat}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = editingStock.catalysts.filter((_, i) => i !== idx);
                          setEditingStock({ ...editingStock, catalysts: updated });
                        }}
                        className="hover:text-[#080F35] cursor-pointer font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCatalystInput}
                    onChange={(e) => setNewCatalystInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newCatalystInput.trim()) {
                        setEditingStock({
                          ...editingStock,
                          catalysts: [...editingStock.catalysts, newCatalystInput.trim()],
                        });
                        setNewCatalystInput('');
                      }
                    }}
                    placeholder="输入新增催化事件 (如: 产能放量/新客户导入)，按回车添加..."
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newCatalystInput.trim()) {
                        setEditingStock({
                          ...editingStock,
                          catalysts: [...editingStock.catalysts, newCatalystInput.trim()],
                        });
                        setNewCatalystInput('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#B9FC01] hover:bg-[#B9FC01] text-[#080F35] font-medium text-xs cursor-pointer"
                  >
                    添加
                  </button>
                </div>
              </div>

              {/* 潜在风险 (Risks) */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  潜在业务风险 (Risks)
                </label>
                <div className="flex items-center gap-1.5 flex-wrap mb-2">
                  {editingStock.risks.map((risk, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-[#E8EFFF] text-[#080F35] border border-[#080F35]/60 text-xs flex items-center gap-1.5"
                    >
                      <span>{risk}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = editingStock.risks.filter((_, i) => i !== idx);
                          setEditingStock({ ...editingStock, risks: updated });
                        }}
                        className="hover:text-[#080F35] cursor-pointer font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newRiskInput}
                    onChange={(e) => setNewRiskInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newRiskInput.trim()) {
                        setEditingStock({
                          ...editingStock,
                          risks: [...editingStock.risks, newRiskInput.trim()],
                        });
                        setNewRiskInput('');
                      }
                    }}
                    placeholder="输入潜在风险项 (如: 价格战/政策调整)，按回车添加..."
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newRiskInput.trim()) {
                        setEditingStock({
                          ...editingStock,
                          risks: [...editingStock.risks, newRiskInput.trim()],
                        });
                        setNewRiskInput('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white font-medium text-xs cursor-pointer"
                  >
                    添加
                  </button>
                </div>
              </div>

              {/* 专属投研心得笔记 */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  个人深度研判心得与跟踪备忘
                </label>
                <textarea
                  rows={2}
                  value={editingStock.notes || ''}
                  onChange={(e) => setEditingStock({ ...editingStock, notes: e.target.value })}
                  placeholder="记录该股票最新的调研纪要、实盘心得或阶段性对标观察..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-[#0131CD] outline-none text-xs"
                />
              </div>
            </div>

            {/* 弹窗底部操作 */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingStock(null)}
                className="px-4 py-1.5 rounded-xl text-xs text-slate-600 hover:bg-slate-100 transition-colors"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const exists = stocks.some((s) => s.id === editingStock.id || s.ticker === editingStock.ticker);
                  if (exists) {
                    if (onUpdateStock) {
                      onUpdateStock(editingStock);
                    }
                  } else {
                    if (onAddStock) {
                      onAddStock({ ...editingStock, isStarred: true });
                    }
                  }
                  if (activeStockDetail?.id === editingStock.id) {
                    setActiveStockDetail(editingStock);
                  }
                  setSyncFeedback(`已成功保存并同步 ${editingStock.name} 的标的信息`);
                  setTimeout(() => setSyncFeedback(null), 3000);
                  setEditingStock(null);
                }}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#0131CD] text-white hover:bg-[#0131CD] shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Save size={13} />
                <span>保存并更新标的信息</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
