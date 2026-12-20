/**
 * 开发日志视图 (DevChangelogView)
 * 具备双视图模式：
 * 1. 结构化功能演进脉络树 (Tree / Line Graph View)：从系统母体基座 -> 核心母体模块 -> 衍生子功能 -> 前沿落地能力的连线图谱，一目了然！
 * 2. 竖向时间轴纪元日志 (Timeline View)：记录按日期演进的版本更新细节与工程修复
 */

import React, { useState } from 'react';
import {
  GitCommit,
  Sparkles,
  Calendar,
  Layers,
  CheckCircle2,
  Tag,
  Search,
  Filter,
  Code2,
  Terminal,
  ExternalLink,
  ChevronRight,
  Flame,
  Rocket,
  Wrench,
  Palette,
  ShieldCheck,
  Cpu,
  GitBranch,
  Network,
  Boxes,
  Compass,
  Workflow,
  Share2,
  BookOpen,
  FolderTree,
  CornerDownRight,
  Database,
  Eye,
  Bot,
  Brain,
  SlidersHorizontal,
} from 'lucide-react';

/* ============================================================
   1. 结构化功能树演进图谱数据定义
   ============================================================ */

export interface DerivedFeature {
  id: string;
  name: string;
  desc: string;
  status: '已上线' | '迭代中' | '规划中';
  tag: string;
  capabilities: string[];
}

export interface CoreModule {
  id: string;
  name: string;
  codeName: string;
  intro: string;
  iconBg: string;
  iconColor: string;
  lineColor: string;
  badge: string;
  derivedFeatures: DerivedFeature[];
}

export interface ArchitectureLayer {
  layerId: string;
  layerTitle: string;
  layerDesc: string;
  modules: CoreModule[];
}

