import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  SlidersHorizontal,
  PieChart,
  Layers,
  Sparkles,
  RefreshCw,
  FolderOpen,
  FolderPlus,
  ChevronRight,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  Copy,
  Check,
  RotateCcw,
  Info,
  Calendar,
  Percent,
  Calculator,
  ChevronDown,
  Settings2,
  X,
  Target,
  Activity,
  Zap,
} from 'lucide-react';
import {
  StockResearchItem,
  StockPortfolio,
  BusinessProject,
} from './businessMvpTypes';
import {
  WeightMode,
  ScenarioId,
  SimulationParams,
  PRESET_SCENARIOS,
  runPortfolioSimulation,
  StockSimulationResult,
  PortfolioSimulationAggregate,
} from './financialSimulatorUtils';

interface FinancialSimulatorViewProps {
  stocks: StockResearchItem[];
  portfolios: StockPortfolio[];
  activePortfolioId: string;
  onSelectPortfolio: (id: string) => void;
  onOpenCreatePortfolioModal: () => void;
  onSelectStockDetail?: (stock: StockResearchItem) => void;
}

export const FinancialSimulatorView: React.FC<FinancialSimulatorViewProps> = ({
  stocks = [],
  portfolios = [],
  activePortfolioId = 'ALL',
  onSelectPortfolio,
  onOpenCreatePortfolioModal,
  onSelectStockDetail,
}) => {
  // 当前选中的情景方案
  const [selectedScenarioId, setSelectedScenarioId] = useState<ScenarioId>('BASELINE');
  
  // 权重分配模式：等权重 | 市值加权 | 自定义权重
  const [weightMode, setWeightMode] = useState<WeightMode>('EQUAL');

  // 自定义标的权重字典
  const [customWeights, setCustomWeights] = useState<Record<string, number>>({});

  // 模拟参数状态
  const [simulationParams, setSimulationParams] = useState<SimulationParams>(() => {
    return { ...PRESET_SCENARIOS[0].params };
  });

  // 单只标的的专属参数微调字典
  const [singleOverrides, setSingleOverrides] = useState<Record<string, Partial<SimulationParams>>>({});

  // 当前正在微调单标的弹窗/抽屉
  const [editingStockOverride, setEditingStockOverride] = useState<StockResearchItem | null>(null);

  // 复制结果反馈
  const [copySuccess, setCopySuccess] = useState(false);

  // 过滤出当前标的组合包含的股票列表
  const portfolioStocks = useMemo(() => {
    if (activePortfolioId === 'ALL') {
      return stocks;
    }
    return stocks.filter((s) => (s.portfolioId || 'default') === activePortfolioId);
  }, [stocks, activePortfolioId]);

  // 当前激活的组合对象
  const currentPortfolio = useMemo(() => {
    if (activePortfolioId === 'ALL') return null;
    return portfolios.find((p) => p.id === activePortfolioId) || null;
  }, [portfolios, activePortfolioId]);

  // 切换预设情景方案
  const handleSelectScenario = (scenarioId: ScenarioId) => {
    setSelectedScenarioId(scenarioId);
    const preset = PRESET_SCENARIOS.find((s) => s.id === scenarioId);
    if (preset) {
      setSimulationParams({ ...preset.params });
    }
  };

  // 修改某个模拟参数，同时将情景切换为自定义
  const updateParam = <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => {
    setSimulationParams((prev) => ({
      ...prev,
      [key]: value,
    }));
    if (selectedScenarioId !== 'CUSTOM') {
      setSelectedScenarioId('CUSTOM');
    }
  };

  // 重置回基准状态
  const handleResetToBaseline = () => {
    setSelectedScenarioId('BASELINE');
    setSimulationParams({ ...PRESET_SCENARIOS[0].params });
    setSingleOverrides({});
    setWeightMode('EQUAL');
    setCustomWeights({});
  };

  // 执行核心模拟计算
  const simulationResult: PortfolioSimulationAggregate = useMemo(() => {
    return runPortfolioSimulation(
      currentPortfolio,
      portfolioStocks,
      weightMode,
      selectedScenarioId,
      simulationParams,
      customWeights,
      singleOverrides
    );
  }, [
    currentPortfolio,
    portfolioStocks,
    weightMode,
    selectedScenarioId,
    simulationParams,
    customWeights,
    singleOverrides,
  ]);

  // 复制模拟测算总结
  const handleCopyReport = () => {
    const text = `【财报与成长指标计算模拟报告】
标的组合：${simulationResult.portfolioName} (包含 ${simulationResult.stockCount} 只标的)
模拟情景：${selectedScenarioId === 'CUSTOM' ? '自定义方案' : PRESET_SCENARIOS.find((s) => s.id === selectedScenarioId)?.name}
权重模式：${weightMode === 'EQUAL' ? '等权加权' : weightMode === 'MARKET_CAP' ? '按市值加权' : '自定义调权'}

【核心指标测算】
· 组合加权 ROE：基准 ${simulationResult.weightedBaseRoe}% -> 模拟 ${simulationResult.weightedSimRoe}% (${simulationResult.deltaRoe >= 0 ? '+' : ''}${simulationResult.deltaRoe}%)
· 组合营收增速：基准 ${simulationResult.weightedBaseRevGrowth}% -> 模拟 ${simulationResult.weightedSimRevGrowth}% (${simulationResult.deltaRevGrowth >= 0 ? '+' : ''}${simulationResult.deltaRevGrowth}%)
· 组合净利率：基准 ${simulationResult.weightedBaseNetMargin}% -> 模拟 ${simulationResult.weightedSimNetMargin}% (${simulationResult.deltaNetMargin >= 0 ? '+' : ''}${simulationResult.deltaNetMargin}%)
· 组合动态 PEG：${simulationResult.weightedPeg} (预期远期 PE: ${simulationResult.weightedSimForwardPe}x)
· 杜邦动能拆解：净利率贡献 ${simulationResult.dupontContribution.marginImpact}% | 周转率贡献 ${simulationResult.dupontContribution.turnoverImpact}% | 杠杆贡献 ${simulationResult.dupontContribution.leverageImpact}%

【投研研判结论】
综合健康度评分：${simulationResult.healthScore} / 100
${simulationResult.investmentThesisSummary}`;

    navigator.clipboard.writeText(text);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2500);
  };

  return (
    <div className="space-y-4">
      {/* 1. 顶部控制栏：组合切换与模拟器标题 */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 transition-all">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold tracking-wider text-[#0131CD] uppercase">
                PORTFOLIO FINANCIAL &amp; GROWTH SIMULATOR
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]/60">
                <Calculator size={10} />
                <span>杜邦拆解与成长性模拟引擎</span>
              </span>
            </div>

            <div className="flex items-baseline gap-3 mt-1.5 flex-wrap">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                财报与成长指标计算模拟器
              </h2>
              <p className="text-xs text-slate-500 font-normal">
                基于创建的标的组合，动态调节杜邦三因子、盈利增速与预测周期，测算加权 ROE 及远期估值变动
              </p>
            </div>
          </div>

          {/* 右侧快捷工具栏 */}
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleResetToBaseline}
              className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 transition-all flex items-center gap-1.5 cursor-pointer"
              title="一键恢复所有指标至基准财报原始数据"
            >
              <RotateCcw size={13} />
              <span>重置为基准</span>
            </button>

            <button
              type="button"
              onClick={handleCopyReport}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#0131CD] hover:bg-[#0131CD] text-white shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {copySuccess ? <Check size={13} /> : <Copy size={13} />}
              <span>{copySuccess ? '测算报告已复制' : '复制测算报告'}</span>
            </button>
          </div>
        </div>

        {/* 标的组合选择药丸栏（联动用户创建的标的组合） */}
        <div className="pt-3 mt-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 no-scrollbar">
            <span className="text-xs font-semibold text-slate-500 mr-1 shrink-0 flex items-center gap-1">
              <FolderOpen size={13} className="text-[#0131CD]" />
              <span>模拟测算标的组合:</span>
            </span>

            {/* 全部组合 */}
            <button
              type="button"
              onClick={() => onSelectPortfolio('ALL')}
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
                  onClick={() => onSelectPortfolio(port.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#0131CD] text-white font-bold shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                  }`}
                  title={port.description}
                >
                  <span>{port.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-200/70 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            {/* 新建标的组合按钮 */}
            <button
              type="button"
              onClick={onOpenCreatePortfolioModal}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#0131CD] hover:text-[#0131CD] bg-[#E8EFFF]/80 hover:bg-[#E8EFFF]/80 border border-[#C9C5FF]/60 transition-all shrink-0 cursor-pointer flex items-center gap-1"
            >
              <FolderPlus size={12} />
              <span>新建组合</span>
            </button>
          </div>

          {/* 权重分配模式切换 */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
            <span className="text-[11px] text-slate-400 px-2 font-medium">权重模式:</span>
            <button
              type="button"
              onClick={() => setWeightMode('EQUAL')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                weightMode === 'EQUAL'
                  ? 'bg-white text-slate-900 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              等权平均
            </button>
            <button
              type="button"
              onClick={() => setWeightMode('MARKET_CAP')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                weightMode === 'MARKET_CAP'
                  ? 'bg-white text-slate-900 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              市值加权
            </button>
            <button
              type="button"
              onClick={() => setWeightMode('CUSTOM')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                weightMode === 'CUSTOM'
                  ? 'bg-white text-slate-900 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              自定义调权
            </button>
          </div>
        </div>
      </div>

      {/* 2. 模拟情景选择条（4套经典预设 + 自定义） */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {PRESET_SCENARIOS.map((preset) => {
          const isSelected = selectedScenarioId === preset.id;
          return (
            <div
              key={preset.id}
              onClick={() => handleSelectScenario(preset.id)}
              className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative flex flex-col justify-between ${
                isSelected
                  ? 'bg-[#E8EFFF]/60 border-[#0131CD] shadow-sm ring-2 ring-[#0131CD]/20'
                  : 'bg-white border-slate-200/90 hover:border-slate-300 hover:shadow-2xs'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900">{preset.name}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                      isSelected
                        ? 'bg-[#0131CD] text-white'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {preset.tag}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                  {preset.description}
                </p>
              </div>

              <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-600">
                <span>
                  营收:{' '}
                  <strong className={preset.params.revenueGrowthDelta >= 0 ? 'text-[#080F35]' : 'text-[#080F35]'}>
                    {preset.params.revenueGrowthDelta >= 0 ? `+${preset.params.revenueGrowthDelta}%` : `${preset.params.revenueGrowthDelta}%`}
                  </strong>
                </span>
                <span>
                  净利率:{' '}
                  <strong className={preset.params.netMarginDelta >= 0 ? 'text-[#080F35]' : 'text-[#080F35]'}>
                    {preset.params.netMarginDelta >= 0 ? `+${preset.params.netMarginDelta}%` : `${preset.params.netMarginDelta}%`}
                  </strong>
                </span>
                <span>周转: <strong>{preset.params.turnoverMultiplier}x</strong></span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. 组合模拟综合指标仪表盘 (KPI Dashboard) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 指标卡 1：加权 ROE */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Zap size={14} className="text-[#080F35]" />
              <span>组合加权 ROE</span>
            </span>
            <span
              className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded ${
                simulationResult.deltaRoe >= 0
                  ? 'bg-[#E8EFFF] text-[#080F35] border border-[#080F35]'
                  : 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25'
              }`}
            >
              {simulationResult.deltaRoe >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
              <span>{simulationResult.deltaRoe >= 0 ? `+${simulationResult.deltaRoe}%` : `${simulationResult.deltaRoe}%`}</span>
            </span>
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight font-mono">
                {simulationResult.weightedSimRoe}%
              </span>
              <span className="text-xs text-slate-400 font-medium">
                (基准: {simulationResult.weightedBaseRoe}%)
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>杜邦分析综合回报</span>
            <span className="font-semibold text-slate-700">
              {simulationResult.weightedSimRoe > 20 ? '卓越回报' : simulationResult.weightedSimRoe > 12 ? '稳健回报' : '回报承压'}
            </span>
          </div>
        </div>

        {/* 指标卡 2：加权营收增速 */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <TrendingUp size={14} className="text-[#0131CD]" />
              <span>预期加权营收增速</span>
            </span>
            <span
              className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded ${
                simulationResult.deltaRevGrowth >= 0
                  ? 'bg-[#E8EFFF] text-[#080F35] border border-[#080F35]'
                  : 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25'
              }`}
            >
              {simulationResult.deltaRevGrowth >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
              <span>{simulationResult.deltaRevGrowth >= 0 ? `+${simulationResult.deltaRevGrowth}%` : `${simulationResult.deltaRevGrowth}%`}</span>
            </span>
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight font-mono">
                {simulationResult.weightedSimRevGrowth}%
              </span>
              <span className="text-xs text-slate-400 font-medium">
                (基准: {simulationResult.weightedBaseRevGrowth}%)
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>顶线收入扩张能力</span>
            <span className="font-semibold text-slate-700">
              {simulationResult.weightedSimRevGrowth > 20 ? '高成长赛道' : '成熟稳定期'}
            </span>
          </div>
        </div>

        {/* 指标卡 3：加权净利润率 */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Activity size={14} className="text-[#0131CD]" />
              <span>预期加权净利率</span>
            </span>
            <span
              className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded ${
                simulationResult.deltaNetMargin >= 0
                  ? 'bg-[#E8EFFF] text-[#080F35] border border-[#080F35]'
                  : 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25'
              }`}
            >
              {simulationResult.deltaNetMargin >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
              <span>{simulationResult.deltaNetMargin >= 0 ? `+${simulationResult.deltaNetMargin}%` : `${simulationResult.deltaNetMargin}%`}</span>
            </span>
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight font-mono">
                {simulationResult.weightedSimNetMargin}%
              </span>
              <span className="text-xs text-slate-400 font-medium">
                (基准: {simulationResult.weightedBaseNetMargin}%)
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>底线利润释放能力</span>
            <span className="font-semibold text-slate-700">
              {simulationResult.weightedSimNetMargin > 15 ? '高护城河' : '普通制造'}
            </span>
          </div>
        </div>

        {/* 指标卡 4：动态估值 PEG 与远期 PE */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
              <Target size={14} className="text-[#080F35]" />
              <span>综合动态 PEG / 远期 PE</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
              {simulationParams.forecastYears}年预测视角
            </span>
          </div>

          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight font-mono">
                {simulationResult.weightedPeg}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                (远期 PE: <strong>{simulationResult.weightedSimForwardPe}x</strong>)
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>估值与成长匹配度</span>
            <span
              className={`font-semibold ${
                simulationResult.weightedPeg <= 1.0
                  ? 'text-[#080F35]'
                  : simulationResult.weightedPeg <= 1.5
                  ? 'text-[#0131CD]'
                  : 'text-[#080F35]'
              }`}
            >
              {simulationResult.weightedPeg <= 1.0 ? '极具性价比 (PEG<1)' : simulationResult.weightedPeg <= 1.5 ? '合理估值' : '偏高估值'}
            </span>
          </div>
        </div>
      </div>

      {/* 4. 模拟控制台 + 杜邦三因子贡献度分析 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 左侧两列：实时敏感度滑块控制面板 */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={16} className="text-[#0131CD]" />
              <h3 className="text-sm font-bold text-slate-900">模拟参数调节中枢 (Sensitivity Controls)</h3>
            </div>
            <span className="text-xs text-slate-400">滑动滑块即可实时重算整池数据</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
            {/* 因子 1: 净利率变动 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1">
                  <span>净利润率变动 (Δ Net Margin)</span>
                  <span className="text-[10px] text-slate-400 font-normal">杜邦第一因子</span>
                </span>
                <span className="font-mono font-bold text-[#0131CD]">
                  {simulationParams.netMarginDelta >= 0 ? `+${simulationParams.netMarginDelta}%` : `${simulationParams.netMarginDelta}%`}
                </span>
              </div>
              <input
                type="range"
                min="-10"
                max="10"
                step="0.5"
                value={simulationParams.netMarginDelta}
                onChange={(e) => updateParam('netMarginDelta', parseFloat(e.target.value))}
                className="w-full accent-[#0131CD] cursor-pointer h-1.5 bg-slate-200 rounded-lg appearance-none"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>-10% (严重受压)</span>
                <span>0% (持平)</span>
                <span>+10% (大幅提质)</span>
              </div>
            </div>

            {/* 因子 2: 资产周转率倍率 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1">
                  <span>资产周转效率倍数 (Turnover Multiplier)</span>
                  <span className="text-[10px] text-slate-400 font-normal">杜邦第二因子</span>
                </span>
                <span className="font-mono font-bold text-[#0131CD]">
                  {simulationParams.turnoverMultiplier.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="1.5"
                step="0.05"
                value={simulationParams.turnoverMultiplier}
                onChange={(e) => updateParam('turnoverMultiplier', parseFloat(e.target.value))}
                className="w-full accent-[#0131CD] cursor-pointer h-1.5 bg-slate-200 rounded-lg appearance-none"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>0.5x (去化减半)</span>
                <span>1.0x (基准维持)</span>
                <span>1.5x (周转爆发)</span>
              </div>
            </div>

            {/* 因子 3: 营收同比增速增量 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1">
                  <span>营收复合增速变动 (Δ Rev Growth)</span>
                  <span className="text-[10px] text-slate-400 font-normal">成长驱动源</span>
                </span>
                <span className="font-mono font-bold text-[#0131CD]">
                  {simulationParams.revenueGrowthDelta >= 0 ? `+${simulationParams.revenueGrowthDelta}%` : `${simulationParams.revenueGrowthDelta}%`}
                </span>
              </div>
              <input
                type="range"
                min="-30"
                max="30"
                step="1"
                value={simulationParams.revenueGrowthDelta}
                onChange={(e) => updateParam('revenueGrowthDelta', parseFloat(e.target.value))}
                className="w-full accent-[#0131CD] cursor-pointer h-1.5 bg-slate-200 rounded-lg appearance-none"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>-30% (逆风收缩)</span>
                <span>0% (基期平稳)</span>
                <span>+30% (倍速扩张)</span>
              </div>
            </div>

            {/* 因子 4: 预测年限与经营弹性 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1">
                  <span>预测未来视角年限</span>
                  <span className="text-[10px] text-slate-400 font-normal">复合测算周期</span>
                </span>
                <span className="font-mono font-bold text-[#0131CD]">
                  {simulationParams.forecastYears} 年视角
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 5].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => updateParam('forecastYears', yr)}
                    className={`py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                      simulationParams.forecastYears === yr
                        ? 'bg-[#0131CD] text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {yr} 年
                  </button>
                ))}
              </div>
              <div className="text-[10px] text-slate-400 flex items-center justify-between">
                <span>经营弹性杠杆: 1.1x</span>
                <span>复利贴现模型联动</span>
              </div>
            </div>
          </div>
        </div>

        {/* 右侧一列：杜邦三因子贡献度拆解 + 综合健康度报告 */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-1.5">
                <PieChart size={15} className="text-[#0131CD]" />
                <h3 className="text-sm font-bold text-slate-900">杜邦变动动能拆解</h3>
              </div>
              <span className="text-xs font-mono font-bold text-slate-700">
                健康度: <strong className="text-[#0131CD]">{simulationResult.healthScore}</strong>/100
              </span>
            </div>

            {/* 三因子占比进度条 */}
            <div className="mt-4 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#0131CD] inline-block" />
                    <span>净利率盈利贡献</span>
                  </span>
                  <span className="font-mono font-bold text-slate-800">
                    {simulationResult.dupontContribution.marginImpact}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#0131CD] h-full rounded-full transition-all duration-300"
                    style={{ width: `${simulationResult.dupontContribution.marginImpact}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#B9FC01] inline-block" />
                    <span>资产周转效率贡献</span>
                  </span>
                  <span className="font-mono font-bold text-slate-800">
                    {simulationResult.dupontContribution.turnoverImpact}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#B9FC01] h-full rounded-full transition-all duration-300"
                    style={{ width: `${simulationResult.dupontContribution.turnoverImpact}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#C9C5FF] inline-block" />
                    <span>财务杠杆效应贡献</span>
                  </span>
                  <span className="font-mono font-bold text-slate-800">
                    {simulationResult.dupontContribution.leverageImpact}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#C9C5FF] h-full rounded-full transition-all duration-300"
                    style={{ width: `${simulationResult.dupontContribution.leverageImpact}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 投研综合研判摘要框 */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs space-y-1">
            <span className="font-bold text-slate-800 flex items-center gap-1">
              <Sparkles size={12} className="text-[#0131CD]" />
              <span>AI 投研综合研判结论:</span>
            </span>
            <p className="text-slate-600 leading-relaxed text-[11px]">
              {simulationResult.investmentThesisSummary}
            </p>
          </div>
        </div>
      </div>

      {/* 5. 标的组合内各股票细项模拟与微调表 */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 size={16} className="text-[#0131CD]" />
            <h3 className="text-sm font-bold text-slate-900">
              标的细项模拟测算表 ({simulationResult.items.length} 只标的)
            </h3>
            <span className="text-xs text-slate-400 hidden sm:inline">
              · 组合权重可自定义调整，支持点击单股右侧“微调”单独设定专属增长预期
            </span>
          </div>

          {weightMode === 'CUSTOM' && (
            <div className="text-xs text-[#0131CD] font-semibold bg-[#E8EFFF] px-2.5 py-1 rounded-lg border border-[#C9C5FF]/60">
              当前处于自定义调权模式，权重滑块已启用
            </div>
          )}
        </div>

        {simulationResult.items.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            当前标的组合暂无标的，请在自选标的池中将股票归入该组合，或切换为“全部标的”
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200/80">
                  <th className="py-3 px-4">股票标的 / 代码</th>
                  <th className="py-3 px-3">组合权重</th>
                  <th className="py-3 px-3">现价 / 市值</th>
                  <th className="py-3 px-3 text-center">基准 ROE → 模拟 ROE</th>
                  <th className="py-3 px-3 text-center">营收增速 → 模拟增速</th>
                  <th className="py-3 px-3 text-center">净利率 → 模拟净利</th>
                  <th className="py-3 px-3 text-center">预期远期 PE / PEG</th>
                  <th className="py-3 px-4 text-right">单标的操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {simulationResult.items.map((item) => {
                  const stock = item.stock;
                  const hasCustomOverride = Boolean(singleOverrides[stock.id]);
                  return (
                    <tr key={stock.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* 标的名称与代码 */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div
                            onClick={() => onSelectStockDetail && onSelectStockDetail(stock)}
                            className="font-bold text-slate-900 hover:text-[#0131CD] cursor-pointer flex items-center gap-1"
                          >
                            <span>{stock.name}</span>
                            <span className="font-mono text-xs text-slate-400 font-normal">
                              ({stock.ticker})
                            </span>
                          </div>
                          {hasCustomOverride && (
                            <span className="text-[10px] bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF] px-1.5 py-0.2 rounded font-semibold">
                              已独立微调
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{stock.sector}</div>
                      </td>

                      {/* 权重比例 */}
                      <td className="py-3 px-3">
                        {weightMode === 'CUSTOM' ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={item.weight}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                setCustomWeights((prev) => ({
                                  ...prev,
                                  [stock.id]: val,
                                }));
                              }}
                              className="w-14 px-1.5 py-0.5 border border-slate-300 rounded text-center font-mono font-semibold text-xs"
                            />
                            <span className="text-slate-400">%</span>
                          </div>
                        ) : (
                          <span className="font-mono font-semibold text-slate-800">
                            {item.weight.toFixed(1)}%
                          </span>
                        )}
                      </td>

                      {/* 现价与市值 */}
                      <td className="py-3 px-3 font-mono">
                        <div className="font-semibold text-slate-900">
                          {stock.currency}{stock.price.toFixed(2)}
                        </div>
                        <div className="text-[10px] text-slate-400">{stock.marketCap}</div>
                      </td>

                      {/* ROE 对比 */}
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5 font-mono">
                          <span className="text-slate-400">{item.baseRoe}%</span>
                          <ChevronRight size={12} className="text-slate-300" />
                          <span className="font-bold text-slate-900">{item.simRoe}%</span>
                          <span
                            className={`text-[10px] px-1 rounded ${
                              item.deltaRoe >= 0 ? 'text-[#080F35] bg-[#E8EFFF]' : 'text-[#080F35] bg-[#B9FC01]'
                            }`}
                          >
                            {item.deltaRoe >= 0 ? `+${item.deltaRoe}%` : `${item.deltaRoe}%`}
                          </span>
                        </div>
                      </td>

                      {/* 营收增速对比 */}
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5 font-mono">
                          <span className="text-slate-400">{item.baseRevenueGrowth}%</span>
                          <ChevronRight size={12} className="text-slate-300" />
                          <span className="font-bold text-[#0131CD]">{item.simRevenueGrowth}%</span>
                        </div>
                      </td>

                      {/* 净利率对比 */}
                      <td className="py-3 px-3 text-center font-mono">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="text-slate-400">{item.baseNetMargin}%</span>
                          <ChevronRight size={12} className="text-slate-300" />
                          <span className="font-bold text-slate-900">{item.simNetMargin}%</span>
                        </div>
                      </td>

                      {/* 预期 PE 与 PEG */}
                      <td className="py-3 px-3 text-center font-mono">
                        <div>
                          <strong className="text-slate-900">{item.simForwardPe}x</strong>
                          <span className="text-slate-400 text-[10px] ml-1">(PE)</span>
                        </div>
                        <div className="text-[10px] text-slate-500">
                          PEG: <strong className="text-slate-700">{item.simPeg}</strong>
                        </div>
                      </td>

                      {/* 单标的微调操作 */}
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setEditingStockOverride(stock)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#0131CD] hover:text-[#0131CD] bg-[#E8EFFF] hover:bg-[#E8EFFF] border border-[#C9C5FF]/60 transition-all cursor-pointer inline-flex items-center gap-1"
                        >
                          <Settings2 size={12} />
                          <span>微调</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6. 单标的独立参数微调弹窗 */}
      {editingStockOverride && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                  <Settings2 size={16} className="text-[#0131CD]" />
                  <span>单标的专属参数微调</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  为 {editingStockOverride.name} ({editingStockOverride.ticker}) 设定独立增长预期
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStockOverride(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* 专属净利率微调 */}
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-700">净利润率变动 (Δ Net Margin)</span>
                  <span className="font-mono text-[#0131CD] font-bold">
                    {(singleOverrides[editingStockOverride.id]?.netMarginDelta ?? simulationParams.netMarginDelta) >= 0
                      ? `+${singleOverrides[editingStockOverride.id]?.netMarginDelta ?? simulationParams.netMarginDelta}%`
                      : `${singleOverrides[editingStockOverride.id]?.netMarginDelta ?? simulationParams.netMarginDelta}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min="-15"
                  max="15"
                  step="0.5"
                  value={singleOverrides[editingStockOverride.id]?.netMarginDelta ?? simulationParams.netMarginDelta}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setSingleOverrides((prev) => ({
                      ...prev,
                      [editingStockOverride.id]: {
                        ...prev[editingStockOverride.id],
                        netMarginDelta: val,
                      },
                    }));
                  }}
                  className="w-full accent-[#0131CD] cursor-pointer h-1.5 bg-slate-200 rounded-lg appearance-none"
                />
              </div>

              {/* 专属营收增速微调 */}
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-700">营收增速变动 (Δ Rev Growth)</span>
                  <span className="font-mono text-[#0131CD] font-bold">
                    {(singleOverrides[editingStockOverride.id]?.revenueGrowthDelta ?? simulationParams.revenueGrowthDelta) >= 0
                      ? `+${singleOverrides[editingStockOverride.id]?.revenueGrowthDelta ?? simulationParams.revenueGrowthDelta}%`
                      : `${singleOverrides[editingStockOverride.id]?.revenueGrowthDelta ?? simulationParams.revenueGrowthDelta}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min="-30"
                  max="40"
                  step="1"
                  value={singleOverrides[editingStockOverride.id]?.revenueGrowthDelta ?? simulationParams.revenueGrowthDelta}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setSingleOverrides((prev) => ({
                      ...prev,
                      [editingStockOverride.id]: {
                        ...prev[editingStockOverride.id],
                        revenueGrowthDelta: val,
                      },
                    }));
                  }}
                  className="w-full accent-[#0131CD] cursor-pointer h-1.5 bg-slate-200 rounded-lg appearance-none"
                />
              </div>

              {/* 专属周转倍数 */}
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-700">周转效率倍数 (Turnover Multiplier)</span>
                  <span className="font-mono text-[#0131CD] font-bold">
                    {(singleOverrides[editingStockOverride.id]?.turnoverMultiplier ?? simulationParams.turnoverMultiplier).toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="1.8"
                  step="0.05"
                  value={singleOverrides[editingStockOverride.id]?.turnoverMultiplier ?? simulationParams.turnoverMultiplier}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setSingleOverrides((prev) => ({
                      ...prev,
                      [editingStockOverride.id]: {
                        ...prev[editingStockOverride.id],
                        turnoverMultiplier: val,
                      },
                    }));
                  }}
                  className="w-full accent-[#0131CD] cursor-pointer h-1.5 bg-slate-200 rounded-lg appearance-none"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setSingleOverrides((prev) => {
                    const next = { ...prev };
                    delete next[editingStockOverride.id];
                    return next;
                  });
                }}
                className="text-xs text-[#080F35] hover:text-[#080F35] font-medium cursor-pointer"
              >
                清除单标的微调
              </button>

              <button
                type="button"
                onClick={() => setEditingStockOverride(null)}
                className="px-4 py-1.5 rounded-xl bg-[#0131CD] text-white font-semibold text-xs hover:bg-[#0131CD] cursor-pointer"
              >
                确定并应用
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
