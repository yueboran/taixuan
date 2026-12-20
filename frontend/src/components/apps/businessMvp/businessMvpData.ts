/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 面向个人的 AI 商业探索与产品孵化工作台预置数据与认知引擎
 */

import {
  BusinessProject,
  BusinessIdea,
  BusinessModelOption,
  ProductPrototype,
  CompetitorItem,
  RiskItem,
  FactLevel,
  BusinessType,
  CoPilotMessage,
  Experiment,
  DataSourceCategory,
  DataSourceItem,
  QuestMobileAppRank,
  QuestMobileTrackData,
  QuestMobileMarketOpportunity,
  NavigationSiteItem,
  SiteNavigationCategory,
  StockResearchItem,
  StockMarket,
} from './businessMvpTypes';

// 信息三层级展示元数据
export const FACT_LEVEL_MAP: Record<
  FactLevel,
  { label: string; shortLabel: string; color: string; bg: string; border: string; icon: string }
> = {
  fact: {
    label: '已确认事实 (有来源/可溯源)',
    shortLabel: '已确认事实',
    color: '#080F35',
    bg: '#B9FC01',
    border: '#B9FC01',
    icon: '🟢',
  },
  speculation: {
    label: '分析与推测 (AI依据有限信息研判)',
    shortLabel: '分析与推测',
    color: '#080F35',
    bg: '#C9C5FF',
    border: '#C9C5FF',
    icon: '🟡',
  },
  question: {
    label: '待验证问题 (缺少证据/影响决策)',
    shortLabel: '待验证问题',
    color: '#080F35',
    bg: '#E8EFFF',
    border: '#080F35',
    icon: '🔴',
  },
};

// 商业类型元数据
export const BUSINESS_TYPE_MAP: Record<
  BusinessType,
  { label: string; color: string; bg: string; border: string }
> = {
  saas: { label: '互联网 SaaS', color: '#0131CD', bg: '#E8EFFF', border: '#C9C5FF' },
  'b2b-software': { label: 'B2B 软件与服务', color: '#0131CD', bg: '#E8EFFF', border: '#C9C5FF' },
  'physical-service': { label: '实体服务', color: '#080F35', bg: '#B9FC01', border: '#B9FC01' },
  consulting: { label: '咨询服务', color: '#080F35', bg: '#C9C5FF', border: '#C9C5FF' },
  ecommerce: { label: '电商产品', color: '#080F35', bg: '#E8EFFF', border: '#080F35' },
  'content-pay': { label: '内容付费', color: '#0131CD', bg: '#C9C5FF', border: '#C9C5FF' },
  'offline-business': { label: '线下小生意', color: 'rgba(8, 15, 53, 0.72)', bg: '#E8EFFF', border: '#C9C5FF' },
  other: { label: '综合探索', color: 'rgba(8, 15, 53, 0.58)', bg: '#E8EFFF', border: '#C9C5FF' },
};

// 预置商业项目（核心串联枢纽）
export const INITIAL_PROJECTS: BusinessProject[] = [
  {
    id: 'proj-ai-kb',
    name: '企业内部 AI 知识库私有化部署与代维',
    oneLiner: '很多中小企业需要内部私密 AI 问答，但不会自己部署开源大模型与 RAG。提供一站式离线私有化软硬件与长期托管维护。',
    type: 'b2b-software',
    status: 'researching',
    isStarred: true,
    targetMarket: '长三角/珠三角 30-200 人的精密制造、外贸、律所与设计工程团队',
    notes: '中小企业极其重视核心工程图纸与合同不外泄到公网；老板不懂 Linux 与显卡选型，需要交钥匙工程。',
    updatedAt: '2026-10-25',
    createdAt: '2026-10-18',
  },
  {
    id: 'proj-coffee-station',
    name: '成熟中产社区晚间手冲与精酿轻饮自提站',
    oneLiner: '针对高密度生活小区的晚间轻饮刚需，白天社群预定、晚间下班南门自提，零店租轻资产启动。',
    type: 'offline-business',
    status: 'launched',
    isStarred: true,
    targetMarket: '高密度中产社区晚间散步白领、夜跑与宠物人群',
    notes: '核心不是单纯卖咖啡，而是“下班回家最后一公里”的情绪松弛体验，必须与物业搞好关系。',
    updatedAt: '2026-10-24',
    createdAt: '2026-10-20',
  },
  {
    id: 'proj-indie-consulting',
    name: '独立开发者出海冷启动 1 对 1 实战陪跑',
    oneLiner: '帮助第一款微型产品的国内技术开发者，在 Product Hunt 和 Twitter 上获得前 100 个海外真实付费用户。',
    type: 'consulting',
    status: 'competing',
    isStarred: false,
    targetMarket: '全职或兼职出海的程序员与独立软件团队',
    notes: '国内开发者代码能力极强，但海外社媒文案极其生硬，需要拿来即用的脚本模版和 1v1 定向修改。',
    updatedAt: '2026-10-22',
    createdAt: '2026-10-15',
  },
];

// 预置商业想法
export const INITIAL_IDEAS: BusinessIdea[] = [
  {
    id: 'idea-1',
    projectId: 'proj-ai-kb',
    title: '中小企业私有知识库一键装机箱 (软硬一体)',
    oneLiner: '采购预装 Ollama + Dify + 向量检索的高性价比迷你主机，插电即可在局域网内给全公司数十人使用。',
    type: 'b2b-software',
    tags: ['私有化部署', '企业AI', '软硬一体', '局域网'],
    targetUser: '有保密图纸/合同库的中小企业老板、技术主管',
    painPoint: '想用 AI 查几百份公司内部 PDF，但不敢把机密上传到公网，请大厂部署动辄 10-30 万预算严重超标。',
    notes: '可以先拿闲置 Mac Mini 或千元 Mini PC 进行客户样机试点。',
    externalLinks: [
      { title: 'Dify 开源项目文档', url: 'https://github.com/langgenius/dify' },
      { title: 'Ollama 本地大模型生态', url: 'https://ollama.com' },
    ],
    factLevel: 'fact',
    isStarred: true,
    createdAt: '2026-10-18',
    updatedAt: '2026-10-25',
  },
  {
    id: 'idea-2',
    projectId: 'proj-coffee-station',
    title: '晚间 19:30-21:30 社区折叠桌冷萃快闪',
    oneLiner: '利用便携保温箱，在南门散步必经之路提供低温冷萃与精酿生啤，扫码立取。',
    type: 'offline-business',
    tags: ['线下快闪', '社区消费', '低启动成本'],
    targetUser: '小区的年轻白领与遛狗居民',
    painPoint: '回家路上想喝杯新鲜现成的，点外卖需等 40 分钟且冰块融化口感变淡。',
    factLevel: 'fact',
    isStarred: true,
    createdAt: '2026-10-20',
    updatedAt: '2026-10-24',
  },
  {
    id: 'idea-3',
    projectId: 'proj-indie-consulting',
    title: '出海 14 天冷启动 Check-list 与私域陪跑',
    oneLiner: '手把手按天拆解的英文论坛获客指南 + 2 次 60 分钟视频诊断。',
    type: 'consulting',
    tags: ['独立开发', '海外推广', '高客单咨询'],
    targetUser: '有 Demo 刚上线的出海技术开发者',
    painPoint: '在海外论坛发帖总被封号，买 Google Ads 成本高且不会算 ROI。',
    factLevel: 'speculation',
    isStarred: false,
    createdAt: '2026-10-15',
    updatedAt: '2026-10-22',
  },
];

// 预置商业模式库（一个项目探索多种商业模式）
export const INITIAL_MODELS: BusinessModelOption[] = [
  {
    id: 'model-1',
    projectId: 'proj-ai-kb',
    title: '模式 A：软硬一体机一次性买断 + 年度维护费',
    targetCustomer: '资金相对充裕、偏好资产一次性固定资产报销的中小型制造与设计企业',
    valueReason: '一次性支付买断硬件设备，数据 100% 留在公司保险柜，无后续按月 token 账单担忧。',
    channels: '本地 IT 运维外包商转介绍渠道、工业园区老板微信群、地推拜访。',
    pricing: '主机硬件 + 部署交付 ¥8,800（一次性），次年起收取每年 ¥2,400 远程维护与模型升级费。',
    costSources: '迷你主机采购成本约 ¥3,200，上门安装与调试人工工时约 4 小时。',
    whyChooseYou: '比大型集成商（30万起）便宜 95% 以上，且提供本地上门交钥匙教学。',
    factLevel: 'fact',
    isPrimary: true,
    updatedAt: '2026-10-24',
  },
  {
    id: 'model-2',
    projectId: 'proj-ai-kb',
    title: '模式 B：纯上门私有化安装部署工程（客户自备硬件）',
    targetCustomer: '已有闲置服务器或 NAS 的小微软件外包团队、电商团队',
    valueReason: '不需要重复购买多余硬件，利用已有闲置资产迅速搭建企业级私有脑库。',
    channels: '技术开发者社群、V2EX、知乎技术实战教程引流。',
    pricing: '单次部署调试交付 ¥1,999，提供 30 天微信售后答疑群。',
    costSources: '纯专家时间交付成本（约 2-3 小时远程或上门）。',
    whyChooseYou: '避开复杂的 Linux 环境配置与 CUDA 显卡驱动暗坑，承诺当天交付可用。',
    factLevel: 'speculation',
    isPrimary: false,
    updatedAt: '2026-10-22',
  },
  {
    id: 'model-3',
    projectId: 'proj-coffee-station',
    title: '单杯尝鲜 + 月度轻饮打卡周卡',
    targetCustomer: '小区高频遛狗与晚间散步住户',
    valueReason: '下楼立等可取，品质远超便利店，单价仅为传统咖啡厅的 50%。',
    channels: '业主微信群、取餐处立牌、现场试饮互动。',
    pricing: '冷萃 ¥16/杯，精酿鲜啤 ¥22/杯；周卡 ¥68（包 5 杯任意冷萃）。',
    costSources: '熟豆、精酿桶、食品级瓶身及冰块物料（综合成本约 35%）。',
    whyChooseYou: '极致新鲜、零等待、与邻里主理人的温情交流体验。',
    factLevel: 'fact',
    isPrimary: true,
    updatedAt: '2026-10-23',
  },
];

