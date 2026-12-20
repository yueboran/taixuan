import { StockResearchItem, StockPortfolio } from './businessMvpTypes';

/**
 * 财报与成长指标计算模拟器 - 数据模型与工具函数
 */

// 权重分配模式：等权重 | 按市值加权 | 自定义权重
export type WeightMode = 'EQUAL' | 'MARKET_CAP' | 'CUSTOM';

// 预设情景类型
export type ScenarioId = 'BASELINE' | 'BULL' | 'NEUTRAL' | 'BEAR' | 'CUSTOM';

// 模拟参数接口
export interface SimulationParams {
  // 杜邦三因子调节
  netMarginDelta: number;        // 净利率变动幅度（百分点，例如 +2.5 代表增加 2.5%）
  turnoverMultiplier: number;    // 资产周转率倍率（例如 1.15 代表提升 15%）
  leverageMultiplier: number;    // 财务杠杆/权益乘数倍率（例如 1.05 代表微增 5%）
  
  // 成长与盈利预测调节
  revenueGrowthDelta: number;    // 营收同比增速变动幅度（百分点，例如 +10 代表增加 10%）
  forecastYears: number;         // 预测未来年数 (1, 2, 3, 5 年)
  earningsElasticity: number;    // 净利润释放弹性系数（经营杠杆，默认 1.1）
}

// 预设情景结构
export interface PresetScenario {
  id: ScenarioId;
  name: string;
  tag: string;
  color: string;
  description: string;
  params: SimulationParams;
}

// 单标的模拟结果
export interface StockSimulationResult {
  stock: StockResearchItem;
  weight: number;                // 权重 (0~100%)
  
  // 基准值
  baseRoe: number;               // 基准 ROE (%)
  baseRevenueGrowth: number;     // 基准营收增速 (%)
  baseNetMargin: number;         // 基准净利率 (%)
  baseGrossMargin: number;       // 基准毛利率 (%)
  basePe: number;                // 动态市盈率
  baseMarketCapNum: number;      // 市值换算纯数值 (单位: 亿元)
  
  // 模拟后指标
  simNetMargin: number;          // 模拟净利率 (%)
  simTurnoverFactor: number;     // 模拟周转率倍数
  simLeverageFactor: number;     // 模拟杠杆乘数
  simRoe: number;                // 模拟杜邦 ROE (%)
  simRevenueGrowth: number;      // 模拟营收增速 (%)
  simNetProfitGrowth: number;    // 模拟净利润增速 (%)
  simFutureProfitScale: number;  // 模拟未来 N 年净利润规模指数 (基期=100)
  simForwardPe: number;          // 预期动态 PE
  simPeg: number;                // 动态 PEG (PE / 复合净利增速)
  
  // 差值
  deltaRoe: number;              // ROE 变动百分点
  deltaRevenueGrowth: number;   // 营收增速变动百分点
}

// 标的组合模拟综合结果
export interface PortfolioSimulationAggregate {
  portfolioId: string;
  portfolioName: string;
  stockCount: number;
  weightMode: WeightMode;
  scenario: ScenarioId;
  params: SimulationParams;
  
  // 组合加权核心指标（基准 vs 模拟）
  weightedBaseRoe: number;
  weightedSimRoe: number;
  deltaRoe: number;
  
  weightedBaseRevGrowth: number;
  weightedSimRevGrowth: number;
  deltaRevGrowth: number;
  
  weightedBaseNetMargin: number;
  weightedSimNetMargin: number;
  deltaNetMargin: number;
  
  weightedBasePe: number;
  weightedSimForwardPe: number;
  weightedPeg: number;
  
  // 杜邦三因子贡献度拆分 (% 占比)
  dupontContribution: {
    marginImpact: number;        // 净利润率变动贡献
    turnoverImpact: number;      // 周转效率变动贡献
    leverageImpact: number;      // 杠杆乘数变动贡献
  };
  
  // 组合财务健康度与投研结论评级 (0-100)
  healthScore: number;
  investmentThesisSummary: string;
  
