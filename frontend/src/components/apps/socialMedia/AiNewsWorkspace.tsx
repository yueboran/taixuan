import React, { useMemo, useState } from 'react';
import {
  Flame,
  Clock,
  ExternalLink,
  Search,
  Sparkles,
  Share2,
  Bookmark,
  Check,
  Tag,
  TrendingUp,
  Cpu,
  Bot,
  Zap,
  Globe,
  RotateCw,
  SlidersHorizontal,
  ChevronRight,
  Newspaper,
  BookOpen,
} from 'lucide-react';

export interface AiNewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  sourceIcon?: string;
  category: 'models' | 'agents' | 'robotics' | 'infra';
  categoryLabel: string;
  tags: string[];
  hotScore: number;
  publishTime: string;
  url: string;
  badge?: string;
  author?: string;
}

const AI_NEWS_CATEGORIES = [
  { id: 'all', label: '全部前沿资讯', icon: Flame },
  { id: 'models', label: '大模型与推理算法', icon: Cpu },
  { id: 'agents', label: 'AI Agent与自主系统', icon: Bot },
  { id: 'robotics', label: '具身智能与物理世界', icon: Zap },
  { id: 'infra', label: '算力架构与开源生态', icon: Globe },
] as const;

type NewsCategory = (typeof AI_NEWS_CATEGORIES)[number]['id'];