// 预置产品库（支持独立原型与多版本迭代轴、多模态分类资源图/文/视频/表格）
export const INITIAL_PRODUCTS: ProductPrototype[] = [
  {
    id: 'prod-lume',
    name: 'LUME · 光的另一种形态',
    subtitle: '以产品为中心的多模态叙事实录，用具象化沉淀为商业验证提速。讲好每一个产品的故事。',
    type: 'physical',
    statusText: '验证中',
    factLevel: 'speculation',
    description: '通过球形微漫反射结构与重力感应无级调光，将硬核工业光学消解为静谧的空间情绪灯具。',
    coverImage: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1200&q=80',
    demoUrl: 'https://forma.design/prototype/lume',
    repoOrDocUrl: 'https://docs.forma.design/lume-spec',
    heroBanner: {
      slogan: '让光，以更自由的方式存在。',
      subSlogan: '一粒为导向流出设计融合与探索过程。几何、发明、也把硬核技术，消解成一种空间与心境。',
      actionText: '探索产品故事',
      image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1200&q=80',
    },
    pillars: [
      {
        number: '01',
        title: '柔和的光学语言',
        desc: '虚拟动态光晕与漫反射流光，营造自然、宁静的空间包裹感。',
      },
      {
        number: '02',
        title: '榫卯化组合方式',
        desc: '建筑美学与便携结构打磨，随意调转不同角度投射角度。',
      },
      {
        number: '03',
        title: '直觉化交互体验',
        desc: '触感调光与重力感应感应，让操作自然融入空间呼吸。',
      },
    ],
    features: [
      '微漫反射双色温 OLED 光学引擎 (2700K - 6500K)',
      '全榫卯极简装配无外露螺丝结构',
      '重力阻尼感应微倾调光算法',
      '支持 Qi 磁吸快充底座与 18 小时离线续航',
    ],
    versions: [
      {
        version: 'V0.1',
        date: '2026-10-08',
        changes: '首个 3D 打印光晕折射手板验证',
        reason: '测试球形漫射罩在 2700K 暖光下的透光均匀度',
        feedback: '透光存在明显颗粒感与接缝暗影，需更换光学级聚碳酸酯材质。',
      },
      {
        version: 'V0.5',
        date: '2026-10-18',
        changes: '加入重力感应滚珠无级调光模块与一体铝合金立柱',
        reason: '消除传统机械旋钮对整体几何美感的破坏',
        feedback: '倾斜调光体验极具仪式感，获得首批 12 位设计师内测全票好评。',
      },
      {
        version: 'V0.8',
        date: '2026-10-25',
        changes: '固化开模 BOM 物料清单与小批量试产供应链协议',
        reason: '为上线众筹平台做好产能与成本锁定',
        feedback: '单台硬件综合物料成本成功控制在 185 元以内，具备 68% 商业毛利空间。',
      },
    ],
    resources: [
      {
        id: 'res-lume-img-1',
        type: 'image',
        title: '产品视觉与材质表达',
        description: '产品视觉语言 · 工艺受众分析与表面微喷砂质感呈现',
        formatTag: 'SVG / 设计草图 · 2026.10.22',
        url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1200&q=80',
        thumbnail: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80',
        tags: ['视觉设计', '材质工艺', '极简美学'],
        createdAt: '2026-10-22',
      },
      {
        id: 'res-lume-vid-1',
        type: 'video',
        title: 'LUME / 形态与光影短片',
        description: '完整视觉概念短片 00:23 · 动态呼吸光效与暗场空间渲染',
        formatTag: 'MP4 / 影音 · 2026.10.20',
        videoDuration: '00:23',
        videoResolution: '4K Cinema',
        thumbnail: 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=600&q=80',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        tags: ['概念短片', '光影渲染', '动态演示'],
        createdAt: '2026-10-20',
      },
      {
        id: 'res-lume-doc-1',
        type: 'document',
        title: '产品定义与设计说明 (PRD)',
        description: '核心定位、目标用户、光学工程指标与极简技术边界',
        formatTag: 'DOCUMENT / 4 页 · 2026.10.18',
        docFormat: 'markdown',
        docContent: `# LUME 产品定义与设计规格说明书 (PRD)

### 1. 概念哲学与设计原点
现代人生活在充斥着刺眼直射光的屏幕世界中。LUME 的诞生是为了重新找回“火光”般温存的自然包裹感。
- **形态隐喻**：悬停于空间的微型天体。
- **交互隐喻**：像抚摸温水一般调节光的强度与呼吸节奏。

### 2. 硬件光学系统规范
1. **光源矩阵**：32 颗全光谱低蓝光 CRI>98 Ra LED。
2. **导光系统**：微米级激光打孔反射杯，92% 漫透光率无眩光。
3. **传感器**：意法半导体 6 轴超低功耗惯性测量单元 (IMU)。

### 3. 用户体验心智模型
- **轻抬即亮**：检测到拿起动作时以 1.2 秒缓释渐亮。
- **左右微倾**：轻微倾斜机身顺滑切换色温 (晨光 3000K ↔ 专注 5000K)。`,
        tags: ['PRD', '设计规范', '光学工程'],
        createdAt: '2026-10-18',
      },
      {
        id: 'res-lume-tab-1',
        type: 'table',
        title: '成本与产品参数 (BOM)',
        description: '一次性供应链选型与小批量 1000 套物料成本清单',
        formatTag: 'CSV / 硬件参数表 · 2026.10.17',
        tableColumns: [
          { key: 'item', label: '零部件名称', width: '150px' },
          { key: 'spec', label: '材料规格与型号', width: '220px' },
          { key: 'qty', label: '单机用量', width: '80px', align: 'center' },
          { key: 'cost', label: '采购单价 (元)', width: '120px', align: 'right' },
          { key: 'supplier', label: '供应商资质', width: '150px' },
        ],
        tableRows: [
          { item: '光学漫反射球罩', spec: '高透光学聚碳酸酯 (无缝注塑)', qty: 1, cost: '¥38.5', supplier: '东莞精密光学厂' },
          { item: '6063 航空铝立柱', spec: 'CNC 精雕 + 180# 阳极氧化喷砂', qty: 1, cost: '¥46.0', supplier: '深圳五金制品厂' },
          { item: '定制全光谱柔光板', spec: 'CRI>98 双色温 LED 贴片铝基板', qty: 1, cost: '¥22.0', supplier: '佛山照明供应链' },
          { item: '主控芯片及驱动板', spec: '低功耗 MCU + 独立线性恒流 IC', qty: 1, cost: '¥28.5', supplier: '核心元器件代理' },
          { item: '高密度聚合物电芯', spec: '4000mAh 聚合物锂电 (UN38.3 认证)', qty: 1, cost: '¥24.0', supplier: '欣旺达原厂直供' },
          { item: '无线快充接收模块', spec: 'Qi 标准 10W 磁吸充电模组', qty: 1, cost: '¥14.0', supplier: '标准公模采购' },
          { item: '定制环保纸塑包装', spec: '甘蔗浆可降解一体成型礼盒', qty: 1, cost: '¥12.0', supplier: '绿色包装印刷厂' },
        ],
        tags: ['BOM清单', '成本模型', '供应链'],
        createdAt: '2026-10-17',
      },
      {
        id: 'res-lume-int-1',
        type: 'image',
        title: '光阁交互 / 在线体验',
        description: '可视化光晕参数可交互产品原型 · 倾斜与阻尼触控模拟',
        formatTag: 'INTERACTIVE / DEMO · 2026.10.16',
        url: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1200&q=80',
        thumbnail: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=600&q=80',
        tags: ['交互原型', '在线体验', '用户触感'],
        createdAt: '2026-10-16',
      },
      {
        id: 'res-lume-img-2',
        type: 'image',
        title: '产品结构与尺寸草图',
        description: '精密结构件 · 工程设计装配尺寸与公差标注草图',
        formatTag: 'SVG / 结构图 · 2026.10.15',
        url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
        thumbnail: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
        tags: ['工程图纸', '装配结构', '尺寸公差'],
        createdAt: '2026-10-15',
      },
      {
        id: 'res-lume-img-3',
        type: 'image',
        title: '空间场景 / Morning Ritual',
        description: '晨间宁静生活环境实机质感呈现 · 书桌与床头氛围伴侣',
        formatTag: 'JPG / 场景图 · 2026.10.14',
        url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80',
        thumbnail: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=600&q=80',
        tags: ['空间美学', '真实场景', '生活方式'],
        createdAt: '2026-10-14',
      },
      {
        id: 'res-lume-doc-2',
        type: 'document',
        title: '用户访谈与机会洞察报告',
        description: '深度访谈 12 位自由职业者与夜间阅读创作者的心声萃取',
        formatTag: 'DOCUMENT / 调研 · 2026.10.12',
        docFormat: 'markdown',
        docContent: `# LUME 首期用户深度访谈记录

### 核心洞察摘要
1. **痛点 1：夜间按键破坏心境**
   > “半夜醒来想喝水，摸黑找开关总会按得很响，或者突然亮瞎眼，整个人瞬间清醒睡不着。”
2. **痛点 2：传统台灯太工业冰冷**
   > “大部分专业护眼台灯像机械臂手术台，缺少陪伴感和桌面治愈感。”
3. **付费意愿验证**：
   - 定价在 ¥399~¥499 区间时，83% 的受访者表示会作为礼物或犒劳自己的好物购入。`,
        tags: ['用户访谈', '需求洞察', '商业验证'],
        createdAt: '2026-10-12',
      },
      {
        id: 'res-lume-web-1',
        type: 'image',
        title: '工业设计灵感参考 (Moodboard)',
        description: '包豪斯几何灯具与现代北欧极简家居灵感图版',
        formatTag: 'WEB LINK / 外部灵感 · 2026.10.11',
        url: 'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=1200&q=80',
        thumbnail: 'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=600&q=80',
        tags: ['设计灵感', '情绪板', '美学溯源'],
        createdAt: '2026-10-11',
      },
      {
        id: 'res-lume-tab-2',
        type: 'table',
        title: '商业定价与毛利交付核算表',
        description: '零售价、渠道佣金、包装物流与阶梯毛利率测算模型',
        formatTag: 'CSV / 选型全面表 · 2026.10.10',
        tableColumns: [
          { key: 'channel', label: '分发销售渠道', width: '140px' },
          { key: 'retailPrice', label: '终端零售价', width: '120px', align: 'right' },
          { key: 'cost', label: '综合物料+包装', width: '130px', align: 'right' },
          { key: 'platformFee', label: '佣金物流费', width: '110px', align: 'right' },
          { key: 'profit', label: '单台毛利润', width: '120px', align: 'right' },
          { key: 'margin', label: '净毛利率', width: '100px', align: 'center' },
        ],
        tableRows: [
          { channel: '独立站 / 品牌官网直销', retailPrice: '¥469', cost: '¥185', platformFee: '¥18', profit: '¥266', margin: '56.7%' },
          { channel: '小红书 / 微信社群预售', retailPrice: '¥399', cost: '¥185', platformFee: '¥24', profit: '¥190', margin: '47.6%' },
          { channel: '线下设计买手店寄售', retailPrice: '¥499', cost: '¥185', platformFee: '¥150', profit: '¥164', margin: '32.8%' },
        ],
        tags: ['毛利测算', '渠道模型', '商业闭环'],
        createdAt: '2026-10-10',
      },
    ],
    updatedAt: '2026-10-25',
    createdAt: '2026-10-08',
  },
  {
    id: 'prod-ai-box',
    projectId: 'proj-ai-kb',
    name: '星识匣 (StarKB Box) 局域网 AI 一体机原型',
    type: 'software',
    description: '封装 Linux 基础系统、Ollama 7B/14B 量化模型、Doc2Vector 本地解析器及网页端内网 Web UI。',
    coverImage: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80',
    demoUrl: 'http://192.168.1.108:3000 (内网测试节点)',
    repoOrDocUrl: 'https://docs.starmap.local/starkb-handbook',
    features: [
      '局域网多端免安装访问 (内网IP一键打开)',
      '支持 PDF / Word / Excel / Markdown 批量上传与分块',
      '精准标注文档来源页码与段落定位引用',
      '员工部门权限隔离 (财务/行政/研发独立知识库)',
    ],
    resources: [
      {
        id: 'res-ai-img-1',
        type: 'image',
        title: '局域网一体机系统整体拓扑与网络架构图',
        description: '终端直连内网千兆交换机，数据零外溢，支持多部门内网并发访问。',
        url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80',
        thumbnail: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=400&q=80',
        tags: ['架构图', '网络拓扑', '内网安全'],
        createdAt: '2026-10-22',
      },
      {
        id: 'res-ai-img-2',
        type: 'image',
        title: 'StarKB Web UI 核心知识库问答交互原型图',
        description: '高保真暗色/亮色适配界面，带段落逐字高亮溯源与置信度评分指示条。',
        url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
        thumbnail: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=400&q=80',
        tags: ['UI原型', '交互设计', '高保真'],
        createdAt: '2026-10-23',
      },
      {
        id: 'res-ai-doc-1',
        type: 'document',
        title: 'StarKB Box 核心产品需求文档 (PRD v1.0)',
        description: '包含硬件规格边界、大模型量化参数调优、多租户向量隔离逻辑与交付安全规范。',
        docFormat: 'markdown',
        docContent: `# StarKB Box 产品需求规格书 (PRD v1.0)

## 1. 产品定位与目标
- **核心定位**：专为中小型制造业、外贸律所量身打造的“开箱即用”局域网 AI 知识问答硬件一体机。
- **核心价值**：绝不联网、物理级数据不出厂区、免除大厂几十万私有化定制实施壁垒。

## 2. 软件运行架构规范
1. **底层操作系统**：Ubuntu Server 24.04 LTS 精简定制版，关闭外部公网端口。
2. **大模型推理引擎**：基于 Ollama 运行时，量化加载 Qwen2.5-7B-Instruct-Q4_K_M。
3. **本地解析向量栈**：Doc2Vector + SQLite-VSS + BGE-Large-zh 本地向量嵌入，无需云端 API Key。

## 3. 核心功能验收清单
- [x] 支持 PDF、DOCX、XLSX、TXT、MD 拖拽秒级分块与构建向量索引
- [x] 回答必须附带原文出处：文档名 + 对应页码 + 命中原文段落对照
- [x] 局域网 DHCP 自动分配固定 IP，任意浏览器输入即可打开免登录使用
- [x] 每日凌晨 02:00 自动执行本地向量库冷备份与增量日志旋转`,
        tags: ['PRD', '技术架构', '交付标准'],
        createdAt: '2026-10-24',
      },
      {
        id: 'res-ai-doc-2',
        type: 'document',
        title: '客户现场私有化部署自检与快速排错手册',
        description: '用于现场实施人员或客户企业管理员自主维保的标准操作规程。',
        docFormat: 'markdown',
        docContent: `# StarKB 一体机现场部署与常见故障排查 SOP

### 1. 初次上架通电检查
1. 接入 220V 稳压电源，连接标准千兆 RJ45 网线至企业核心交换机端口。
2. 开机观察前面板指示灯：
   - 绿色常亮：底层容器与模型服务已正常启动。
   - 蓝色闪烁：正在同步加载 7B 显存权重。

### 2. 常见问题排查
- **现象 A：内网打不开 Web 页面**
  - 排查：检查主机是否与客户端处于同一局域网网段 (如 192.168.1.xxx)；执行 \`ping 192.168.1.108\` 测试链路。
- **现象 B：解析 100 页大文档时内存占用高**
  - 处理：默认配置并发任务数上限为 2，系统会自动排队解析，无需手动干预。`,
        tags: ['SOP', '维保手册', '现场部署'],
        createdAt: '2026-10-25',
      },
      {
        id: 'res-ai-vid-1',
        type: 'video',
        title: '局域网秒级检索 500页技术合同问答操作演示 Demo',
        description: '真实录制展示从拖拽 500 页机密合同到 AI 3秒内准确定位违约金条款的全流程。',
        videoDuration: '01:45',
        videoResolution: '1080P 60FPS',
        thumbnail: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=600&q=80',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        tags: ['操作演示', '性能实测', '客户验证'],
        createdAt: '2026-10-24',
      },
      {
        id: 'res-ai-tab-1',
        type: 'table',
        title: '一体机软硬件选型与物料成本清单 (BOM)',
        description: '详细核算整机硬件 BOM 物料采购成本、渠道与供货周期，综合硬件毛利率 62%。',
        tableColumns: [
          { key: 'category', label: '物料分类', width: '110px' },
          { key: 'name', label: '规格型号与品牌', width: '220px' },
          { key: 'qty', label: '数量', width: '70px', align: 'center' },
          { key: 'unitPrice', label: '采购单价 (元)', width: '120px', align: 'right' },
          { key: 'subtotal', label: '小计 (元)', width: '110px', align: 'right' },
          { key: 'supplier', label: '供货渠道 / 周期', width: '150px' },
        ],
        tableRows: [
          { category: '计算核心', name: 'AMD Ryzen 7 8845HS 迷你工控主机', qty: 1, unitPrice: '¥2,150', subtotal: '¥2,150', supplier: '核心渠道代理 (现货)' },
          { category: '运行内存', name: '英睿达 DDR5 5600MHz 32GB (16G*2)', qty: 2, unitPrice: '¥290', subtotal: '¥580', supplier: '品牌原厂直供 (2天)' },
          { category: '高速存储', name: '致态 PC005 1TB NVMe M.2 固态硬盘', qty: 1, unitPrice: '¥420', subtotal: '¥420', supplier: '京东企业采购 (次日达)' },
          { category: '定制外壳', name: '星识匣定制喷砂铝合金阳极氧化外壳', qty: 1, unitPrice: '¥180', subtotal: '¥180', supplier: '东莞五金加工厂 (批采)' },
          { category: '供电组件', name: '航嘉 19V/6.32A 120W 医疗级电源适配器', qty: 1, unitPrice: '¥95', subtotal: '¥95', supplier: '常备耗材仓' },
          { category: '系统封装', name: 'Linux 定制离线系统与自愈镜像刷写', qty: 1, unitPrice: '¥0', subtotal: '¥0', supplier: '自研技术脚本' },
        ],
        tags: ['BOM清单', '成本核算', '供应链'],
        createdAt: '2026-10-23',
      },
      {
        id: 'res-ai-tab-2',
        type: 'table',
        title: '企业客户部署规格与分级商业定价对照表',
        description: '三种差异化交付方案对照表，明确功能边界、支持人数与服务承诺。',
        tableColumns: [
          { key: 'tier', label: '版本套餐', width: '110px' },
          { key: 'target', label: '适用企业规模', width: '130px' },
          { key: 'hardware', label: '硬件配置算力', width: '160px' },
          { key: 'capacity', label: '并发与并发人数', width: '130px' },
          { key: 'price', label: '硬件买断费', width: '110px', align: 'right' },
          { key: 'support', label: '次年维保服务费', width: '130px', align: 'right' },
        ],
        tableRows: [
          { tier: '轻量探索版', target: '小微工作室 (1-10人)', hardware: 'AMD 8845HS + 32G 内存', capacity: '支持 5 人同时问答', price: '¥5,800', support: '¥800/年 (按需)' },
          { tier: '标准企业版', target: '中型部门 (10-50人)', hardware: 'AMD 8845HS + 64G 内存', capacity: '支持 20 人并发检索', price: '¥9,800', support: '¥1,500/年 (含备件)' },
          { tier: '旗舰集群版', target: '高负载企业 (50-200人)', hardware: '双主机双机热备集群', capacity: '支持 60 人并发高吞吐', price: '¥19,800', support: '¥3,000/年 (上门维保)' },
        ],
        tags: ['定价方案', '商业模式', '客户分级'],
        createdAt: '2026-10-25',
      },
    ],
    versions: [
      {
        version: 'V0.1',
        date: '2026-10-18',
        changes: '在树莓派上测试部署 3B 小模型',
        reason: '验证最低成本硬件可行性',
        feedback: '响应速度太慢（每秒仅 2 个字），回答长文档直接卡死，硬件算力严重不足。',
      },
      {
        version: 'V0.2',
        date: '2026-10-22',
        changes: '切换至 AMD 8845HS 迷你主机 + 32G 内存，量化加载 7B 中文大模型',
        reason: '兼顾整机体积、功耗与推理速度',
        feedback: '推理速度大幅提升至 25 token/s，客户现场测试 100 页合同问答效果惊艳。',
      },
      {
        version: 'V1.0',
        date: '2026-10-25',
        changes: '加入一键重置脚本与自动每日增量备份脚本，固化交付标准手册',
        reason: '降低交付后维护门槛，便于让非技术客户也能自行重启维护',
        feedback: '首家试点制造厂已稳定运行 3 天无故障。',
      },
    ],
    factLevel: 'fact',
    updatedAt: '2026-10-25',
    createdAt: '2026-10-18',
  },
  {
    id: 'prod-coffee-cart',
    projectId: 'proj-coffee-station',
    name: '移动露营折叠轻饮站',
    type: 'physical',
    description: '由便携折叠桌、高保冷专业保温箱、暖光氛围灯牌与铝合金黑胶展架组成的快闪工作站。',
    coverImage: 'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?auto=format&fit=crop&w=800&q=80',
    features: [
      '5 分钟极速展开与收拢',
      '无电环境运行（全套蓄电池驱动暖光灯与出液龙头）',
      '食品级便携分装玻璃瓶',
    ],
    resources: [
      {
        id: 'res-coffee-img-1',
        type: 'image',
        title: '移动露营工作站 5分钟极速折叠收纳结构图',
        description: '包含模块化军绿箱体、双层实木台面支架与便携后备箱装载设计。',
        url: 'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?auto=format&fit=crop&w=1200&q=80',
        thumbnail: 'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?auto=format&fit=crop&w=400&q=80',
        tags: ['结构设计', '便携折叠', '工业实操'],
        createdAt: '2026-10-21',
      },
      {
        id: 'res-coffee-img-2',
        type: 'image',
        title: '夜间暖光氛围立牌与黑胶展架现场实景渲染',
        description: '暖色 3000K 氛围灯箱，形成社区南门散步人流聚集点，提供松弛社交场。',
        url: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1200&q=80',
        thumbnail: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=400&q=80',
        tags: ['灯光美学', '氛围设计', '社区场景'],
        createdAt: '2026-10-22',
      },
      {
        id: 'res-coffee-doc-1',
        type: 'document',
        title: '社区晚间快闪运营标准化 SOP 指南',
        description: '含选址动线、社群每日预定时间表、物业协同破冰、食品保鲜与应急预案。',
        docFormat: 'markdown',
        docContent: `# 社区轻饮快闪运营标准作业程序 (SOP)

### 1. 晚间营业时间线
- **18:30 - 18:50**：骑行到达小区南门绿道交汇处，5 分钟展开桌台与保温箱。
- **18:50 - 19:30**：打开暖光灯牌与精酿出酒管，开始核销业主群白天预售订单。
- **19:30 - 21:00**：散步客流高峰期，主动提供 30ml 迷你试饮杯邀请品鉴。
- **21:00 - 21:15**：清点售出数量，收拢设备，清理场地垃圾并拍照发给物业管家。

### 2. 关键卫生与体验标准
1. 所有试饮杯统一使用可降解牛皮小纸杯，配备专用垃圾收纳桶。
2. 冷萃咖啡与精酿必须全程保持在 2°C - 4°C 恒温保温箱内，出液前后酒精棉消毒出酒嘴。`,
        tags: ['运营SOP', '服务规范', '社区实操'],
        createdAt: '2026-10-22',
      },
      {
        id: 'res-coffee-vid-1',
        type: 'video',
        title: '工作站全套设备开箱与单人 3分钟快速搭建演示',
        description: '实拍演示一人单手展开折叠铝合金架、铺设实木板与开启自供电氛围灯的全过程。',
        videoDuration: '00:58',
        videoResolution: '4K 超清实拍',
        thumbnail: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=600&q=80',
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        tags: ['搭建过程', '单人极简', '快闪实录'],
        createdAt: '2026-10-23',
      },
      {
        id: 'res-coffee-tab-1',
        type: 'table',
        title: '快闪硬件设备与一次性投资支出清单',
        description: '全套便携快闪轻资产设备清单，总启动资金仅需 ¥1,620 元，回本周期预计 1.5 周。',
        tableColumns: [
          { key: 'item', label: '采购项目', width: '160px' },
          { key: 'spec', label: '型号规格与材质', width: '200px' },
          { key: 'qty', label: '数量', width: '70px', align: 'center' },
          { key: 'price', label: '实付单价', width: '110px', align: 'right' },
          { key: 'total', label: '小计 (元)', width: '110px', align: 'right' },
          { key: 'purpose', label: '核心功用', width: '150px' },
        ],
        tableRows: [
          { item: '户外折叠露营蛋卷桌', spec: '航空铝合金加厚 120*60cm', qty: 1, price: '¥210', total: '¥210', purpose: '核心承重台面' },
          { item: '高保冷聚氨酯专业保温箱', spec: '28L 48小时长效保冷', qty: 1, price: '¥280', total: '¥280', purpose: '保持 2-4°C 恒温口感' },
          { item: '便携大容量户外磷酸铁锂电源', spec: '200W / 150Wh 轻量版', qty: 1, price: '¥460', total: '¥460', purpose: '驱动暖光灯带与出液泵' },
          { item: '定制暖光磁吸发光灯箱立牌', spec: '30*40cm 亚克力暖光 3000K', qty: 1, price: '¥190', total: '¥190', purpose: '夜间视觉地标聚集人气' },
          { item: '高硼硅食品级分装冷萃玻璃瓶', spec: '350ml 密封螺纹铝盖 (带贴纸)', qty: 100, price: '¥3.2', total: '¥320', purpose: '预分装外带容器' },
          { item: '便携不锈钢出酒水龙头与硅胶管', spec: '食品级 304 不锈钢快插口', qty: 2, price: '¥80', total: '¥160', purpose: '现场打酒试饮仪式感' },
        ],
        tags: ['硬件投资', '设备清单', '超轻资产'],
        createdAt: '2026-10-21',
      },
      {
        id: 'res-coffee-tab-2',
        type: 'table',
        title: '首周客流、试饮转化与每日毛利核算表',
        description: '连续5天晚间实测营运数据统计，印证“先试饮后买单”对单日销售转化率的显著拉动。',
        tableColumns: [
          { key: 'date', label: '营运日期', width: '110px' },
          { key: 'visitors', label: '散步客流 (人)', width: '120px', align: 'right' },
          { key: 'tasting', label: '试饮人次 (杯)', width: '120px', align: 'right' },
          { key: 'orders', label: '实售单数 (瓶)', width: '120px', align: 'right' },
          { key: 'revenue', label: '营业额 (元)', width: '120px', align: 'right' },
          { key: 'cost', label: '原料物料成本', width: '120px', align: 'right' },
          { key: 'profit', label: '净毛利 (元)', width: '120px', align: 'right' },
          { key: 'rate', label: '毛利率', width: '90px', align: 'center' },
        ],
        tableRows: [
          { date: '10月20日 (周一)', visitors: '180', tasting: '15', orders: '6', revenue: '¥96', cost: '¥34', profit: '¥62', rate: '64.5%' },
          { date: '10月21日 (周二)', visitors: '210', tasting: '28', orders: '14', revenue: '¥248', cost: '¥82', profit: '¥166', rate: '66.9%' },
          { date: '10月22日 (周三)', visitors: '240', tasting: '36', orders: '22', revenue: '¥396', cost: '¥128', profit: '¥268', rate: '67.6%' },
          { date: '10月23日 (周四)', visitors: '260', tasting: '42', orders: '31', revenue: '¥558', cost: '¥179', profit: '¥379', rate: '67.9%' },
          { date: '10月24日 (周五)', visitors: '350', tasting: '58', orders: '46', revenue: '¥842', cost: '¥265', profit: '¥577', rate: '68.5%' },
        ],
        tags: ['毛利测算', '转化漏斗', '经营实录'],
        createdAt: '2026-10-25',
      },
    ],
    versions: [
      {
        version: 'V0.1',
        date: '2026-10-21',
        changes: '普通塑料泡沫箱 + 手写硬纸板招牌',
        reason: '第一天极简验证客流与支付意愿',
        feedback: '泡沫箱显得不卫生廉价，部分白领路过驻足但犹豫没有购买。',
      },
      {
        version: 'V0.2',
        date: '2026-10-23',
        changes: '更换为军绿色露营收纳箱 + 木质顶盖与暖光立牌，增加样品试饮小纸杯',
        reason: '提升视觉信任感与精致生活方式氛围',
        feedback: '试饮转化率直接从 30% 飙升至 85%，当晚 18 瓶全部售罄。',
      },
    ],
    factLevel: 'fact',
    updatedAt: '2026-10-24',
    createdAt: '2026-10-20',
  },
];