const ARCHITECTURE_GENEALOGY: ArchitectureLayer[] = [
  {
    layerId: 'layer-core-intelligence',
    layerTitle: '第一层 · 智慧基座与交互中枢',
    layerDesc: '系统的底座骨架，承载东方数字美学、大模型对话与跨平台知识沉淀',
    modules: [
      {
        id: 'mod-taixuan-shouji',
        name: '太玄手记 (个人知识库)',
        codeName: 'Cangzhi Knowledge Base',
        intro: '个人深思、日记与结构化知识资产中枢，从单一Markdown衍生为全能块级知识系统。',
        iconBg: 'bg-[#B9FC01]',
        iconColor: 'text-[#080F35]',
        lineColor: 'border-[#080F35]/25',
        badge: '核心中枢',
        derivedFeatures: [
          {
            id: 'shouji-block-editor',
            name: '新一代通用块级编辑器 (Block Editor)',
            desc: '彻底重塑编辑体验，支持段落、代码块、卡片块自由缩放与拖拽重排',
            status: '已上线',
            tag: '编辑器基座',
            capabilities: ['UnifiedDocEditor 统一状态机', 'ResizableBlockBox 块级缩放', 'KaTeX 实时公式排版'],
          },
          {
            id: 'shouji-tree-sidebar',
            name: '太玄手记通用多级侧边栏 (UniversalTreeSidebar)',
            desc: '无限层级文件夹、拖拽路径归类、实时搜索过滤与条目统计',
            status: '已上线',
            tag: '目录系统',
            capabilities: ['原生 HTML5 拖拽排序', '跨文件夹无损拖移', '本地持久化与未归档收拢'],
          },
          {
            id: 'shouji-knowledge-collector',
            name: '藏知剪藏器与人物志/商业笔记',
            desc: '由手记衍生出的专用沉淀形态，支持网页剪藏碎片归拢与人物传记脉络',
            status: '已上线',
            tag: '垂直知识',
            capabilities: ['碎片化信息快速入库', '双向链接引文网络', 'PDF/Markdown 混合导出'],
          },
        ],
      },
      {
        id: 'mod-xuanmen-yanzhen',
        name: '玄门问道 & 太玄演阵',
        codeName: 'Agent Chat & Free Canvas',
        intro: '由单点智能对话衍生至跨智能体协作与无限自由流式视觉画布。',
        iconBg: 'bg-[#E8EFFF]',
        iconColor: 'text-[#0131CD]',
        lineColor: 'border-[#C9C5FF]',
        badge: '交互引擎',
        derivedFeatures: [
          {
            id: 'chat-roundtable',
            name: '智能圆桌会商工作台 (RoundTable)',
            desc: '多智能体圆桌激辩，各角色自主推演方案并给出交叉评审意见',
            status: '已上线',
            tag: '多Agent',
            capabilities: ['骑士头像节点可视化', '多视角观点冲突检测', 'AI 决策汇总生成'],
          },
          {
            id: 'canvas-freeform',
            name: '太玄演阵自由画布 (Freeform Canvas)',
            desc: '无限拖拽缩放平铺，自由挂载卡片、便签、代码块与思维连线',
            status: '已上线',
            tag: '空间计算',
            capabilities: ['节点碰撞与磁吸连线', '迷你快捷启动抽屉 (Launcher)', '多选编组与全景漫游'],
          },
        ],
      },
    ],
  },
  {
    layerId: 'layer-social-hunting',
    layerTitle: '第二层 · 万象归枢与自媒体猎捕中枢',
    layerDesc: '由内容发现与审批工作流，持续向各平台自动化猎捕与深度研判全面衍生',
    modules: [
      {
        id: 'mod-wanxiang-guishu',
        name: '万象归枢 (自媒体工作台)',
        codeName: 'Omni Media Workbench',
        intro: '多平台全域雷达，衍生出 GitHub 猎捕、小红书决策研判、BOSS 招聘与闲鱼猎手。',
        iconBg: 'bg-[#E8EFFF]',
        iconColor: 'text-[#0131CD]',
        lineColor: 'border-[#C9C5FF]',
        badge: '商业爆发',
        derivedFeatures: [
          {
            id: 'github-workspace',
            name: 'GitHub 趋势猎捕工作台',
            desc: '开源爆款项目雷达，衍生出卡片流/手记树双模式、混元轻量翻译与 README 直达',
            status: '已上线',
            tag: '极客雷达',
            capabilities: ['双引擎探测去重 (发现流+动量流)', '手记侧边栏树形分类拖拽归档', '混元 Hy-MT2 本地翻译中枢'],
          },
          {
            id: 'xiaohongshu-decision',
            name: '小红书内容审批与 AI 研判中枢',
            desc: '覆盖官方小红书品牌视觉，集成 4 维雷达决策图与自动化审批流',
            status: '已上线',
            tag: '爆款引擎',
            capabilities: ['点赞/收藏/评论/时效 4 维雷达图', '快速决策简报生成', '待审批/已收藏生命周期管理'],
          },
          {
            id: 'multi-platform-expansion',
            name: '多场景跨界猎手矩阵',
            desc: '衍生支持 BOSS 直聘猎才雷达、闲鱼数码好物扫货、Twitter 趋势与 Reddit 社区',
            status: '已上线',
            tag: '全域矩阵',
            capabilities: ['BOSS 岗位 3D 深度研判', '闲鱼捡漏比价算法', '跨平台自动化 Pacer 步频防护'],
          },
        ],
      },
      {
        id: 'mod-wanbaoge-shijuan',
        name: '万宝阁 & 拾卷工坊',
        codeName: 'Treasure Pavilion & Page Studio',
        intro: '由素材资产库衍生为涵盖 AI 导航、商用图集、技术书单与独立电子书生成的完整工坊。',
        iconBg: 'bg-[#C9C5FF]',
        iconColor: 'text-[#0131CD]',
        lineColor: 'border-[#C9C5FF]',
        badge: '创作资产',
        derivedFeatures: [
          {
            id: 'wanbaoge-hub',
            name: '素材与精选合集中枢 (万宝阁)',
            desc: '聚合 AI 导航、书籍资源、高品质免费商用图库、效率神器与高星开发资源',
            status: '已上线',
            tag: '灵感资产',
            capabilities: ['全网精选合集专题推荐', '实时分类标签与检索', '支持一键推送到万象归枢决策'],
          },
          {
            id: 'page-studio-book',
            name: '拾卷 · 结构化电子书工坊 (Page Studio)',
            desc: '多源网络爬取编排、章节排版校验与全自动高品质电子书/教案生成',
            status: '已上线',
            tag: '出版引擎',
            capabilities: ['长文内容智能分章', '样式主题一键切换', 'EPUB / PDF 离线导出'],
          },
        ],
      },
    ],
  },
];