const PRESET_AI_NEWS: AiNewsItem[] = [
  {
    id: 'news-1',
    title: 'DeepSeek 正式开源 R1 完整技术架构与多模态扩展规划，重构低成本推理范式',
    summary: 'DeepSeek 团队最新发布长文披露 R1 系列推理模型在大规模强化学习中的关键实践，纯 RL 阶段不依赖冷启动监督微调直接涌现深思与自我反思能力。社区评测显示其长文本数学与代码基准逼近物理极限，推动全球开源生态全面跟进。',
    source: 'DeepSeek Research',
    category: 'models',
    categoryLabel: '大模型与推理算法',
    tags: ['DeepSeek-R1', '强化学习', '开源推理', '代码生成'],
    hotScore: 9840,
    publishTime: '20分钟前 · 最新突发',
    url: 'https://github.com/deepseek-ai',
    badge: '🔥 顶级头条',
    author: 'DeepSeek 核心实验室',
  },
  {
    id: 'news-2',
    title: 'Anthropic 推出 Claude 3.7 Sonnet 混合思考架构，首创动态思维链长度无级调节',
    summary: 'Claude 3.7 Sonnet 引入全新可控思考机制，允许开发者和 Agent 运行时实时调节思维链最大 Token 预算。在 SWE-bench Verified 真实编程榜单上刷新工业界纪录，针对全栈代码重构与复杂跨文件调试表现出压倒性韧性。',
    source: 'Anthropic Blog',
    category: 'models',
    categoryLabel: '大模型与推理算法',
    tags: ['Claude 3.7', '混合推理', 'SWE-bench', '编程辅助'],
    hotScore: 8920,
    publishTime: '1小时前 · 官方发布',
    url: 'https://www.anthropic.com/news',
    badge: '⚡ 重点突破',
    author: 'Anthropic 团队',
  },
  {
    id: 'news-3',
    title: 'OpenAI 扩展 o3 深度思考推理 Agent，加速落地全自主自动化软件工程闭环',
    summary: 'OpenAI 展示其下一代前沿推理模型 o3 在复杂多步决策、定理推导与安全对抗上的最新演进。与经典 Agent 架构融合后，具备完全自主阅读文档、安装依赖、编写测试用例并修正 Lint 报错的闭环能力。',
    source: 'OpenAI Official',
    category: 'agents',
    categoryLabel: 'AI Agent与自主系统',
    tags: ['OpenAI o3', '自主智能体', '代码闭环', '自我反思'],
    hotScore: 8460,
    publishTime: '2小时前 · 行业动态',
    url: 'https://openai.com/news',
    badge: '🌟 行业焦点',
    author: 'OpenAI 研发中心',
  },
  {
    id: 'news-4',
    title: 'Google DeepMind 发布 Gemini 2.0 原生多模态实时交互引擎，端到端延迟压至 150ms',
    summary: 'Gemini 2.0 系列全面向开发者开放实时语音与视频流式感知 API。依托原生交错多模态架构，模型无需经过独立 ASR 与 TTS 转换，能够边听边看边思考，实现毫秒级即时插话与视觉环境追踪。',
    source: 'Google DeepMind',
    category: 'models',
    categoryLabel: '大模型与推理算法',
    tags: ['Gemini 2.0', '实时音视频', '多模态流式', '端到端'],
    hotScore: 7850,
    publishTime: '3小时前 · 技术前沿',
    url: 'https://deepmind.google/technologies/gemini',
    badge: '⚡ 实时引擎',
    author: 'Google DeepMind',
  },
  {
    id: 'news-5',
    title: 'Figure 发布第二代类人具身机器人结合视觉-语言-动作 (VLA) 端到端操作基准',
    summary: 'Figure AI 联合顶级智算实验室展示具身双足机器人完成精密装配与复杂仓储流转演示。机器人通过搭载前沿 VLA 策略网络，无需硬编码运动学轨迹，即可自适应光照与物理位移干扰，实现柔性抓取。',
    source: 'Figure AI Lab',
    category: 'robotics',
    categoryLabel: '具身智能与物理世界',
    tags: ['具身智能', '人形机器人', 'VLA模型', '柔性控制'],
    hotScore: 7320,
    publishTime: '4小时前 · 机器人前沿',
    url: 'https://www.figure.ai',
    badge: '🤖 具身突破',
    author: 'Figure 工程师团队',
  },
  {
    id: 'news-6',
    title: 'vLLM 与 SGLang 联合推出分布式长上下文推断引擎，4090 消费卡吞吐翻倍',
    summary: '两大开源高并发推理框架宣布在注意力算子层深化联合优化，针对超长文本检索（128K+ 上下文）大幅压缩显存占用并优化 PagedAttention 调度，普通消费级 RTX 4090 显卡下的并行处理吞吐翻倍。',
    source: 'GitHub / vLLM Project',
    category: 'infra',
    categoryLabel: '算力架构与开源生态',
    tags: ['vLLM', 'SGLang', '长上下文', '消费级显卡'],
    hotScore: 6910,
    publishTime: '5小时前 · 算力优化',
    url: 'https://github.com/vllm-project/vllm',
    badge: '🛠️ 算力利器',
    author: '开源社区工作组',
  },
  {
    id: 'news-7',
    title: 'Hugging Face 发布 2026 智能体生态全景图：多智能体框架与统一工具总线成标配',
    summary: '开源社区最新调研报告指出，超 72% 的生产级 AI 应用已从单提示词 Prompt 架构迁移至多智能体编排网络。MCP（模型上下文协议）与标准化 Tool Calling 接口正式成为跨系统交互的底层共识协议。',
    source: 'Hugging Face Community',
    category: 'agents',
    categoryLabel: 'AI Agent与自主系统',
    tags: ['Hugging Face', 'MCP协议', '智能体编排', '生态共识'],
    hotScore: 6540,
    publishTime: '6小时前 · 生态调研',
    url: 'https://huggingface.co/blog',
    badge: '📈 趋势研判',
    author: 'HF 研究院',
  },
  {
    id: 'news-8',
    title: '国产大模型矩阵加速商业落地：阿里通义千问、Kimi 与豆包开放百万上下文低延时接口',
    summary: '阿里云通义千问 Qwen 2.5 满血版、月之暗面 Kimi 以及字节跳动豆包大模型全面升级企业级接入通道，在极低 Token 成本下提供极高稳定性的长文档研读、跨语言翻译与代码生成能力。',
    source: '36Kr 产业创新',
    category: 'infra',
    categoryLabel: '算力架构与开源生态',
    tags: ['通义千问', 'Kimi', '豆包大模型', '国产算力'],
    hotScore: 6180,
    publishTime: '8小时前 · 产业观察',
    url: 'https://36kr.com',
    badge: '🇨🇳 国产领航',
    author: '国内前沿科技组',
  },
];

