import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FolderArchive,
  BookOpen,
  Image as ImageIcon,
  Globe,
  Code2,
  Search,
  Filter,
  Plus,
  Heart,
  ExternalLink,
  Sparkles,
  Check,
  Tag,
  Share2,
  Trash2,
  X,
  Palette,
  Maximize2,
  Star,
  Flame,
  ArrowUpRight,
  TrendingUp,
  Layers,
  FileCode2,
  Compass,
  Package,
} from 'lucide-react';
import {
  MaterialBundlesSection,
} from './MaterialBundlesSection';
import {
  loadBundlesFromStorage,
  saveBundlesToStorage,
  type ResourceBundle,
} from './materialBundles';

export type MaterialCategory = 'all' | 'bundles' | 'book' | 'image' | 'website' | 'dev';

export interface MaterialLibraryViewProps {
  initialCategory?: MaterialCategory;
}

export interface ResourceItem {
  id: string;
  title: string;
  category: 'book' | 'image' | 'website' | 'dev';
  desc: string;
  url?: string;
  previewUrl?: string;
  tags: string[];
  collection?: string; // 所属精选合集专题
  author?: string;
  rating?: number; // 豆瓣或读者评分（针对书籍/资源）
  stars?: string; // GitHub Stars 数量（针对开发资源）
  license?: string; // 开源许可证 / 版权说明（针对开发资源/图片）
  language?: string; // 编程语言 / 技术栈
  resolution?: string; // 图片分辨率 / 格式
  colorTone?: string;
  likes: number;
  favorited?: boolean;
  createdAt: string;
}

// 4大官方精选合集专题 (Featured Collections)
export const FEATURED_COLLECTIONS = [
  {
    id: 'ai-agent-kit',
    title: 'AI 智能体全栈开发工具链',
    subtitle: '开源框架 · 编排协议 · 实践工程',
    icon: Code2,
    badge: '极客精选',
    gradient: 'from-[#0131CD] via-[#0131CD] to-[#0131CD]',
    targetCategory: 'dev' as MaterialCategory,
    queryTag: 'AI Agent',
  },
  {
    id: 'designer-assets',
    title: '高质感独立设计与视觉灵感',
    subtitle: '免版权商用图 · 3D图标 · 矢量插画',
    icon: ImageIcon,
    badge: '商用免费',
    gradient: 'from-[#080F35] via-[#C9C5FF] to-[#C9C5FF]',
    targetCategory: 'image' as MaterialCategory,
    queryTag: '商用免费',
  },
  {
    id: 'super-individual-books',
    title: '超级个体商业认知必读书单',
    subtitle: '认知杠杆 · 财富思维 · 产品方法论',
    icon: BookOpen,
    badge: '豆瓣高分',
    gradient: 'from-[#B9FC01] via-[#B9FC01] to-[#0131CD]',
    targetCategory: 'book' as MaterialCategory,
    queryTag: '商业思维',
  },
  {
    id: 'efficiency-websites',
    title: '创作者必备的在线效率神器',
    subtitle: '调色助手 · 格式转换 · 产品发现',
    icon: Globe,
    badge: '在线免装',
    gradient: 'from-[#C9C5FF] via-[#C9C5FF] to-[#080F35]',
    targetCategory: 'website' as MaterialCategory,
    queryTag: '效率神器',
  },
];