// 预置竞品研究档案（区分已确认事实与 AI 推测，附带来源与真实差评）
export const INITIAL_COMPETITORS: CompetitorItem[] = [
  {
    id: 'comp-1',
    projectId: 'proj-ai-kb',
    name: '某头部企服知识库商业云平台',
    website: 'https://example-saas-enterprise.com',
    targetUsers: '中大型企业 IT 部门、上市公司协同办公',
    features: '全套云端 SaaS，集成飞书/钉钉，多模型混合路由与企业权限树',
    pricing: '基础版 ¥19,800/年 (限10人)，私有化买断版 ¥280,000 起',
    businessModel: '年费订阅 + 昂贵的私有化定制实施交付费',
    channels: '直销大客户销售团队 + 代理商体系 + 百度竞价广告',
    userComplaints: '价格过于昂贵，小团队完全用不起；公网云端版本仍然让制造业对核心工艺图纸泄密心存芥蒂；实施周期长达 2 个月。',
    positioning: '高端头部品牌，重定制大客户路线',
    sourceUrl: 'https://example-saas-enterprise.com/pricing',
    collectedDate: '2026-10-23',
    factLevel: 'fact',
    verifiedFacts: [
      '官方公开报价单：私有化实施报价确为 28 万元起步',
      '必须配备专用机房与企业级服务器（要求至少 24G 显存专业卡）',
      '销售周期通常在 45-90 天之间',
    ],
    aiSpeculations: [
      '头部平台对 10 万元以下的小单极不重视，留给轻量交付者巨大的缝隙市场。',
      '其销售人员背负高额提成，无法下场服务几千元预算的长尾中小客户。',
    ],
    unverifiedQuestions: [
      '中小企业是否真的能在没有复杂权限树的情况下接受单一管理员模式？',
    ],
  },
  {
    id: 'comp-2',
    projectId: 'proj-ai-kb',
    name: '淘宝/咸鱼第三方远程安装私活',
    website: 'https://m.tb.cn/search?q=ollama私有化部署',
    targetUsers: '个人折腾玩家、预算极低的学生与极客',
    features: '通过向日葵/TeamViewer 远程协助在客户电脑上跑通命令',
    pricing: '¥80 - ¥300 一次性服务',
    businessModel: '个人按次淘宝接单',
    channels: '淘宝搜索自然流、闲鱼引流',
    userComplaints: '没有后续维护，电脑一重启或重装系统就挂掉；服务态度全凭个人心情；完全不懂企业文档清洗逻辑。',
    positioning: '超低端个人代跑脚本',
    sourceUrl: 'https://m.tb.cn',
    collectedDate: '2026-10-24',
    factLevel: 'fact',
    verifiedFacts: [
      '淘宝销量最高的技术服务月销 300+ 单，证明市场对本地化部署需求极其旺盛',
      '客户评价中频繁出现“重启后不知怎么开机启动”和“报错没人管”的差评',
    ],
    aiSpeculations: [
      '企业客户绝不愿把核心内网向向日葵个人技术随意开放，缺乏商业主体信任背书。',
    ],
    unverifiedQuestions: [
      '将服务正规化、附带一年售后维保合同后，客户愿为此溢价至几千元吗？',
    ],
  },
];

// 预置现实阻碍与风险评估（聚焦真实落地困难：资金、账期、交付、资质）
export const INITIAL_RISKS: RiskItem[] = [
  {
    id: 'risk-1',
    projectId: 'proj-ai-kb',
    category: 'payment_cycle',
    title: '中小企业客户以“未完全符合预期”为由拖欠尾款',
    condition: '若合同约定“验收完成后支付 50% 尾款”，且验收指标定义模糊。',
    impact: '现金流被垫资压垮，前期采购硬件的几千元无法回笼。',
    evidence: 'B2B 软件交付历史上超过 40% 的纠纷来源于合同期未界定大模型的“幻觉边界”，客户认为 AI 答错一次就是验收不合格。',
    mitigation: '坚决执行“硬件款全款预付 + 软件部署定金 50%”，且合同明确注明大模型概率统计特性与验收基准测试集。',
    lowCostValidation: '在给第一家客户出具合同时，坚持该付款条款，观察客户是否强烈反对。',
    status: 'identified',
    factLevel: 'fact',
    updatedAt: '2026-10-25',
  },
  {
    id: 'risk-2',
    projectId: 'proj-ai-kb',
    category: 'fulfillment',
    title: '客户内部非结构化文档极其混乱导致解析检索准确率崩盘',
    condition: '企业丢过来的几百份 PDF 都是老旧扫描件或包含极其复杂的跨页表格。',
    impact: 'AI 搜索结果错乱，客户当场认为产品是玩具并失去信心。',
    evidence: '实地抽样一家外贸制造厂的文档，发现 60% 是手机拍照的模糊图片型 PDF。',
    mitigation: '内置本地 OCR 清洗流水线，且在签约前增加“先提供 3 份代表性样品文档做前期适配诊断”的准入环节。',
    lowCostValidation: '先拿 5 家目标企业的真实样本文档进行离线分块测试，记录准确率。',
    status: 'testing',
    factLevel: 'fact',
    updatedAt: '2026-10-24',
  },
  {
    id: 'risk-3',
    projectId: 'proj-coffee-station',
    category: 'compliance',
    title: '小区物业或城管巡查以“占道无证摆摊”为由进行驱赶与没收',
    condition: '在未取得物业保洁与安保主管共识前，在主要道路摆出大桌椅。',
    impact: '当晚测试直接中断，设备物料面临罚款或损失。',
    evidence: '首日快闪进行到 21:15 时，保安队长当场上前警告要求限时撤除。',
    mitigation: '改为“极致便携即走”的露营手提箱形态；主动给物业安保主管赠送熟豆试饮，约定只在非主干道侧缘临时停放 2 小时。',
    lowCostValidation: '在出摊前主动拿着咖啡拜访物业主管，测试其态度底线。',
    status: 'mitigated',
    factLevel: 'fact',
    updatedAt: '2026-10-23',
  },
];

// 预置 AI 商业助手对话（带有深度沉淀能力）
export const INITIAL_COPILOT_MESSAGES: CoPilotMessage[] = [
  {
    id: 'msg-1',
    role: 'assistant',
    mode: 'chat',
    content: '你好！我是你的 AI 商业探索助手。我了解你当前正在研究的项目与模块。\n\n你可以随时向我发起：\n1. 💬 **自由对话**（如：“这个生意的盈利逻辑怎么算？”）\n2. 🔍 **深度研究**（如：“帮我调查类似企业AI知识库的收费标准与客户差评”）\n3. 📋 **辅助整理**（我可以帮你把分析出的竞品或风险一键保存进项目的资产库）',
    createdAt: '12:00',
  },
];

