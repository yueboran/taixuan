/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 面向个人的 AI 商业探索与产品孵化工作台 (Business Incubator Studio)
 * 一个工作台 + 五大核心模块 + 项目串联探索 + 资产独立复用 + 信息三层级认知
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Briefcase,
  Lightbulb,
  Coins,
  Package,
  Globe,
  AlertTriangle,
  FlaskConical,
  Plus,
  Search,
  Star,
  Sparkles,
  ArrowRight,
  HelpCircle,
  FolderOpen,
  Edit2,
  Trash2,
  CheckCircle2,
  X,
  Compass,
  Flame,
  Database,
  TrendingUp,
  BarChart3,
} from 'lucide-react';
import {
  BusinessProject,
  BusinessIdea,
  BusinessModelOption,
  ProductPrototype,
  CompetitorItem,
  RiskItem,
  CoPilotMessage,
  CoPilotMode,
  Experiment,
  BusinessType,
  ProjectStatus,
  QuestMobileMarketOpportunity,
} from './businessMvpTypes';
import {
  loadAllBusinessWorkbenchData,
  saveAllBusinessWorkbenchData,
  BUSINESS_TYPE_MAP,
  FACT_LEVEL_MAP,
  INITIAL_PROJECTS,
  INITIAL_IDEAS,
  INITIAL_MODELS,
  INITIAL_PRODUCTS,
  INITIAL_COMPETITORS,
  INITIAL_RISKS,
  INITIAL_COPILOT_MESSAGES,
} from './businessMvpData';
import { ProjectDetailView } from './ProjectDetailView';
import { IdeaLibrary } from './IdeaLibrary';
import { BusinessModelView } from './BusinessModelView';
import { ProductLibraryView } from './ProductLibraryView';
import { CompetitorResearchView } from './CompetitorResearchView';
import { RiskAssessmentView } from './RiskAssessmentView';
import { MarketIntelligenceView } from './MarketIntelligenceView';
import { SiteNavigationView } from './SiteNavigationView';
import { ExperimentTracker } from './ExperimentTracker';
import { AiCopilotDrawer } from './AiCopilotDrawer';
import './business-mvp.css';
import '../socialMedia/social-workbench.css';
import {
  BusinessProjectIcon,
  BusinessIdeaIcon,
  BusinessModelIcon,
  BusinessProductIcon,
  BusinessCompetitorIcon,
  BusinessRiskIcon,
  BusinessIntelIcon,
  BusinessStockIcon,
} from './BusinessBrandIcons';
import { StockResearchView } from './StockResearchView';
import { StockWatchlist } from './StockWatchlist';
import { StockResearchItem } from './businessMvpTypes';

type PrimaryNavTab = 'business' | 'sources' | 'stocks';

type StocksSubTab =
  | 'watchlist'
  | 'benchmarks'
  | 'financials'
  | 'valuation';

type BusinessSubTab =
  | 'projects'
  | 'ideas'
  | 'models'
  | 'products'
  | 'competitors'
  | 'risks';

type SourcesSubTab =
  | 'navigation'
  | 'reports'
  | 'databases';

