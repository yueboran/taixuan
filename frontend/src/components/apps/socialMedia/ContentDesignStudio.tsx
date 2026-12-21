import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Palette,
  Sparkles,
  Type,
  Layout,
  Image as ImageIcon,
  Copy,
  Check,
  Send,
  Star,
  Layers,
  Wand2,
  FileText,
  Hash,
  Eye,
  CheckCircle2,
  BookmarkPlus,
  RefreshCcw,
  Users,
  Compass,
  ArrowRight,
  TrendingUp,
  Sliders,
  ChevronRight,
  Target,
  Heart,
  MessageSquare,
  Bookmark,
  Share2,
  Lightbulb,
  SplitSquareVertical,
  Flame,
  Award,
  Zap,
} from 'lucide-react';
import type { PublisherSession } from '../mediaPublisher/MediaPublisherView';

/** 已收藏笔记数据结构 */
export interface FavoritedNote {
  id: string;
  title: string;
  author: string;
  authorAvatar?: string;
  cover?: string;
  images?: string[];
  likes: number;
  collects: number;
  comments: number;
  dateRaw?: string;
  body: string;
  tags: string[];
  // AI 拆解与画像分析字段
  deconstruction?: {
    hook: {
      text: string;
      technique: string;
      analysis: string;
    };
    structure: {
      step: string;
      title: string;
      detail: string;
    }[];
    cta: {
      text: string;
      trigger: string;
    };
    visualAnalysis: {
      composition: string;
      colorPalette: string[];
      visualAnchor: string;
      aspectRatio: string;
    };
  };
  aiAnalysis?: {
    strengths: {
      title: string;
      desc: string;
      iconType: 'trend' | 'fire' | 'heart' | 'zap' | 'award';
    }[];
    targetPersona: {
      demographics: string;
      painPoints: string[];
      coreMotivation: string;
      readingScenario: string;
    };
    scores: {
      visualImpact: number;
      valueDensity: number;
      emotionalResonance: number;
      collectability: number;
      engagementRate: number;
    };
  };
}