// 本地存储键
const STORAGE_PREFIX = 'starmap_biz_workbench_v2_';

export function loadAllBusinessWorkbenchData() {
  try {
    const rawProjects = localStorage.getItem(STORAGE_PREFIX + 'projects');
    const rawIdeas = localStorage.getItem(STORAGE_PREFIX + 'ideas');
    const rawModels = localStorage.getItem(STORAGE_PREFIX + 'models');
    const rawProducts = localStorage.getItem(STORAGE_PREFIX + 'products');
    const rawCompetitors = localStorage.getItem(STORAGE_PREFIX + 'competitors');
    const rawRisks = localStorage.getItem(STORAGE_PREFIX + 'risks');
    const rawMessages = localStorage.getItem(STORAGE_PREFIX + 'messages');
    const rawStocks = localStorage.getItem(STORAGE_PREFIX + 'stocks');

    let loadedProducts: ProductPrototype[] = rawProducts ? JSON.parse(rawProducts) : INITIAL_PRODUCTS;
    // 确保标杆原型 LUME 始终存在于集合中
    if (Array.isArray(loadedProducts) && !loadedProducts.some((p: any) => p.id === 'prod-lume')) {
      const lume = INITIAL_PRODUCTS.find((p) => p.id === 'prod-lume');
      if (lume) loadedProducts.unshift(lume);
    }
    if (Array.isArray(loadedProducts)) {
      loadedProducts = loadedProducts.map((p) => {
        const initP = INITIAL_PRODUCTS.find((ip) => ip.id === p.id);
        if (initP && (!p.resources || p.resources.length === 0)) {
          return {
            ...p,
            resources: initP.resources,
            coverImage: p.coverImage || initP.coverImage,
          };
        }
        return p;
      });
    }

    return {
      projects: rawProjects ? JSON.parse(rawProjects) : INITIAL_PROJECTS,
      ideas: rawIdeas ? JSON.parse(rawIdeas) : INITIAL_IDEAS,
      models: rawModels ? JSON.parse(rawModels) : INITIAL_MODELS,
      products: loadedProducts,
      competitors: rawCompetitors ? JSON.parse(rawCompetitors) : INITIAL_COMPETITORS,
      risks: rawRisks ? JSON.parse(rawRisks) : INITIAL_RISKS,
      messages: rawMessages ? JSON.parse(rawMessages) : INITIAL_COPILOT_MESSAGES,
      stocks: rawStocks ? JSON.parse(rawStocks) : INITIAL_STOCKS,
    };
  } catch (e) {
    console.error('加载工作台数据异常，使用初始数据', e);
    return {
      projects: INITIAL_PROJECTS,
      ideas: INITIAL_IDEAS,
      models: INITIAL_MODELS,
      products: INITIAL_PRODUCTS,
      competitors: INITIAL_COMPETITORS,
      risks: INITIAL_RISKS,
      messages: INITIAL_COPILOT_MESSAGES,
      stocks: INITIAL_STOCKS,
    };
  }
}

export function saveAllBusinessWorkbenchData(data: {
  projects?: BusinessProject[];
  ideas?: BusinessIdea[];
  models?: BusinessModelOption[];
  products?: ProductPrototype[];
  competitors?: CompetitorItem[];
  risks?: RiskItem[];
  messages?: CoPilotMessage[];
  stocks?: StockResearchItem[];
}) {
  try {
    if (data.projects) localStorage.setItem(STORAGE_PREFIX + 'projects', JSON.stringify(data.projects));
    if (data.ideas) localStorage.setItem(STORAGE_PREFIX + 'ideas', JSON.stringify(data.ideas));
    if (data.models) localStorage.setItem(STORAGE_PREFIX + 'models', JSON.stringify(data.models));
    if (data.products) localStorage.setItem(STORAGE_PREFIX + 'products', JSON.stringify(data.products));
    if (data.competitors) localStorage.setItem(STORAGE_PREFIX + 'competitors', JSON.stringify(data.competitors));
    if (data.risks) localStorage.setItem(STORAGE_PREFIX + 'risks', JSON.stringify(data.risks));
    if (data.messages) localStorage.setItem(STORAGE_PREFIX + 'messages', JSON.stringify(data.messages));
    if (data.stocks) localStorage.setItem(STORAGE_PREFIX + 'stocks', JSON.stringify(data.stocks));
  } catch (e) {
    console.error('保存工作台数据异常', e);
  }
}

// ==========================================
// 信息来源体系与 QuestMobile 研报数据中心
// ==========================================

// 四大分类元数据
export const DATA_SOURCE_CATEGORY_MAP: Record<
  DataSourceCategory,
  { label: string; enLabel: string; desc: string; iconBadge: string; themeColor: string; bgSoft: string; border: string }
> = {
  pro_database: {
    label: '专业数据库',
    enLabel: 'Professional Databases',
    desc: '聚焦互联网移动应用月活/日活、大模型基准、用户留存与技术量化监测',
    iconBadge: '活跃度/留存/基准量化',
    themeColor: '#0131CD',
    bgSoft: '#E8EFFF',
    border: '#C9C5FF',
  },
  research_institute: {
    label: '行业研究机构',
    enLabel: 'Industry Research Institutes',
    desc: '宏观产业调研、前沿技术预测、赛道竞争格局深度白皮书与商业价值测算',
    iconBadge: '产业白皮书/竞争全景',
    themeColor: '#0131CD',
    bgSoft: '#C9C5FF',
    border: '#C9C5FF',
  },
  startup_database: {
    label: '创业公司数据库',
    enLabel: 'Startup & Venture Databases',
    desc: '融资事件追踪、竞品估值轮次、创始团队履历背景与全球创新产品雷达',
    iconBadge: '投融资/估值/竞品雷达',
    themeColor: '#080F35',
    bgSoft: '#B9FC01',
    border: '#B9FC01',
  },
  official_platform: {
    label: '官方数据平台',
    enLabel: 'Official Data Platforms',
    desc: '国家统计局与部委权威官方口径、数字经济基础设施普及率与国家政策导向',
    iconBadge: '官方权威/宏观统计/政策',
    themeColor: '#080F35',
    bgSoft: '#C9C5FF',
    border: '#C9C5FF',
  },
};

// QuestMobile 2026年三季度中国 AI 应用报告实际数据与图表模型
export const QUEST_MOBILE_2026_Q3_REPORT = {
  reportTitle: 'QuestMobile 2026年三季度中国移动互联网与 AI 原生应用行业洞察报告',
  period: '2026 Q3 (截至2026年9月)',
  publishDate: '2026-10-18',
  sourceCredit: 'QuestMobile TRUTH 中国移动互联网数据库 & AIGC 专项监测网络',
  coreStatement:
    'QuestMobile 是中国移动互联网最权威的真实设备大数据机构。2026 年三季度最新数据披露，国内 AI 原生应用迈入「破亿级渗透与长尾变现」新分水岭，超级入口竞争趋向白热化，垂直 Agent 与工作流深度嵌入正在释放结构性商业机会。',
  // 核心大盘指标
  kpis: [
    { label: 'AI 原生 App 总活跃规模 (MAU)', value: '2.18 亿', change: '+112.5% 同比', note: '跨过 2 亿门槛，普及率翻倍' },
    { label: '主流 AI 头部应用人均单日时长', value: '28.6 分钟', change: '+38.4% 同比', note: '高频场景粘性显著提升' },
    { label: '人均单日启动次数', value: '4.8 次', change: '+42.1% 同比', note: '从尝鲜玩具向生产力工具迁移' },
    { label: '次月活跃用户留存率 (行业均值)', value: '34.2%', change: '+8.6 pct', note: '深度工作流与个性化记忆拉动留存' },
  ],
  // 核心图表 1：AI 原生 App 月活排行榜与增长率
  appRankings: [
    {
      rank: 1,
      name: '豆包',
      company: '字节跳动',
      category: '综合助手 / 多模态',
      mau: 7420,
      mauDisplay: '7,420 万',
      growthRate: '+124.6%',
      dauMauRatio: '33.2%',
      avgDailyDuration: '31.5 分钟',
      highlights: '抖音生态深度导流 + 语音通话极低延迟 + 综合泛问答心智第一',
      tags: ['国民级入口', '语音交互', '多模态'],
    },
    {
      rank: 2,
      name: 'Kimi 智能助手',
      company: '月之暗面 (Moonshot)',
      category: '长文本问答 / 深度研究',
      mau: 4160,
      mauDisplay: '4,160 万',
      growthRate: '+158.2%',
      dauMauRatio: '29.8%',
      avgDailyDuration: '36.8 分钟',
      highlights: '200万字无损长文本解析 + 学术金融深度调研首选 + 用户单次停留时长冠绝全行业',
      tags: ['深度分析', '长文档解析', '高粘性'],
    },
    {
      rank: 3,
      name: '文心一言 (文小言)',
      company: '百度',
      category: '搜索增强 / 智能体平台',
      mau: 3250,
      mauDisplay: '3,250 万',
      growthRate: '+45.8%',
      dauMauRatio: '24.1%',
      avgDailyDuration: '20.2 分钟',
      highlights: '百度搜索天然流量承接 + 丰富智能体生态赋能 + B端政企生态互通',
      tags: ['搜索引擎联动', '企业级底座', '智能体矩阵'],
    },
    {
      rank: 4,
      name: '智谱清言',
      company: '智谱 AI (Zhipu)',
      category: '通用大模型 / 视频与Agent',
      mau: 1980,
      mauDisplay: '1,980 万',
      growthRate: '+185.0%',
      dauMauRatio: '27.5%',
      avgDailyDuration: '24.6 分钟',
      highlights: 'GLM 4.0 全模态与清影视频生成联动 + 深度接入手机终端系统级智能体',
      tags: ['全模态大模型', '手机端侧集成', '高爆发'],
    },
    {
      rank: 5,
      name: '通义千问',
      company: '阿里巴巴',
      category: '办公协作 / 电商生活',
      mau: 1760,
      mauDisplay: '1,760 万',
      growthRate: '+110.4%',
      dauMauRatio: '23.0%',
      avgDailyDuration: '21.5 分钟',
      highlights: '钉钉协同办公与淘宝生态原生贯通 + 免费开源大模型生态号召力',
      tags: ['协同办公', '电商生态', '开源生态'],
    },
    {
      rank: 6,
      name: '秘塔 AI 搜索',
      company: '秘塔科技',
      category: '无广告结构化研究搜索',
      mau: 1280,
      mauDisplay: '1,280 万',
      growthRate: '+210.5%',
      dauMauRatio: '31.4%',
      avgDailyDuration: '23.1 分钟',
      highlights: '大纲化展示 + 自动引文溯源与脑图生成 + 垂直知识工作者复购与使用率极高',
      tags: ['极速结构化', '引文溯源', '黑马产品'],
    },
    {
      rank: 7,
      name: '天工 AI',
      company: '昆仑万维',
      category: '音乐音频 / 创意搜索',
      mau: 960,
      mauDisplay: '960 万',
      growthRate: '+76.4%',
      dauMauRatio: '19.8%',
      avgDailyDuration: '18.9 分钟',
      highlights: 'AI 音乐大模型特色出圈 + 创意娱乐内容生成驱动用户自传播',
      tags: ['AI音乐创作', '音视频生成', '创作者工具'],
    },
  ] as QuestMobileAppRank[],
  // 核心图表 2：不同 AI 赛道用户规模与渗透率全景
  tracks: [
    {
      trackName: '办公效率与深度知识问答',
      userScale: '1.45 亿人',
      penetrationRate: '12.2%',
      growthRate: '+142%',
      description: '大模型最硬核的刚需场景，知识总结、公文撰写、外语翻译已形成用户日常习惯。',
      representativeApps: ['豆包', 'Kimi 智能助手', '秘塔 AI 搜索', '通义千问'],
      commercialStage: '成长期',
    },
    {
      trackName: '角色扮演与情感陪伴交互',
      userScale: '4,820 万人',
      penetrationRate: '4.1%',
      growthRate: '+186%',
      description: '年轻二次元及孤独经济爆发，用户夜间活跃显著，人均单次会话轮次超过 18 轮。',
      representativeApps: ['星野', 'Glow', 'Talkie', '猫箱'],
      commercialStage: '爆发期',
    },
    {
      trackName: '视觉图像与音视频创作工具',
      userScale: '6,350 万人',
      penetrationRate: '5.3%',
      growthRate: '+98%',
      description: '电商商品图生成、短视频剪辑脚本与一键成片，为中小型创作者带来直接生产力释放。',
      representativeApps: ['即梦 AI', '剪映 AI', '美图设计室', '快手可灵'],
      commercialStage: '成长期',
    },
    {
      trackName: '编程开发与代码辅助 Agent',
      userScale: '1,180 万人',
      penetrationRate: '1.0%',
      growthRate: '+76%',
      description: '程序员与独立开发者渗透率超 65%，付费意愿最强烈的专业垂直垂直赛道。',
      representativeApps: ['通义灵码', 'Cursor', 'CodeGeeX', 'Devv AI'],
      commercialStage: '成熟期',
    },
    {
      trackName: '端侧硬件与智能穿戴互联',
      userScale: '2,900 万人',
      penetrationRate: '2.4%',
      growthRate: '+240%',
      description: 'AI 录音降噪工牌、智能眼镜、AI 辅学平板与车载语音智能体带动全新终端入口激增。',
      representativeApps: ['讯飞智能录音 App', '雷鸟 RayNeo', '蜂巢科技智能眼镜', '网易有道词典笔'],
      commercialStage: '爆发期',
    },
  ] as QuestMobileTrackData[],
  // 核心图表 3：用户使用趋势与画像洞察
  userDemographics: {
    cityTiers: [
      { tier: '一线及新一线城市', percentage: 48.6, growth: '+41.2%' },
      { tier: '二线城市', percentage: 26.8, growth: '+85.6%' },
      { tier: '三四线及以下城市', percentage: 24.6, growth: '+132.0%' },
    ],
    ageGroups: [
      { range: '18-24 岁 (高校学生/初入职场)', percentage: 36.2, preference: '作业辅导、角色扮演、创意配图' },
      { range: '25-35 岁 (职场骨干/创业者)', percentage: 42.5, preference: '工作流提效、深度研报、代码生成' },
      { range: '36-49 岁 (管理者/专业人士)', percentage: 16.1, preference: '行业洞察、商业计划书、决策咨询' },
      { range: '50 岁以上 (中老年及银发族)', percentage: 5.2, preference: '健康问答、生活常识、语音闲聊' },
    ],
    peakUsageHours: [
      { period: '上午 09:30 - 11:30', feature: '日间工作高峰 · 邮件撰写与工作流任务' },
      { period: '下午 14:30 - 17:00', feature: '深度分析高峰 · 代码调试、数据整理与方案制作' },
      { period: '晚间 21:00 - 23:45', feature: '夜间灵感与陪伴高峰 · 情感倾诉、小说创作、夜间自习' },
    ],
  },
  // 深度落地机会：中国 AI 产品的市场机会拆解
  marketOpportunities: [
    {
      id: 'opp-rag-b2b',
      title: '中小企业内部知识库私有化与轻量 Agent 代维',
      targetDomain: '企业服务 / 私有化安全',
      insight: 'QuestMobile 报告显示，企业用户对公开大模型「商业敏感数据防泄密」顾虑率达 74.8%，且 82% 的中小团队无专职 AI 工程师。',
      actionableIdea: '针对中小型设计院、律所、跨境电商提供开箱即用的本地模型+RAG私有化部署，收取 2~5 万元首付实施费 + 按年运维费。',
      targetUser: '10~100 人的专业服务业团队、咨询事务所、设计机构',
      revenueModel: '私有化部署实施费 (¥20,000~50,000) + 年度代维护升级费 (¥8,000/年)',
      relatedProjectId: 'proj-b2b-rag',
    },
    {
      id: 'opp-vertical-workflow',
      title: '垂直行业长尾工作流 Agent（避免与通用巨头正面对撞）',
      targetDomain: '垂类提效 / 行业壁垒',
      insight: '豆包、Kimi 等超级入口在泛知识问答已形成马太效应，但垂直领域（如外贸跟单邮件催收、建筑预算清单审核、抖音达人定向BD话术）无深耕。',
      actionableIdea: '打造极其具体的行业单点生产力小工具，深度绑定行业特定文件格式与业务流程，打穿单一行当。',
      targetUser: '外贸SOHO、招投标采购员、自媒体矩阵操盘手',
      revenueModel: '单席位月度/年度订阅制 (¥69~199/月)，并提供高阶模板单次付费',
    },
    {
      id: 'opp-hardware-companion',
      title: '软硬结合端侧伴侣：本地生活小场景与硬件互通',
      targetDomain: 'AIoT / 实体小生意',
      insight: 'QuestMobile 监测指出硬件互联赛道增速达 240%，是所有赛道中同比爆发最快的领域，用户极度渴望脱离冷冰冰的聊天窗口。',
      actionableIdea: '为独立咖啡馆、手作工坊定制基于微型智能体屏幕的晚间自助点单与社群互动伴侣，实现零门槛轻资产无人化运营。',
      targetUser: '社区精品咖啡店、深夜自习室、独立文创店主',
      revenueModel: '硬件终端成本出货 + 订阅制智能体云服务 (¥99/月)',
      relatedProjectId: 'proj-offline-coffee',
    },
    {
      id: 'opp-global-micro-saas',
      title: '独立开发者出海套利与差异化全球分发',
      targetDomain: '海外市场 / 现金流验证',
      insight: 'QuestMobile 数据表明国内移动端获客成本过去一年上升 46%，而海外 Product Hunt、Twitter、Reddit 上特定轻量工具支付意愿更强且链路短。',
      actionableIdea: '针对海外创作者与远程办公者开发专注某单一痛点的微型 Web 工具，前置 Stripe 支付验证真伪。',
      targetUser: '海外自由职业者、独立博主、Shopify 店主',
      revenueModel: '一次性终身买断制 ($29~$49) 或月付订阅制 ($9.9/月)',
      relatedProjectId: 'proj-indie-outbound',
    },
  ] as QuestMobileMarketOpportunity[],
};