export const BusinessMvpView: React.FC = () => {
  // 数据持久化状态
  const [data, setData] = useState(() => loadAllBusinessWorkbenchData());

  const {
    projects,
    ideas,
    models,
    products,
    competitors,
    risks,
    messages,
  } = data;

  // 导航与视图模式：双层 Tab 体系（一级 Tab 商业项目 / 信息来源 同级）
  const [primaryTab, setPrimaryTab] = useState<PrimaryNavTab>('business');
  const [businessSubTab, setBusinessSubTab] = useState<BusinessSubTab>('projects');
  const [sourcesSubTab, setSourcesSubTab] = useState<SourcesSubTab>('navigation');
  const [stocksSubTab, setStocksSubTab] = useState<StocksSubTab>('watchlist');
  const [activeProjectDetailId, setActiveProjectDetailId] = useState<string | null>(null);

  // 1:1 对齐万象归枢 (SocialWorkspaceTabs) 的可拖拽滑动与滚动控制
  const tablist = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);
  const dragDistanceRef = useRef(0);
  const [isGrabbing, setIsGrabbing] = useState(false);

  // 一级 Tab 导航：商业项目 (商业矩阵) 与 信息来源 (数据体系) 同级
  const primaryNavTabs = [
    { id: 'business', name: '商业项目', icon: BusinessProjectIcon, badgeText: '商业矩阵' },
    { id: 'sources', name: '信息来源', icon: BusinessIntelIcon, badgeText: '数据体系' },
    { id: 'stocks', name: '股票研究', icon: BusinessStockIcon, badgeText: '投研标的' },
  ] as const;

  // 商业项目下二级 Tab 导航：1:1 复刻图 2（样式大小对齐万象归枢 xhs-subnav-btn）
  const businessSubTabs = [
    { id: 'projects', label: '商业项目', icon: Briefcase, count: projects.length },
    { id: 'ideas', label: '商业想法', icon: Lightbulb, count: ideas.length },
    { id: 'models', label: '商业模式', icon: Coins, count: models.length },
    { id: 'products', label: '产品原型', icon: Package, count: products.length },
    { id: 'competitors', label: '竞品研究', icon: Globe, count: competitors.length },
    { id: 'risks', label: '现实阻碍', icon: AlertTriangle, count: risks.length },
  ] as const;

  // 信息来源下二级 Tab 导航：1:1 复刻图 2（页面导航 / 研报数据中心 / 四维数据矩阵）

  // 股票研究下二级 Tab 导航 (自选标的池 / 行业龙头对标 / 财报与成长指标 / 估值模型测算)
  const stocks = (data as any).stocks || [];
  const stocksSubTabs = [
    { id: 'watchlist', label: '自选标的池', icon: Star, badge: `${stocks.filter((stock: StockResearchItem) => stock.isStarred).length}只` },
    { id: 'benchmarks', label: '行业龙头对标', icon: TrendingUp, badge: '估值锚点' },
    { id: 'financials', label: '财报与成长指标', icon: BarChart3, badge: '计算模拟器' },
    { id: 'valuation', label: '估值模型测算', icon: Coins, badge: 'DCF/PE' },
  ] as const;
  const sourcesSubTabs = [
    { id: 'navigation', label: '页面导航', icon: Compass, badge: '19大信源' },
    { id: 'reports', label: '研报数据中心', icon: Flame, badge: 'QuestMobile' },
    { id: 'databases', label: '四维数据矩阵', icon: Database, badge: '14+源' },
  ] as const;

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 || !scrollContainerRef.current) return;
    isDraggingRef.current = true;
    startXRef.current = e.pageX - scrollContainerRef.current.offsetLeft;
    scrollLeftRef.current = scrollContainerRef.current.scrollLeft;
    dragDistanceRef.current = 0;
    setIsGrabbing(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !scrollContainerRef.current) return;
    const x = e.pageX - scrollContainerRef.current.offsetLeft;
    const walk = x - startXRef.current;
    dragDistanceRef.current = Math.abs(walk);
    scrollContainerRef.current.scrollLeft = scrollLeftRef.current - walk;
  };

  const handleMouseUpOrLeave = () => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      setIsGrabbing(false);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!scrollContainerRef.current) return;
    if (e.deltaY !== 0) {
      scrollContainerRef.current.scrollLeft += e.deltaY;
    }
  };

  const handleKeys = (event: React.KeyboardEvent) => {
    let index = primaryNavTabs.findIndex((t) => t.id === primaryTab);
    if (index === -1) index = 0;
    if (event.key === 'ArrowRight') index = (index + 1) % primaryNavTabs.length;
    else if (event.key === 'ArrowLeft') index = (index - 1 + primaryNavTabs.length) % primaryNavTabs.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = primaryNavTabs.length - 1;
    else return;
    event.preventDefault();
    setPrimaryTab(primaryNavTabs[index].id as PrimaryNavTab);
    tablist.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
  };

  // 全局搜索词
  const [searchQuery, setSearchQuery] = useState('');

  // 新建项目弹窗
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [headerPortal, setHeaderPortal] = useState<HTMLElement | null>(null);

  // 定位顶部蓝色标题栏的太玄秘境 Portal 容器
  useEffect(() => {
    const resolvePortal = () => setHeaderPortal(document.getElementById('mijing-header-portal'));
    resolvePortal();
    const rafId = window.requestAnimationFrame(resolvePortal);
    return () => window.cancelAnimationFrame(rafId);
  }, []);
  const [newProjectData, setNewProjectData] = useState<Partial<BusinessProject>>({
    name: '',
    oneLiner: '',
    type: 'b2b-software',
    status: 'researching',
    targetMarket: '',
    notes: '',
  });

  // 当任何数据更新时自动保存
  useEffect(() => {
    saveAllBusinessWorkbenchData(data);
  }, [data]);

  // 格式化双位数
  const formatTwoDigits = (num: number) => (num < 10 ? `0${num}` : `${num}`);

  // 当前进入详情的项目
  const activeDetailProject = projects.find((p) => p.id === activeProjectDetailId);

  // 项目增删改
  const handleSaveProject = (proj: BusinessProject) => {
    setData((prev) => {
      const idx = prev.projects.findIndex((p) => p.id === proj.id);
      if (idx >= 0) {
        const next = [...prev.projects];
        next[idx] = proj;
        return { ...prev, projects: next };
      }
      return { ...prev, projects: [proj, ...prev.projects] };
    });
  };

  const handleDeleteProject = (id: string) => {
    setData((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== id),
    }));
    if (activeProjectDetailId === id) setActiveProjectDetailId(null);
  };

  const handleToggleProjectStar = (id: string) => {
    setData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === id ? { ...p, isStarred: !p.isStarred } : p
      ),
    }));
  };

  // 商业模式增删改
  const handleSaveModel = (model: BusinessModelOption) => {
    setData((prev) => {
      const idx = prev.models.findIndex((m) => m.id === model.id);
      if (idx >= 0) {
        const next = [...prev.models];
        next[idx] = model;
        return { ...prev, models: next };
      }
      return { ...prev, models: [model, ...prev.models] };
    });
  };

  const handleDeleteModel = (id: string) => {
    setData((prev) => ({
      ...prev,
      models: prev.models.filter((m) => m.id !== id),
    }));
  };

  // 产品原型增删改
  const handleSaveProduct = (prod: ProductPrototype) => {
    setData((prev) => {
      const idx = prev.products.findIndex((p) => p.id === prod.id);
      if (idx >= 0) {
        const next = [...prev.products];
        next[idx] = prod;
        return { ...prev, products: next };
      }
      return { ...prev, products: [prod, ...prev.products] };
    });
  };

  const handleDeleteProduct = (id: string) => {
    setData((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  };

  // 竞品档案增删改
  const handleSaveCompetitor = (comp: CompetitorItem) => {
    setData((prev) => {
      const idx = prev.competitors.findIndex((c) => c.id === comp.id);
      if (idx >= 0) {
        const next = [...prev.competitors];
        next[idx] = comp;
        return { ...prev, competitors: next };
      }
      return { ...prev, competitors: [comp, ...prev.competitors] };
    });
  };

  const handleDeleteCompetitor = (id: string) => {
    setData((prev) => ({
      ...prev,
      competitors: prev.competitors.filter((c) => c.id !== id),
    }));
  };

  // 现实阻碍增删改
  const handleSaveRisk = (risk: RiskItem) => {
    setData((prev) => {
      const idx = prev.risks.findIndex((r) => r.id === risk.id);
      if (idx >= 0) {
        const next = [...prev.risks];
        next[idx] = risk;
        return { ...prev, risks: next };
      }
      return { ...prev, risks: [risk, ...prev.risks] };
    });
  };

  const handleDeleteRisk = (id: string) => {
    setData((prev) => ({
      ...prev,
      risks: prev.risks.filter((r) => r.id !== id),
    }));
  };

  // 想法增删改
  const handleSaveIdea = (idea: BusinessIdea) => {
    setData((prev) => {
      const idx = prev.ideas.findIndex((i) => i.id === idea.id);
      if (idx >= 0) {
        const next = [...prev.ideas];
        next[idx] = idea;
        return { ...prev, ideas: next };
      }
      return { ...prev, ideas: [idea, ...prev.ideas] };
    });
  };

  const handleDeleteIdea = (id: string) => {
    setData((prev) => ({
      ...prev,
      ideas: prev.ideas.filter((i) => i.id !== id),
    }));
  };

  const handleToggleIdeaStar = (id: string) => {
    setData((prev) => ({
      ...prev,
      ideas: prev.ideas.map((i) =>
        i.id === id ? { ...i, isStarred: !i.isStarred } : i
      ),
    }));
  };

  // 联动：将信息来源或研报论据引用至指定商业项目备忘与事实依据中
  const handleLinkSourceToProject = (sourceTitle: string, projectId: string, notesContent: string) => {
    setData((prev) => {
      const idx = prev.projects.findIndex((p) => p.id === projectId);
      if (idx < 0) return prev;
      const targetProj = prev.projects[idx];
      const timeStr = new Date().toLocaleDateString('zh-CN');
      const updatedNotes = targetProj.notes
        ? `${targetProj.notes}\n\n[${timeStr} 引用] ${notesContent}`
        : `[${timeStr} 引用] ${notesContent}`;
      
      const updatedProject: BusinessProject = {
        ...targetProj,
        notes: updatedNotes,
        updatedAt: timeStr,
      };
      const newProjects = [...prev.projects];
      newProjects[idx] = updatedProject;
      return { ...prev, projects: newProjects };
    });
  };

  // 联动：从研报机会一键生成商业想法
  const handleCreateIdeaFromOpportunity = (opp: QuestMobileMarketOpportunity) => {
    const newIdea: BusinessIdea = {
      id: 'idea-' + Date.now(),
      projectId: opp.relatedProjectId,
      title: opp.title,
      oneLiner: opp.actionableIdea,
      type: 'b2b-software',
      tags: ['QuestMobile研报', opp.targetDomain, '2026Q3数据洞察'],
      targetUser: opp.targetUser,
      painPoint: opp.insight,
      notes: `【研报支撑】${opp.insight}\n【推荐变现】${opp.revenueModel}`,
      externalLinks: [
        {
          title: 'QuestMobile 2026 Q3 研报专栏',
          url: 'https://www.questmobile.com.cn/',
        },
      ],
      factLevel: 'fact',
      isStarred: true,
      createdAt: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    handleSaveIdea(newIdea);
    setPrimaryTab('business');
    setBusinessSubTab('ideas');
  };

  // 股票标的增删改
  const handleUpdateStock = (updatedStock: StockResearchItem) => {
    setData((prev: any) => ({
      ...prev,
      stocks: (prev.stocks || []).map((s: StockResearchItem) =>
        s.id === updatedStock.id ? updatedStock : s
      ),
    }));
  };

  const handleAddStock = (newStock: StockResearchItem) => {
    setData((prev: any) => {
      const previousStocks: StockResearchItem[] = prev.stocks || [];
      if (previousStocks.some(stock => stock.id === newStock.id)) return prev;
      return { ...prev, stocks: [newStock, ...previousStocks] };
    });
  };

  const handleDeleteStock = (id: string) => {
    setData((prev: any) => ({
      ...prev,
      stocks: (prev.stocks || []).filter((s: StockResearchItem) => s.id !== id),
    }));
  };

  // 提交新建项目
  const handleSubmitNewProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectData.name?.trim()) return;

    const newProj: BusinessProject = {
      id: 'proj-' + Date.now(),
      name: newProjectData.name.trim(),
      oneLiner: newProjectData.oneLiner?.trim() || '',
      type: (newProjectData.type as BusinessType) || 'b2b-software',
      status: 'researching',
      isStarred: false,
      targetMarket: newProjectData.targetMarket?.trim() || '',
      notes: newProjectData.notes?.trim() || '',
      createdAt: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    handleSaveProject(newProj);
    setIsNewProjectModalOpen(false);
    setActiveProjectDetailId(newProj.id);
  };

  // AI 助手消息发送与智能回复逻辑
  const handleSendCopilotMessage = (text: string, mode: CoPilotMode) => {
    const userMsg: CoPilotMessage = {
      id: 'msg-' + Date.now(),
      role: 'user',
      mode,
      content: text,
      createdAt: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    };

    setData((prev) => ({
      ...prev,
      messages: [...prev.messages, userMsg],
    }));

    // 智能推演回复（包含结构化沉淀建议）
    setTimeout(() => {
      let aiContent = '';
      let suggestedAction: any = undefined;
      const currentProj = activeDetailProject || projects[0];

      if (mode === 'deep_research') {
        aiContent = `🔍 【针对市场深研的调查结果】：\n关于「${text}」，我们在国内垂直市场调研发现：\n1. 行业主流客单价在 ¥5,000 - ¥20,000 之间，多数采用“基础软件免费 + 上门交付培训收费”模式。\n2. 客户最普遍差评在于“售后技术支持不及时”与“文档解析错误率高”。\n\n已为您提炼出一条可入库的竞品信息与差评突破口。`;
        suggestedAction = {
          type: 'add_competitor',
          label: '保存至竞品档案库',
          payload: {
            id: 'comp-' + Date.now(),
            projectId: currentProj?.id,
            name: '市场代表性竞品方案',
            targetUsers: '中小型企业客户',
            features: '私有化快速安装脚本 + Web管理台',
            pricing: '¥8,800/套',
            businessModel: '一次性买断交付',
            channels: '垂直社群与地推',
            userComplaints: '售后工单响应慢，扫描件图纸解析准确率低',
            positioning: '平价交付替代方案',
            collectedDate: new Date().toISOString().slice(0, 10),
            factLevel: 'speculation',
            verifiedFacts: ['公开价格为几千元量级'],
            aiSpeculations: ['无法提供长期本地化驻场支持'],
            unverifiedQuestions: ['是否包含次年模型权重升级'],
          },
        };
      } else if (mode === 'organize') {
        aiContent = `📋 【落地阻碍风险排查】：\n根据该商业项目的落地链条，最现实的致命阻碍往往是：\n• 客户验收标准界定模糊导致账期严重拖延。\n• 缺少前期真实文档清洗测试导致客户信心丧失。\n\n建议您将该条现实阻碍直接加入当前项目的风险清单，以便提前在合同与预付款环节规避。`;
        suggestedAction = {
          type: 'add_risk',
          label: '加入现实阻碍清单',
          payload: {
            id: 'risk-' + Date.now(),
            projectId: currentProj?.id,
            category: 'payment_cycle',
            title: '客户验收标准未明确导致尾款严重拖延',
            condition: '合同未界定大模型概率特性与测试用例集',
            impact: '现金流被压垮，硬件垫资无法及时回笼',
            evidence: 'B2B交付中40%纠纷来源于验收标准模糊',
            mitigation: '硬件全款预付 + 软件部署定金50%',
            lowCostValidation: '第一单签约时坚决执行此付款条件',
            status: 'identified',
            factLevel: 'fact',
            updatedAt: new Date().toISOString().slice(0, 10),
          },
        };
      } else {
        aiContent = `💡 【商业逻辑分析】：\n针对「${text}」，这个生意的本质在于“用专业信息差与交付便利性，换取客户省去试错的确定性”。\n\n关键单位经济学逻辑：\n• 单客获客成本 (CAC)：需控制在客单价的 20% 以内。\n• 交付工时成本：控制在 3 小时内完成单次标准化部署。\n• 毛利率：若软硬件分离，纯软件服务毛利可在 80% 以上。`;
      }

      const aiMsg: CoPilotMessage = {
        id: 'msg-' + (Date.now() + 1),
        role: 'assistant',
        mode,
        content: aiContent,
        suggestedAction,
        createdAt: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      };

      setData((prev) => ({
        ...prev,
        messages: [...prev.messages, aiMsg],
      }));
    }, 600);
  };

  // 顶部蓝色标题栏融合视图：嵌入式一级 Tab 导航 + 右侧动态操作按钮
  const portalHeaderBar = (
    <>
      <nav
        className="flex items-center gap-1.5 h-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label="商业探索与产品孵化工作台"
      >
        {primaryNavTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = primaryTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setActiveProjectDetailId(null);
                setPrimaryTab(tab.id as PrimaryNavTab);
              }}
              className={`relative h-[38px] px-3.5 rounded-lg text-[13.5px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
                isActive
                  ? 'bg-white/18 text-white font-bold shadow-2xs'
                  : 'text-white/75 hover:text-white hover:bg-white/10 font-medium'
              }`}
            >
              <Icon size={15} className={isActive ? 'text-[#B9FC01]' : ''} aria-hidden="true" />
              <span>{tab.name}</span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-2.5 right-2.5 -bottom-[11px] h-[2.5px] rounded-full bg-gradient-to-r from-[#38BDF8] to-[#B9FC01]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* 右侧动态操作区（随当前 Tab 与详情状态动态变化） */}
      <div className="flex items-center gap-2 shrink-0">
        {activeProjectDetailId ? (
          <button
            type="button"
            onClick={() => setActiveProjectDetailId(null)}
            className="h-[34px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FolderOpen size={14} className="text-[#B9FC01]" />
            <span>返回项目列表</span>
          </button>
        ) : primaryTab === 'business' ? (
          <button
            type="button"
            onClick={() => setIsNewProjectModalOpen(true)}
            aria-label="新建商业项目"
            className="h-[34px] px-3.5 rounded-xl bg-white/18 hover:bg-white/28 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="创建新的商业探索项目"
          >
            <Plus size={14} className="text-[#B9FC01]" aria-hidden="true" />
            <span>新建商业项目</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setPrimaryTab('business')}
            className="h-[34px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Briefcase size={14} className="text-[#B9FC01]" />
            <span>回到商业项目</span>
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className="business-mvp-container relative min-h-screen bg-gradient-to-br from-[#FFFFFF] via-[#E8EFFF] to-[#C9C5FF] p-4 sm:p-5 overflow-hidden">
      {/* 将一级 Tab 导航与右侧操作直接融入顶部蓝色标题栏 */}
      {headerPortal && createPortal(portalHeaderBar, headerPortal)}

      {/* 优雅背景极光光晕与微细点阵装饰（完全对齐百猎罗捕高保真原型） */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-96 h-96 rounded-full bg-[#E8EFFF]/30 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute top-20 -right-40 w-96 h-96 rounded-full bg-[#C9C5FF]/25 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute bottom-10 right-10 w-80 h-80 rounded-full bg-[#E8EFFF]/40 blur-3xl" aria-hidden="true" />

      {/* 极简网格微点阵 */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: 'radial-gradient(#C9C5FF 1.2px, transparent 1.2px)',
          backgroundSize: '24px 24px',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 social-workbench mx-auto w-full max-w-[1680px] space-y-3">
        {/* 无 Portal 容器时的回退一级 Tab 导航栏 */}
        {!headerPortal && !activeProjectDetailId && (
          <div className="social-platform-bar">
            {/* 左侧可拖拽滑动的 Tab 列表容器：超出区域时可鼠标按住拖拽滑动或滚轮平移 */}
            <div
              ref={scrollContainerRef}
              className={`social-platform-scroll-area ${isGrabbing ? 'is-grabbing' : ''}`}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUpOrLeave}
              onMouseLeave={handleMouseUpOrLeave}
              onWheel={handleWheel}
            >
              <div
                className="social-platform-tabs"
                ref={tablist}
                role="tablist"
                aria-label="商业探索与产品孵化工作台"
                onKeyDown={handleKeys}
              >
                {primaryNavTabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = primaryTab === tab.id;

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      id={`primary-tab-${tab.id}`}
                      aria-controls={`primary-panel-${tab.id}`}
                      aria-selected={isActive}
                      tabIndex={isActive ? 0 : -1}
                      onClick={(e) => {
                        if (dragDistanceRef.current > 5) {
                          e.preventDefault();
                          return;
                        }
                        setPrimaryTab(tab.id as PrimaryNavTab);
                      }}
                      className={`social-platform-tab-item ${isActive ? 'is-active' : ''}`}
                    >
                      <Icon size={21} aria-hidden="true" />
                      <span className="platform-name">{tab.name}</span>
                      {isActive && <small className="platform-badge">{tab.badgeText}</small>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 右侧固定区域：1:1 严格对齐图2万象归枢规范（细竖线 + 白底高保真操作按钮） */}
            <div className="social-platform-fixed-right">
              <div className="social-platform-divider" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setIsNewProjectModalOpen(true)}
                aria-label="新建商业项目"
                className="business-mvp-create-btn group"
                title="创建新的商业探索项目"
              >
                <Plus size={16} className="text-slate-500 group-hover:text-[#0131CD] shrink-0 transition-colors" aria-hidden="true" />
                <span>新建商业项目</span>
              </button>
            </div>
          </div>
        )}

        {/* 2. 二级工作区导航栏：1:1 严格复刻图2万象归枢二级 Tab 样式与规格 */}
        {!activeProjectDetailId && primaryTab === 'business' && (
          <div className="business-subnav-toolbar">
            <div
              className="business-subnav-tabs"
              role="tablist"
              aria-label="商业核心模块导航"
            >
              {businessSubTabs.map((tab) => {
                const Icon = tab.icon;
                const isSelected = businessSubTab === tab.id;

                return (
                  <button
                    key={tab.id}
                    id={`business-subnav-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={`business-subpanel-${tab.id}`}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setBusinessSubTab(tab.id as BusinessSubTab)}
                    className={`business-subnav-btn ${isSelected ? 'is-active' : ''}`}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span>{tab.label}</span>
                    <small>{tab.count}</small>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium hidden md:inline">
                共 {projects.length} 个商业项目 · {ideas.length} 条灵感
              </span>
            </div>
          </div>
        )}

        {/* 2.2 二级工作区导航栏 (信息来源下辖)：1:1 严格复刻图2万象归枢二级 Tab 样式与规格 */}
        {!activeProjectDetailId && primaryTab === 'sources' && (
          <div className="business-subnav-toolbar">
            <div
              className="business-subnav-tabs"
              role="tablist"
              aria-label="信息来源二级模块导航"
            >
              {sourcesSubTabs.map((tab) => {
                const Icon = tab.icon;
                const isSelected = sourcesSubTab === tab.id;

                return (
                  <button
                    key={tab.id}
                    id={`sources-subnav-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={`sources-subpanel-${tab.id}`}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setSourcesSubTab(tab.id as SourcesSubTab)}
                    className={`business-subnav-btn ${isSelected ? 'is-active' : ''}`}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span>{tab.label}</span>
                    {tab.badge && <small>{tab.badge}</small>}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium hidden md:inline">
                精选 19 大前沿科技与商业资讯站点 · 14+ 权威行业数据库
              </span>
            </div>
          </div>
        )}


        {/* 2.3 二级工作区导航栏 (股票研究下辖) */}
        {!activeProjectDetailId && primaryTab === 'stocks' && (
          <div className="business-subnav-toolbar">
            <div
              className="business-subnav-tabs"
              role="tablist"
              aria-label="股票研究二级模块导航"
            >
              {stocksSubTabs.map((tab) => {
                const Icon = tab.icon;
                const isSelected = stocksSubTab === tab.id;

                return (
                  <button
                    key={tab.id}
                    id={`stocks-subnav-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={`stocks-subpanel-${tab.id}`}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setStocksSubTab(tab.id as StocksSubTab)}
                    className={`business-subnav-btn ${isSelected ? 'is-active' : ''}`}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span>{tab.label}</span>
                    {tab.badge && <small>{tab.badge}</small>}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium hidden md:inline">
                共 {stocks.length} 只核心标的 · 动态联动商业项目对标与真实估值锚点
              </span>
            </div>
          </div>
        )}

        {/* 主工作区 */}
        <div className="mvp-main-content">
        {/* 如果正在查看某个具体商业项目详情中枢 */}
        {activeDetailProject ? (
          <ProjectDetailView
            project={activeDetailProject}
            projects={projects}
            models={models}
            products={products}
            competitors={competitors}
            risks={risks}
            ideas={ideas}
            experiments={[]}
            onBack={() => setActiveProjectDetailId(null)}
            onUpdateProject={handleSaveProject}
            onSaveModel={handleSaveModel}
            onDeleteModel={handleDeleteModel}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
            onSaveCompetitor={handleSaveCompetitor}
            onDeleteCompetitor={handleDeleteCompetitor}
            onSaveRisk={handleSaveRisk}
            onDeleteRisk={handleDeleteRisk}
            onSaveExperiment={() => {}}
            onDeleteExperiment={() => {}}
            onOpenCopilotWithContext={() => {}}
          />
        ) : (
          /* 否则展示全局独立资产库 */
          <>
            {/* 一级 Tab: 信息来源体系 (与商业项目同级，下辖页面导航/研报中心/数据矩阵) */}
            {primaryTab === 'sources' && (
              <>
                {/* 二级 Tab 1: 页面导航 (TechCrunch / The Information / 36氪 / 量子位 / 麦肯锡) */}
                {sourcesSubTab === 'navigation' && (
                  <SiteNavigationView
                    projects={projects}
                    onLinkSiteToProject={handleLinkSourceToProject}
                  />
                )}

                {/* 二级 Tab 2: 研报数据中心 (QuestMobile 2026 Q3 特写专栏) */}
                {sourcesSubTab === 'reports' && (
                  <MarketIntelligenceView
                    projects={projects}
                    activeSection="reports"
                    onLinkSourceToProject={handleLinkSourceToProject}
                    onCreateIdeaFromOpportunity={handleCreateIdeaFromOpportunity}
                  />
                )}

                {/* 二级 Tab 3: 四维数据矩阵 (专业数据库、行业研究机构、创业公司数据库、官方平台) */}
                {sourcesSubTab === 'databases' && (
                  <MarketIntelligenceView
                    projects={projects}
                    activeSection="databases"
                    onLinkSourceToProject={handleLinkSourceToProject}
                    onCreateIdeaFromOpportunity={handleCreateIdeaFromOpportunity}
                  />
                )}
              </>
            )}


            {/* 一级 Tab: 股票研究 (与商业项目、信息来源同级) */}
            {primaryTab === 'stocks' && (stocksSubTab === 'watchlist' ? (
              <StockWatchlist stocks={stocks} onAddStock={handleAddStock} onUpdateStock={handleUpdateStock} />
            ) : (
              <StockResearchView
                stocks={stocks}
                projects={projects}
                onUpdateStock={handleUpdateStock}
                onAddStock={handleAddStock}
                onDeleteStock={handleDeleteStock}
                activeSubTab={stocksSubTab}
              />
            ))}

            {/* 一级 Tab: 商业项目 (下辖 6 个二级 Tab 模块) */}
            {primaryTab === 'business' && (
              <>
                {/* 二级 Tab 1: 商业项目列表 (以项目串联各模块) */}
                {businessSubTab === 'projects' && (
                  <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {projects.map((proj) => {
                    const typeMeta = BUSINESS_TYPE_MAP[proj.type] || BUSINESS_TYPE_MAP.other;
                    const projModels = models.filter((m) => m.projectId === proj.id);
                    const projProducts = products.filter((p) => p.projectId === proj.id);
                    const projComps = competitors.filter((c) => c.projectId === proj.id);
                    const projRisks = risks.filter((r) => r.projectId === proj.id);

                    return (
                      <div
                        key={proj.id}
                        onClick={() => setActiveProjectDetailId(proj.id)}
                        className="mvp-card cursor-pointer hover:border-[#080F35] flex flex-col justify-between group transition-all"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span
                              className="text-[11px] font-semibold px-2 py-0.5 rounded"
                              style={{
                                backgroundColor: typeMeta.bg,
                                color: typeMeta.color,
                              }}
                            >
                              {typeMeta.label}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleProjectStar(proj.id);
                              }}
                              className="text-[#080F35]/45 hover:text-[#C9C5FF] p-1 rounded"
                            >
                              <Star
                                size={14}
                                className={proj.isStarred ? 'fill-[#C9C5FF] text-[#C9C5FF]' : ''}
                              />
                            </button>
                          </div>

                          <h3 className="text-sm font-bold text-[#080F35] mb-1.5 group-hover:text-[#0131CD] transition-colors">
                            {proj.name}
                          </h3>

                          <p className="text-xs text-[#080F35]/72 mb-3 line-clamp-2 leading-relaxed">
                            {proj.oneLiner}
                          </p>

                          {/* 关联模块资产快照 */}
                          <div className="grid grid-cols-4 gap-1.5 bg-[#E8EFFF] p-2 rounded text-center border border-[#E8EFFF] mb-3">
                            <div>
                              <div className="text-[10px] text-[#080F35]/58">模式</div>
                              <div className="text-xs font-bold text-[#080F35]">
                                {projModels.length}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-[#080F35]/58">产品</div>
                              <div className="text-xs font-bold text-[#080F35]">
                                {projProducts.length}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-[#080F35]/58">竞品</div>
                              <div className="text-xs font-bold text-[#080F35]">
                                {projComps.length}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-[#080F35]/58">阻碍</div>
                              <div className="text-xs font-bold text-[#080F35]">
                                {projRisks.length}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[#E8EFFF] flex items-center justify-between text-[11px] text-[#080F35]/58">
                          <span>更新于 {proj.updatedAt}</span>
                          <span className="flex items-center gap-1 text-[#080F35] font-medium group-hover:translate-x-0.5 transition-transform">
                            <span>进入研究中枢</span>
                            <ArrowRight size={11} />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 二级 Tab 2: 商业想法库 */}
            {businessSubTab === 'ideas' && (
              <IdeaLibrary
                ideas={ideas}
                onSelectIdea={(idea) => {
                  if (idea.projectId) setActiveProjectDetailId(idea.projectId);
                }}
                onOpenAnalysis={() => {}}
                onOpenAddExperiment={() => {}}
                onSaveIdea={handleSaveIdea}
                onDeleteIdea={handleDeleteIdea}
                onToggleStar={handleToggleIdeaStar}
              />
            )}

            {/* 二级 Tab 3: 商业模式库 */}
            {businessSubTab === 'models' && (
              <BusinessModelView
                projects={projects}
                models={models}
                onSaveModel={handleSaveModel}
                onDeleteModel={handleDeleteModel}
                onSelectProject={(id) => setActiveProjectDetailId(id)}
              />
            )}

            {/* 二级 Tab 4: 产品库 (支持独立原型复用与版本迭代) */}
            {businessSubTab === 'products' && (
              <ProductLibraryView
                projects={projects}
                products={products}
                onSaveProduct={handleSaveProduct}
                onDeleteProduct={handleDeleteProduct}
              />
            )}

            {/* 二级 Tab 5: 竞品研究档案 */}
            {businessSubTab === 'competitors' && (
              <CompetitorResearchView
                projects={projects}
                competitors={competitors}
                onSaveCompetitor={handleSaveCompetitor}
                onDeleteCompetitor={handleDeleteCompetitor}
              />
            )}

            {/* 二级 Tab 6: 现实阻碍与风险评估 */}
            {businessSubTab === 'risks' && (
              <RiskAssessmentView
                projects={projects}
                risks={risks}
                onSaveRisk={handleSaveRisk}
                onDeleteRisk={handleDeleteRisk}
              />
            )}
              </>
            )}
          </>
        )}
      </div>

      {/* 新建项目模态弹窗 */}
      {isNewProjectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg border border-[#C9C5FF] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#C9C5FF]">
              <h3 className="text-sm font-bold text-[#080F35]">新建商业项目</h3>
              <button
                type="button"
                onClick={() => setIsNewProjectModalOpen(false)}
                className="text-[#080F35]/45 hover:text-[#080F35]"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitNewProject} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  项目名称 <span className="text-[#080F35]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：企业内部 AI 知识库私有化部署、社区手冲咖啡自提"
                  value={newProjectData.name || ''}
                  onChange={(e) =>
                    setNewProjectData({ ...newProjectData, name: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  一句话定位与命题
                </label>
                <input
                  type="text"
                  placeholder="例如：很多中小企业需要内部私密AI问答，但不会自己部署..."
                  value={newProjectData.oneLiner || ''}
                  onChange={(e) =>
                    setNewProjectData({ ...newProjectData, oneLiner: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    商业类型
                  </label>
                  <select
                    value={newProjectData.type || 'b2b-software'}
                    onChange={(e) =>
                      setNewProjectData({
                        ...newProjectData,
                        type: e.target.value as BusinessType,
                      })
                    }
                    className="mvp-editable-block cursor-pointer text-xs"
                  >
                    {Object.entries(BUSINESS_TYPE_MAP).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#080F35] mb-1">
                    目标市场与客户
                  </label>
                  <input
                    type="text"
                    placeholder="长三角 30-200 人的制造外贸团队"
                    value={newProjectData.targetMarket || ''}
                    onChange={(e) =>
                      setNewProjectData({
                        ...newProjectData,
                        targetMarket: e.target.value,
                      })
                    }
                    className="mvp-editable-block"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080F35] mb-1">
                  初期观察与备忘笔记
                </label>
                <textarea
                  rows={2}
                  placeholder="记录你为什么想做这个项目，或者最开始观察到的行业机会..."
                  value={newProjectData.notes || ''}
                  onChange={(e) =>
                    setNewProjectData({ ...newProjectData, notes: e.target.value })
                  }
                  className="mvp-editable-block"
                />
              </div>

              <div className="pt-3 border-t border-[#C9C5FF] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewProjectModalOpen(false)}
                  className="mvp-btn mvp-btn-secondary"
                >
                  取消
                </button>
                <button type="submit" className="mvp-btn mvp-btn-primary">
                  创建并进入研究中枢
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
export default BusinessMvpView;