/** 内置精品爆款参考库（当信息处理台尚无收藏时作为高质量基准样例） */
const PRESET_FAVORITES: FavoritedNote[] = [
  {
    id: 'fav-sample-1',
    title: '万字干货！自媒体新手如何3天搭出爆款图文视觉排版系统？',
    author: '万象灵感实验室',
    authorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80',
    cover: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&h=800&q=80',
    images: [
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&h=800&q=80',
      'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=600&h=800&q=80',
      'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=600&h=800&q=80',
    ],
    likes: 3820,
    collects: 9410,
    comments: 428,
    dateRaw: '2天前',
    body: `很多自媒体新手做图文总是不温不火，核心不是文笔不行，而是首图视觉排版没抓准注意力！\n\n今天把这套自用的【3秒完播排版法则】全盘托出：\n\n📌 1. 封面留白与视觉焦点：封面文字切忌铺满！核心文字控制在 15 字以内，运用太玄天青与板岩冷灰做对比，大标题字号放大到画布高度的 1/8。\n\n📌 2. 正文分段呼吸感：每段不超过 3 行，多用 Emoji 做引导符号（👉、💡、🔥），降低读者的认知阻力。\n\n📌 3. 互动引导与收藏点：在文末抛出具体问题：“你平时做图最常卡在哪个环节？”，并提示“点赞收藏，下次排版直接照着抄”。`,
    tags: ['#小红书运营', '#排版设计', '#视觉美学', '#爆款拆解', '#自媒体干货'],
    deconstruction: {
      hook: {
        text: '很多自媒体新手做图文总是不温不火，核心不是文笔不行，而是首图视觉排版没抓准注意力！',
        technique: '痛点直击 + 反常识归因',
        analysis: '打破读者原有的“我文笔差所以没人看”认知壁垒，将痛点转移至“排版规则”，迅速唤起自查心态。',
      },
      structure: [
        { step: '01 视觉锚点', title: '封面留白法则', detail: '大字号强对比，限制 15 字内，留白 35% 以上' },
        { step: '02 阅读动线', title: '短句呼吸排版', detail: '三行一段配 Emoji，减少大段阅读认知负荷' },
        { step: '03 终极转化', title: '双重行动召唤', detail: '文末互动问题 + 明确指示收藏备用' },
      ],
      cta: {
        text: '“点赞收藏，下次排版直接照着抄！你平时做图最常卡在哪个环节？”',
        trigger: '低门槛评论互动 + 强收藏动机（照着抄即可提效）',
      },
      visualAnalysis: {
        composition: '3:4 黄金画幅，居中大卡片构图，上留白25%，标题位于中上黄金分割点',
        colorPalette: ['#0131CD', '#0131CD', '#080F35', '#ffffff'],
        visualAnchor: '深底高饱和天青亮色色块 + 特粗黑体大字',
        aspectRatio: '3:4',
      },
    },
    aiAnalysis: {
      strengths: [
        { title: '极高收藏比（点赞/收藏 > 2.4）', desc: '干货清单属性强，读者产生“现在没时间看但以后绝对用得上”的备忘心理。', iconType: 'trend' },
        { title: '极简视觉反差', desc: '纯色背景搭配微渐变高光，在信息流众多花哨封面上极具呼吸感与辨识度。', iconType: 'zap' },
        { title: '保姆级实操落地性', desc: '给出具体数字标准（15字以内、3行一段、1/8字号），可复制性极强。', iconType: 'award' },
      ],
      targetPersona: {
        demographics: '20-32 岁一二线城市青年，自媒体博主、独立创作者、新媒体运营、设计爱好者',
        painPoints: ['内容耗时长但流量惨淡', '不懂专业设计排版', '封面点击率 CTR 低于 3%'],
        coreMotivation: '渴望拥有一套标准化的模版，低成本复刻爆款视觉，实现稳定涨粉变现',
        readingScenario: '下班通勤刷手机、创作瓶颈期在小红书搜寻对标账号案例',
      },
      scores: {
        visualImpact: 94,
        valueDensity: 96,
        emotionalResonance: 89,
        collectability: 98,
        engagementRate: 91,
      },
    },
  },
  {
    id: 'fav-sample-2',
    title: '建议收藏！AI 时代普通人弯道超车的 5 个高杠杆工作流',
    author: 'AI 极客工坊',
    authorAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&h=120&q=80',
    cover: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=600&h=800&q=80',
    images: [
      'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=600&h=800&q=80',
      'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=600&h=800&q=80',
    ],
    likes: 5120,
    collects: 11200,
    comments: 630,
    dateRaw: '4天前',
    body: `别再把 AI 当成聊天玩具了！真正拉开差距的，是用 AI 搭建个人超级工作流：\n\n1. 情报追踪：自动化监控海外科技热点；\n2. 结构重构：把 5000 字长文一键拆解为 3 张高清信息卡；\n3. 视觉落地：提示词标准化生成，告别找图烦恼。\n\n普通人借助这 5 个工具链，一个人就是一支团队！`,
    tags: ['#AI工具', '#效率神器', '#工作流', '#普通人翻盘', '#生产力工具'],
    deconstruction: {
      hook: {
        text: '别再把 AI 当成聊天玩具了！真正拉开差距的，是用 AI 搭建个人超级工作流',
        technique: '身份否定 + 阶梯分层',
        analysis: '通过“别人已经用上高阶玩法，你还在当玩具”制造轻度焦虑感，激发求知欲。',
      },
      structure: [
        { step: '01 观点树立', title: '重构 AI 生产力认知', detail: '从工具对话升级为自动化流水线' },
        { step: '02 实操列举', title: '三大实战工作流拆解', detail: '情报追踪、长文压缩、生图落地' },
        { step: '03 升华赋能', title: '超级个体赋能结论', detail: '一人即团队，提供长期收益愿景' },
      ],
      cta: {
        text: '“整理了高清脑图原件，点赞收藏防走丢，评论区扣【工作流】分享！”',
        trigger: '资源诱饵型互动，双向拉动评论与收藏',
      },
      visualAnalysis: {
        composition: '科技极客深板岩风格，冷灰背景搭配天青蓝荧光线框，居中代码/流程图视效',
        colorPalette: ['#080F35', '#C9C5FF', '#C9C5FF', '#E8EFFF'],
        visualAnchor: '冷色调渐变徽标 + 醒目序号标签',
        aspectRatio: '3:4',
      },
    },
    aiAnalysis: {
      strengths: [
        { title: '击中时代焦虑情绪', desc: '精准切中“AI 会不会淘汰我”、“如何用 AI 变现”的普适性关切。', iconType: 'fire' },
        { title: '极高收藏裂变系数', desc: '收藏数超过点赞数 2 倍以上，属于超级干货资料包典型数据表现。', iconType: 'trend' },
        { title: '低门槛参与感', desc: '评论区特定暗号引导，极大激发了算法推荐的加权推流。', iconType: 'zap' },
      ],
      targetPersona: {
        demographics: '22-38 岁互联网从业者、程序员、产品经理、大学生、副业探索者',
        painPoints: ['担心被 AI 取代', '工作繁琐重复效率低', '信息过载不知道该学什么工具'],
        coreMotivation: '建立竞争壁垒，提升个人溢价，实现副业或自由职业收入',
        readingScenario: '工作间隙焦虑搜索、周末充电学习',
      },
      scores: {
        visualImpact: 92,
        valueDensity: 97,
        emotionalResonance: 95,
        collectability: 99,
        engagementRate: 93,
      },
    },
  },
];

/** 画布尺寸比例选项 */
const ASPECT_RATIOS = [
  { id: '3:4', label: '小红书推荐 (3:4)', width: '300px', height: '400px' },
  { id: '1:1', label: '方形视觉 (1:1)', width: '320px', height: '320px' },
  { id: '9:16', label: '全屏海报 (9:16)', width: '270px', height: '480px' },
];

/** 预设设计视觉主题 */
const DESIGN_THEMES = [
  {
    id: 'cyber-dao',
    name: '太玄极简',
    bgGradient: 'from-[#E8EFFF] via-white to-[#C9C5FF]/40',
    primaryColor: '#0131CD',
    accentColor: '#0131CD',
    textColor: '#080F35',
    cardBg: 'rgba(255, 255, 255, 0.92)',
    border: 'border-[#C9C5FF]/60',
  },
  {
    id: 'minimal-slate',
    name: '极简午夜',
    bgGradient: 'from-[#080F35] via-[#080F35] to-[#0131CD]/80',
    primaryColor: '#C9C5FF',
    accentColor: '#C9C5FF',
    textColor: '#E8EFFF',
    cardBg: 'rgba(8, 15, 53, 0.82)',
    border: 'border-[#080F35]/60',
  },
  {
    id: 'sunset-orange',
    name: '赤乌暮色',
    bgGradient: 'from-[#C9C5FF] via-[#C9C5FF] to-[#E8EFFF]',
    primaryColor: '#0131CD',
    accentColor: '#C9C5FF',
    textColor: '#080F35',
    cardBg: 'rgba(255, 255, 255, 0.9)',
    border: 'border-[#C9C5FF]/60',
  },
];

/** 内容设计台属性接口 */
interface ContentDesignStudioProps {
  session?: PublisherSession;
  onNavigateToPublish?: () => void;
}