// 全局预置信息来源体系数据库（四大分类）
export const INITIAL_DATA_SOURCES: DataSourceItem[] = [
  // --- 1. 专业数据库 (Professional Databases) ---
  {
    id: 'source-questmobile',
    name: 'QuestMobile (贵士信息)',
    shortName: 'QuestMobile',
    category: 'pro_database',
    tagline: '最适合研究中国互联网与 AI 产品的权威大数据平台',
    description:
      '中国移动互联网大数据的权威标杆，拥有全网数亿活跃移动终端的真实行为监测网络。其官方公开研报真实披露月活 (MAU)、日活 (DAU)、单日使用时长、增长率等关键经营量化指标，是中国本土 AI 原生应用与互联网产品机会研究的首选数据源。',
    bestFor: '中国本土 AI 原生应用月活排名、不同赛道用户规模、渗透率趋势、用户单日使用频次与商业化机会挖掘。',
    dataTypes: ['真实设备 MAU/DAU', '行业赛道复合增速', '用户使用时长与启动频次', '用户画像及地域分布', '行业生态竞争全景'],
    recommendedReports: [
      {
        title: '《2026年三季度中国 AI 应用与原生生态洞察报告》',
        period: '2026 Q3',
        highlight: '全面披露国内 AI 原生 App 月活梯队（豆包、Kimi等破千万量级）、赛道增长率及长尾商业机会。',
        link: 'https://www.questmobile.com.cn/research/report',
      },
      {
        title: '《中国移动互联网 2026 秋季大报告》',
        period: '2026 Q3',
        highlight: '移动互联网整体大盘、银发与年轻一代行为分化、智能硬件生态协同趋势。',
        link: 'https://www.questmobile.com.cn/research/report',
      },
      {
        title: '《中国 AI 商业化与智能体变现模式白皮书》',
        period: '2026 上半年',
        highlight: '企业级 RAG 落地难点、端侧 AI 商业化变现路径与用户付费意愿测算。',
        link: 'https://www.questmobile.com.cn/research/report',
      },
    ],
    officialUrl: 'https://www.questmobile.com.cn/',
    accessMethod: '官网「研究院」公开发布免费权威研报，微信公众号「QuestMobile」每周推送核心图表',
    rating: 5,
    isFeatured: true,
    badge: '最适合研究国内AI',
  },
  {
    id: 'source-analysys',
    name: '易观千帆 (Analysys)',
    shortName: '易观千帆',
    category: 'pro_database',
    tagline: '国内主流移动数字用户行为与行业分析平台',
    description:
      '易观旗下专注于移动应用大数据分析的平台，提供涵盖 50+ 个行业、数万款移动 App 的活跃度、行业渗透率、留存率、重合度等数据追踪。',
    bestFor: '竞品活跃用户重合度分析、用户流失与留存漏斗、移动端垂直行业排行。',
    dataTypes: ['App 活跃度监测', '独占用户率与重合度', '用户生命周期留存', '行业规模走势'],
    recommendedReports: [
      {
        title: '《中国生成式 AI 移动应用季度监测分析》',
        period: '2026 季度监测',
        highlight: '重点剖析头部 AI 应用之间重合受众流动，以及办公与娱乐场景用户交叉使用率。',
      },
    ],
    officialUrl: 'https://qianfan.analysys.cn/',
    accessMethod: '开放轻量级行业指数排行榜，官方报告可在易观分析官网获取',
    rating: 4.8,
    badge: '竞品重合度必备',
  },
  {
    id: 'source-qimai',
    name: '七麦数据 (Qimai)',
    shortName: '七麦数据',
    category: 'pro_database',
    tagline: '移动应用商店榜单、ASO 优化与下载量预估权威平台',
    description:
      '国内知名移动应用数据分析平台，涵盖 iOS App Store 与国内主流安卓市场的榜单排名、下载量与收入预估、版本迭代记录与关键词搜索指数。',
    bestFor: 'App 应用商店排行榜实时异动、竞品版本发布节奏、下载收入流水预估。',
    dataTypes: ['实时榜单排名 (免费/畅销)', '下载量与收入预估', 'ASO 关键词指数', '应用版本变更日志'],
    recommendedReports: [
      {
        title: '《国内应用商店 AI 应用下载榜与版本迭代盘点》',
        period: '月度更新',
        highlight: '统计最新上架与蹿升最快 AI 软件，揭示应用商店流量抓取技巧。',
      },
    ],
    officialUrl: 'https://www.qimai.cn/',
    accessMethod: '免费注册即可查看基础榜单与历史版本，支持多应用横向对比',
    rating: 4.7,
    badge: '应用榜单实时监测',
  },
  {
    id: 'source-similarweb',
    name: 'Similarweb',
    shortName: 'Similarweb',
    category: 'pro_database',
    tagline: '全球网站流量与数字竞争情报分析标准',
    description:
      '全球最著名的网站和数字产品流量监测工具，可清晰分析任何网站的月访问量、跳出率、平均访问时长、流量来源渠道（搜索、直接、外链、社交）及地理分布。',
    bestFor: 'AI 网页端产品（如 ChatGPT、Claude、Kimi Web 等）流量监控、独立开发者出海网站引流来源拆解。',
    dataTypes: ['网站月访问量 (Visits)', '流量渠道构成', '用户国家与地域占比', '跳出率与停留时长'],
    recommendedReports: [
      {
        title: '《Top Generative AI Websites Traffic Matrix》',
        period: '全球月度追踪',
        highlight: '全球排名前 100 生成式 AI 网站流量涨跌幅与流量来源结构变化。',
      },
    ],
    officialUrl: 'https://www.similarweb.com/',
    accessMethod: '网页端直接输入域名免费查询基础流量概况，浏览器插件即点即查',
    rating: 4.9,
    badge: '网页端流量标杆',
  },

  // --- 2. 行业研究机构 (Industry Research Institutes) ---
  {
    id: 'source-iresearch',
    name: '艾瑞咨询 (iResearch)',
    shortName: '艾瑞咨询',
    category: 'research_institute',
    tagline: '中国新经济与互联网产业深度研究的奠基者',
    description:
      '深耕中国互联网与数字经济二十余年，研究领域覆盖人工智能、金融科技、企业级 SaaS、新消费与产业互联网，提供大量高质量免费开放的研究报告与市场规模测算模型。',
    bestFor: '中国 AI 产业全景图谱、行业市场规模预测 (CAGR)、产业链上下游价值链分布。',
    dataTypes: ['产业链上下游图谱', '市场规模与 CAGR 预测', '商业模式拆解', '企业采纳意愿调查'],
    recommendedReports: [
      {
        title: '《2026年中国企业级生成式 AI 商业落地研究报告》',
        period: '2026 年度白皮书',
        highlight: '调研 500+ 中小及大型企业，揭示 B 端企业在知识库、客服与销售智能化方面的预算分配与痛点。',
        link: 'https://www.iresearch.com.cn/',
      },
      {
        title: '《中国智能硬件与具身智能产业演进展望》',
        period: '2026 半年度',
        highlight: '端侧算力芯片、消费级智能眼镜与具身智能体融合发展趋势。',
      },
    ],
    officialUrl: 'https://www.iresearch.com.cn/',
    accessMethod: '「艾瑞网」研报中心免费注册下载完整版 PDF，报告数据严谨图表精美',
    rating: 4.8,
    badge: '产业全景与市场规模',
  },
  {
    id: 'source-gartner-idc',
    name: 'IDC & Gartner (国际顶级科技智库)',
    shortName: 'IDC / Gartner',
    category: 'research_institute',
    tagline: '全球科技产业与企业级 IT 投资的风向标',
    description:
      'Gartner 的技术成熟度曲线 (Hype Cycle) 与魔力象限 (Magic Quadrant)，以及 IDC 的全球 AI 支出预测与服务器市场跟踪，是全球科技界与大型企业 CTO/CIO 的决策标尺。',
    bestFor: '技术成熟度演进阶段判断、全球大模型基础设施与云端支出预测、企业级软件选型格局。',
    dataTypes: ['技术成熟度曲线 (Hype Cycle)', '全球 IT 支出预测', '厂商魔力象限与竞争力评估', '企业 IT 战略建议'],
    recommendedReports: [
      {
        title: '《Hype Cycle for Artificial Intelligence 2026》',
        period: '2026 年度更新',
        highlight: '精准标注 Agentic AI（智能体）、具身智能、微调小模型在技术成熟度曲线上所处的位置。',
      },
      {
        title: '《IDC 全球人工智能支出与中国市场规模预测》',
        period: '2026 跟踪报告',
        highlight: '中国在 AI 软件与解决方案市场的年复合增长率及垂直行业渗透排名。',
      },
    ],
    officialUrl: 'https://www.idc.com/cn',
    accessMethod: '官方新闻稿与白皮书摘要公开发布，各大财经媒体与智库常年深度解读',
    rating: 4.9,
    badge: '全球科技战略标尺',
  },
  {
    id: 'source-caict',
    name: '中国信通院 (CAICT)',
    shortName: '中国信通院',
    category: 'research_institute',
    tagline: '国家通信与数字化领域的国家队核心智库',
    description:
      '工业和信息化部直属科研事业单位，在大模型标准、人工智能安全评估、算力互联网、数字经济测算等方面代表国家最高专业水平，牵头制定中国 AI 大模型标准体系。',
    bestFor: '中国大模型行业合规标准、技术测试评测报告、算力经济白皮书、数字经济权威核算。',
    dataTypes: ['大模型行业标准与评测基线', '算力基础设施统计', '合规与风险评测框架', '行业高质量数据集规范'],
    recommendedReports: [
      {
        title: '《人工智能白皮书 (2026年)》',
        period: '2026 年度',
        highlight: '全面总结中国人工智能产业图谱、大模型算法安全认证体系与实体经济赋能路径。',
        link: 'http://www.caict.ac.cn/',
      },
    ],
    officialUrl: 'http://www.caict.ac.cn/',
    accessMethod: '官网「科研成果 / 白皮书」栏目无门槛公开下载全文 PDF',
    rating: 5,
    badge: '国家大模型标准制定者',
  },

  // --- 3. 创业公司数据库 (Startup & Venture Databases) ---
  {
    id: 'source-itjuzi',
    name: 'IT桔子 (IT Juzi)',
    shortName: 'IT桔子',
    category: 'startup_database',
    tagline: '中国泛互联网与科技创业投资最完备的数据底座',
    description:
      '专注中国一级市场创投数据库，收录数十万家初创企业、投资机构、融资事件、独角兽榜单与关停项目公墓。对研究中国本土 AI 创业团队的融资节奏与估值有极高价值。',
    bestFor: '国内 AI 初创团队融资历史、投融资事件热度图、死亡/转型公司阻碍复盘。',
    dataTypes: ['创投融资事件与轮次', '初创公司团队履历背景', '新经济死亡公司公墓', '千里马与独角兽俱乐部'],
    recommendedReports: [
      {
        title: '《2026 中国人工智能创投年度盘点与独角兽图谱》',
        period: '2026 最新',
        highlight: '揭示获得新一轮融资的 AI 创业公司赛道分布，统计天使轮与 Pre-A 轮单笔金额中位数。',
      },
      {
        title: '《中国 AI 创业失败案例阻碍复盘报告》',
        period: '专项特辑',
        highlight: '深度拆解数十家倒在资金链断裂或场景伪需求下的 AI 团队，为商业化规避现实阻碍提供血泪镜鉴。',
      },
    ],
    officialUrl: 'https://www.itjuzi.com/',
    accessMethod: '官网支持搜索公司与融资事件，微信公众号每日发布创投早报与融资汇总',
    rating: 4.8,
    badge: '国内创投数据首选',
  },
  {
    id: 'source-crunchbase',
    name: 'Crunchbase',
    shortName: 'Crunchbase',
    category: 'startup_database',
    tagline: '全球创业公司、风险投资与商业创新的金牌名片',
    description:
      '全球最权威的创新企业数据库，汇聚硅谷及全球各地的科技初创公司、VC 基金投资组合、并购事件与出海竞品全貌。',
    bestFor: '出海项目对标全球同类产品、查看海外头部 AI 公司的融资历程与核心投资人。',
    dataTypes: ['全球初创公司估值与融资', '早期天使与 VC 投资人动态', '收购与 IPO 事件', '全球竞品自动推荐'],
    recommendedReports: [
      {
        title: '《Global AI Funding and Startup Ecosystem Report》',
        period: '季度发布',
        highlight: '统计全球 AI 领域吸金规模与早期种子轮融资活跃度变化。',
      },
    ],
    officialUrl: 'https://www.crunchbase.com/',
    accessMethod: '直接搜索初创公司名称获取公开轮次与团队信息',
    rating: 4.8,
    badge: '全球投融资标杆',
  },
  {
    id: 'source-producthunt',
    name: 'Product Hunt',
    shortName: 'Product Hunt',
    category: 'startup_database',
    tagline: '全球极客、独立开发者与创新产品的首发试金石',
    description:
      '全球最具影响力的科技产品发布平台，每天汇聚全球数百款最新 AI 工具、微型 SaaS、浏览器插件。是检验早期产品点子 (Idea) 是否被全球极客认可的最高效平台。',
    bestFor: '发现最新 AI 工具玩法、极简 MVP 冷启动验证、获取真实海外用户第一波反馈。',
    dataTypes: ['每日榜单 Upvotes 投票数', '真实极客评论与功能建议', '新品发布分类与竞品列表', '创作者故事与迭代记录'],
    recommendedReports: [
      {
        title: '《Product Hunt Weekly AI Top Products》',
        period: '每周榜单',
        highlight: '精选本周全球票数最高、最受关注的独立 AI 原型与商业小工具。',
      },
    ],
    officialUrl: 'https://www.producthunt.com/',
    accessMethod: '完全免费开放，支持根据关键词或每日排行榜浏览并试用最新产品',
    rating: 4.9,
    badge: '极客产品发掘地',
  },

  // --- 4. 官方数据平台 (Official Data Platforms) ---
  {
    id: 'source-cnnic',
    name: 'CNNIC (中国互联网络信息中心)',
    shortName: 'CNNIC',
    category: 'official_platform',
    tagline: '中国网民规模与互联网基础资源的权威官方口径',
    description:
      '中国互联网络发展状况的官方统计机构。自 1997 年起持续发布《中国互联网络发展状况统计报告》，被各级政府、学术界与联合国全面引用。',
    bestFor: '中国网民总规模、农村与城市互联网普及率、网民年龄与职业结构、AI 普及认知基准。',
    dataTypes: ['全国网民规模与普及率', '移动网络与千兆宽带接入数', '各类数字应用使用率', '数字鸿沟与各年龄段普及'],
    recommendedReports: [
      {
        title: '《第 54 次中国互联网络发展状况统计报告》',
        period: '半年度法定报告',
        highlight: '官方披露全国网民达 11 亿人，首次设立「生成式人工智能使用情况」专章，披露网民对 AI 的认知与使用比例。',
        link: 'https://www.cnnic.net.cn/',
      },
    ],
    officialUrl: 'https://www.cnnic.net.cn/',
    accessMethod: '官网免费提供历次统计报告完整 PDF 下载，数据权威无争议',
    rating: 5,
    badge: '国家级法定统计口径',
  },
  {
    id: 'source-stats-gov',
    name: '国家统计局 (NBS)',
    shortName: '国家统计局',
    category: 'official_platform',
    tagline: '中华人民共和国宏观经济、居民收支与产业统计第一官方源',
    description:
      '发布 GDP、全国居民人均可支配收入、消费支出结构、高技术制造业发展指数等宏观国民经济运行核心数据，是做大势研判与消费承载力验证的底层基石。',
    bestFor: '居民消费水平与可支配收入测算、宏观经济周期研判、线下小生意区域消费力核验。',
    dataTypes: ['居民人均可支配收入与消费支出', '高技术产业投资增长率', '全国人口结构与城镇化率', 'CPI / PPI 价格变动'],
    recommendedReports: [
      {
        title: '《国民经济和社会发展统计公报》',
        period: '年度与月度数据',
        highlight: '全面呈现宏观经济大盘、数字经济增加值及居民消费倾斜趋势。',
      },
    ],
    officialUrl: 'https://www.stats.gov.cn/',
    accessMethod: '国家数据大屏 (data.stats.gov.cn) 免费开放全维度指标交互检索与图表下载',
    rating: 5,
    badge: '国家宏观经济基石',
  },
  {
    id: 'source-miit',
    name: '工信部运行监测协调局',
    shortName: '工信部运行监测',
    category: 'official_platform',
    tagline: '中国软件与信息技术服务业月度运行权威通报',
    description:
      '工业和信息化部主管司局，按月发布全国软件与信息技术服务业、通信业经济运行情况，提供精确到亿元级的软件业务收入、云计算与大数据服务收入增速。',
    bestFor: 'B2B 软件与 SaaS 行业整体盘子测算、云计算与信息服务业增长景气度研判。',
    dataTypes: ['全国软件业务收入与利润总额', '信息技术服务 (云计算/大数据) 收入增速', '工业互联网推进成效', '省份与主要城市软件产业分布'],
    recommendedReports: [
      {
        title: '《2026 年前三季度软件业经济运行情况通报》',
        period: '2026 Q3 官方通报',
        highlight: '官方披露全国软件业务收入保持两位数稳健增长，云服务与智能化软件占比突破 30%。',
      },
    ],
    officialUrl: 'https://www.miit.gov.cn/',
    accessMethod: '工信部门户网站每月下旬定期发布监测快报，附带官方趋势图',
    rating: 4.8,
    badge: '行业经济运行官方发布',
  },
];

