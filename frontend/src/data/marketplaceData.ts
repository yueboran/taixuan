/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 应用广场与精选应用数据模型
 * 响应用户诉求：只保留显示前 3 个高价值核心生产力应用
 */

export interface FeaturedItem {
  id: string;
  title: string;
  tag: string;
  desc: string;
  gradient: string;
  iconBg: string;
  badgeBg: string;
  badgeColor: string;
  themeType: 'purple' | 'blue' | 'amber' | 'cyan';
  coverImage?: string;
  codeNumber?: string;
  targetAppId?: string;
  targetView?: string;
}

export interface MarketAppItem {
  id: string;
  title: string;
  category: '全部' | '知识加工' | '联合智能体';
  tag: string;
  tagColor: string;
  tagBg: string;
  icon: string;
  iconBg: string;
  iconColor: string;
  desc: string;
  author: string;
  updatedAt: string;
  favorite?: boolean;
  targetView?: string;
  isSpecialApp?: 'report-generator' | 'todo-reminder';
  coverImage?: string;
  codeNumber?: string;
}

// 顶部精选横幅数据（保留对应前 3 个核心应用）
export const featuredList: FeaturedItem[] = [
  {
    id: 'feat-report',
    title: '周报 / 日报智能撰写',
    tag: 'AI知识联动报告',
    desc: '选择时间范围：单日撰写日报，多日/范围撰写周报；深度联动个人知识库资产，AI自动化提炼总结。',
    gradient: 'linear-gradient(135deg, #080F35 0%, #0131CD 45%, #0131CD 100%)',
    iconBg: '#0131CD',
    badgeBg: 'rgba(1, 49, 205, 0.25)',
    badgeColor: '#C9C5FF',
    themeType: 'purple',
    coverImage: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?q=80&w=1200&auto=format&fit=crop',
    codeNumber: '#REPORT-AI',
    targetAppId: 'app-report-generator',
  },
  {
    id: 'feat-todo',
    title: '事件流程推进智能体',
    tag: '多轮对话中枢',
    desc: '接收自然语言输入，智能分析意图并索引对应事件，推演下一步创建或闭环决策，每步弹出人工确认卡片，信息不全主动引导补全。',
    gradient: 'linear-gradient(135deg, #080F35 0%, #0131CD 45%, #0131CD 100%)',
    iconBg: '#080F35',
    badgeBg: 'rgba(1, 49, 205, 0.25)',
    badgeColor: '#C9C5FF',
    themeType: 'cyan',
    coverImage: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=1200&auto=format&fit=crop',
    codeNumber: '#EVENT-AGENT',
    targetAppId: 'app-todo-reminder',
  },
  {
    id: 'feat-footprint',
    title: '华夏星图·足迹与文脉',
    tag: '人文地理智图',
    desc: '可缩放全国 370+ 城市全境地图，点亮城市足迹，标注美食名吃、名胜古迹与历史名人渊源。',
    gradient: 'linear-gradient(135deg, #080F35 0%, #080F35 45%, #080F35 100%)',
    iconBg: '#080F35',
    badgeBg: 'rgba(201, 197, 255, 0.25)',
    badgeColor: '#C9C5FF',
    themeType: 'amber',
    coverImage: 'https://images.unsplash.com/photo-1508807526345-15e9b5f4eaff?q=80&w=1200&auto=format&fit=crop',
    codeNumber: '#CHINA-MAP',
    targetView: 'footprint-map',
  },
];

// 应用集市分类选项
export const marketCategories = [
  '全部',
  '知识加工',
  '联合智能体',
] as const;