/* ============================================================
   2. 时间线版本数据
   ============================================================ */

export interface ChangelogItem {
  version: string;
  date: string;
  tag: '发布' | '里程碑' | '特性' | '优化' | '修复';
  title: string;
  summary: string;
  details: string[];
  module: string;
  author?: string;
  highlight?: boolean;
}

const CHANGELOG_DATA: ChangelogItem[] = [
  {
    version: 'v2.8.5',
    date: '2026-11-19',
    tag: '特性',
    title: '日志页面全面升维：结构化功能演进脉络树上线',
    summary: '引入从核心母体功能 -> 衍生子功能 -> 前沿落地的全景可视化连线架构树，一目了然理清星图演进脉络。',
    details: [
      '新增“结构化功能演进图谱”双视图切换，支持一览母体功能与衍生子模块的层级血缘关系',
      '清晰展现太玄手记（块级编辑器/树形侧栏）、万象归枢（GitHub双模式/小红书研判/多平台猎手）等衍生脉络',
      '从上到下具备动态导轨与树状分支折线连接，直观感知系统成长轨迹',
    ],
    module: '系统可视化 & 架构',
    author: 'DeepMind Assistant & User',
    highlight: true,
  },
  {
    version: 'v2.8.0',
    date: '2026-11-19',
    tag: '特性',
    title: '新增开发日志时光轴 & 万宝阁素材中枢深度集成',
    summary: '上线全站纵向开发日志视图；万宝阁支持AI导航、精选书籍、商用图片与在线效率神器合集分类。',
    details: [
      '在左侧底部新增“开发日志”专属入口，支持分类筛选与关键节点检索',
      '万宝阁（素材与精选合集中枢）聚合全网前沿技术栈与大模型应用指南',
      '优化大屏与移动端响应式布局体验，强化高分辨率下的阴影与排版表现',
    ],
    module: '系统架构 & UI',
    author: 'DeepMind Assistant & User',
  },
  {
    version: 'v2.7.2',
    date: '2026-11-06',
    tag: '优化',
    title: 'Node 内存泄漏根治与中间件单例缓存重构',
    summary: '消除 Vite 开发服务热更新与轮询期间可能引发的内存溢出异常。',
    details: [
      '重构 vite.config.ts 中针对自媒体工作台的 getSocialHandler 单例缓存机制',
      '消除频繁轮询时的无序 require.cache 卸载，保证长效开发环境零崩溃',
      '自适应端口侦测脚本升级，支持自动递增与端口冲突智能避让',
    ],
    module: '工程化 & 稳定性',
    author: 'DeepMind Assistant',
  },
  {
    version: 'v2.7.0',
    date: '2026-11-02',
    tag: '特性',
    title: 'GitHub 猎捕工作台手记树形分类与双模式视图',
    summary: '收藏队列支持类似“太玄手记”的侧边栏目录树，支持无限层级目录、拖拽归类与快速检索。',
    details: [
      '在收藏页顶部增加双模式切换胶囊 Tab（卡片模式 / 手记分类树）',
      '手记分类树深度复刻 UniversalTreeSidebar 规范，支持原生 HTML5 拖拽归类与排序',
      '卡片模式视觉精简：降低高度、收紧内边距、使用高密度编号徽章代替大麦穗',
      '安全容错 formatStars 指标格式化，避免空指针引发的渲染异常',
    ],
    module: '万象归枢 / GitHub工作台',
    author: 'DeepMind Assistant & User',
    highlight: true,
  },
  {
    version: 'v2.6.0',
    date: '2026-10-29',
    tag: '特性',
    title: '全平台品牌视觉焕新与小红书官方品牌资产覆盖',
    summary: '重构小红书、GitHub、知乎、微信等主流平台视觉图标规范。',
    details: [
      '全站替换为官方高清圆角红底小红书 Logo，覆盖工作台标题、卡片封面与候选流',
      '内容发现与采集流视觉层级优化，去除多余内联 Emoji，强化中式水墨板岩质感',
      '引入混元 Hy-MT2-1.8B 轻量翻译管道，支持卡片与 README 本地中文一键互译',
    ],
    module: '品牌视觉 & 国际化',
    author: 'DeepMind Assistant & User',
  },
  {
    version: 'v2.5.0',
    date: '2026-10-25',
    tag: '里程碑',
    title: '太玄手记新一代通用块级编辑器 (Block-based Editor)',
    summary: '深度重构个人知识库编辑器，支持卡片块、表格、代码高亮与关系引文。',
    details: [
      '实现 UnifiedDocEditor 与 CardBlockEditor 统一渲染树架构',
      '支持 Markdown/HTML 自由切换导出，集成 KaTeX 物理/数学公式实时渲染',
      '支持大纲目录索引、拖拽排版与多端跨画布引用',
    ],
    module: '太玄手记 (知识库)',
    author: 'DeepMind Assistant & User',
    highlight: true,
  },
  {
    version: 'v2.3.0',
    date: '2026-10-20',
    tag: '特性',
    title: '太玄秘境商业分析实验室 & 书页工坊电子书工程',
    summary: '提供商业模式画布构建、市场研判流与电子书/教程结构化编排生成。',
    details: [
      '集成 Page Studio 书页工坊，支持在线抓取、多源编排与 PDF/EPUB 导出',
      '商业 MVP 研判沙盒支持竞争态势多维雷达图与决策评分',
      '支持本地浏览器端自动化 Agent 驱动多平台内容检索',
    ],
    module: '商业实验室 & 书页工坊',
    author: 'DeepMind Assistant & User',
  },
  {
    version: 'v2.0.0',
    date: '2026-10-16',
    tag: '里程碑',
    title: '太玄 (Starmap) 2.0 宏架构正式成型',
    summary: '确立以“太玄大殿、玄门问道、太玄演阵、太玄手记、万象归枢、万宝阁”为核心的东方数字道家美学体系。',
    details: [
      '构建玄门水墨与轻拟态玻璃结合的设计系统（Light Glassmorphism）',
      '前后端分离架构（FastAPI + React 18 + Vite + TailwindCSS）',
      '全局快捷键 ⌘K / Ctrl+K 指令中枢与跨应用沉浸式导航',
    ],
    module: '平台基座 & 全局框架',
    author: 'DeepMind Assistant & User',
    highlight: true,
  },
];