// ==========================================
// 页面导航站点数据集 (TechCrunch / The Information / 36氪 / 量子位 / 麦肯锡)
// ==========================================

export const SITE_CATEGORY_MAP: Record<
  SiteNavigationCategory,
  { label: string; desc: string; color: string; bg: string }
> = {
  global_tech: { label: '全球科技创投', desc: '硅谷早期创业、投融资风向与海外技术产品架构', color: '#080F35', bg: '#B9FC01' },
  exclusive_deep: { label: '独家深度调查', desc: '穿透大厂公关通稿，洞悉商业内幕与大模型未公开路线', color: '#0131CD', bg: '#E8EFFF' },
  china_innov: { label: '中国本土新经济', desc: '国内头部大厂 AI 落地、中小企业商业化与创投事件首发', color: '#0131CD', bg: '#E8EFFF' },
  ai_vertical: { label: 'AI 前沿硬核垂直', desc: '聚焦底层算法论文突破、大模型基准评测与智能体工程实践', color: '#0131CD', bg: '#C9C5FF' },
  consulting: { label: '全球战略咨询与宏观', desc: '世界顶级智库宏观产业测算、世界500强企业实践与 ROI 模型', color: '#080F35', bg: '#E8EFFF' },
};

export const NAVIGATION_SITES: NavigationSiteItem[] = [
  {
    id: 'site-techcrunch',
    name: 'TechCrunch',
    englishName: 'TechCrunch',
    url: 'https://techcrunch.com/',
    category: 'global_tech',
    categoryLabel: '全球科技创投',
    tagline: '全球科技产业与初创公司生态第一权威资讯平台',
    description:
      '自 2005 年成立以来，TechCrunch 是硅谷及全球初创公司最瞩目的曝光舞台。其报道覆盖早期种子轮到独角兽 IPO、硅谷顶尖孵化器 (Y Combinator) 毕业项目首发，以及北美主流科技巨头的战略动向。',
    intelligenceValue:
      '最适合用于观察海外最新 AI 早期创业玩法、融资估值标准，是出海独立开发者寻找产品差异化立足点与微型 SaaS 创意的首选站点。',
    frequency: '全天 24 小时高频滚动',
    region: '全球',
    brandColor: '#080F35',
    bgSoft: '#B9FC01',
    badge: '全球科技第一信源',
    channels: [
      { name: 'AI 专项频道', url: 'https://techcrunch.com/category/artificial-intelligence/', desc: '全球生成式 AI 融资与产品' },
      { name: 'Startups 创投版', url: 'https://techcrunch.com/category/startups/', desc: '初创公司首轮融资深度' },
      { name: 'Venture 资本动态', url: 'https://techcrunch.com/category/venture/', desc: '知名 VC 基金持仓与合伙人洞察' },
    ],
    recommendedTopics: ['大模型早期投资轮次', 'Agentic AI 商业化', '硅谷初创公司估值', '海外出海工具趋势'],
    rating: 5,
  },
  {
    id: 'site-the-information',
    name: 'The Information',
    englishName: 'The Information',
    url: 'https://www.theinformation.com',
    category: 'exclusive_deep',
    categoryLabel: '独家深度调查',
    tagline: '全球科技与商业精英付费必读的独家内幕调查媒体',
    description:
      '由前《华尔街日报》资深记者 Jessica Lessin 创立的高端付费深度媒体。拒绝平庸的公关通稿，以调查记者网络深度挖掘 OpenAI、Anthropic、谷歌、Meta 等科技巨头内部的高管人事地震、真实财务烧钱率、产品路线分歧与未公开战略谈判。',
    intelligenceValue:
      '穿透行业泡沫与公关包装，还原头部大模型公司真正的商业现实。适合用于战略对标、大厂竞争阻碍排查及避免踏入通用巨头的预备赛道。',
    frequency: '每日高水准独家特写',
    region: '北美 / 硅谷',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '硅谷独家内幕标杆',
    channels: [
      { name: 'AI Agenda 专栏', url: 'https://www.theinformation.com/ai', desc: '追踪全球 AI 核心领袖与独角兽' },
      { name: 'Exclusives 独家', url: 'https://www.theinformation.com/exclusives', desc: '重磅独家新闻调查' },
      { name: 'Big Tech 巨头专区', url: 'https://www.theinformation.com/big-tech', desc: '微软/谷歌/苹果深层动作' },
    ],
    recommendedTopics: ['OpenAI/Anthropic 真实营收与算力成本', '大厂并购谈判内幕', '企业级 AI 客户留存真相'],
    rating: 5,
  },
  {
    id: 'site-36kr',
    name: '36氪 (36Kr)',
    englishName: '36Kr',
    url: 'https://www.36kr.com',
    category: 'china_innov',
    categoryLabel: '中国本土新经济',
    tagline: '中国新经济与科技创投第一站，连接中国创新者与商业生态',
    description:
      '国内最核心的泛科技与创投商业媒体，也是中国创业公司首发报道和寻找早期投资人的大本营。涵盖中国本土互联网新模式、传统行业数字化转型、AI 在 B 端场景落地案例及国内一级市场创投快讯。',
    intelligenceValue:
      '了解国内本土商业语境与接地气的商业模式（如私有化部署、政企招投标、本地生活、电商代运营）。适合用于检验你的商业模式在当下中国市场的可行性。',
    frequency: '实时快讯 + 深度商业专栏',
    region: '中国本土',
    brandColor: '#0131CD',
    bgSoft: '#E8EFFF',
    badge: '本土创投第一平台',
    channels: [
      { name: 'AI 前沿与破局', url: 'https://www.36kr.com/information/ai', desc: '中国大模型落地与商业化' },
      { name: '创投氪记', url: 'https://www.36kr.com/information/startup', desc: '早期项目融资首发与路演' },
      { name: '36氪研究院 / Pro', url: 'https://36kr.com/pro', desc: '付费级深度行业报告与研报' },
    ],
    recommendedTopics: ['国内大模型私有化部署实施', '中小型企业付费意愿调查', '消费新赛道落地案例'],
    rating: 4.9,
  },
  {
    id: 'site-qbitai',
    name: '量子位 (QbitAI)',
    englishName: 'QbitAI',
    url: 'https://www.qbitai.com',
    category: 'ai_vertical',
    categoryLabel: 'AI 前沿硬核垂直',
    tagline: '专注人工智能前沿技术、产业落地与顶尖人才的科技垂直智库',
    description:
      '中国最早且最专业的硬核 AI 垂直科技媒体与智库。专注于追踪全球顶尖学术会议 (NeurIPS/ICLR/CVPR) 的前沿论文、开源大模型权重发布评测、具身智能机器人及大模型核心架构创新。',
    intelligenceValue:
      '帮助非科研背景的商业探索者“看得懂”最前沿的技术突破。通过论文拆解与技术原型评估，评估某项技术从开源代码到商业产品的落地成熟度与算力门槛。',
    frequency: '每日专业深度拆解',
    region: '中国本土',
    brandColor: '#0131CD',
    bgSoft: '#C9C5FF',
    badge: '硬核 AI 产业智库',
    channels: [
      { name: '智能前沿频道', url: 'https://www.qbitai.com/category/ai', desc: '最新开源模型与算法重大进展' },
      { name: '论文深度拆解', url: 'https://www.qbitai.com/category/paper', desc: '从算法机理到工程实现剖析' },
      { name: '产业观察专栏', url: 'https://www.qbitai.com/category/industry', desc: '自动驾驶/端侧AI/机器人落地' },
    ],
    recommendedTopics: ['大模型上下文长窗口工程', '多模态推理模型', '开源本地运行小模型生态', '具身智能商业化'],
    rating: 4.9,
  },
  {
    id: 'site-mckinsey',
    name: '麦肯锡 (McKinsey & Company)',
    englishName: 'McKinsey & Company',
    url: 'https://www.mckinsey.com/',
    category: 'consulting',
    categoryLabel: '全球战略咨询与宏观',
    tagline: '全球顶尖管理咨询机构，全球商业领袖的战略决策罗盘',
    description:
      '麦肯锡拥有近百年管理咨询底蕴，其旗下的麦肯锡全球研究院 (MGI) 及数字化部门发布的产业白皮书，被世界 500 强董事会与跨国政府首脑作为长期战略规划指引。其在生成式 AI 对全球经济 GDP 贡献与各行业生产力提升的研究被全球广泛引用。',
    intelligenceValue:
      '为商业计划书提供最高规格的宏观权威背书与量化模型（如测算某行业引入 AI 可节省的人力成本百分比）。在面向企业级中高层客户销售时具备不可辩驳的公信力。',
    frequency: '定期发布万字研究特刊与经济白皮书',
    region: '全球',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '全球战略咨询顶峰',
    channels: [
      { name: 'Insights on AI', url: 'https://www.mckinsey.com/capabilities/mckinsey-digital/our-insights', desc: '麦肯锡关于数字化与AI的深度专刊' },
      { name: '麦肯锡全球研究院 (MGI)', url: 'https://www.mckinsey.com/mgi/overview', desc: '全球经济与宏观产业预测' },
      { name: 'McKinsey Quarterly 季刊', url: 'https://www.mckinsey.com/capabilities/strategy-and-corporate-finance/our-insights/the-mckinsey-quarterly', desc: '企业战略与领导力权威特辑' },
    ],
    recommendedTopics: ['生成式 AI 对全球 GDP 的附加测算', '企业 CIO/CTO 预算投向调研', '传统制造业智能化降本路径'],
    rating: 5,
  },
  {
    id: 'site-crunchbase-news',
    name: 'Crunchbase News',
    englishName: 'Crunchbase News',
    url: 'https://news.crunchbase.com/',
    category: 'global_tech',
    categoryLabel: '全球科技创投',
    tagline: '全球风险投资与初创独角兽数据的权威新闻洞察',
    description:
      '全球领先商业数据库 Crunchbase 的官方新闻部门，擅长以独家量化数据透视全球 VC 募资退潮、早期种子轮估值变化、AI 赛道吸金总额及独角兽消亡趋势。',
    intelligenceValue:
      '避开道听途说，用一手硬核融资数据透析真实资本冷暖。对出海创业者核算种子轮融资规模与对标海外竞品估值具备最高参考价值。',
    frequency: '工作日实时发布数据洞察',
    region: '全球',
    brandColor: '#0131CD',
    bgSoft: '#E8EFFF',
    badge: '全球VC数据权威',
    channels: [
      { name: 'AI 风险投资追踪', url: 'https://news.crunchbase.com/ai/', desc: '全球生成式 AI 资本流向' },
      { name: '早期创业与融资', url: 'https://news.crunchbase.com/startups/', desc: '种子轮至 A 轮交易分析' },
      { name: '独角兽数据大盘', url: 'https://news.crunchbase.com/unicorn-company-list/', desc: '独角兽估值与退出走势' },
    ],
    recommendedTopics: ['全球 VC 投资规模中位数', 'AI 早期种子轮溢价', '海外竞品轮次核实'],
    rating: 4.9,
  },
  {
    id: 'site-ycombinator',
    name: 'Y Combinator (YC)',
    englishName: 'Y Combinator',
    url: 'https://www.ycombinator.com',
    category: 'global_tech',
    categoryLabel: '全球科技创投',
    tagline: '全球顶级早期创业孵化器，硅谷创新神话与创业方法论摇篮',
    description:
      '孵化了 Airbnb、Stripe、Dropbox、OpenAI 等传奇企业的硅谷顶级加速器。其每年两期 Demo Day 是全球 VC 必争之地，也是未来 3-5 年前沿商业模式的最早预演场。',
    intelligenceValue:
      '学习极简 MVP 打造与冷启动方法（Make something people want）。直接浏览 YC 各期毕业项目名单，能第一时间捕捉最纯正的硅谷创业灵感与垂类 Agent 模式。',
    frequency: 'Demo Day 季度发布 + 知识库常新',
    region: '北美 / 硅谷',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '全球孵化器鼻祖',
    channels: [
      { name: 'YC 孵化公司名录', url: 'https://www.ycombinator.com/companies', desc: '4000+ 早期创业项目库' },
      { name: '创业图书馆 (Library)', url: 'https://www.ycombinator.com/library', desc: '硅谷经典创业指南与实战文章' },
      { name: '联合创始人匹配', url: 'https://www.ycombinator.com/cofounder-matching', desc: '全球极客合伙人网络' },
    ],
    recommendedTopics: ['硅谷早期 MVP 验证', '用户留存指标标准', 'YC Demo Day 精选趋势'],
    rating: 5,
  },
  {
    id: 'site-pedaily',
    name: '投资界 (PEdaily)',
    englishName: 'PEdaily',
    url: 'https://www.pedaily.cn/',
    category: 'china_innov',
    categoryLabel: '中国本土新经济',
    tagline: '清科创业旗下中国股权投资与 VC/PE 募投管退第一门户',
    description:
      '深耕中国创投市场二十余年，全方位覆盖国内天使、VC、PE、母基金及政府引导基金的投资动向、募资风云与各省市创投支持政策，是中国创投资本最敏锐的温度计。',
    intelligenceValue:
      '洞察国内人民币基金与美元基金投资风格切换、了解各地政府引导基金对特定 AI 与硬科技项目的落地补贴政策与招商引资诉求。',
    frequency: '全天候创投快讯 + 深度专题',
    region: '中国本土',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '中国股权投资门户',
    channels: [
      { name: '融资大事件快讯', url: 'https://www.pedaily.cn/first/', desc: '每日国内早期与成长期投资' },
      { name: '投资人独家专访', url: 'https://people.pedaily.cn/', desc: '国内一线 GP 操盘手对话' },
      { name: '行业赛道风向', url: 'https://industry.pedaily.cn/', desc: '硬科技与数字化转型盘点' },
    ],
    recommendedTopics: ['人民币基金投资偏好', '政府引导基金返投要求', '中国大模型独角兽退出通道'],
    rating: 4.8,
  },
  {
    id: 'site-dealroom',
    name: 'Dealroom.co',
    englishName: 'Dealroom.co',
    url: 'https://dealroom.co/',
    category: 'global_tech',
    categoryLabel: '全球科技创投',
    tagline: '欧洲及全球创新生态智能数据平台，科技集群与政策研报专家',
    description:
      '总部位于阿姆斯特丹，专门追踪欧洲、拉美与中东高增长科技初创公司与产业集群，与欧洲各国政府与顶尖学术机构深度共建全球创新指数大屏。',
    intelligenceValue:
      '如果你的商业项目考虑出海欧洲或亚太新兴市场，Dealroom 拥有比硅谷视角更细致的欧洲本土合规、开源生态与主权 AI 投资格局。',
    frequency: '月度生态研报 + 实时数据更新',
    region: '全球',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '欧洲与全球生态底座',
    channels: [
      { name: '官方免费研报库', url: 'https://dealroom.co/reports', desc: '欧洲及全球创投全景白皮书' },
      { name: '全球 AI 初创生态地图', url: 'https://dealroom.co/guides/ai', desc: '欧洲与跨国 AI 企业矩阵' },
    ],
    recommendedTopics: ['欧洲 AI 法案与企业合规', '出海欧洲市场本地化', '主权 AI 算力与投资'],
    rating: 4.8,
  },
  {
    id: 'site-caict',
    name: '中国信通院 (CAICT)',
    englishName: 'CAICT',
    url: 'https://www.caict.ac.cn/',
    category: 'consulting',
    categoryLabel: '全球战略咨询与宏观',
    tagline: '国家工信部核心智库，中国大模型标准与数字经济权威核算者',
    description:
      '工业和信息化部直属科研事业单位，代表国家参与制定 AI 大模型安全、算力互联网、数字化转型等核心行业标准，持续发布国家级《人工智能白皮书》。',
    intelligenceValue:
      '为企业级客户交付 B2B 解决方案时，信通院的标准与测试评测基线是政企客户采纳的最权威合规背书，杜绝政策违规与算法安全隐患。',
    frequency: '年度国家级白皮书 + 季度发布',
    region: '中国本土',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '国家大模型标准制定者',
    channels: [
      { name: '官方白皮书下载', url: 'http://www.caict.ac.cn/kxyj/qwfb/bps/', desc: '国家级行业白皮书免费获取' },
      { name: '大模型与算法评测', url: 'http://www.caict.ac.cn/', desc: '大模型基线与安全测评认证' },
    ],
    recommendedTopics: ['中国大模型安全合规标准', '政企私有化部署要求', '全国算力互联网统筹'],
    rating: 5,
  },
  {
    id: 'site-stanford-hai',
    name: 'Stanford HAI',
    englishName: 'Stanford Institute for Human-Centered AI',
    url: 'https://hai.stanford.edu/',
    category: 'ai_vertical',
    categoryLabel: 'AI 前沿硬核垂直',
    tagline: '全球顶尖 AI 学术研究与政策智库，《AI Index Report》发布者',
    description:
      '由李飞飞等学者领衔的全球跨学科顶级 AI 研究院。每年发布的《Artificial Intelligence Index Report》是全球学术界、工业界与各国首脑衡量 AI 发展速度的金标准。',
    intelligenceValue:
      '了解大模型训练成本演变趋势、中美 AI 论文发表与专利引用对比、前沿机器人与多模态技术极限，是判断未来 2-3 年技术天花板的最高学术权威。',
    frequency: '年度指数年报 + 定期前沿专题',
    region: '北美 / 硅谷',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '全球顶级学术智库',
    channels: [
      { name: 'AI Index 年度报告', url: 'https://hai.stanford.edu/research/ai-index-report', desc: '500+页全球AI态势图表全景' },
      { name: '政策与经济洞察', url: 'https://hai.stanford.edu/policy', desc: 'AI 对全球劳动生产力的测算' },
    ],
    recommendedTopics: ['大模型预训练算力成本', '全球 AI 顶尖人才流动', '多模态与智能体极限'],
    rating: 5,
  },
  {
    id: 'site-rest-of-world',
    name: 'Rest of World',
    englishName: 'Rest of World',
    url: 'https://restofworld.org/',
    category: 'exclusive_deep',
    categoryLabel: '独家深度调查',
    tagline: '穿透欧美信息茧房，探索非西方世界与全球新兴市场的科技真相',
    description:
      '屡获殊荣的国际非营利深度媒体，派出常驻全球各地的独立调查记者，深入报道东南亚、拉美、印度、非洲和中东的移动互联网、跨境电商与普通人与科技的真实故事。',
    intelligenceValue:
      '出海创业者的绝佳认知破局器！告诉你印尼小商贩如何用 WhatsApp 做生意、巴西消费者对 AI 工具的实际支付习惯，避免把硅谷模式盲目生搬硬套到发展中国家。',
    frequency: '每周高保真深度特写',
    region: '全球',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '非西方新兴市场必读',
    channels: [
      { name: '深度调查特写', url: 'https://restofworld.org/category/features/', desc: '全球非西方一线田野调查' },
      { name: '全球 AI 落地专栏', url: 'https://restofworld.org/category/ai/', desc: '拉美东南亚等地真实的AI应用' },
    ],
    recommendedTopics: ['东南亚中小商户数字化', '拉美移动支付与本地消费', '中东科技主权投资'],
    rating: 4.9,
  },
  {
    id: 'site-iresearch',
    name: '艾瑞咨询 (iResearch)',
    englishName: 'iResearch',
    url: 'https://www.iresearch.com.cn',
    category: 'consulting',
    categoryLabel: '全球战略咨询与宏观',
    tagline: '中国新经济与互联网产业深度研究开创者，权威白皮书大本营',
    description:
      '深耕中国互联网二十余年，持续产出高保真产业图谱、行业复合增长率测算、B端与C端用户采纳意向调研，为国内商业研究者提供海量免费可下载的结构化 PDF 研报。',
    intelligenceValue:
      '寻找中国本土某个细分行当（如 AI+医疗、AI+零售、工业数字化）的产业链上下游角色定位与市场空间规模，图表可直接引证至商业计划书。',
    frequency: '每周持续更新行业研报',
    region: '中国本土',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '国内新经济产业全景',
    channels: [
      { name: '艾瑞研报中心', url: 'https://www.iresearch.com.cn/report.shtml', desc: '免费下载完整行业报告 PDF' },
      { name: '行业大盘指数', url: 'https://www.iresearch.com.cn/data.shtml', desc: '新经济细分赛道用户监测' },
    ],
    recommendedTopics: ['中国 AI 商业化落地阻碍', '中小微企业数字化采纳率', '大健康与新零售数字化'],
    rating: 4.9,
  },
  {
    id: 'site-producthunt',
    name: 'Product Hunt',
    englishName: 'Product Hunt',
    url: 'https://www.producthunt.com/',
    category: 'global_tech',
    categoryLabel: '全球科技创投',
    tagline: '全球极客、独立开发者与创新工具首发试金石，MVP 冷启动验证地',
    description:
      '每天聚集全球数十万名独立创造者、早期极客与投资人。任何最新的 AI 提效插件、开源模型外壳工具或极简小软件都会在这里争夺每日第一名 (Product of the Day)。',
    intelligenceValue:
      '检验某个商业想法是否有海外独立开发者做过类似 MVP；查看排名前列的产品是如何用一句话介绍自身卖点，以及早期用户的真实差评和改进需求。',
    frequency: '每日 0:00 (PST) 滚动上新',
    region: '全球',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '极客新品首发榜',
    channels: [
      { name: '每日最佳新品榜', url: 'https://www.producthunt.com/', desc: '全球极客点赞排行榜' },
      { name: 'AI 产品专属分类', url: 'https://www.producthunt.com/topics/artificial-intelligence', desc: '最新生成式 AI 独立产品' },
    ],
    recommendedTopics: ['独立开发者出海第一波冷启动', '微型 SaaS 定价策略', '海外极客真实反馈集'],
    rating: 5,
  },
  {
    id: 'site-hackernews',
    name: 'Hacker News',
    englishName: 'Hacker News (Y Combinator)',
    url: 'https://news.ycombinator.com/',
    category: 'ai_vertical',
    categoryLabel: 'AI 前沿硬核垂直',
    tagline: '全球顶级工程师、黑客与创始人的纯粹思想论坛，最硬核的技术策源地',
    description:
      '由 YC 维护的传奇极简极客社区。没有任何商业广告与花哨排版，靠社区真实投票筛选全球最硬核的系统架构演进、开源库突破、科技伦理争辩与创始人创业教训。',
    intelligenceValue:
      '极客圈对某项新技术或新商业模式（如大模型上下文窗口、Agent框架、微调与RAG之争）最不留情面的毒舌评论与底层机理讨论，是排查技术可行性阻碍的试金石。',
    frequency: '全天实时高频激辩',
    region: '全球',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '全球极客思想策源地',
    channels: [
      { name: '首页热门技术帖', url: 'https://news.ycombinator.com/', desc: '全球工程师投票最高的技术热议' },
      { name: 'Show HN 独立作品展', url: 'https://news.ycombinator.com/show', desc: '极客原创开源项目首发' },
      { name: 'Ask HN 问答', url: 'https://news.ycombinator.com/ask', desc: '硅谷深度创业与技术咨询' },
    ],
    recommendedTopics: ['开源小模型对比基准', 'RAG 与长文本架构权衡', '独立团队技术选型教训'],
    rating: 5,
  },
  {
    id: 'site-ithome',
    name: 'IT之家 (IT Home)',
    englishName: 'IT Home',
    url: 'https://www.ithome.com/',
    category: 'china_innov',
    categoryLabel: '中国本土新经济',
    tagline: '中国极具影响力的消费电子、端侧 AI 与前沿科技全天候新闻门户',
    description:
      '国内受众极广的科技门户，对安卓/iOS 系统更新、各大手机厂商端侧 AI 大模型落地、芯片算力升级、智能汽车操作系统及消费电子生态保持分钟级快讯追踪。',
    intelligenceValue:
      '观察消费级 AI 硬件（AI手机、AI PC、智能穿戴）在泛大众消费者中的普及节奏与真实口碑反馈，适合面向 C 端和小微消费者的轻量 AI 项目。',
    frequency: '7×24 小时分钟级快讯',
    region: '中国本土',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '消费电子与端侧前沿',
    channels: [
      { name: '科技滚动快讯', url: 'https://www.ithome.com/', desc: '分钟级国内数码科技大事' },
      { name: '智能终端专区', url: 'https://phone.ithome.com/', desc: '手机与端侧系统大模型更新' },
    ],
    recommendedTopics: ['端侧 AI 手机落地实测', '国产操作系统软硬件协同', '消费级智能硬件生态'],
    rating: 4.8,
  },
  {
    id: 'site-ourworldindata',
    name: 'Our World in Data',
    englishName: 'Our World in Data',
    url: 'https://ourworldindata.org/',
    category: 'consulting',
    categoryLabel: '全球战略咨询与宏观',
    tagline: '牛津大学团队出品，基于开放实证数据的全球宏观科技与人类发展图表库',
    description:
      '全球最具公信力的开放数据研究机构之一，致力于以交互式图表呈现全球人工智能算力增长、摩尔定律放缓、技术普及曲线、能源消耗与人口结构变迁等大历史趋势。',
    intelligenceValue:
      '提供完全免费且可商用的交互式矢量图表与一手原始 CSV 数据，是宏观产业分析、大模型能耗与算力供需关系最具学术公信力的客观数据源。',
    frequency: '定期更新交互式实证图表',
    region: '全球',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '牛津大学实证数据标杆',
    channels: [
      { name: '人工智能专项数据大屏', url: 'https://ourworldindata.org/artificial-intelligence', desc: 'AI模型训练浮点运算与能耗' },
      { name: '科技与自动化专题', url: 'https://ourworldindata.org/technology', desc: '历史重大技术普及速率' },
    ],
    recommendedTopics: ['前沿 AI 模型算力增长趋势', '技术对就业与生产力实证', '全球能源消耗与算力成本'],
    rating: 5,
  },
  {
    id: 'site-bcg',
    name: '波士顿咨询 (BCG)',
    englishName: 'Boston Consulting Group',
    url: 'https://www.bcg.com/',
    category: 'consulting',
    categoryLabel: '全球战略咨询与宏观',
    tagline: '全球顶级战略管理咨询机构，BCG 矩阵与数字化商业转型宗师',
    description:
      '作为全球顶尖管理咨询巨头，BCG 在战略规划、增长飞轮构建与企业级 AI 规模化赋能方面具备世界级声誉。其 BCG Henderson 智库定期发布关于“企业如何从 AI 试验期迈入盈利期”的重磅实证报告。',
    intelligenceValue:
      '学习顶级企业管理层思考技术价值的框架（从降本到创收、从单点实验到组织重构），适合指导 B2B 企业级产品如何向客户高管讲清 ROI 落地路径。',
    frequency: '定期发布战略白皮书与专题',
    region: '全球',
    brandColor: '#080F35',
    bgSoft: '#B9FC01',
    badge: '战略咨询与商业飞轮',
    channels: [
      { name: 'BCG on AI 专栏', url: 'https://www.bcg.com/capabilities/artificial-intelligence', desc: '企业级生成式 AI 规模化路径' },
      { name: 'BCG 亨德森智库', url: 'https://bcghendersoninstitute.com/', desc: '商业战略与未来组织前瞻' },
    ],
    recommendedTopics: ['企业级 AI 的 ROI 真实测算', '大模型落地中的组织变革阻碍', '智能体工作流重塑价值链'],
    rating: 5,
  },
  {
    id: 'site-bain',
    name: '贝恩咨询 (Bain & Company)',
    englishName: 'Bain & Company',
    url: 'https://www.bain.com/',
    category: 'consulting',
    categoryLabel: '全球战略咨询与宏观',
    tagline: '全球三大管理咨询顶峰之一，以客户成果、PE 尽职调查与科技并购战略著称',
    description:
      '专注于为全球财富 500 强高管及顶级私募股权基金 (PE) 提供战略尽职调查与数字化转型顾问。其在软件与云服务 (SaaS) 单位经济学、客户留存率与技术并购方面的研报代表行业最高水准。',
    intelligenceValue:
      '借鉴顶级 PE 对 SaaS 软件与 AI 工具的严苛尽调模型（LTV/CAC、净收入留存率 NRR、回本周期），帮助个人创业者在设计商业模式时保持理性和确定性。',
    frequency: '定期发布全球科技报告与并购白皮书',
    region: '全球',
    brandColor: '#080F35',
    bgSoft: '#E8EFFF',
    badge: '顶级私募尽调与战略标杆',
    channels: [
      { name: 'Bain Technology Report', url: 'https://www.bain.com/insights/topics/technology-report/', desc: '全球科技与软件行业全景' },
      { name: 'Generative AI Insights', url: 'https://www.bain.com/insights/topics/artificial-intelligence/', desc: '大模型在财富500强部署现状' },
    ],
    recommendedTopics: ['SaaS 单位经济学与资本效率', 'PE 机构对 AI 创业公司的尽调逻辑', '客户终身价值 (LTV) 最大化'],
    rating: 5,
  },
];




