/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 面向个人的 AI 商业探索与产品孵化工作台核心类型体系
 */

// 信息三层级原则（核心认知架构）
export type FactLevel =
  | 'fact'         // 🟢 已确认的事实（有可追溯来源或实际经营数据）
  | 'speculation'  // 🟡 分析与推测（AI 根据有限信息提出的商业判断与假说）
  | 'question';    // 🔴 待验证的问题（目前缺少证据，但严重影响商业决策）

// 商业模式类型
export type BusinessType =
  | 'saas'               // 互联网 SaaS
  | 'b2b-software'       // B2B 软件 / 企业级工具
  | 'physical-service'   // 实体服务 (家政/维修/上门等)
  | 'consulting'         // 咨询服务 (企业/个人专家咨询)
  | 'ecommerce'          // 电商产品 (物理商品/定制品)
  | 'content-pay'        // 内容付费 (专栏/课程/社群)
  | 'offline-business'   // 线下小生意 (餐饮/手作/社区店)
  | 'other';             // 其他探索方向

// 商业项目推进状态
export type ProjectStatus =
  | 'researching'    // 市场研究中
  | 'prototyping'    // 产品原型设计中
  | 'competing'      // 竞品比对中
  | 'risk_checking'  // 现实阻碍排查中
  | 'launched'       // 已小步落地验证
  | 'paused';        // 暂缓/搁置

// 商业项目主体（以项目串联所有模块）
export interface BusinessProject {
  id: string;
  name: string;                   // 项目名称（如：企业 AI 知识库服务）
  oneLiner: string;               // 一句话定位与核心命题
  type: BusinessType;             // 商业类别
  status: ProjectStatus;          // 当前研究状态
  isStarred: boolean;             // 是否收藏
  targetMarket: string;           // 目标市场描述
  notes?: string;                 // 研究笔记与备忘
  updatedAt: string;
  createdAt: string;
}

export type BusinessStage = 'explore' | 'hypothesis' | 'experiment' | 'validation' | 'archived';
export type UncertaintyLevel = 'high' | 'medium' | 'low';

export interface BusinessAnalysis {
  marketDemand: string;
  targetUsersInsight: string;
  competitorAnalysis: string;
  monetization: string;
  keyRisks: string;
  resourceRecommendation: string;
  lowestCostMvp: {
    suggestedAction: string;
    timeEstimate: string;
    budgetEstimate: string;
    successMetric: string;
  };
  lastAnalyzedAt: string;
}

export interface LeanCanvas {
  customerSegments: string;
  problem: string;
  uniqueValue: string;
  solution: string;
  channels: string;
  revenueStreams: string;
  costStructure: string;
  keyMetrics: string;
  unfairAdvantage: string;
}

// 模块 1：商业想法模型 (Idea)
export interface BusinessIdea {
  id: string;
  stage?: BusinessStage;
  uncertainty?: UncertaintyLevel;
  analysis?: BusinessAnalysis;
  canvas?: LeanCanvas;
  projectId?: string;             // 关联项目 ID（可为空，独立灵感）
  title: string;                  // 想法/痛点名称
  oneLiner: string;               // 概述
  type: BusinessType;             // 类型
  tags: string[];                 // 标签
  targetUser: string;             // 目标用户
  painPoint: string;              // 核心痛点
  notes?: string;                 // 补充记录
  externalLinks?: { title: string; url: string }[]; // 网页收藏/参考资料
  factLevel: FactLevel;           // 信息层级
  isStarred: boolean;
  createdAt: string;
  updatedAt: string;
}

// 模块 2：商业模式选项 (Business Model Option)
export interface BusinessModelOption {
  id: string;
  projectId: string;              // 关联项目 ID
  ideaId?: string;                // 关联想法 ID
  title: string;                  // 模式名称（如：一次性私有化部署 + 年维护费）
  targetCustomer: string;         // 1. 客户是谁
  valueReason: string;            // 2. 为什么购买（给客户算的账）
  channels: string;               // 3. 触达渠道
  pricing: string;                // 4. 收费方式与定价
  costSources: string;            // 5. 成本从哪里产生
  whyChooseYou: string;           // 6. 为什么选择你（差异化立足点）
  factLevel: FactLevel;           // 信息层级
  isPrimary?: boolean;            // 是否为当前重点测试模式
  updatedAt: string;
}

// 产品形态类型
export type ProductFormType =
  | 'software'     // 软件/插件/工具
  | 'physical'     // 实体/硬件商品
  | 'service'      // 服务方案/外包交付
  | 'course'       // 课程/小册/数字资产
  | 'package';     // 商业套餐/组合包