// 预设的高保真丰富合集资源数据 (涵盖书籍、图片、网站、开发资源等)
const defaultResources: ResourceItem[] = [
  // 1. 书籍资源 (book)
  {
    id: 'book-1',
    title: '《凤凰架构：构建可靠的大型分布式系统》',
    category: 'book',
    author: '周志明',
    desc: '从单体到微服务，从无服务到服务网格，全景解构现代分布式软件架构演进，全书开源免费在线阅读。',
    url: 'https://icyfenix.cn/',
    previewUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80',
    tags: ['系统架构', '开源电子书', '分布式', '后端必读'],
    collection: '后端技术经典',
    rating: 9.3,
    likes: 4230,
    favorited: true,
    createdAt: '2026-10-25',
  },
  {
    id: 'book-2',
    title: '《纳瓦尔宝典：财富与幸福指南》',
    category: 'book',
    author: '埃里克·乔根森',
    desc: '梳理著名天使投资人纳瓦尔关于“如何不靠运气获得财富”、“培养个人独特杠杆”与追求幸福的核心智慧。',
    url: 'https://www.navalmanack.com/',
    previewUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80',
    tags: ['商业思维', '个人杠杆', '超级个体', '豆瓣高分'],
    collection: '超级个体商业认知必读书单',
    rating: 8.9,
    likes: 5120,
    favorited: true,
    createdAt: '2026-10-26',
  },
  {
    id: 'book-3',
    title: '《设计心理学：日常的设计》',
    category: 'book',
    author: '唐·诺曼 (Don Norman)',
    desc: '设计界公认的启蒙圣经。深入剖析物体的“示能”与“意符”，教你从人机交互视角理解世界，打造优雅无障碍体验。',
    url: 'https://book.douban.com/subject/25866164/',
    previewUrl: 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=600&q=80',
    tags: ['用户体验', '人机交互', '产品设计', '心理学'],
    collection: '设计规范与人机工程',
    rating: 8.7,
    likes: 3100,
    favorited: false,
    createdAt: '2026-10-24',
  },

  // 2. 图片资源 (image)
  {
    id: 'img-1',
    title: '3D 极简悬浮科技水晶球与柔光粒子',
    category: 'image',
    author: 'Unsplash Pro · 视觉实验室',
    desc: '无版权高精度 3D 渲染主视觉，完美契合 AI 工作台、小红书科技头图与产品卡片背景。',
    url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
    previewUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
    tags: ['3D渲染', '科技主图', '商用免费', '极光青紫'],
    collection: '高质感独立设计与视觉灵感',
    resolution: '3840×2160 · 4K PNG',
    license: 'CC0 / 免费商用',
    colorTone: '极光青紫',
    likes: 2480,
    favorited: true,
    createdAt: '2026-10-27',
  },
  {
    id: 'img-2',
    title: '现代微拟物柔光几何质感纹理插画包',
    category: 'image',
    author: 'Pexels Design Hub',
    desc: '通透磨砂玻璃拟态（Glassmorphism）卡片底层底纹，适配暗黑与明亮双模界面。',
    url: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=1200&q=80',
    previewUrl: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=800&q=80',
    tags: ['UI质感', '玻璃拟态', '背景纹理', '商用免费'],
    collection: '高质感独立设计与视觉灵感',
    resolution: '2880×1800 · 无损',
    license: '免版权商用',
    colorTone: '幽蓝渐变',
    likes: 1890,
    favorited: false,
    createdAt: '2026-10-25',
  },
  {
    id: 'img-3',
    title: '极客风赛博流体与霓虹等高线艺术背景',
    category: 'image',
    author: 'Freepik Creators',
    desc: '充满未来感的流动曲线与高反差色彩，适合全网科技推文封面、海报与 Keynote 演讲展台。',
    url: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1200&q=80',
    previewUrl: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80',
    tags: ['赛博流体', '等高线', '海报底图', '科技感'],
    collection: '高质感独立设计与视觉灵感',
    resolution: '4096×2160 · 4K',
    license: '免费商业使用',
    colorTone: '电光嫣红',
    likes: 2150,
    favorited: true,
    createdAt: '2026-10-26',
  },

  // 3. 网站资源 (website)
  {
    id: 'web-1',
    title: 'Coolors - 极速超级调色盘生成器',
    category: 'website',
    author: 'Fabrizio Bianchi',
    desc: '按一下空格键即可随机生成协调美观的专业色卡，支持对比度检测、色彩盲友好模式与直接导出 CSS/SVG 代码。',
    url: 'https://coolors.co/',
    previewUrl: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=600&q=80',
    tags: ['配色助手', '设计神器', '在线工具', '效率神器'],
    collection: '创作者必备的在线效率神器',
    license: '在线免费使用',
    likes: 3890,
    favorited: true,
    createdAt: '2026-10-27',
  },
  {
    id: 'web-2',
    title: 'Raycast - 桌面端极客生产力启动器',
    category: 'website',
    author: 'Raycast Team',
    desc: '彻底革新快捷键搜索体验，支持全局剪贴板历史、窗口管理、AI 智能体直接调用与丰富的社区插件扩展。',
    url: 'https://www.raycast.com/',
    previewUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=600&q=80',
    tags: ['效率神器', '极客桌面', '生产力工具', 'AI集成'],
    collection: '创作者必备的在线效率神器',
    license: '个人免费版可用',
    likes: 4780,
    favorited: true,
    createdAt: '2026-10-26',
  },
  {
    id: 'web-3',
    title: 'TinyPNG - 智能 WebP/PNG/JPEG 极限无损压缩',
    category: 'website',
    author: 'Voormedia',
    desc: '采用高级智能有损压缩技术，在肉眼几乎无法分辨画质差异的前提下将图片体积压缩 70% 以上，显著提升网页加载性能。',
    url: 'https://tinypng.com/',
    previewUrl: 'https://images.unsplash.com/photo-1600132806370-bf17e65e942f?auto=format&fit=crop&w=600&q=80',
    tags: ['图片压缩', '在线工具', '网页性能优化', '效率神器'],
    collection: '创作者必备的在线效率神器',
    license: '免费在线服务',
    likes: 2980,
    favorited: false,
    createdAt: '2026-10-25',
  },

  // 4. 开发资源 (dev)
  {
    id: 'dev-1',
    title: 'Next.js - 现代化 React 企业级全栈框架',
    category: 'dev',
    author: 'Vercel 官方出品',
    desc: '拥有 App Router、Server Components 服务端渲染、Turbopack 极速打包与内置 API 路由的顶级前端开发框架。',
    url: 'https://nextjs.org/',
    previewUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=600&q=80',
    tags: ['React', '全栈框架', 'TypeScript', 'SSR/SSG'],
    collection: 'AI 智能体全栈开发工具链',
    stars: '124.5k',
    license: 'MIT 开源协议',
    language: 'TypeScript / Rust',
    likes: 6890,
    favorited: true,
    createdAt: '2026-10-28',
  },
  {
    id: 'dev-2',
    title: 'LangChain / LangGraph - 大模型多智能体工作流引擎',
    category: 'dev',
    author: 'Harrison Chase & Team',
    desc: '支持循环状态图、工具调用、长期记忆持久化与多 Agent 协同调度的工业级大模型应用编排开发套件。',
    url: 'https://github.com/langchain-ai/langchain',
    previewUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=600&q=80',
    tags: ['AI Agent', '大模型', '状态图', 'Python/TS'],
    collection: 'AI 智能体全栈开发工具链',
    stars: '92.3k',
    license: 'MIT 开源协议',
    language: 'Python / TypeScript',
    likes: 5400,
    favorited: true,
    createdAt: '2026-10-27',
  },
  {
    id: 'dev-3',
    title: 'Lucide Icons - 严谨清爽的美观矢量图标库',
    category: 'dev',
    author: 'Lucide Community',
    desc: '基于 Feather 衍生的高自由度现代矢量图标库，支持 React / Vue / Svelte / 原生 SVG，提供统一的设计格调与微交互。',
    url: 'https://lucide.dev/',
    previewUrl: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=600&q=80',
    tags: ['UI图标', '开源组件', 'React', '设计系统'],
    collection: '现代化开源前端组件精选',
    stars: '18.2k',
    license: 'ISC 开源协议',
    language: 'TypeScript',
    likes: 3120,
    favorited: false,
    createdAt: '2026-10-26',
  },
];