// ==========================================
// 预置股票研究与龙头对标数据库 (8 大国内外核心标的)
// ==========================================
export const INITIAL_STOCKS: StockResearchItem[] = [
  {
    id: 'stock-nvda',
    ticker: 'NVDA.US',
    name: '英伟达 (NVIDIA)',
    englishName: 'NVIDIA Corporation',
    market: 'US',
    marketLabel: '美股科技',
    sector: 'AI算力芯片 / GPU架构 / CUDA生态',
    price: 141.50,
    currency: '$',
    changePercent: 3.65,
    changeAmount: 4.98,
    marketCap: '$3.48万亿',
    peTtm: 55.4,
    pb: 48.2,
    ps: 32.1,
    revenueGrowth: '+122.4%',
    grossMargin: '75.1%',
    netMargin: '55.2%',
    roe: '115.8%',
    thesis: '现代生成式 AI 的绝对算力底座，CUDA 软硬件强生态护城河极深，对所有 AI 商业项目具有绝对上游税收权。',
    catalysts: ['Blackwell 架构大规模量化出货', '主权国家 AI 基础设施采购放量', '企业级推理算力爆发'],
    risks: ['先进制程晶圆产能限制', '地缘贸易出口管制合规', '下游科技巨头自研 ASIC 芯片分流'],
    linkedProjectId: 'proj-ai-kb',
    isStarred: true,
    targetPrice: 165.0,
    rating: 'BUY',
    updatedAt: '2026-11-06',
    quarterlyTrend: [18.1, 26.0, 30.0, 35.1, 42.5],
  },
  {
    id: 'stock-msft',
    ticker: 'MSFT.US',
    name: '微软 (Microsoft)',
    englishName: 'Microsoft Corporation',
    market: 'US',
    marketLabel: '美股科技',
    sector: '企业级软件 / Azure智能云 / Copilot',
    price: 428.20,
    currency: '$',
    changePercent: 1.28,
    changeAmount: 5.42,
    marketCap: '$3.18万亿',
    peTtm: 34.8,
    pb: 11.6,
    ps: 12.8,
    revenueGrowth: '+16.0%',
    grossMargin: '69.8%',
    netMargin: '35.4%',
    roe: '38.5%',
    thesis: 'B2B 软件出海与企业数字化终极对标。通过 Office 365 + Azure + OpenAI 形成全球最稳固的企业级 SaaS 订阅飞轮。',
    catalysts: ['M365 Copilot 商业席位渗透率提升', 'Azure AI 云服务持续超预期增长', '企业数据资产私有化合规方案落地'],
    risks: ['AI 基础设施资本开支 (CapEx) 摊销压力', '欧盟反垄断审查', '企业 IT 预算收紧'],
    linkedProjectId: 'proj-ai-kb',
    isStarred: true,
    targetPrice: 480.0,
    rating: 'BUY',
    updatedAt: '2026-11-06',
    quarterlyTrend: [56.2, 62.0, 64.7, 65.6, 68.2],
  },
  {
    id: 'stock-tencent',
    ticker: '00700.HK',
    name: '腾讯控股 (Tencent)',
    englishName: 'Tencent Holdings Ltd.',
    market: 'HK',
    marketLabel: '港股互联网',
    sector: '社交即时通讯 / 微信生态 / 游戏文娱 / 产业互联网',
    price: 425.00,
    currency: 'HK$',
    changePercent: 2.15,
    changeAmount: 8.95,
    marketCap: 'HK$3.98万亿',
    peTtm: 21.2,
    pb: 4.1,
    ps: 5.8,
    revenueGrowth: '+8.5%',
    grossMargin: '53.2%',
    netMargin: '27.8%',
    roe: '22.4%',
    thesis: '中国本土商业与私域流量的“水与电”，微信小程序构成了无数轻资产轻创业项目的核心运营载体，现金流极度充裕。',
    catalysts: ['视频号电商与直播商业化高毛利提速', '混元大模型与全线 SaaS 产品深度集成', '海外游戏出海高质量变现'],
    risks: ['宏观国内消费复苏节奏', '行业平台合规与数据安全审查', '新兴社交形态竞争'],
    linkedProjectId: 'proj-coffee-station',
    isStarred: true,
    targetPrice: 490.0,
    rating: 'BUY',
    updatedAt: '2026-11-06',
    quarterlyTrend: [149.2, 154.5, 161.1, 167.2, 172.0],
  },
  {
    id: 'stock-moutai',
    ticker: '600519.SH',
    name: '贵州茅台 (Kweichow Moutai)',
    englishName: 'Kweichow Moutai Co., Ltd.',
    market: 'A_SHARE',
    marketLabel: 'A股核心资产',
    sector: '高端白酒 / 顶级消费品 / 社交定价权',
    price: 1588.00,
    currency: '¥',
    changePercent: -0.42,
    changeAmount: -6.70,
    marketCap: '¥1.99万亿',
    peTtm: 24.5,
    pb: 8.6,
    ps: 11.2,
    revenueGrowth: '+15.8%',
    grossMargin: '91.8%',
    netMargin: '51.5%',
    roe: '34.2%',
    thesis: '不可复制的产区与时间复利壁垒，中国最具品牌护城河与现金流创造力的消费龙头，具备超强的抗周期提价权。',
    catalysts: ['直销渠道与 i 茅台数字化矩阵利润增厚', '系列酒产能扩建带来结构性放量', '高股息红利回购提供稳固安全垫'],
    risks: ['高端政商宴请消费场景变化', '渠道批价波动', '白酒行业库存周期出清迟缓'],
    linkedProjectId: 'proj-coffee-station',
    isStarred: false,
    targetPrice: 1850.0,
    rating: 'OVERWEIGHT',
    updatedAt: '2026-11-06',
    quarterlyTrend: [38.0, 42.5, 45.8, 48.0, 52.3],
  },
  {
    id: 'stock-catl',
    ticker: '300750.SZ',
    name: '宁德时代 (CATL)',
    englishName: 'Contemporary Amperex Technology',
    market: 'A_SHARE',
    marketLabel: 'A股核心资产',
    sector: '动力电池 / 储能系统 / 新能源高端制造',
    price: 262.50,
    currency: '¥',
    changePercent: 4.18,
    changeAmount: 10.53,
    marketCap: '¥1.15万亿',
    peTtm: 23.8,
    pb: 4.9,
    ps: 3.1,
    revenueGrowth: '+18.2%',
    grossMargin: '28.2%',
    netMargin: '12.8%',
    roe: '24.5%',
    thesis: '全球市占率超 37% 的动力电池霸主，神行超充电池与海外大型储能双轮驱动，制造业出海与成本极限控制的典范。',
    catalysts: ['海外大储能装机需求迎来爆发期', '神行电池在主流车企全面普及', '欧洲本土化产能落地带来溢价'],
    risks: ['地缘政治与美国 IRA 法案补贴限制', '上游锂矿原材料价格大幅波动', '固态电池前瞻技术路线扰动'],
    isStarred: true,
    targetPrice: 310.0,
    rating: 'BUY',
    updatedAt: '2026-11-06',
    quarterlyTrend: [100.2, 105.0, 112.4, 118.0, 126.5],
  },
  {
    id: 'stock-smic',
    ticker: '688981.SH',
    name: '中芯国际 (SMIC)',
    englishName: 'Semiconductor Manufacturing International',
    market: 'A_SHARE',
    marketLabel: 'A股核心资产',
    sector: '集成电路制造 / 晶圆代工 / 本土半导体中枢',
    price: 92.80,
    currency: '¥',
    changePercent: 5.62,
    changeAmount: 4.94,
    marketCap: '¥7,380亿',
    peTtm: 88.0,
    pb: 4.8,
    ps: 14.5,
    revenueGrowth: '+32.5%',
    grossMargin: '22.1%',
    netMargin: '8.4%',
    roe: '5.6%',
    thesis: '中国大陆制程最先进、规模最大的晶圆代工厂，承载国内 AI 算力芯片、智能终端与车载芯片自主可控的底层底座。',
    catalysts: ['本土芯片设计公司转单潮加速', '先进制程扩产良率稳步提升', '消费电子复苏带动晶圆产能利用率超 95%'],
    risks: ['高端半导体设备与光刻机零部件供应链挑战', '重资产折旧与研发支出高企', '行业周期性供需失衡'],
    linkedProjectId: 'proj-ai-kb',
    isStarred: false,
    targetPrice: 108.0,
    rating: 'OVERWEIGHT',
    updatedAt: '2026-11-06',
    quarterlyTrend: [11.5, 12.8, 14.2, 16.0, 18.5],
  },
  {
    id: 'stock-tsla',
    ticker: 'TSLA.US',
    name: '特斯拉 (Tesla)',
    englishName: 'Tesla, Inc.',
    market: 'US',
    marketLabel: '美股科技',
    sector: '智能电动汽车 / FSD端到端智驾 / 具身智能机器人',
    price: 248.80,
    currency: '$',
    changePercent: 6.85,
    changeAmount: 15.95,
    marketCap: '$7,950亿',
    peTtm: 68.2,
    pb: 11.2,
    ps: 7.9,
    revenueGrowth: '+9.2%',
    grossMargin: '18.0%',
    netMargin: '7.8%',
    roe: '16.8%',
    thesis: '从纯电车企蜕变为物理世界通用 AI 与具身智能体平台，数据闭环与自研 Dojo 算力为其提供长效商业壁垒。',
    catalysts: ['Cybercab 无人驾驶出租车商业化牌照获批', 'Optimus 机器人在工厂实训批量部署', 'FSD V13 视觉大模型性能跃迁'],
    risks: ['中国本土智驾车企价格战加剧', '无人驾驶监管法案审批延迟', '宏观高利率抑制汽车消费需求'],
    isStarred: true,
    targetPrice: 285.0,
    rating: 'BUY',
    updatedAt: '2026-11-06',
    quarterlyTrend: [24.3, 25.1, 25.5, 26.2, 28.0],
  },
  {
    id: 'stock-qqq',
    ticker: 'QQQ.US',
    name: '纳斯达克 100 ETF',
    englishName: 'Invesco QQQ Trust',
    market: 'ETF',
    marketLabel: '行业指数ETF',
    sector: '全球硬科技 / 软件互联网 / 宏观贝塔组合',
    price: 495.20,
    currency: '$',
    changePercent: 1.45,
    changeAmount: 7.08,
    marketCap: '$2,860亿',
    peTtm: 31.5,
    pb: 7.2,
    ps: 4.8,
    revenueGrowth: '+14.2%',
    grossMargin: '58.0%',
    netMargin: '21.5%',
    roe: '29.5%',
    thesis: '一篮子网罗全球前 100 家非金融科技巨头，高流动性、高研发投入与强盈利能力的科技风向标。',
    catalysts: ['全球央行降息周期释放流动性', '科技巨头盈利指引持续超预期', '指数成份股高额股份回购注销'],
    risks: ['科技巨头权重过于集中', '宏观通胀反复导致降息预期推迟', '地缘博弈影响跨国供应链'],
    isStarred: false,
    targetPrice: 530.0,
    rating: 'OVERWEIGHT',
    updatedAt: '2026-11-06',
    quarterlyTrend: [450, 465, 478, 485, 495],
  },
];