const TAG_COLORS: Record<ChangelogItem['tag'], { bg: string; text: string; border: string }> = {
  '发布': { bg: 'bg-[#B9FC01]', text: 'text-[#080F35]', border: 'border-[#080F35]/25' },
  '里程碑': { bg: 'bg-[#E8EFFF]', text: 'text-[#0131CD]', border: 'border-[#C9C5FF]' },
  '特性': { bg: 'bg-[#E8EFFF]', text: 'text-[#0131CD]', border: 'border-[#C9C5FF]' },
  '优化': { bg: 'bg-[#C9C5FF]', text: 'text-[#080F35]', border: 'border-[#C9C5FF]' },
  '修复': { bg: 'bg-[#E8EFFF]', text: 'text-[#080F35]', border: 'border-[#080F35]' },
};

export function DevChangelogView() {
  // 当前主视图模式：'genealogy' (结构化功能演进树) | 'timeline' (按时间轴纪元日志)
  const [viewMode, setViewMode] = useState<'genealogy' | 'timeline'>('genealogy');
  const [keyword, setKeyword] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('全部');

  // 计算结构化演进数据
  const totalCoreModules = ARCHITECTURE_GENEALOGY.reduce((acc, l) => acc + l.modules.length, 0);
  const totalDerivedFeatures = ARCHITECTURE_GENEALOGY.reduce(
    (acc, l) => acc + l.modules.reduce((mAcc, m) => mAcc + m.derivedFeatures.length, 0),
    0
  );

  // 筛选时间线
  const filteredList = CHANGELOG_DATA.filter((item) => {
    const matchesTag = selectedTag === '全部' || item.tag === selectedTag;
    const matchesSearch =
      !keyword.trim() ||
      item.title.toLowerCase().includes(keyword.toLowerCase()) ||
      item.summary.toLowerCase().includes(keyword.toLowerCase()) ||
      item.module.toLowerCase().includes(keyword.toLowerCase()) ||
      item.version.toLowerCase().includes(keyword.toLowerCase()) ||
      item.details.some((d) => d.toLowerCase().includes(keyword.toLowerCase()));
    return matchesTag && matchesSearch;
  });

  return (
    <div className="w-full h-full min-h-[calc(100vh-64px)] bg-[#E8EFFF] py-8 px-4 sm:px-6 lg:px-8 overflow-y-auto">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* 顶部 Header 控制面板 */}
        <div className="relative rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-8 shadow-xs overflow-hidden">
          <div className="absolute -top-12 -right-12 w-64 h-64 bg-gradient-to-br from-[#E8EFFF]/50 via-[#E8EFFF]/40 to-transparent rounded-full blur-2xl pointer-events-none" />

          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200/80 text-xs font-semibold text-slate-700">
                <Terminal size={13} className="text-[#0131CD]" />
                <span>太玄 · 工程纪元与演进脉络</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#B9FC01] animate-pulse" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                系统全景功能演进图谱
              </h1>
              <p className="text-sm text-slate-500 leading-relaxed max-w-2xl">
                清晰呈现系统“从母体基座到各衍生功能”的结构化血缘连线，以及从上到下按时间序列迭代的完整纪元。
              </p>
            </div>

            {/* 双按键 Tab 切换器 (结构化连线图谱 vs 时间线日志) */}
            <div className="flex items-center p-1 bg-slate-100 rounded-2xl border border-slate-200/80 shrink-0 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setViewMode('genealogy')}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  viewMode === 'genealogy'
                    ? 'bg-white text-[#0131CD] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GitBranch size={15} className={viewMode === 'genealogy' ? 'text-[#0131CD]' : 'text-slate-400'} />
                <span>结构化衍生图谱</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  viewMode === 'timeline'
                    ? 'bg-white text-[#0131CD] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calendar size={15} className={viewMode === 'timeline' ? 'text-[#0131CD]' : 'text-slate-400'} />
                <span>时间线纪元日志</span>
              </button>
            </div>
          </div>

          {/* 状态统计看板 */}
          <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="text-[11px] text-slate-400 font-medium">架构分层</div>
              <div className="text-lg font-extrabold text-slate-800 font-mono mt-0.5">{ARCHITECTURE_GENEALOGY.length} 大核心层</div>
            </div>
            <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <div className="text-[11px] text-slate-400 font-medium">母体核心模块</div>
              <div className="text-lg font-extrabold text-[#0131CD] font-mono mt-0.5">{totalCoreModules} 个母体</div>
            </div>
            <div className="px-3 py-2.5 rounded-xl bg-[#E8EFFF] border border-[#080F35]/25">
              <div className="text-[11px] text-[#080F35] font-medium">衍生子功能矩阵</div>
              <div className="text-lg font-extrabold text-[#080F35] font-mono mt-0.5">{totalDerivedFeatures} 个衍生项</div>
            </div>
            <div className="px-3 py-2.5 rounded-xl bg-[#E8EFFF]/60 border border-[#C9C5FF]">
              <div className="text-[11px] text-[#0131CD] font-medium">版本发布记录</div>
              <div className="text-lg font-extrabold text-[#0131CD] font-mono mt-0.5">{CHANGELOG_DATA.length} 轮更新</div>
            </div>
          </div>
        </div>

        {/* =========================================================
            模式 1：从上到下带有连线的结构化功能演进脉络树 (一目了然)
            ========================================================= */}
        {viewMode === 'genealogy' && (
          <div className="space-y-12">
            {/* 顶部主干发源根节点 (太玄核心底座) */}
            <div className="flex flex-col items-center">
              <div className="relative z-10 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-slate-900 via-[#080F35] to-slate-900 text-white shadow-lg border border-slate-700/80 flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#0131CD]/20 border border-[#0131CD]/40 flex items-center justify-center text-[#E8EFFF]">
                  <Cpu size={18} />
                </div>
                <div>
                  <div className="text-xs font-mono text-[#E8EFFF] font-medium">STARMAP ROOT SYSTEM</div>
                  <div className="text-base font-extrabold tracking-wide">太玄 · 全域数字应用基座</div>
                </div>
                <span className="ml-2 px-2 py-0.5 rounded-full bg-[#E8EFFF] text-[#E8EFFF] border border-[#080F35]/25/30 text-[10px] font-mono">
                  ACTIVE
                </span>
              </div>

              {/* 向下主干引线 */}
              <div className="w-[2px] h-10 bg-gradient-to-b from-slate-800 via-[#0131CD] to-[#C9C5FF]" />
            </div>

            {/* 逐层渲染功能分层与母体模块 */}
            {ARCHITECTURE_GENEALOGY.map((layer, lIdx) => {
              const isLastLayer = lIdx === ARCHITECTURE_GENEALOGY.length - 1;

              return (
                <div key={layer.layerId} className="relative">
                  {/* 分层标题横幅 */}
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-3 h-3 rounded-full bg-[#0131CD] ring-4 ring-[#C9C5FF]" />
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{layer.layerTitle}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">{layer.layerDesc}</p>
                    </div>
                  </div>

                  {/* 该层包含的母体模块列表 */}
                  <div className="grid grid-cols-1 gap-8 relative pl-3 sm:pl-6 border-l-2 border-dashed border-[#C9C5FF] ml-1.5 sm:ml-2">
                    {layer.modules.map((mod) => (
                      <div
                        key={mod.id}
                        className="rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-xs hover:shadow-md transition-shadow"
                      >
                        {/* 母体模块 Header */}
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-5 border-b border-slate-100">
                          <div className="flex items-center gap-3.5">
                            <div className={`w-11 h-11 rounded-2xl ${mod.iconBg} flex items-center justify-center ${mod.iconColor} shadow-2xs`}>
                              <Boxes size={22} />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">{mod.name}</h3>
                                <span className="px-2 py-0.5 rounded-lg bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]/80 text-[11px] font-bold">
                                  {mod.badge}
                                </span>
                              </div>
                              <p className="text-xs text-slate-400 font-mono mt-0.5">{mod.codeName}</p>
                            </div>
                          </div>

                          <div className="text-xs text-slate-500 max-w-sm leading-relaxed sm:text-right">
                            {mod.intro}
                          </div>
                        </div>

                        {/* 衍生功能连线展示区 (结构化树枝连线) */}
                        <div className="mt-5">
                          <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5 mb-4">
                            <Share2 size={13} className="text-[#0131CD]" />
                            <span>演进与衍生出的子功能矩阵 ({mod.derivedFeatures.length})</span>
                          </div>

                          {/* 纵向分支树结构 */}
                          <div className="space-y-4 relative pl-4 sm:pl-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-200">
                            {mod.derivedFeatures.map((feat) => (
                              <div key={feat.id} className="relative group">
                                {/* 分支横向连线 */}
                                <div className="absolute -left-4 sm:-left-6 top-5 w-4 sm:w-6 h-[2px] bg-slate-200 group-hover:bg-[#0131CD] transition-colors" />

                                <div className="rounded-2xl border border-slate-200/70 bg-[#FFFFFF] p-4 sm:p-5 hover:border-[#C9C5FF] hover:bg-white hover:shadow-xs transition-all">
                                  {/* 子功能标题行 */}
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <div className="w-2 h-2 rounded-full bg-[#0131CD]" />
                                      <span className="text-sm sm:text-base font-bold text-slate-800">
                                        {feat.name}
                                      </span>
                                      <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md font-medium border border-slate-200/60">
                                        {feat.tag}
                                      </span>
                                    </div>

                                    <span className="inline-flex items-center gap-1 text-[11px] text-[#080F35] bg-[#B9FC01] px-2 py-0.5 rounded-full font-medium border border-[#080F35]/25">
                                      <CheckCircle2 size={11} />
                                      <span>{feat.status}</span>
                                    </span>
                                  </div>

                                  <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                                    {feat.desc}
                                  </p>

                                  {/* 核心衍生能力小胶囊列表 */}
                                  <div className="mt-3 flex flex-wrap gap-1.5">
                                    {feat.capabilities.map((cap, cIdx) => (
                                      <span
                                        key={cIdx}
                                        className="text-[11px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200/80 shadow-2xs"
                                      >
                                        ✓ {cap}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 层与层之间的衔接向下连线 */}
                  {!isLastLayer && (
                    <div className="flex justify-center my-6">
                      <div className="w-[2px] h-8 bg-gradient-to-b from-[#C9C5FF] to-[#0131CD]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* =========================================================
            模式 2：时间线纪元日志 (Timeline View)
            ========================================================= */}
        {viewMode === 'timeline' && (
          <div className="space-y-6">
            {/* 筛选与搜索工具条 */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-1.5 flex-wrap">
                {['全部', '发布', '里程碑', '特性', '优化', '修复'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(tag)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                      selectedTag === tag
                        ? 'bg-slate-900 text-white shadow-xs font-semibold'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[220px]">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="搜索版本、模块或改动..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200/80 focus:bg-white focus:border-[#0131CD] focus:ring-2 focus:ring-[#0131CD]/20 outline-none transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 纵向时间线主体 */}
            <div className="relative pl-6 sm:pl-8 before:absolute before:left-3 sm:before:left-4 before:top-4 before:bottom-4 before:w-[2px] before:bg-gradient-to-b before:from-[#0131CD] before:via-[#C9C5FF] before:to-slate-200">
              <div className="space-y-8">
                {filteredList.map((item) => {
                  const tagStyle = TAG_COLORS[item.tag] || {
                    bg: 'bg-slate-100',
                    text: 'text-slate-700',
                    border: 'border-slate-200',
                  };

                  return (
                    <div key={item.version} className="relative group">
                      <div className="absolute -left-[30px] sm:-left-[34px] top-6 w-5 h-5 rounded-full bg-white border-4 border-slate-300 group-hover:border-[#0131CD] group-hover:scale-110 transition-all shadow-xs flex items-center justify-center">
                        {item.highlight && <div className="w-2 h-2 rounded-full bg-[#0131CD]" />}
                      </div>

                      <div
                        className={`rounded-2xl border p-5 sm:p-6 transition-all duration-200 bg-white shadow-xs hover:shadow-md ${
                          item.highlight
                            ? 'border-[#C9C5FF] ring-1 ring-[#0131CD]/10'
                            : 'border-slate-200/80 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-base sm:text-lg font-bold font-mono text-slate-900 tracking-tight">
                              {item.version}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-lg text-xs font-semibold border ${tagStyle.bg} ${tagStyle.text} ${tagStyle.border}`}
                            >
                              {item.tag}
                            </span>
                            <span className="text-xs text-slate-400 font-medium px-2 py-0.5 bg-slate-50 rounded-md border border-slate-200/60">
                              {item.module}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
                            <Calendar size={13} className="text-slate-400" />
                            <span>{item.date}</span>
                          </div>
                        </div>

                        <div className="mt-3">
                          <h3 className="text-base sm:text-lg font-bold text-slate-800 leading-snug">
                            {item.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                            {item.summary}
                          </p>
                        </div>

                        <div className="mt-4 pt-3.5 border-t border-slate-100">
                          <ul className="space-y-1.5">
                            {item.details.map((detail, dIdx) => (
                              <li
                                key={dIdx}
                                className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-600 leading-normal"
                              >
                                <span className="text-[#0131CD] mt-1 shrink-0">•</span>
                                <span>{detail}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {item.author && (
                          <div className="mt-4 pt-3 border-t border-dashed border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                            <span className="flex items-center gap-1">
                              <Code2 size={12} className="text-slate-400" />
                              <span>贡献者: {item.author}</span>
                            </span>
                            <span className="text-[#080F35] bg-[#B9FC01] px-2 py-0.5 rounded font-medium flex items-center gap-1">
                              <CheckCircle2 size={11} /> 已集成并验证
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