  // 各标的明细明细项
  items: StockSimulationResult[];
}

/**
 * 内置 4 套标准模拟情景
 */
export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: 'BASELINE',
    name: '现实基准情景',
    tag: '实际财报',
    color: 'slate',
    description: '采用各标的当前披露的真实财报与最新成长指标，不添加额外假设。',
    params: {
      netMarginDelta: 0,
      turnoverMultiplier: 1.0,
      leverageMultiplier: 1.0,
      revenueGrowthDelta: 0,
      forecastYears: 3,
      earningsElasticity: 1.0,
    },
  },
  {
    id: 'BULL',
    name: '积极扩张 (牛市增长)',
    tag: '行业爆发',
    color: 'rose',
    description: '行业景气度上行，营收增长加速，规模效应驱动净利润率与资产周转率全面提升。',
    params: {
      netMarginDelta: 3.5,
      turnoverMultiplier: 1.20,
      leverageMultiplier: 1.05,
      revenueGrowthDelta: 15.0,
      forecastYears: 3,
      earningsElasticity: 1.25,
    },
  },
  {
    id: 'NEUTRAL',
    name: '温和稳健 (中性基线)',
    tag: '平稳过渡',
    color: 'blue',
    description: '宏观经济中枢平稳，企业保持适度扩张，营运效率微升，成本结构相对平稳。',
    params: {
      netMarginDelta: 1.0,
      turnoverMultiplier: 1.05,
      leverageMultiplier: 1.0,
      revenueGrowthDelta: 5.0,
      forecastYears: 3,
      earningsElasticity: 1.1,
    },
  },
  {
    id: 'BEAR',
    name: '承压测试 (逆风压力)',
    tag: '压力测试',
    color: 'amber',
    description: '行业竞争加剧或需求收缩，毛利率遭挤压，周转放缓，检验组合安全边际。',
    params: {
      netMarginDelta: -3.0,
      turnoverMultiplier: 0.85,
      leverageMultiplier: 0.95,
      revenueGrowthDelta: -15.0,
      forecastYears: 3,
      earningsElasticity: 0.85,
    },
  },
];

/**
 * 解析百分比字符串，转换为浮点数值（例如 "+26.4%" -> 26.4）
 */
export function parsePercent(val: string | number | undefined, defaultVal = 0): number {
  if (typeof val === 'number') return isNaN(val) ? defaultVal : val;
  if (!val) return defaultVal;
  const cleaned = val.replace(/[%+]/g, '').trim();
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? defaultVal : parsed;
}

/**
 * 解析市值字符串为纯数字（统一折算为人民币/美金统一计量单位：亿元）
 */
export function parseMarketCapToNumber(capStr: string | undefined): number {
  if (!capStr) return 100;
  const str = capStr.trim().replace(/,/g, '');
  
  // 处理万亿
  if (str.includes('万亿')) {
    const num = parseFloat(str.replace('万亿', ''));
    return isNaN(num) ? 10000 : num * 10000;
  }
  // 处理万 (如 5000万)
  if (str.includes('万') && !str.includes('亿')) {
    const num = parseFloat(str.replace('万', ''));
    return isNaN(num) ? 0.5 : num / 10000;
  }
  // 处理亿 (如 2800亿)
  if (str.includes('亿')) {
    const num = parseFloat(str.replace('亿', ''));
    return isNaN(num) ? 100 : num;
  }
  // 处理美股 T (Trillion 相当于 万亿)
  if (str.toUpperCase().includes('T')) {
    const num = parseFloat(str.toUpperCase().replace(/[$T]/g, ''));
    return isNaN(num) ? 70000 : num * 70000; // 汇率折算约7倍
  }
  // 处理美股 B (Billion 相当于 10亿，折合人民币约 70 亿)
  if (str.toUpperCase().includes('B')) {
    const num = parseFloat(str.toUpperCase().replace(/[$B]/g, ''));
    return isNaN(num) ? 700 : num * 70;
  }
  
  const parsed = parseFloat(str.replace(/[^0-9.]/g, ''));
  return isNaN(parsed) ? 100 : parsed;
}