const storageKey = 'starmap-resource-hub-v2';

function loadSavedResources(): ResourceItem[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return defaultResources;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : defaultResources;
  } catch {
    return defaultResources;
  }
}

/**
 * 精选合集推荐与多维探索素材库 (Curated Resource & Material Hub)
 * 分类明确：书籍资源 · 图片资源 · 网站资源 · 开发资源
 */
export function MaterialLibraryView({ initialCategory = 'all' }: MaterialLibraryViewProps = {}) {
  const [resources, setResources] = useState<ResourceItem[]>(loadSavedResources);
  const [category, setCategory] = useState<MaterialCategory>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCollectionTag, setActiveCollectionTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'recommend' | 'likes' | 'rating'>('recommend');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 弹窗状态：推荐收录新资源 Modal & 资源详情抽屉
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<ResourceItem | null>(null);

  // 新资源录入表单
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<ResourceItem['category']>('website');
  const [newDesc, setNewDesc] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newTags, setNewTags] = useState('精选, 推荐');

  const saveResources = (next: ResourceItem[]) => {
    setResources(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* 本地容错 */
    }
  };

  // 切换收藏状态
  const toggleFavorite = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next = resources.map((r) =>
      r.id === id ? { ...r, favorited: !r.favorited, likes: r.likes + (r.favorited ? -1 : 1) } : r
    );
    saveResources(next);
  };

  // 复制链接
  const handleCopyLink = (item: ResourceItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const target = item.url || item.previewUrl || window.location.href;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(target);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  // 删除资源
  const handleDelete = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (window.confirm('确定将该资源从合集中移除吗？')) {
      const next = resources.filter((r) => r.id !== id);
      saveResources(next);
      if (detailItem?.id === id) setDetailItem(null);
    }
  };

  // 点击合集专题卡片快速联动筛选
  const handleSelectCollection = (col: (typeof FEATURED_COLLECTIONS)[number]) => {
    setCategory(col.targetCategory);
    setActiveCollectionTag(col.queryTag);
    setSearchQuery('');
  };

  // 提交新资源
  const handleCreateResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDesc.trim()) return;

    const item: ResourceItem = {
      id: `res-custom-${Date.now()}`,
      title: newTitle.trim(),
      category: newCategory,
      desc: newDesc.trim(),
      url: newUrl.trim() || undefined,
      author: newAuthor.trim() || '用户推荐贡献',
      tags: newTags.split(/[,，\s]+/).filter(Boolean),
      previewUrl:
        newCategory === 'image'
          ? newUrl.trim() || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80'
          : undefined,
      likes: 1,
      favorited: true,
      createdAt: '刚刚收录',
      rating: newCategory === 'book' ? 9.0 : undefined,
      license: newCategory === 'dev' ? 'MIT' : newCategory === 'image' ? '免费商用' : undefined,
    };

    saveResources([item, ...resources]);
    setCategory(newCategory);
    setActiveCollectionTag(null);
    setSearchQuery('');
    setIsSubmitModalOpen(false);
    setNewTitle('');
    setNewDesc('');
    setNewUrl('');
    setNewAuthor('');
  };

  // 实际资产类型筛选分类（文档、书籍、图片、视频、3D模型、Skill、提示词）
  const assetTypeTabs = [
    { id: null, label: '全部', keywords: [] },
    { id: '文档', label: '文档', keywords: ['文档', 'doc', 'pdf', 'markdown', '手册', '架构', '开源电子书'] },
    { id: '书籍', label: '书籍', keywords: ['书籍', '书', 'book', '专著', '阅读'] },
    { id: '图片', label: '图片', keywords: ['图片', '图', 'image', '视觉', '插画', '商用免费', '主图'] },
    { id: '视频', label: '视频', keywords: ['视频', 'video', '剪辑', '动画', '分镜'] },
    { id: '3D模型', label: '3D模型', keywords: ['3d', '模型', '渲染', 'blender', '材质', '3d渲染'] },
    { id: 'Skill', label: 'Skill', keywords: ['skill', '技能', 'agent', '智能体', '工作流', 'mcp'] },
    { id: '提示词', label: '提示词', keywords: ['提示词', 'prompt', '指令', '话术'] },
  ] as const;

  // 核心过滤与排序管道
  const filteredResources = resources
    .filter((item) => {
      // 1. 分类匹配
      const matchCat = category === 'all' || item.category === category;

      // 2. 实际资产分类标签匹配
      const matchCol = (() => {
        if (!activeCollectionTag) return true;
        if (activeCollectionTag === '书籍' && item.category === 'book') return true;
        if (activeCollectionTag === '图片' && item.category === 'image') return true;
        const typeDef = assetTypeTabs.find((t) => t.id === activeCollectionTag);
        const keywords = typeDef ? typeDef.keywords : [activeCollectionTag.toLowerCase()];
        const haystack = [item.title, item.desc, item.collection || '', ...item.tags]
          .join(' ')
          .toLowerCase();
        return keywords.some((kw) => haystack.includes(kw.toLowerCase()));
      })();

      // 3. 收藏过滤
      const matchFav = !onlyFavorites || item.favorited;

      // 4. 全局搜索匹配
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        (item.author && item.author.toLowerCase().includes(q)) ||
        (item.language && item.language.toLowerCase().includes(q)) ||
        item.tags.some((t) => t.toLowerCase().includes(q));

      return matchCat && matchCol && matchFav && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'likes') return b.likes - a.likes;
      if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
      return 0; // 默认推荐权重
    });

  // 统计指标与资源包状态
  const totalCount = resources.length;
  const bookCount = resources.filter((r) => r.category === 'book').length;
  const imageCount = resources.filter((r) => r.category === 'image').length;
  const websiteCount = resources.filter((r) => r.category === 'website').length;
  const devCount = resources.filter((r) => r.category === 'dev').length;

  const [bundles, setBundles] = useState<ResourceBundle[]>(() => loadBundlesFromStorage());
  const [isCreateBundleModalOpen, setIsCreateBundleModalOpen] = useState(false);

  const handleChangeBundles = (next: ResourceBundle[]) => {
    setBundles(next);
    saveBundlesToStorage(next);
  };

  const [headerPortal, setHeaderPortal] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const resolvePortal = () => setHeaderPortal(document.getElementById('wanbao-header-portal'));
    resolvePortal();
    const rafId = window.requestAnimationFrame(resolvePortal);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const categoryTabs = [
    { id: 'all', label: '全部合集', icon: FolderArchive, count: totalCount },
    { id: 'bundles', label: '资源包', icon: Package, count: bundles.length },
    { id: 'book', label: '书籍资源', icon: BookOpen, count: bookCount },
    { id: 'image', label: '图片资源', icon: ImageIcon, count: imageCount },
    { id: 'website', label: '网站资源', icon: Globe, count: websiteCount },
    { id: 'dev', label: '开发资源', icon: Code2, count: devCount },
  ] as const;

  // 顶部蓝色标题栏融合视图：资源分类 Tab 导航 + 右侧动态操作按钮
  const portalHeaderBar = (
    <>
      <nav
        className="flex items-center gap-1 h-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label="资源分类"
      >
        {categoryTabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setCategory(tab.id as MaterialCategory);
                setActiveCollectionTag(null);
              }}
              className={`relative h-[38px] px-3.5 rounded-lg text-[13.5px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
                isSelected
                  ? 'bg-white/18 text-white font-bold shadow-2xs'
                  : 'text-white/75 hover:text-white hover:bg-white/10 font-medium'
              }`}
            >
              <Icon size={15} className={isSelected ? 'text-[#B9FC01]' : ''} aria-hidden="true" />
              <span>{tab.label}</span>
              <span
                className={`text-[10.5px] px-1.5 py-0.2 rounded-full font-bold tabular-nums ${
                  isSelected ? 'bg-white/25 text-white' : 'bg-white/12 text-white/80'
                }`}
              >
                {tab.count}
              </span>
              {isSelected && (
                <span
                  aria-hidden="true"
                  className="absolute left-2.5 right-2.5 -bottom-[11px] h-[2.5px] rounded-full bg-gradient-to-r from-[#38BDF8] to-[#B9FC01]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* 右侧动态操作区 */}
      <div className="flex items-center gap-2 shrink-0">
        {category === 'bundles' ? (
          <button
            type="button"
            onClick={() => setIsCreateBundleModalOpen(true)}
            className="h-[34px] px-3.5 rounded-xl bg-white/18 hover:bg-white/28 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus size={14} className="text-[#B9FC01]" />
            <span>新建资源包</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsSubmitModalOpen(true)}
            className="h-[34px] px-3.5 rounded-xl bg-white/18 hover:bg-white/28 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus size={14} className="text-[#B9FC01]" />
            <span>推荐 / 收录新资源</span>
          </button>
        )}
        <a
          href="#social-media"
          className="hidden xl:inline-flex items-center gap-1.5 h-[34px] px-3 rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <Share2 size={13} className="text-[#B9FC01]" />
          <span>推送到万象归枢</span>
        </a>
      </div>
    </>
  );

  return (
    <div className="material-hub-view min-h-screen bg-gradient-to-br from-[#FFFFFF] via-[#E8EFFF] to-[#C9C5FF] p-4 sm:p-5 space-y-4 max-w-[1680px] mx-auto">
      {/* 将资源分类 Tab 与右侧操作直接融入顶部蓝色标题栏 */}
      {headerPortal && createPortal(portalHeaderBar, headerPortal)}

      {category === 'bundles' ? (
        <>
          {!headerPortal && (
            <div className="min-h-[54px] bg-white/96 px-4 py-2 rounded-2xl border border-[#C9C5FF] shadow-[0_4px_20px_-4px_rgba(8,15,53,0.05)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="资源分类">
                {categoryTabs.map((tab) => {
                  const Icon = tab.icon;
                  const isSelected = category === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => {
                        setCategory(tab.id as MaterialCategory);
                        setActiveCollectionTag(null);
                      }}
                      className={`inline-flex items-center gap-1.5 h-[38px] px-3.5 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#0131CD] text-white border border-[#0131CD] font-bold shadow-[0_4px_12px_rgba(1,49,205,0.22)]'
                          : 'text-[#080F35]/72 hover:bg-[#E8EFFF] hover:text-[#0131CD] border border-transparent hover:border-[#C9C5FF] font-semibold'
                      }`}
                    >
                      <Icon size={15} className={isSelected ? 'text-[#B9FC01]' : ''} />
                      <span>{tab.label}</span>
                      <span
                        className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold tabular-nums ${
                          isSelected ? 'bg-[#B9FC01] text-[#080F35]' : 'bg-[#E8EFFF] text-[#080F35]'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <MaterialBundlesSection
            bundles={bundles}
            onChangeBundles={handleChangeBundles}
            materialResources={resources}
            createModalOpen={isCreateBundleModalOpen}
            onCreateModalOpenChange={setIsCreateBundleModalOpen}
          />
        </>
      ) : (
        <>

      {/* 单行白色圆角筛选控制栏（1:1 对齐全站 Tab 工具栏样式、配色、字号与高度） */}
      <div className="min-h-[54px] bg-white/96 px-4 py-2 rounded-2xl border border-[#C9C5FF] shadow-[0_4px_20px_-4px_rgba(8,15,53,0.05)] flex flex-wrap items-center justify-between gap-3">
        {/* 无 Portal 容器时回退显示顶层分类 Tab；否则直接显示实际资产分类 Tab */}
        {!headerPortal ? (
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="资源分类">
            {categoryTabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setCategory(tab.id as MaterialCategory);
                    setActiveCollectionTag(null);
                  }}
                  className={`inline-flex items-center gap-1.5 h-[38px] px-3.5 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#0131CD] text-white border border-[#0131CD] font-bold shadow-[0_4px_12px_rgba(1,49,205,0.22)]'
                      : 'text-[#080F35]/72 hover:bg-[#E8EFFF] hover:text-[#0131CD] border border-transparent hover:border-[#C9C5FF] font-semibold'
                  }`}
                >
                  <Icon size={15} className={isSelected ? 'text-[#B9FC01]' : ''} />
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold tabular-nums ${
                      isSelected ? 'bg-[#B9FC01] text-[#080F35]' : 'bg-[#E8EFFF] text-[#080F35]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="实际资产分类">
            {assetTypeTabs.map((tab) => {
              const isSelected = activeCollectionTag === tab.id;
              return (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCollectionTag(tab.id)}
                  className={`inline-flex items-center gap-1.5 h-[38px] px-3.5 rounded-xl text-[14px] transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#0131CD] text-white border border-[#0131CD] font-bold shadow-[0_4px_12px_rgba(1,49,205,0.22)]'
                      : 'text-[#080F35]/72 hover:bg-[#E8EFFF] hover:text-[#0131CD] border border-transparent hover:border-[#C9C5FF] font-semibold'
                  }`}
                >
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 右侧控制区（分界竖线 + 搜索 / 排序 / 收藏） */}
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <div className="hidden xl:block w-px h-6 bg-[#C9C5FF] mr-1 shrink-0" aria-hidden="true" />
          <div className="relative w-48 sm:w-60">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/45" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索书名、库名、标签…"
              className="w-full h-[38px] pl-8 pr-7 text-[13px] rounded-xl border border-[#C9C5FF]/70 bg-[#F8FAFF] focus:bg-white focus:outline-none focus:border-[#0131CD] transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#080F35]/45 hover:text-[#080F35]"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="h-[38px] px-3 rounded-xl border border-[#C9C5FF]/70 bg-[#F8FAFF] hover:bg-[#E8EFFF] text-[13px] text-[#080F35] font-semibold focus:outline-none cursor-pointer transition-colors"
          >
            <option value="recommend">推荐优先</option>
            <option value="likes">热度最高</option>
            <option value="rating">评分 / Stars 最高</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyFavorites(!onlyFavorites)}
            className={`inline-flex items-center gap-1.5 h-[38px] px-3.5 rounded-xl text-[13px] font-semibold border transition-all cursor-pointer whitespace-nowrap ${
              onlyFavorites
                ? 'border-[#0131CD] bg-[#0131CD] text-white shadow-[0_4px_12px_rgba(1,49,205,0.22)]'
                : 'border-[#C9C5FF]/70 bg-white text-[#080F35]/78 hover:bg-[#E8EFFF] hover:text-[#0131CD]'
            }`}
          >
            <Heart
              size={14}
              className={onlyFavorites ? 'fill-[#B9FC01] text-[#B9FC01]' : 'text-[#080F35]/50'}
            />
            <span>标星收藏</span>
          </button>

          {(activeCollectionTag || searchQuery || onlyFavorites || category !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setActiveCollectionTag(null);
                setSearchQuery('');
                setOnlyFavorites(false);
              }}
              className="h-[38px] px-3 rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#0131CD] text-[13px] font-semibold cursor-pointer transition-colors whitespace-nowrap"
            >
              重置
            </button>
          )}
        </div>
      </div>

      {/* 资源探索瀑布流 / 响应式卡片网格 */}
      {filteredResources.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center text-slate-500 space-y-3">
          <FolderArchive size={40} className="mx-auto text-slate-300" />
          <h3 className="text-base font-bold text-slate-800">未检索到匹配的资源合集</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
            建议更换搜索关键词、清空标签过滤，或者点击右上角“推荐 / 收录新资源”提交新宝藏！
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5">
          {filteredResources.map((item) => {
            const isBook = item.category === 'book';
            const isImage = item.category === 'image';
            const isWebsite = item.category === 'website';
            const isDev = item.category === 'dev';

            return (
              <article
                key={item.id}
                onClick={() => setDetailItem(item)}
                className="group relative rounded-3xl border border-slate-200/80 bg-white p-4.5 sm:p-5 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between hover:border-slate-300 cursor-pointer text-left"
              >
                {/* 卡片上半部：徽章标签、图标与标题 */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    {/* 分类徽章 */}
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold ${
                        isBook
                          ? 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25'
                          : isImage
                          ? 'bg-[#E8EFFF] text-[#080F35] border border-[#080F35]'
                          : isWebsite
                          ? 'bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]'
                          : 'bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]'
                      }`}
                    >
                      {isBook && <BookOpen size={12} />}
                      {isImage && <ImageIcon size={12} />}
                      {isWebsite && <Globe size={12} />}
                      {isDev && <Code2 size={12} />}
                      <span>
                        {isBook ? '书籍资源' : isImage ? '图片资源' : isWebsite ? '网站资源' : '开发资源'}
                      </span>
                    </span>

                    {/* 右上角专属指标：评分 / Stars / 分辨率 */}
                    {item.rating && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#080F35] font-mono">
                        <Star size={13} className="fill-[#C9C5FF] text-[#080F35]" />
                        <span>{item.rating} 分</span>
                      </span>
                    )}
                    {item.stars && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 font-mono bg-slate-100 px-2 py-0.5 rounded-md">
                        <Sparkles size={12} className="text-[#080F35]" />
                        <span>{item.stars}</span>
                      </span>
                    )}
                    {item.resolution && (
                      <span className="text-[11px] font-mono font-medium text-slate-400">
                        {item.resolution.split('·')[0]}
                      </span>
                    )}
                  </div>

                  {/* 图片类专属高清封面缩略图 */}
                  {isImage && item.previewUrl && (
                    <div className="relative aspect-16/10 w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-100">
                      <img
                        src={item.previewUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/50 backdrop-blur-xs text-[10px] text-white font-bold">
                        {item.license || '商用免费'}
                      </div>
                    </div>
                  )}

                  {/* 标题与副标题/作者 */}
                  <div>
                    <h3 className="text-base font-black text-slate-900 group-hover:text-[#0131CD] transition-colors line-clamp-1 leading-snug">
                      {item.title}
                    </h3>
                    {item.author && (
                      <p className="text-xs text-slate-500 mt-1 font-medium truncate">
                        {isBook ? `作者：${item.author}` : item.author}
                      </p>
                    )}
                  </div>

                  {/* 核心介绍描述 */}
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed line-clamp-2">
                    {item.desc}
                  </p>

                  {/* 标签列表 */}
                  <div className="flex flex-wrap gap-1">
                    {item.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveCollectionTag(tag);
                        }}
                        className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] text-slate-600 font-medium transition-colors"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 卡片下半部：操作与外链工具栏 */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Heart size={12} className={item.favorited ? 'fill-[#080F35] text-[#080F35]' : ''} />
                    <span>{item.likes} 喜欢</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#0131CD] text-xs font-bold transition-colors"
                        title="打开官方网站 / 在线阅读"
                      >
                        <span>访问</span>
                        <ExternalLink size={12} />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleCopyLink(item, e)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                      title="复制链接"
                    >
                      {copiedId === item.id ? (
                        <Check size={14} className="text-[#080F35]" />
                      ) : (
                        <Share2 size={14} />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => toggleFavorite(item.id, e)}
                      className={`p-1.5 rounded-lg transition-colors ${
                        item.favorited
                          ? 'text-[#080F35] hover:bg-[#E8EFFF]'
                          : 'text-slate-400 hover:bg-slate-100 hover:text-[#080F35]'
                      }`}
                      title={item.favorited ? '取消标星' : '加入标星'}
                    >
                      <Heart size={14} className={item.favorited ? 'fill-[#080F35]' : ''} />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleDelete(item.id, e)}
                      className="p-1.5 rounded-lg hover:bg-[#E8EFFF] text-slate-300 hover:text-[#080F35] transition-colors"
                      title="从合集中移除"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* 弹窗 1：推荐 / 录入新资源 Modal */}
      {isSubmitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FolderArchive size={18} className="text-[#0131CD]" />
                <span>推荐收录新资源</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateResource} className="space-y-3.5 text-xs sm:text-sm">
              <div>
                <label className="block font-bold text-slate-700 mb-1">资源名称 / 书籍名</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="例如：《架构整洁之道》/ Raycast / Unsplash 4K素材"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">所属分类</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-medium"
                  >
                    <option value="book">书籍资源 (电子书/经典)</option>
                    <option value="image">图片资源 (商用图库/壁纸)</option>
                    <option value="website">网站资源 (在线工具/神器)</option>
                    <option value="dev">开发资源 (开源库/框架)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">作者 / 出品方</label>
                  <input
                    type="text"
                    value={newAuthor}
                    onChange={(e) => setNewAuthor(e.target.value)}
                    placeholder="如：作者名、团队或社区"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">核心介绍与推荐理由</label>
                <textarea
                  rows={3}
                  required
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="介绍核心功能、亮点、阅读收益或适用群体…"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20 resize-none leading-relaxed"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">官方链接 / 访问地址</label>
                <input
                  type="url"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://... (官网、GitHub仓库或豆瓣图书页)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">分类标签（逗号分隔）</label>
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="AI Agent, 效率神器, 商业思维, 免费商用"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0131CD]/20"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0131CD] hover:bg-[#0131CD] text-white font-bold shadow-md shadow-[#0131CD]/20 cursor-pointer"
                >
                  立即收录入库
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 弹窗 2：资源详情与大图/全景查看 Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-[#E8EFFF] text-[#0131CD] text-xs font-bold">
                  {detailItem.category === 'book'
                    ? '书籍专著'
                    : detailItem.category === 'image'
                    ? '图片素材'
                    : detailItem.category === 'website'
                    ? '在线神器'
                    : '开源开发库'}
                </span>
                <span className="text-xs text-slate-400">收录时间：{detailItem.createdAt}</span>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* 大图预览 */}
            {detailItem.previewUrl && (
              <div className="rounded-2xl overflow-hidden bg-slate-100 max-h-80 flex items-center justify-center border border-slate-200">
                <img
                  src={detailItem.previewUrl}
                  alt={detailItem.title}
                  className="w-full h-full object-cover max-h-80"
                />
              </div>
            )}

            <div>
              <h3 className="text-xl font-black text-slate-900">{detailItem.title}</h3>
              {detailItem.author && (
                <p className="text-xs font-semibold text-slate-500 mt-1">
                  作者 / 出品方：{detailItem.author}
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-slate-700 leading-relaxed text-sm">
              {detailItem.desc}
            </div>

            {/* 参数矩阵 */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
              {detailItem.rating && (
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block font-medium">豆瓣/推荐评分</span>
                  <span className="font-extrabold text-[#080F35] mt-0.5 block">
                    ⭐ {detailItem.rating} 分
                  </span>
                </div>
              )}
              {detailItem.stars && (
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block font-medium">GitHub Stars</span>
                  <span className="font-extrabold text-[#0131CD] mt-0.5 block">
                    {detailItem.stars}
                  </span>
                </div>
              )}
              {detailItem.license && (
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block font-medium">授权许可</span>
                  <span className="font-bold text-slate-800 mt-0.5 block">{detailItem.license}</span>
                </div>
              )}
              {detailItem.language && (
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-slate-400 block font-medium">主要技术栈</span>
                  <span className="font-bold text-slate-800 mt-0.5 block">{detailItem.language}</span>
                </div>
              )}
            </div>

            {/* 快捷跳转与分享 */}
            <div className="pt-2 flex flex-wrap gap-2.5">
              {detailItem.url && (
                <a
                  href={detailItem.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0131CD] hover:bg-[#0131CD] text-white font-bold text-xs sm:text-sm cursor-pointer shadow-md shadow-[#0131CD]/20"
                >
                  <span>立即访问官方主页 / 阅读</span>
                  <ExternalLink size={14} />
                </a>
              )}
              <button
                type="button"
                onClick={() => handleCopyLink(detailItem)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm cursor-pointer"
              >
                {copiedId === detailItem.id ? <Check size={14} /> : <Share2 size={14} />}
                <span>{copiedId === detailItem.id ? '已复制！' : '复制链接'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