// 产品版本历史 (V0.1 -> V0.2 -> V1.0)
export interface ProductVersion {
  version: string;                // 如 V0.1, V0.2, V1.0
  date: string;                   // 迭代日期
  changes: string;                // 做了什么修改
  reason: string;                 // 为什么修改
  feedback: string;               // 获得了什么反馈
}

// 产品分类资源类型：图、文、视频、表格数据
export type ProductResourceType = 'image' | 'document' | 'video' | 'table';

// 表格列定义
export interface ProductTableColumn {
  key: string;
  label: string;
  width?: string;
  align?: 'left' | 'center' | 'right';
}

// 产品分类资源条目
export interface ProductResourceItem {
  id: string;
  type: ProductResourceType;
  title: string;
  description?: string;
  formatTag?: string;             // 如 "SVG / 设计草图"、"MP4 / 影音"、"DOCUMENT / 4 页"、"CSV / 硬件参数表"
  url?: string;                   // 图片/视频/文档文件地址或外链
  thumbnail?: string;             // 缩略图/视频海报
  // 文档专属
  docContent?: string;            // 富文本或 Markdown 正文内容
  docFormat?: 'markdown' | 'text' | 'pdf';
  // 视频专属
  videoDuration?: string;         // 如 "01:45"
  videoResolution?: string;       // 如 "1080P" / "4K"
  // 表格数据专属
  tableColumns?: ProductTableColumn[];
  tableRows?: Record<string, any>[];
  tags?: string[];
  createdAt?: string;
}

// 模块 3：产品库 (Product Prototype)
export interface ProductPrototype {
  id: string;
  projectId?: string;             // 可关联项目，也可独立通用存在
  name: string;                   // 产品名称
  subtitle?: string;              // 策展叙事副标题
  type: ProductFormType;          // 产品形态
  description: string;            // 详细描述
  statusText?: string;            // 商业验证状态 (如 "验证中" / "已小步落地" / "已确认事实")
  coverImage?: string;            // 主封面大图 (可选)
  demoUrl?: string;               // 演示地址/原型地址
  repoOrDocUrl?: string;          // 代码仓库或说明文档
  features: string[];             // 核心功能/服务清单
  pillars?: { number: string; title: string; desc: string }[]; // 3联核心设计与价值主张
  heroBanner?: {
    slogan?: string;
    subSlogan?: string;
    actionText?: string;
    image?: string;
  };
  resources?: ProductResourceItem[]; // 🌟 分类资源：图、文、视频、表格数据
  versions: ProductVersion[];     // 迭代版本记录
  factLevel: FactLevel;           // 信息层级
  updatedAt: string;
  createdAt: string;
}

// 模块 4：竞品研究档案 (Competitor Item)
export interface CompetitorItem {
  id: string;
  projectId?: string;             // 关联项目 ID（可通用）
  name: string;                   // 竞品品牌/产品名称
  website?: string;               // 竞品官方网址
  targetUsers: string;            // 目标客户
  features: string;               // 核心功能/服务
  pricing: string;                // 定价与收费机制
  businessModel: string;          // 商业模式
  channels: string;               // 销售渠道
  userComplaints: string;         // 用户差评与吐槽点（我们的突破口）
  positioning: string;            // 市场定位
  sourceUrl?: string;             // 网页信息来源
  collectedDate: string;          // 采集日期/快照时间
  factLevel: FactLevel;           // 总体信息置信度
  verifiedFacts: string[];        // 🟢 已确认的事实（如公开报价截图）
  aiSpeculations: string[];       // 🟡 AI 推测与商业研判
  unverifiedQuestions: string[];  // 🔴 待核实的关键问题
}

// 风险与现实阻碍类别
export type RiskCategory =
  | 'capital'          // 启动资金与现金流阻碍
  | 'channel'          // 获客渠道与销售网络建立
  | 'supplier'         // 供应商合作与起订量
  | 'qualification'    // 招投标资格与合规牌照
  | 'payment_cycle'    // 客户付款账期与坏账
  | 'fulfillment'      // 履约交付人力与质量瓶颈
  | 'compliance'       // 法律法规与数据安全
  | 'competition'      // 巨头降维打击与抄袭
  | 'other';           // 其他现实阻碍