// 仅保留显示前 3 个真实生产力应用
export const marketAppList: MarketAppItem[] = [
  {
    id: 'app-report-generator',
    title: '周报 / 日报智能撰写助手',
    category: '知识加工',
    tag: '智能报告',
    tagBg: '#C9C5FF',
    tagColor: '#0131CD',
    icon: 'FileSpreadsheet',
    iconBg: '#C9C5FF',
    iconColor: '#0131CD',
    desc: '选择时间范围：单日模式生成规范日报，多日/范围模式生成周报。智能调用个人知识库提炼关键成果与行动计划。',
    author: '华鲲元启 · 知识实验室',
    updatedAt: '2026-10-12 17:50:00',
    isSpecialApp: 'report-generator',
  },
  {
    id: 'app-todo-reminder',
    title: '事件流程推进智能体',
    category: '联合智能体',
    tag: '多轮推进',
    tagBg: '#E8EFFF',
    tagColor: '#0131CD',
    icon: 'Activity',
    iconBg: '#E8EFFF',
    iconColor: '#0131CD',
    desc: '接收自然语言输入，智能分析意图并索引对应事件，推演下一步创建或闭环决策，每步弹出人工确认卡片，信息不全主动引导补全。',
    author: '星图智策 · 事件推进Agent',
    updatedAt: '2026-10-12 18:00:00',
    isSpecialApp: 'todo-reminder',
  },
  {
    id: 'app-business-mvp',
    title: '太玄秘境',
    category: '联合智能体',
    tag: '应用合集',
    tagBg: '#C9C5FF',
    tagColor: '#080F35',
    icon: 'Boxes',
    iconBg: '#C9C5FF',
    iconColor: '#080F35',
    desc: '轻量化的商业想法与 MVP 探索工作台。随时记录、AI分析、尝试、验证。直击商业三问，以极低成本减少关键不确定性。',
    author: '华鲲元启 · 商业实验室',
    updatedAt: '2026-10-25 12:00:00',
    targetView: 'business-mvp',
  },
  {
    id: 'app-footprint-china',
    title: '华夏星图·足迹与文脉',
    category: '联合智能体',
    tag: '应用合集',
    tagBg: '#B9FC01',
    tagColor: '#080F35',
    icon: 'Boxes',
    iconBg: '#E8EFFF',
    iconColor: '#0131CD',
    desc: '可缩放全国 370+ 城市全境地图，点亮城市足迹，标注美食名吃、名胜古迹、历史名人与文化渊源。',
    author: '华夏星图',
    updatedAt: '2026-10-11 22:30:00',
    targetView: 'footprint-map',
  },
  {
    id: 'app-page-studio',
    title: '拾卷·本地电子书',
    category: '知识加工',
    tag: '应用合集',
    tagBg: '#E8EFFF',
    tagColor: '#0131CD',
    icon: 'Shijuan',
    iconBg: '#E8EFFF',
    iconColor: '#0131CD',
    desc: '从QQ阅读、笔趣阁保存图文，并通过微信读书官方复制拼接正文，按队列制作带目录的电子书，珍藏在自己的书架中。',
    author: '华鲲元启 · 应用工坊',
    updatedAt: '2026-10-15 22:00:00',
    targetView: 'page-studio',
  },
  {
    id: 'app-social-media',
    title: '万象归枢',
    category: '知识加工',
    tag: '应用合集',
    tagBg: '#E8EFFF',
    tagColor: '#0131CD',
    icon: 'Workflow',
    iconBg: '#E8EFFF',
    iconColor: '#0131CD',
    desc: '面向小红书、X（推特）、微信公众号等全网情报的信息罗网、雷达探测、智能筛选与内容整理工作台。',
    author: '华鲲元启 · 应用工坊',
    updatedAt: '2026-10-19 14:50:00',
    targetView: 'social-media',
  },
  {
    id: 'app-media-publisher',
    title: '全媒星发 · 自媒体分发',
    category: '知识加工',
    tag: '应用合集',
    tagBg: '#E8EFFF',
    tagColor: '#0131CD',
    icon: 'Workflow',
    iconBg: '#E8EFFF',
    iconColor: '#0131CD',
    desc: '一处创作，AI 智能适配小红书、微信公众号、抖音图文、知乎等全网自媒体矩阵代理分发与数据监控。',
    author: '华鲲元启 · 应用工坊',
    updatedAt: '2026-10-24 23:55:00',
    targetView: 'media-publisher',
  },
  {
    id: 'app-model-studio',
    title: '星维智模 · 3D与骨骼动画工坊',
    category: '知识加工',
    tag: '应用合集',
    tagBg: '#E8EFFF',
    tagColor: '#0131CD',
    icon: 'Boxes',
    iconBg: '#E8EFFF',
    iconColor: '#0131CD',
    desc: '高保真 WebGL 3D 模型与骨骼动画交互预览，全格式架构深度解析（GLTF/FBX/OBJ/STL）与在线格式轻量互转。',
    author: '华鲲元启 · 3D图形实验室',
    updatedAt: '2026-10-25 00:15:00',
    targetView: 'model-studio',
  },
  {
    id: 'app-material-library',
    title: '万宝阁',
    category: '知识加工',
    tag: '应用合集',
    tagBg: '#E8EFFF',
    tagColor: '#080F35',
    icon: 'Boxes',
    iconBg: '#E8EFFF',
    iconColor: '#080F35',
    desc: '全平台爆款图文灵感、吸睛开头金句、4K 视频粒子切片与排版模版资产库，支持与万象归枢及全媒异发一键联动。',
    author: '华鲲元启 · 视觉创意实验室',
    updatedAt: '2026-10-28',
    targetView: 'material-library',
  },
  {
    id: 'app-recruitment-agent',
    title: 'BOSS直聘 (招聘浏览器)',
    category: '联合智能体',
    tag: '万象归枢',
    tagBg: '#E8EFFF',
    tagColor: '#080F35',
    icon: 'Workflow',
    iconBg: '#E8EFFF',
    iconColor: '#0131CD',
    desc: '已正式更名并入驻万象归枢矩阵工作台。基于 Laya 独立沙箱浏览器与 LLM 大模型，自主执行 BOSS直聘 智能找工作、岗位研判与进度跟进。',
    author: '华鲲元启 · 应用工坊',
    updatedAt: '2026-10-28',
    targetView: 'recruitment-agent',
  },
];