/**
 * 计算标的组合各股票权重
 */
export function calculateStockWeights(
  stocks: StockResearchItem[],
  mode: WeightMode,
  customWeights: Record<string, number> = {}
): Record<string, number> {
  const result: Record<string, number> = {};
  if (stocks.length === 0) return result;

  if (mode === 'EQUAL') {
    const eq = 100 / stocks.length;
    stocks.forEach((s) => {
      result[s.id] = Number(eq.toFixed(2));
    });
    return result;
  }

  if (mode === 'MARKET_CAP') {
    const caps = stocks.map((s) => ({
      id: s.id,
      cap: parseMarketCapToNumber(s.marketCap),
    }));
    const totalCap = caps.reduce((sum, item) => sum + Math.max(item.cap, 1), 0);
    caps.forEach((item) => {
      const w = totalCap > 0 ? (item.cap / totalCap) * 100 : 100 / stocks.length;
      result[item.id] = Number(w.toFixed(2));
    });
    return result;
  }

  // 自定义模式
  let sumCustom = 0;
  stocks.forEach((s) => {
    const w = typeof customWeights[s.id] === 'number' ? customWeights[s.id] : 100 / stocks.length;
    result[s.id] = Math.max(0, w);
    sumCustom += result[s.id];
  });

  // 如果总和偏差较大，支持自动归一化
  if (sumCustom > 0 && Math.abs(sumCustom - 100) > 0.01) {
    stocks.forEach((s) => {
      result[s.id] = Number(((result[s.id] / sumCustom) * 100).toFixed(2));
    });
  }

  return result;
}

/**
 * 运行标的组合财务与成长模拟计算核心引擎
 */