// 模块 5：风险与现实阻碍 (Risk Item)
export interface RiskItem {
  id: string;
  projectId: string;              // 关联项目 ID
  category: RiskCategory;         // 风险类别
  title: string;                  // 风险简述（如：中小企业回款账期拖延至6个月）
  condition: string;              // 发生条件
  impact: string;                 // 可能造成的实际影响
  evidence: string;               // 现实事实依据（杜绝套话）
  mitigation: string;             // 应对办法与规避策略
  lowCostValidation: string;      // 如何低成本提前验证
  status: 'identified' | 'testing' | 'mitigated' | 'accepted';
  factLevel: FactLevel;
  updatedAt: string;
}

// AI 商业助手工作模式
export type CoPilotMode = 'chat' | 'deep_research' | 'organize';

// AI 商业助手对话记录
export interface CoPilotMessage {
  id: string;
  role: 'user' | 'assistant';
  mode: CoPilotMode;
  content: string;
  projectId?: string;
  sources?: { title: string; url: string }[];
  suggestedAction?: {
    type: 'add_competitor' | 'add_risk' | 'add_model';
    label: string;
    payload: any;
  };
  createdAt: string;
}

// 兼容既有的轻量实验模型（无缝衔接）
export interface Experiment {
  id: string;
  projectId?: string;
  ideaId?: string;
  title: string;
  hypothesis: string;
  action: string;
  status: 'planning' | 'running' | 'completed' | 'cancelled';
  result: 'validated' | 'invalidated' | 'inconclusive' | 'pending';
  feedback: string;
  evidenceList: string[];
  nextStep: string;
  decision: 'pivot' | 'persevere' | 'kill' | 'pending';
  cost: string;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// 模块 7：信息来源体系与研报数据中心 (Intelligence & Data Sources)
// ==========================================

// 四大信息来源分类
export type DataSourceCategory =
  | 'pro_database'         // 1. 专业数据库 (Professional Databases)
  | 'research_institute'    // 2. 行业研究机构 (Industry Research Institutes)
  | 'startup_database'      // 3. 创业公司数据库 (Startup & Venture Databases)
  | 'official_platform';    // 4. 官方数据平台 (Official Data Platforms)

// 单个信息来源实体
export interface DataSourceItem {
  id: string;
  name: string;
  shortName: string;
  category: DataSourceCategory;
  tagline: string;                  // 一句话核心定位（如：最适合研究中国互联网与 AI 产品）
  description: string;              // 平台详细介绍
  bestFor: string;                  // 最适合研究方向与商业价值
  dataTypes: string[];              // 涵盖核心数据类型（如：MAU/DAU、留存率、融资事件、宏观产值等）
  recommendedReports: {             // 官方公开高价值代表报告
    title: string;
    period: string;
    highlight: string;
    link?: string;
  }[];
  officialUrl: string;              // 官方网站或报告库网址
  accessMethod: string;             // 获取方式（官方免费研报专区/公开指数/开放API等）
  rating: number;                   // 推荐指数 1-5
  isFeatured?: boolean;             // 是否为特写推荐（如 QuestMobile）
  badge?: string;                   // 状态胶囊标签（如 "核心聚焦"、"官方权威"、"投融资首选"）
}

// QuestMobile 2026年三季度 AI 原生应用排名数据结构
export interface QuestMobileAppRank {
  rank: number;
  name: string;
  company: string;
  category: string;
  mau: number;                      // 月活跃用户数（万人）
  mauDisplay: string;               // 显示格式（如 "6,850 万"）
  growthRate: string;               // 增长率（如 "+128.4%"）
  dauMauRatio: string;              // DAU/MAU 粘性比例
  avgDailyDuration: string;         // 人均单日使用时长（如 "28.6 分钟"）
  highlights: string;               // 关键增长因子与产品特性
  tags: string[];                   // 核心标签
}

// QuestMobile 细分 AI 赛道规模与趋势数据结构
export interface QuestMobileTrackData {
  trackName: string;
  userScale: string;                // 用户规模（如 "1.82 亿"）
  penetrationRate: string;          // 渗透率（如 "15.4%"）
  growthRate: string;               // 同比增速（如 "+86.2%"）
  description: string;              // 赛道态势简析
  representativeApps: string[];     // 代表应用
  commercialStage: '探索期' | '爆发期' | '成长期' | '成熟期';
}

// 研报落地：商业市场机会与切入点
export interface QuestMobileMarketOpportunity {
  id: string;
  title: string;
  targetDomain: string;             // 赛道领域
  insight: string;                  // 官方研报数据洞察支撑
  actionableIdea: string;           // 商业落地建议与可执行切入点
  targetUser: string;               // 针对目标客群
  revenueModel: string;             // 推荐商业化模式
  relatedProjectId?: string;        // 关联的已有商业项目
}

// ==========================================
// 页面导航站点体系 (Site Navigation System)
// ==========================================

export type SiteNavigationCategory =
  | 'global_tech'     // 全球科技创投
  | 'exclusive_deep'  // 独家深度调查
  | 'china_innov'     // 中国本土新经济
  | 'ai_vertical'     // AI 前沿硬核垂直
  | 'consulting';     // 全球战略咨询与宏观

export interface SiteSubChannel {
  name: string;
  url: string;
  desc?: string;
}

export interface NavigationSiteItem {
  id: string;
  name: string;
  englishName?: string;
  url: string;
  category: SiteNavigationCategory;
  categoryLabel: string;
  tagline: string;                  // 一句话核心定位
  description: string;              // 站点详述
  intelligenceValue: string;        // 商业情报利用价值（解决什么问题）
  frequency: string;                // 更新频次
  region: '全球' | '北美 / 硅谷' | '中国本土' | '亚太 / 国际';
  brandColor: string;               // 品牌专属主色
  bgSoft: string;
  badge: string;                    // 突出标签
  channels: SiteSubChannel[];       // 精选直达子频道
  recommendedTopics: string[];      // 重点追踪议题
  rating: number;                   // 推荐指数 1-5
}

// ==========================================
// 模块 8：股票研究与龙头对标体系 (Stock Research & Equity Benchmarks)
// ==========================================

export type StockMarket = 'US' | 'A_SHARE' | 'HK' | 'ETF';

export interface StockPortfolio {
  id: string;                      // 组合ID，如 'default', 'portfolio-semiconductor'
  name: string;                    // 组合名称，如 '硬科技自主可控', '出海标杆'
  description?: string;            // 组合投资主题与对标逻辑
  createdAt: string;               // 创建时间
  color?: string;                  // 视觉主题色
}

export interface StockResearchItem {
  id: string;
  ticker: string;                  // 股票代码，如 'NVDA', '600519', '00700', 'TSLA'
  name: string;                    // 中文与通用简称
  englishName?: string;            // 英文全称
  market: StockMarket;             // 市场分类
  marketLabel: string;             // 市场中文标签
  sector: string;                  // 行业赛道板块
  price: number;                   // 最新价
  currency: string;                // 货币符号 ($, ¥, HK$)
  changePercent: number;           // 涨跌幅百分比 (+3.42)
  changeAmount: number;            // 涨跌额
  marketCap: string;               // 总市值
  circulatingCap?: string;         // 流通市值 (免费抓取)
  peTtm: number;                   // 动态市盈率 PE(TTM)
  peStatic?: number;               // 静态市盈率 PE(静)
  pb: number;                      // 市净率 PB
  ps: number;                      // 市销率 PS
  turnover?: string;               // 今日成交额 (免费抓取)
  turnoverRate?: number;           // 换手率 % (免费抓取)
  amplitude?: number;              // 振幅 % (免费抓取)
  limitUp?: number;                // 涨停价 (免费抓取)
  limitDown?: number;              // 跌停价 (免费抓取)
  avgPrice?: number;               // 均价 (免费抓取)
  open?: number;                   // 今开价
  high?: number;                   // 最高价
  low?: number;                    // 最低价
  prevClose?: number;              // 昨收价
  revenueGrowth: string;           // 营收同比增速
  grossMargin: string;             // 毛利率
  netMargin: string;               // 净利率
  roe: string;                     // 净资产收益率 ROE
  thesis: string;                  // 投资与商业逻辑分析（商业模式护城河）
  catalysts: string[];             // 业务催化剂
  risks: string[];                 // 潜在业务风险
  linkedProjectId?: string;        // 关联对标商业项目ID
  portfolioId?: string;            // 归属标的组合ID
  portfolioName?: string;          // 归属标的组合名称
  notes?: string;                  // 个人专属投研笔记与研判心得
  userCustomTags?: string[];       // 用户自定义标签
  isStarred?: boolean;             // 是否加入自选
  targetPrice?: number;            // 机构共识目标价
  rating: 'BUY' | 'OVERWEIGHT' | 'HOLD' | 'WATCH'; // 投资评级
  updatedAt: string;               // 数据更新日期
  quarterlyTrend: number[];        // 近 5 季度趋势点阵
}