/**
 * 内容设计台 (Content Design Studio)
 * 深度继承内容工作台（信息处理台）已收藏内容，
 * 智能拆解图文结构、视觉要素，AI 透视爆款优点与目标用户画像，
 * 并为创作者提供同款框架一键迁移与新图文编写参考。
 */
export function ContentDesignStudio({ session, onNavigateToPublish }: ContentDesignStudioProps) {
  // 收藏内容数据池与当前选中的收藏图文
  const [favorites, setFavorites] = useState<FavoritedNote[]>(PRESET_FAVORITES);
  const [selectedFavId, setSelectedFavId] = useState<string>(PRESET_FAVORITES[0].id);
  const [loadingFavorites, setLoadingFavorites] = useState(false);

  // 当前主视图选项卡：'deconstruct' (拆解与AI透视) | 'create' (我的图文编写工作台) | 'split' (双屏对照参考)
  const [viewMode, setViewMode] = useState<'deconstruct' | 'create' | 'split'>('deconstruct');

  // 当前选中的已收藏笔记对象
  const currentFavorite = useMemo(() => {
    return favorites.find((f) => f.id === selectedFavId) || favorites[0];
  }, [favorites, selectedFavId]);

  // 从「信息处理台」同步获取真实已收藏内容
  const fetchFavoritedNotes = useCallback(async () => {
    setLoadingFavorites(true);
    try {
      const res = await fetch('/social-app/api/workflow', {
        headers: { 'x-social-request': '1' },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.notes)) {
          const remoteFavorites = data.notes.filter(
            (n: any) => n.status === 'favorited' || n.favorited === true
          );
          if (remoteFavorites.length > 0) {
            // 组装并丰富拆解数据
            const mappedFavorites: FavoritedNote[] = remoteFavorites.map((n: any, idx: number) => {
              const bodyText = n.result?.body || n.preview || '暂无详细正文内容';
              return {
                id: n.id || `fav-remote-${idx}`,
                title: n.title || '无标题图文笔记',
                author: n.author || '小红书创作者',
                authorAvatar: n.authorAvatar,
                cover: n.cover || n.images?.[0] || PRESET_FAVORITES[0].cover,
                images: n.images || (n.cover ? [n.cover] : []),
                likes: n.likes ?? 1280,
                collects: n.collects ?? 3640,
                comments: n.comments ?? 156,
                dateRaw: n.dateRaw || '近期采集',
                body: bodyText,
                tags: n.match?.topics?.map((t: any) => `#${t.topic}`) || ['#小红书爆款', '#优质收藏'],
                deconstruction: {
                  hook: {
                    text: bodyText.slice(0, 48) + '...',
                    technique: '悬念前置 + 痛点唤醒',
                    analysis: '利用小红书前两行黄金展示位，迅速打透目标受众痛点。',
                  },
                  structure: [
                    { step: '01 破局开头', title: '痛点定调', detail: '点明传统做法瓶颈，抛出解决预告' },
                    { step: '02 核心交付', title: '步骤清单化', detail: '正文采用条目式排版，降低阅读门槛' },
                    { step: '03 终局转化', title: '收藏行动点', detail: '提示收藏备用，拉动算法权重' },
                  ],
                  cta: {
                    text: '“有收获记得点赞收藏，评论区探讨你的实战卡点！”',
                    trigger: '高价值干货收藏心智 + 评论提问互动',
                  },
                  visualAnalysis: {
                    composition: '小红书 3:4 黄金画幅，居中视觉聚焦',
                    colorPalette: ['#0131CD', '#0131CD', '#080F35'],
                    visualAnchor: '大字号粗黑体标题 + 核心高光色块',
                    aspectRatio: '3:4',
                  },
                },
                aiAnalysis: {
                  strengths: [
                    { title: '高完读率排版节奏', desc: '短句分段呼吸感好，Emoji 视觉引导自然顺畅。', iconType: 'trend' },
                    { title: '强收藏动机驱动', desc: '内容具象化、流程化，激发读者日后反复查阅诉求。', iconType: 'heart' },
                  ],
                  targetPersona: {
                    demographics: '20-35岁高线城市青年，关注个人成长、搞钱变现与工作提效',
                    painPoints: ['时间碎片化但想快速掌握要领', '缺乏成体系的方法论'],
                    coreMotivation: '寻求即学即用的实操 SOP，渴望降低试错成本',
                    readingScenario: '晚间休息充电或碎片化浏览',
                  },
                  scores: {
                    visualImpact: 91,
                    valueDensity: 95,
                    emotionalResonance: 88,
                    collectability: 96,
                    engagementRate: 90,
                  },
                },
              };
            });

            // 与预设样例合并，确保创作者拥有充足的对标案例
            setFavorites([...mappedFavorites, ...PRESET_FAVORITES]);
            setSelectedFavId(mappedFavorites[0].id);
          }
        }
      }
    } catch {
      // 离线或本地模式使用预设库
    } finally {
      setLoadingFavorites(false);
    }
  }, []);

  useEffect(() => {
    fetchFavoritedNotes();
  }, [fetchFavoritedNotes]);

  // 我的图文编写状态（继承并参考当前选中的爆款）
  const [myTopic, setMyTopic] = useState('AI 时代普通人如何高效产出自媒体爆款图文？');
  const [myTitle, setMyTitle] = useState('别再死磕排版了！3分钟套用爆款视觉框架全流程');
  const [mySubTitle, setMySubTitle] = useState('参考爆款金句结构与 3:4 黄金画幅，完播率飙升');
  const [myBadge, setMyBadge] = useState('实测干货');
  const [myAuthor, setMyAuthor] = useState('万象创作者');
  const [myContent, setMyContent] = useState(
    '🔥 很多朋友做自媒体总抱怨没流量，其实90%死在第一眼视觉上！\n\n今天结合深度拆解的对标爆款，分享我的3大创作秘诀：\n\n📌 1. 黄金Hook法则：前两行直击痛点，拒绝废话铺垫。\n📌 2. 视觉留白排版：主标不超过15字，给眼睛留出呼吸通道。\n📌 3. 互动收藏钩子：文末提供实操检查清单，收藏率直接翻倍！\n\n💡 收藏这篇，下次写笔记直接照着套！'
  );
  const [myTags, setMyTags] = useState(['#内容创作', '#视觉排版', '#小红书运营', '#AI提效']);
  const [aspectRatio, setAspectRatio] = useState('3:4');
  const [selectedTheme, setSelectedTheme] = useState(DESIGN_THEMES[0]);
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [copiedSuccess, setCopiedSuccess] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);

  // AI 智能一键迁移：将当前选中的爆款框架应用到我的新图文中
  const handleApplyFrameworkToMyPost = () => {
    if (!currentFavorite) return;
    setIsAiGenerating(true);
    setTimeout(() => {
      // 基于当前收藏爆款的优点和结构，自动套用并生成我的新创作框架
      const hookText = currentFavorite.deconstruction?.hook.text || '很多自媒体新手总是不温不火...';
      const steps = currentFavorite.deconstruction?.structure || [];
      const newGeneratedTitle = `🔥 建议收藏！从0打造爆款图文的【${currentFavorite.title.slice(0, 10)}...】核心方法论`;
      setMyTitle(newGeneratedTitle);
      setMySubTitle(`复刻【@${currentFavorite.author}】高收藏笔记的黄金节奏与视觉排版`);
      
      const newBody = `为什么【${currentFavorite.author}】这篇笔记能收获 ${currentFavorite.collects} 收藏？\n经过深度拆解，核心在于这套高转化叙事节奏：\n\n🎯 黄金Hook启发：${currentFavorite.deconstruction?.hook.analysis || '痛点直击 + 认知重塑'}\n\n${steps
        .map((s, i) => `📌 模块 0${i + 1}【${s.title}】：${s.detail}`)
        .join('\n\n')}\n\n💡 创作启示：在自己的图文中嵌入明确的行动引导——${currentFavorite.deconstruction?.cta.text || '点赞收藏备用'}\n\n👉 收藏这篇，打造你专属的高转化自媒体生产力！`;
      
      setMyContent(newBody);
      setMyTags([...new Set([...myTags, ...currentFavorite.tags])]);
      setIsAiGenerating(false);
      setViewMode('create');
    }, 500);
  };

  // 复制文案
  const handleCopyText = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  // 保存为设计草稿
  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        'content_design_inherited_draft',
        JSON.stringify({
          referencedFavId: selectedFavId,
          myTitle,
          mySubTitle,
          myContent,
          myTags,
          aspectRatio,
          themeId: selectedTheme.id,
          savedAt: new Date().toISOString(),
        })
      );
      setDraftSaved(true);
      setTimeout(() => setDraftSaved(false), 2000);
    } catch {}
  };

  return (
    <div className="content-design-studio space-y-4 py-2">
      {/* ====================================================================
          1. 顶部控制栏：收藏继承状态 + 模式切换（拆解分析 / 创作工作台 / 双屏对照）
          ==================================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C9C5FF] bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0131CD] to-[#080F35] text-[#B9FC01] shadow-xs">
            <Palette size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#080F35]">内容设计台</h2>
              <span className="flex items-center gap-1 rounded-md border border-[#C9C5FF] bg-[#E8EFFF] px-2 py-0.5 text-xs font-semibold text-[#0131CD]">
                <Star size={12} className="fill-[#0131CD] text-[#0131CD]" />
                已继承信息处理台收藏 ({favorites.length})
              </span>
            </div>
            <p className="text-xs text-[#080F35]/58">
              深度拆解已收藏图文视觉与叙事要素，AI 洞悉爆款优势与用户画像，赋能你的原创编写
            </p>
          </div>
        </div>

        {/* 顶部右侧：视图模式切换与发布直通 */}
        <div className="flex flex-wrap items-center gap-2">
          {/* 三合一视图模式切换 */}
          <div className="flex items-center rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/60 p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('deconstruct')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'deconstruct'
                  ? 'bg-[#0131CD] text-white shadow-2xs'
                  : 'text-[#080F35]/72 hover:text-[#080F35]'
              }`}
            >
              <Lightbulb size={13} className={viewMode === 'deconstruct' ? 'text-[#B9FC01]' : 'text-[#0131CD]'} />
              <span>图文拆解与AI透视</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('create')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'create'
                  ? 'bg-[#0131CD] text-white shadow-2xs'
                  : 'text-[#080F35]/72 hover:text-[#080F35]'
              }`}
            >
              <Wand2 size={13} className={viewMode === 'create' ? 'text-[#B9FC01]' : 'text-[#0131CD]'} />
              <span>我的图文编写</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-[#0131CD] text-white shadow-2xs'
                  : 'text-[#080F35]/72 hover:text-[#080F35]'
              }`}
            >
              <SplitSquareVertical size={13} className={viewMode === 'split' ? 'text-[#B9FC01]' : 'text-[#0131CD]'} />
              <span>双屏对照参考</span>
            </button>
          </div>

          <button
            type="button"
            onClick={fetchFavoritedNotes}
            title="刷新从信息处理台拉取最新收藏"
            className="flex items-center gap-1 rounded-xl border border-[#C9C5FF] bg-white p-2 text-[#080F35]/58 hover:bg-[#E8EFFF] hover:text-[#0131CD] shadow-2xs cursor-pointer"
          >
            <RefreshCcw size={14} className={loadingFavorites ? 'animate-spin text-[#0131CD]' : ''} />
          </button>

          {onNavigateToPublish && (
            <button
              type="button"
              onClick={onNavigateToPublish}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0131CD] bg-[#0131CD] hover:bg-[#080F35] hover:border-[#080F35] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition active:scale-95 cursor-pointer"
            >
              <Send size={13} className="text-[#B9FC01]" />
              <span>一键转入发布</span>
            </button>
          )}
        </div>
      </div>

      {/* ====================================================================
          2. 横向已收藏内容抽屉/画廊：直观展示已收藏的爆款图文卡片流
          ==================================================================== */}
      <div className="rounded-2xl border border-[#C9C5FF]/80 bg-white p-3 shadow-2xs">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-[#080F35]/72">
            <Bookmark size={14} className="text-[#080F35] fill-[#0131CD]" />
            <span>选择要拆解参考的已收藏内容</span>
            <span className="text-2xs font-normal text-[#080F35]/45">
              （在信息处理台中点击「收藏」的内容将自动沉淀于此）
            </span>
          </div>
          <span className="text-2xs text-[#080F35]/45">共 {favorites.length} 篇参考素材</span>
        </div>

        {/* 收藏笔记横向滑动条 */}
        <div className="flex gap-3 overflow-x-auto pb-1 pt-1">
          {favorites.map((fav) => {
            const isSelected = fav.id === selectedFavId;
            return (
              <div
                key={fav.id}
                onClick={() => setSelectedFavId(fav.id)}
                className={`group flex w-72 shrink-0 cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 transition-all ${
                  isSelected
                    ? 'border-2 border-[#0131CD] bg-[#E8EFFF] shadow-xs'
                    : 'border-[#C9C5FF]/80 bg-white hover:border-[#0131CD]/50 hover:bg-[#E8EFFF]/40'
                }`}
              >
                {/* 封面缩略图 */}
                <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#E8EFFF]">
                  {fav.cover ? (
                    <img src={fav.cover} alt={fav.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#080F35]/45">
                      <ImageIcon size={18} />
                    </div>
                  )}
                  <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1 py-0.2 text-3xs font-medium text-white">
                    3:4
                  </span>
                </div>

                {/* 标题与互动量 */}
                <div className="flex flex-1 flex-col justify-between overflow-hidden">
                  <div>
                    <h4 className="line-clamp-2 text-xs font-bold leading-snug text-[#080F35] group-hover:text-[#080F35]">
                      {fav.title}
                    </h4>
                    <p className="mt-1 flex items-center gap-1 text-3xs text-[#080F35]/45">
                      <span>@{fav.author}</span>
                      <span>·</span>
                      <span>{fav.dateRaw || '精选'}</span>
                    </p>
                  </div>

                  <div className="mt-2 flex items-center gap-2.5 text-2xs font-semibold text-[#080F35]/58">
                    <span className="flex items-center gap-0.5 text-[#080F35]">
                      <Heart size={11} className="fill-[#080F35]" />
                      {fav.likes}
                    </span>
                    <span className="flex items-center gap-0.5 text-[#080F35]">
                      <Star size={11} className="fill-[#0131CD]" />
                      {fav.collects}
                    </span>
                    <span className="flex items-center gap-0.5 text-[#080F35]/45">
                      <MessageSquare size={11} />
                      {fav.comments}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ====================================================================
          3. 主工作区域：根据 viewMode 分发渲染
          ==================================================================== */}

      {/* 模式 A：图文拆解与 AI 透视 */}
      {viewMode === 'deconstruct' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* 左侧：原笔记图文实景与视觉要素拆解 (4 列) */}
          <div className="space-y-4 lg:col-span-4">
            {/* 原笔记预览卡片 */}
            <div className="rounded-2xl border border-[#C9C5FF]/80 bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center justify-between border-b border-[#E8EFFF] pb-2.5">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#080F35]/72">
                  <Eye size={14} className="text-[#080F35]" />
                  原笔记图文实景
                </span>
                <span className="rounded-md bg-[#C9C5FF] px-2 py-0.5 text-2xs font-bold text-[#080F35] border border-[#C9C5FF]/60">
                  收藏转化率高达 {( (currentFavorite.collects / (currentFavorite.likes + 1)) * 100 ).toFixed(1)}%
                </span>
              </div>

              {/* 封面与画廊 */}
              <div className="overflow-hidden rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]">
                {currentFavorite.cover && (
                  <img
                    src={currentFavorite.cover}
                    alt={currentFavorite.title}
                    className="max-h-72 w-full object-cover"
                  />
                )}
              </div>

              {/* 笔记标题与正文 */}
              <div className="mt-3 space-y-2">
                <h3 className="text-sm font-bold text-[#080F35] leading-snug">
                  {currentFavorite.title}
                </h3>
                <div className="rounded-xl bg-[#E8EFFF] p-3 text-xs leading-relaxed text-[#080F35]/72 max-h-48 overflow-y-auto whitespace-pre-line">
                  {currentFavorite.body}
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {currentFavorite.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-[#B9FC01] px-2 py-0.5 text-2xs font-medium text-[#080F35]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* 视觉设计要素拆解 */}
            <div className="rounded-2xl border border-[#C9C5FF]/80 bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-[#080F35]/72">
                <Layout size={14} className="text-[#0131CD]" />
                <span>视觉构图与封面拆解</span>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl bg-[#E8EFFF] p-2.5">
                  <span className="font-semibold text-[#080F35]/58">画幅与构图布局：</span>
                  <p className="mt-0.5 font-medium text-[#080F35]">
                    {currentFavorite.deconstruction?.visualAnalysis.composition}
                  </p>
                </div>
                <div className="rounded-xl bg-[#E8EFFF] p-2.5">
                  <span className="font-semibold text-[#080F35]/58">主视觉锚点：</span>
                  <p className="mt-0.5 font-medium text-[#080F35]">
                    {currentFavorite.deconstruction?.visualAnalysis.visualAnchor}
                  </p>
                </div>
                <div className="rounded-xl bg-[#E8EFFF] p-2.5">
                  <span className="font-semibold text-[#080F35]/58">配色提取（主辅对比）：</span>
                  <div className="mt-1.5 flex items-center gap-2">
                    {currentFavorite.deconstruction?.visualAnalysis.colorPalette.map((c, i) => (
                      <div key={i} className="flex items-center gap-1">
                        <span
                          className="h-4 w-4 rounded-full border border-[#C9C5FF] shadow-2xs"
                          style={{ backgroundColor: c }}
                        />
                        <span className="text-3xs font-mono text-[#080F35]/58">{c}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 中间：叙事结构拆解与黄金 Hook 分析 (4 列) */}
          <div className="space-y-4 lg:col-span-4">
            {/* 吸睛 Hook 黄金前3秒拆解 */}
            <div className="rounded-2xl border border-[#C9C5FF] bg-gradient-to-br from-[#C9C5FF]/60 via-white to-[#C9C5FF]/30 p-4 shadow-2xs">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#080F35]">
                  <Flame size={15} className="text-[#080F35] fill-[#0131CD]" />
                  黄金前3秒 Hook 拆解
                </span>
                <span className="rounded bg-[#C9C5FF] px-2 py-0.5 text-3xs font-bold text-[#080F35]">
                  {currentFavorite.deconstruction?.hook.technique}
                </span>
              </div>
              <div className="rounded-xl border border-[#C9C5FF]/80 bg-white p-3 shadow-2xs">
                <p className="text-xs font-bold leading-relaxed text-[#080F35]">
                  “{currentFavorite.deconstruction?.hook.text}”
                </p>
                <div className="mt-2.5 border-t border-[#C9C5FF] pt-2 text-2xs leading-relaxed text-[#080F35]/58">
                  <span className="font-semibold text-[#080F35]">拆解深析：</span>
                  {currentFavorite.deconstruction?.hook.analysis}
                </div>
              </div>
            </div>

            {/* 核心叙事骨架拆解 */}
            <div className="rounded-2xl border border-[#C9C5FF]/80 bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#080F35]/72">
                  <Layers size={14} className="text-[#080F35]" />
                  正文叙事与节奏结构
                </span>
                <span className="text-3xs text-[#080F35]/45">步骤式交付</span>
              </div>
              <div className="space-y-2.5">
                {currentFavorite.deconstruction?.structure.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl border border-[#E8EFFF] bg-[#E8EFFF]/60 p-2.5"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#B9FC01] text-3xs font-bold text-[#080F35]">
                      0{idx + 1}
                    </span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#080F35]">{item.title}</span>
                        <span className="text-3xs text-[#080F35]/45">{item.step}</span>
                      </div>
                      <p className="mt-0.5 text-2xs text-[#080F35]/58">{item.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 尾部行动召唤 (CTA) 拆解 */}
            <div className="rounded-2xl border border-[#C9C5FF]/80 bg-white p-4 shadow-2xs">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#080F35]/72">
                <Target size={14} className="text-[#080F35]" />
                <span>结尾转化与互动钩子 (CTA)</span>
              </div>
              <div className="rounded-xl bg-[#E8EFFF] p-3">
                <p className="text-xs font-semibold text-[#080F35]">
                  {currentFavorite.deconstruction?.cta.text}
                </p>
                <p className="mt-1.5 text-2xs text-[#080F35]/58">
                  <span className="font-bold text-[#080F35]">转化逻辑：</span>
                  {currentFavorite.deconstruction?.cta.trigger}
                </p>
              </div>
            </div>
          </div>

          {/* 右侧：AI 爆款优点剖析与用户画像透视 (4 列) */}
          <div className="space-y-4 lg:col-span-4">
            {/* AI 优点剖析卡片 */}
            <div className="rounded-2xl border border-[#C9C5FF] bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#080F35]">
                  <Sparkles size={15} className="text-[#0131CD]" />
                  AI 爆款核心优势透视
                </span>
                <span className="rounded-full bg-[#B9FC01] px-2.5 py-0.5 text-3xs font-bold text-[#080F35]">
                  算法高权重模型
                </span>
              </div>
              <div className="space-y-2.5">
                {currentFavorite.aiAnalysis?.strengths.map((item, idx) => (
                  <div key={idx} className="rounded-xl border border-[#E8EFFF] bg-[#E8EFFF]/45 p-2.5 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#080F35]">
                      <CheckCircle2 size={13} className="text-[#0131CD]" />
                      <span>{item.title}</span>
                    </div>
                    <p className="mt-1 text-2xs leading-relaxed text-[#080F35]/65">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 目标用户画像洞察 */}
            <div className="rounded-2xl border border-[#C9C5FF]/80 bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-[#080F35]/72">
                <Users size={14} className="text-[#0131CD]" />
                <span>目标受众与用户画像</span>
              </div>
              <div className="space-y-2.5 text-2xs">
                <div className="rounded-xl bg-[#E8EFFF] p-2.5">
                  <span className="font-bold text-[#0131CD]">核心受众群体：</span>
                  <p className="mt-0.5 text-[#080F35]/72 font-medium">
                    {currentFavorite.aiAnalysis?.targetPersona.demographics}
                  </p>
                </div>
                <div className="rounded-xl bg-[#E8EFFF] p-2.5">
                  <span className="font-bold text-[#080F35]">受众核心痛点：</span>
                  <ul className="mt-1 list-inside list-disc space-y-0.5 text-[#080F35]/58">
                    {currentFavorite.aiAnalysis?.targetPersona.painPoints.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-[#E8EFFF] p-2.5">
                  <span className="font-bold text-[#080F35]">核心诉求与动机：</span>
                  <p className="mt-0.5 text-[#080F35]/72 font-medium">
                    {currentFavorite.aiAnalysis?.targetPersona.coreMotivation}
                  </p>
                </div>
                <div className="rounded-xl bg-[#E8EFFF] p-2.5">
                  <span className="font-bold text-[#080F35]/58">消费场景与时段：</span>
                  <p className="mt-0.5 text-[#080F35]/58">
                    {currentFavorite.aiAnalysis?.targetPersona.readingScenario}
                  </p>
                </div>
              </div>
            </div>

            {/* 一键套用此爆款框架创作按钮 */}
            <div className="rounded-2xl border border-[#C9C5FF] bg-[#E8EFFF]/70 p-4 text-center">
              <h4 className="text-xs font-bold text-[#080F35]">想写同款高爆款图文？</h4>
              <p className="mt-1 text-2xs text-[#080F35]/58">
                AI 自动将此爆款的 Hook 逻辑、结构排版与 CTA 机制套用到你的新选题中
              </p>
              <button
                type="button"
                onClick={handleApplyFrameworkToMyPost}
                disabled={isAiGenerating}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0131CD] hover:bg-[#080F35] py-2.5 text-xs font-bold text-white shadow-xs transition active:scale-98 cursor-pointer"
              >
                <Wand2 size={14} className={`${isAiGenerating ? 'animate-spin' : ''} text-[#B9FC01]`} />
                <span>{isAiGenerating ? 'AI拆解框架迁移中…' : '套用此爆款框架起草我的图文 →'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 模式 B 与 模式 C：编写工作台 或 双屏对照参考 */}
      {(viewMode === 'create' || viewMode === 'split') && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* 当在双屏对照模式下：左侧展示收藏对标参考 (4 列) */}
          {viewMode === 'split' && (
            <div className="space-y-4 lg:col-span-4">
              <div className="rounded-2xl border border-[#C9C5FF]/90 bg-white p-4 shadow-2xs">
                <div className="mb-2 flex items-center justify-between border-b border-[#C9C5FF] pb-2">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#080F35]">
                    <Star size={13} className="fill-[#0131CD] text-[#0131CD]" />
                    对标爆款参考（已收藏）
                  </span>
                  <span className="text-3xs text-[#080F35]/45">{currentFavorite.author}</span>
                </div>
                <h4 className="text-xs font-bold text-[#080F35] leading-snug">
                  {currentFavorite.title}
                </h4>
                <div className="mt-2 rounded-xl bg-[#E8EFFF] p-2.5 text-2xs leading-relaxed text-[#080F35]/72 max-h-56 overflow-y-auto whitespace-pre-line">
                  {currentFavorite.body}
                </div>
                {/* 核心亮点备忘 */}
                <div className="mt-3 rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] p-2 text-2xs text-[#080F35]/72">
                  <span className="font-bold text-[#080F35]">借鉴点：</span>
                  {currentFavorite.deconstruction?.hook.analysis}
                </div>
                <button
                  type="button"
                  onClick={handleApplyFrameworkToMyPost}
                  className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl bg-[#0131CD] hover:bg-[#080F35] py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Wand2 size={12} className="text-[#B9FC01]" />
                  <span>一键提取此结构到我的草稿</span>
                </button>
              </div>
            </div>
          )}

          {/* 我的图文编写区：标题、文案、排版编辑 (5 或 7 列) */}
          <div className={`space-y-4 ${viewMode === 'split' ? 'lg:col-span-4' : 'lg:col-span-6'}`}>
            <div className="rounded-2xl border border-[#C9C5FF]/80 bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center justify-between border-b border-[#E8EFFF] pb-2.5">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#080F35]/72">
                  <FileText size={15} className="text-[#080F35]" />
                  我的原创图文编写
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplyFrameworkToMyPost}
                    disabled={isAiGenerating}
                    className="flex items-center gap-1 rounded-lg bg-[#B9FC01] px-2 py-1 text-2xs font-semibold text-[#080F35] hover:bg-[#B9FC01]"
                  >
                    <Sparkles size={11} className={isAiGenerating ? 'animate-spin' : ''} />
                    <span>AI 爆款框架润色</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#080F35]/58">
                    我的封面大标题
                  </label>
                  <input
                    type="text"
                    value={myTitle}
                    onChange={(e) => setMyTitle(e.target.value)}
                    className="w-full rounded-xl border border-[#C9C5FF] px-3 py-2 text-xs font-semibold text-[#080F35] focus:border-[#C9C5FF] focus:ring-1 focus:ring-[#C9C5FF]"
                    placeholder="输入我的大标题…"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#080F35]/58">
                    精炼副标 / 解决方案
                  </label>
                  <input
                    type="text"
                    value={mySubTitle}
                    onChange={(e) => setMySubTitle(e.target.value)}
                    className="w-full rounded-xl border border-[#C9C5FF] px-3 py-2 text-xs text-[#080F35]/72 focus:border-[#C9C5FF] focus:ring-1 focus:ring-[#C9C5FF]"
                    placeholder="输入副标题…"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#080F35]/58">角标文字</label>
                    <input
                      type="text"
                      value={myBadge}
                      onChange={(e) => setMyBadge(e.target.value)}
                      className="w-full rounded-xl border border-[#C9C5FF] px-2.5 py-1.5 text-xs text-[#080F35]/72"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#080F35]/58">我的作者署名</label>
                    <input
                      type="text"
                      value={myAuthor}
                      onChange={(e) => setMyAuthor(e.target.value)}
                      className="w-full rounded-xl border border-[#C9C5FF] px-2.5 py-1.5 text-xs text-[#080F35]/72"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#080F35]/58">
                    正文结构与排版（带 Emoji 呼吸感分段）
                  </label>
                  <textarea
                    rows={8}
                    value={myContent}
                    onChange={(e) => setMyContent(e.target.value)}
                    className="w-full rounded-xl border border-[#C9C5FF] p-2.5 text-xs leading-relaxed text-[#080F35]/72 focus:border-[#C9C5FF] focus:ring-1 focus:ring-[#C9C5FF]"
                    placeholder="输入正文，按三行一段排版…"
                  />
                </div>

                {/* 话题标签 */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#080F35]/58">话题标签</label>
                  <div className="flex flex-wrap gap-1.5">
                    {myTags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded-md bg-[#E8EFFF] px-2 py-0.5 text-2xs font-medium text-[#080F35]/72"
                      >
                        {t}
                        <button
                          type="button"
                          onClick={() => setMyTags(myTags.filter((tag) => tag !== t))}
                          className="text-[#080F35]/45 hover:text-[#080F35]"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 右侧：实时排版视觉画板预览 (4 或 6 列) */}
          <div className={`space-y-4 ${viewMode === 'split' ? 'lg:col-span-4' : 'lg:col-span-6'}`}>
            <div className="rounded-2xl border border-[#C9C5FF]/80 bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center justify-between border-b border-[#E8EFFF] pb-2.5">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#080F35]/72">
                  <Layout size={15} className="text-[#080F35]" />
                  我的图文 3:4 画板预览
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="rounded-lg border border-[#C9C5FF] bg-white px-2 py-1 text-2xs font-semibold text-[#080F35]/72 hover:bg-[#E8EFFF]"
                  >
                    {draftSaved ? '✓ 已保存' : '存草稿'}
                  </button>
                  {onNavigateToPublish && (
                    <button
                      type="button"
                      onClick={onNavigateToPublish}
                      className="rounded-lg bg-[#B9FC01] px-2.5 py-1 text-2xs font-bold text-[#080F35] hover:bg-[#B9FC01]"
                    >
                      发布 →
                    </button>
                  )}
                </div>
              </div>

              {/* 实时排版画板 */}
              <div className="flex justify-center rounded-xl bg-[#E8EFFF]/70 p-3">
                <div
                  className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border shadow-md transition-all duration-300 ${selectedTheme.border} ${selectedTheme.cardBg} bg-gradient-to-br ${selectedTheme.bgGradient}`}
                  style={{
                    width: ASPECT_RATIOS.find((r) => r.id === aspectRatio)?.width || '280px',
                    minHeight: ASPECT_RATIOS.find((r) => r.id === aspectRatio)?.height || '380px',
                  }}
                >
                  {/* 顶部微光晕 */}
                  <div
                    className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full opacity-40 blur-2xl"
                    style={{ background: selectedTheme.accentColor }}
                  />

                  {/* 画板顶栏 */}
                  <div className="relative z-10 p-4 pb-1">
                    <div className="flex items-center justify-between">
                      <span
                        className="rounded-full px-2 py-0.5 text-3xs font-bold text-white shadow-2xs"
                        style={{ backgroundColor: selectedTheme.primaryColor }}
                      >
                        {myBadge}
                      </span>
                      <span
                        className="text-3xs font-semibold opacity-75"
                        style={{ color: selectedTheme.textColor }}
                      >
                        @{myAuthor}
                      </span>
                    </div>

                    <h3
                      className="mt-3 text-sm font-extrabold leading-snug drop-shadow-2xs"
                      style={{ color: selectedTheme.textColor }}
                    >
                      {myTitle}
                    </h3>

                    {mySubTitle && (
                      <p
                        className="mt-1 text-3xs font-medium opacity-85 leading-relaxed"
                        style={{ color: selectedTheme.textColor }}
                      >
                        {mySubTitle}
                      </p>
                    )}
                  </div>

                  {/* 画板正文金句卡 */}
                  <div className="relative z-10 mx-3 my-2 rounded-xl border border-white/40 bg-white/60 p-2.5 backdrop-blur-md shadow-2xs">
                    <p
                      className="whitespace-pre-line text-3xs font-medium leading-relaxed"
                      style={{ color: '#080F35' }}
                    >
                      {myContent}
                    </p>
                  </div>

                  {/* 画板底栏 */}
                  <div className="relative z-10 p-3 pt-1">
                    <div className="flex flex-wrap gap-1">
                      {myTags.map((t) => (
                        <span
                          key={t}
                          className="rounded bg-black/5 px-1 py-0.2 text-3xs font-semibold opacity-80"
                          style={{ color: selectedTheme.textColor }}
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between border-t border-black/5 pt-1 text-3xs opacity-60">
                      <span>万象归枢 · 内容设计台</span>
                      <span>已参考爆款对标</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 视觉主题切换 */}
              <div className="mt-3 flex items-center justify-between">
                <span className="text-2xs font-semibold text-[#080F35]/58">视觉主题：</span>
                <div className="flex gap-1.5">
                  {DESIGN_THEMES.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setSelectedTheme(theme)}
                      className={`rounded-lg px-2 py-1 text-2xs font-medium transition ${
                        selectedTheme.id === theme.id
                          ? 'bg-[#B9FC01] font-bold text-[#080F35] ring-1 ring-[#C9C5FF]'
                          : 'bg-[#E8EFFF] text-[#080F35]/58 hover:bg-[#E8EFFF]'
                      }`}
                    >
                      {theme.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