export function runPortfolioSimulation(
  portfolio: StockPortfolio | null,
  stocks: StockResearchItem[],
  weightMode: WeightMode,
  scenarioId: ScenarioId,
  globalParams: SimulationParams,
  customWeights: Record<string, number> = {},
  singleStockOverrides: Record<string, Partial<SimulationParams>> = {}
): PortfolioSimulationAggregate {
  const weights = calculateStockWeights(stocks, weightMode, customWeights);

  const items: StockSimulationResult[] = stocks.map((stock) => {
    const weight = weights[stock.id] || 0;
    const baseRoe = parsePercent(stock.roe, 15);
    const baseRevGrowth = parsePercent(stock.revenueGrowth, 10);
    const baseNetMargin = parsePercent(stock.netMargin, 12);
    const baseGrossMargin = parsePercent(stock.grossMargin, 30);
    const basePe = stock.peTtm > 0 ? stock.peTtm : 20;
    const baseMarketCapNum = parseMarketCapToNumber(stock.marketCap);

    // 叠加单标的微调参数
    const override = singleStockOverrides[stock.id] || {};
    const effectiveParams: SimulationParams = {
      netMarginDelta: override.netMarginDelta ?? globalParams.netMarginDelta,
      turnoverMultiplier: override.turnoverMultiplier ?? globalParams.turnoverMultiplier,
      leverageMultiplier: override.leverageMultiplier ?? globalParams.leverageMultiplier,
      revenueGrowthDelta: override.revenueGrowthDelta ?? globalParams.revenueGrowthDelta,
      forecastYears: override.forecastYears ?? globalParams.forecastYears,
      earningsElasticity: override.earningsElasticity ?? globalParams.earningsElasticity,
    };

    // 1. 杜邦模拟计算：
    // 基准杜邦拆解：ROE = NetMargin * Turnover * Leverage
    // 假设基准综合营运乘数 (Turnover * Leverage) = BaseROE / BaseNetMargin (若 NetMargin <= 0 则置为默认 1.25)
    const baseTurnoverLeverage = baseNetMargin > 1 ? baseRoe / baseNetMargin : 1.25;
    
    // 模拟净利润率
    const simNetMargin = Math.max(0.5, Number((baseNetMargin + effectiveParams.netMarginDelta).toFixed(2)));
    
    // 模拟营运乘数 = 基准营运乘数 * 周转率倍数 * 杠杆倍数
    const simTurnoverLeverage = baseTurnoverLeverage * effectiveParams.turnoverMultiplier * effectiveParams.leverageMultiplier;
    
    // 模拟杜邦 ROE
    const simRoe = Number((simNetMargin * simTurnoverLeverage).toFixed(2));
    const deltaRoe = Number((simRoe - baseRoe).toFixed(2));

    // 2. 成长性模拟计算：
    const simRevenueGrowth = Number((baseRevGrowth + effectiveParams.revenueGrowthDelta).toFixed(2));
    
    // 净利润复合增速 = 营收增速 * 经营杠杆弹性 + (净利润率变动带来的扩张效应)
    const marginExpansionEffect = baseNetMargin > 0 ? ((simNetMargin - baseNetMargin) / baseNetMargin) * 10 : 0;
    const simNetProfitGrowth = Number(
      (simRevenueGrowth * effectiveParams.earningsElasticity + marginExpansionEffect).toFixed(2)
    );

    // 未来 N 年净利润规模指数 (以 100 为基期)
    const growthRate = Math.max(-0.5, simNetProfitGrowth / 100);
    const simFutureProfitScale = Number(
      (100 * Math.pow(1 + growthRate, effectiveParams.forecastYears)).toFixed(1)
    );

    // 预期动态 PE 与 PEG
    const profitExpansionRatio = simFutureProfitScale / 100;
    const simForwardPe = profitExpansionRatio > 0 ? Number((basePe / profitExpansionRatio).toFixed(1)) : basePe;
    const safeProfitGrowth = Math.max(simNetProfitGrowth, 1);
    const simPeg = Number((basePe / safeProfitGrowth).toFixed(2));

    return {
      stock,
      weight,
      baseRoe,
      baseRevenueGrowth: baseRevGrowth,
      baseNetMargin,
      baseGrossMargin,
      basePe,
      baseMarketCapNum,
      simNetMargin,
      simTurnoverFactor: effectiveParams.turnoverMultiplier,
      simLeverageFactor: effectiveParams.leverageMultiplier,
      simRoe,
      simRevenueGrowth,
      simNetProfitGrowth,
      simFutureProfitScale,
      simForwardPe,
      simPeg,
      deltaRoe,
      deltaRevenueGrowth: Number((simRevenueGrowth - baseRevGrowth).toFixed(2)),
    };
  });

  // 3. 计算组合综合加权指标
  let weightedBaseRoe = 0;
  let weightedSimRoe = 0;
  let weightedBaseRevGrowth = 0;
  let weightedSimRevGrowth = 0;
  let weightedBaseNetMargin = 0;
  let weightedSimNetMargin = 0;
  let weightedBasePe = 0;
  let weightedSimForwardPe = 0;
  let weightedPeg = 0;

  items.forEach((item) => {
    const w = item.weight / 100;
    weightedBaseRoe += item.baseRoe * w;
    weightedSimRoe += item.simRoe * w;
    weightedBaseRevGrowth += item.baseRevenueGrowth * w;
    weightedSimRevGrowth += item.simRevenueGrowth * w;
    weightedBaseNetMargin += item.baseNetMargin * w;
    weightedSimNetMargin += item.simNetMargin * w;
    weightedBasePe += item.basePe * w;
    weightedSimForwardPe += item.simForwardPe * w;
    weightedPeg += item.simPeg * w;
  });

  weightedBaseRoe = Number(weightedBaseRoe.toFixed(2));
  weightedSimRoe = Number(weightedSimRoe.toFixed(2));
  weightedBaseRevGrowth = Number(weightedBaseRevGrowth.toFixed(2));
  weightedSimRevGrowth = Number(weightedSimRevGrowth.toFixed(2));
  weightedBaseNetMargin = Number(weightedBaseNetMargin.toFixed(2));
  weightedSimNetMargin = Number(weightedSimNetMargin.toFixed(2));
  weightedBasePe = Number(weightedBasePe.toFixed(1));
  weightedSimForwardPe = Number(weightedSimForwardPe.toFixed(1));
  weightedPeg = Number(weightedPeg.toFixed(2));

  const deltaRoe = Number((weightedSimRoe - weightedBaseRoe).toFixed(2));
  const deltaRevGrowth = Number((weightedSimRevGrowth - weightedBaseRevGrowth).toFixed(2));
  const deltaNetMargin = Number((weightedSimNetMargin - weightedBaseNetMargin).toFixed(2));

  // 4. 杜邦三因子贡献度拆解计算
  const netMarginFactor = Math.abs(globalParams.netMarginDelta) * 2;
  const turnoverFactor = Math.abs(globalParams.turnoverMultiplier - 1) * 100;
  const leverageFactor = Math.abs(globalParams.leverageMultiplier - 1) * 80;
  const totalDupontImp = netMarginFactor + turnoverFactor + leverageFactor;

  const dupontContribution = totalDupontImp > 0
    ? {
        marginImpact: Math.round((netMarginFactor / totalDupontImp) * 100),
        turnoverImpact: Math.round((turnoverFactor / totalDupontImp) * 100),
        leverageImpact: Math.max(0, 100 - Math.round((netMarginFactor / totalDupontImp) * 100) - Math.round((turnoverFactor / totalDupontImp) * 100)),
      }
    : { marginImpact: 50, turnoverImpact: 30, leverageImpact: 20 };

  // 5. 组合财务健康度与综合投研评价打分 (0 - 100)
  let healthScore = 60;
  if (weightedSimRoe > 20) healthScore += 18;
  else if (weightedSimRoe > 15) healthScore += 12;
  else if (weightedSimRoe < 8) healthScore -= 15;

  if (weightedSimRevGrowth > 20) healthScore += 12;
  else if (weightedSimRevGrowth > 10) healthScore += 6;
  else if (weightedSimRevGrowth < 0) healthScore -= 12;

  if (weightedSimNetMargin > 18) healthScore += 10;
  else if (weightedSimNetMargin < 5) healthScore -= 8;

  if (weightedPeg > 0 && weightedPeg <= 1.2) healthScore += 10;
  else if (weightedPeg > 2.5) healthScore -= 10;

  healthScore = Math.max(20, Math.min(98, healthScore));

  // 智能生成一句话投研结论
  let investmentThesisSummary = '';
  if (healthScore >= 85) {
    investmentThesisSummary = `本标的组合在当前模拟情景下呈现高景气特征，预期加权 ROE 达 ${weightedSimRoe}% (变动 +${deltaRoe}%)，PEG 为 ${weightedPeg}，成长与盈利兼备，具备极高配置安全边际。`;
  } else if (healthScore >= 70) {
    investmentThesisSummary = `组合财务结构良好，预期加权 ROE 约为 ${weightedSimRoe}%，营收预期增长 ${weightedSimRevGrowth}%。在杜邦拆解中，利润率与周转效率贡献均衡，具备稳健成长潜力。`;
  } else {
    investmentThesisSummary = `受情景假设或行业逆风影响，组合预期加权净利率收窄至 ${weightedSimNetMargin}%，预期动态 PE 为 ${weightedSimForwardPe} 倍，建议审慎把控高估值标的仓位，注重防守。`;
  }

  return {
    portfolioId: portfolio ? portfolio.id : 'ALL',
    portfolioName: portfolio ? portfolio.name : '全部自选标的',
    stockCount: stocks.length,
    weightMode,
    scenario: scenarioId,
    params: globalParams,
    weightedBaseRoe,
    weightedSimRoe,
    deltaRoe,
    weightedBaseRevGrowth,
    weightedSimRevGrowth,
    deltaRevGrowth,
    weightedBaseNetMargin,
    weightedSimNetMargin,
    deltaNetMargin,
    weightedBasePe,
    weightedSimForwardPe,
    weightedPeg,
    dupontContribution,
    healthScore,
    investmentThesisSummary,
    items,
  };
}