export function AiNewsWorkspace() {
  const [activeCategory, setActiveCategory] = useState<NewsCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('starmap-ai-news-bookmarks');
      return saved ? JSON.parse(saved) : ['news-1', 'news-2'];
    } catch {
      return ['news-1', 'news-2'];
    }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // 提取所有唯一标签
  const allTags = useMemo(() => {
    const set = new Set<string>();
    PRESET_AI_NEWS.forEach((item) => item.tags.forEach((t) => set.add(t)));
    return Array.from(set);
  }, []);

  // 过滤后的资讯列表
  const filteredNews = useMemo(() => {
    return PRESET_AI_NEWS.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      if (selectedTag && !item.tags.includes(selectedTag)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchSummary = item.summary.toLowerCase().includes(q);
        const matchSource = item.source.toLowerCase().includes(q);
        const matchTag = item.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchTitle && !matchSummary && !matchSource && !matchTag) return false;
      }
      return true;
    });
  }, [activeCategory, selectedTag, searchQuery]);

  // 收藏切换
  const toggleBookmark = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setBookmarkedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem('starmap-ai-news-bookmarks', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // 复制摘要
  const handleCopy = (item: AiNewsItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const text = `【${item.title}】\n来源：${item.source} · ${item.publishTime}\n摘要：${item.summary}\n链接：${item.url}`;
    navigator.clipboard.writeText(text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // 模拟刷新资讯
  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
    }, 600);
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* 1. 顶部资讯中枢控制条：分类胶囊 + 实时搜索 + 刷新 */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#C9C5FF] shadow-2xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* 分类胶囊选择器 */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {AI_NEWS_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              const count = cat.id === 'all' ? PRESET_AI_NEWS.length : PRESET_AI_NEWS.filter((n) => n.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#080F35] text-white shadow-xs'
                      : 'bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 border border-[#C9C5FF]/80 shadow-2xs'
                  }`}
                >
                  <Icon size={14} className={isActive ? 'text-white' : 'text-[#080F35]/45'} />
                  <span>{cat.label}</span>
                  <small
                    className={`ml-1 text-[11px] px-1.5 py-0.2 rounded-full ${
                      isActive ? 'bg-[#080F35] text-white' : 'bg-[#E8EFFF] text-[#080F35]/58'
                    }`}
                  >
                    {count}
                  </small>
                </button>
              );
            })}
          </div>

          {/* 右侧搜索与刷新 */}
          <div className="flex items-center gap-2.5 ml-auto">
            <div className="relative w-48 sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/45" />
              <input
                type="text"
                placeholder="搜索前沿资讯、技术关键词…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#E8EFFF] border border-[#C9C5FF] rounded-xl focus:outline-hidden focus:bg-white focus:border-[#C9C5FF] font-medium text-[#080F35]"
              />
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-2 rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/58 transition-all cursor-pointer shadow-2xs"
              title="刷新前沿资讯流"
            >
              <RotateCw size={14} className={isRefreshing ? 'animate-spin text-[#0131CD]' : ''} />
            </button>
          </div>
        </div>

        {/* 热门标签筛选流 */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-[#E8EFFF] text-xs">
          <span className="text-[#080F35]/45 font-medium shrink-0 flex items-center gap-1 pr-1">
            <Tag size={12} /> 热门标签:
          </span>
          {allTags.map((tag) => {
            const isTagActive = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(isTagActive ? null : tag)}
                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-medium transition-all cursor-pointer shrink-0 border ${
                  isTagActive
                    ? 'bg-[#E8EFFF] text-[#0131CD] border-[#C9C5FF] font-bold'
                    : 'bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35]/58 border-[#C9C5FF]'
                }`}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. 资讯内容流主体列表 */}
      <div className="space-y-3.5">
        {filteredNews.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-white border border-[#C9C5FF] shadow-2xs space-y-2">
            <Newspaper size={36} className="mx-auto text-[#080F35]/45" />
            <p className="text-sm font-semibold text-[#080F35]/72">未找到匹配的 AI 前沿资讯</p>
            <p className="text-xs text-[#080F35]/45">请尝试切换分类或更换搜索关键词</p>
          </div>
        ) : (
          filteredNews.map((news) => {
            const isBookmarked = bookmarkedIds.includes(news.id);
            const isCopied = copiedId === news.id;
            return (
              <article
                key={news.id}
                className="p-5 rounded-2xl bg-white border border-[#C9C5FF] hover:border-[#C9C5FF] transition-all duration-200 shadow-2xs hover:shadow-xs group space-y-3"
              >
                {/* 顶部元数据栏 */}
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    {news.badge && (
                      <span className="font-bold text-[11px] px-2.5 py-0.5 rounded-full bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]">
                        {news.badge}
                      </span>
                    )}
                    <span className="font-semibold text-[#080F35] bg-[#E8EFFF] px-2 py-0.5 rounded-md">
                      {news.source}
                    </span>
                    <span className="text-[#080F35]/45">·</span>
                    <span className="text-[#080F35]/45 flex items-center gap-1">
                      <Clock size={12} />
                      {news.publishTime}
                    </span>
                    {news.author && (
                      <>
                        <span className="text-[#080F35]/45">·</span>
                        <span className="text-[#080F35]/58 font-medium">{news.author}</span>
                      </>
                    )}
                  </div>

                  {/* 核心指标与操作 */}
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-[#080F35]/58 bg-[#E8EFFF] px-2.5 py-0.5 rounded-md border border-[#E8EFFF]">
                      <TrendingUp size={12} className="text-[#080F35]" />
                      热度 {news.hotScore}
                    </span>

                    {/* 复制摘要 */}
                    <button
                      type="button"
                      onClick={(e) => handleCopy(news, e)}
                      className="p-1.5 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/58 transition-colors"
                      title="复制本篇资讯摘要"
                    >
                      {isCopied ? <Check size={13} className="text-[#080F35]" /> : <Share2 size={13} />}
                    </button>

                    {/* 收藏 */}
                    <button
                      type="button"
                      onClick={(e) => toggleBookmark(news.id, e)}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        isBookmarked
                          ? 'bg-[#C9C5FF] border-[#C9C5FF] text-[#080F35]'
                          : 'border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/45'
                      }`}
                      title={isBookmarked ? '取消收藏' : '收藏资讯'}
                    >
                      <Bookmark size={13} className={isBookmarked ? 'fill-[#0131CD]' : ''} />
                    </button>

                    {/* 访问来源 */}
                    <a
                      href={news.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#E8EFFF] text-[#0131CD] hover:bg-[#E8EFFF] border border-[#C9C5FF] transition-all"
                      title="查看官方发布原文"
                    >
                      <span>原文</span>
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>

                {/* 资讯主标题 */}
                <h3 className="text-base sm:text-lg font-bold text-[#080F35] group-hover:text-[#0131CD] transition-colors leading-snug">
                  <a href={news.url} target="_blank" rel="noopener noreferrer">
                    {news.title}
                  </a>
                </h3>

                {/* 资讯摘要正文 */}
                <p className="text-xs sm:text-sm text-[#080F35]/58 leading-relaxed font-normal bg-[#E8EFFF] p-3.5 rounded-xl border border-[#E8EFFF]">
                  {news.summary}
                </p>

                {/* 底部关联技术标签 */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {news.tags.map((t) => (
                    <span
                      key={t}
                      onClick={() => setSelectedTag(t)}
                      className="text-[11px] text-[#080F35]/58 hover:text-[#080F35] bg-[#E8EFFF] hover:bg-[#E8EFFF] px-2 py-0.5 rounded-md cursor-pointer transition-colors"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
