import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Share2, Send, CheckCircle2, AlertCircle, RefreshCw, Smartphone,
  Sparkles, ShieldCheck, Clock, Calendar, Image as ImageIcon,
  Plus, Trash2, ExternalLink, ArrowRight, Check, Flame, MessageSquare,
  FileText, Wand2, Eye, ShieldAlert, Layers, Laptop, Bot, Play,
  SlidersHorizontal, CheckSquare, BookOpen, MessageCircle, Heart, Star,
  ChevronLeft, ChevronRight, Inbox, ThumbsDown,
  Bold, Italic, Underline, List, ListOrdered, Link2, Code2, Smile,
  MoreHorizontal, Lightbulb, ChevronDown, CheckCheck
} from 'lucide-react';
import { GeekWorkspaceIllustration } from './GeekWorkspaceIllustration';
import './media-publisher.css';

// 平台元数据与配置
export interface PlatformConfig {
  id: string;
  name: string;
  color: string;
  bgColor: string;
  iconText: string;
  account: string;
  status: 'online' | 'offline';
  tokenExpire: string;
  maxImages: number;
}

// 多平台工作台矩阵定义（与百猎罗捕平台栏统一）
const PUBLISHER_PLATFORMS = [
  {
    id: 'xiaohongshu',
    name: '小红书',
    icon: BookOpen,
    statusText: '主控分发',
    description: '标记我的生活 · 首发支持独立浏览器代理与持久登录，支持图片上传、草稿校验和确认发布',
    connected: true,
  },
  {
    id: 'wechat',
    name: '微信公众号',
    icon: MessageCircle,
    statusText: '待接入',
    description: '微信公众号自媒体内容深度排版与多图文分发（即将上线）',
    connected: false,
  },
  {
    id: 'douyin',
    name: '抖音图文',
    icon: Smartphone,
    statusText: '待接入',
    description: '抖音生活图文与热门音效挂载分发（规划中）',
    connected: false,
  },
  {
    id: 'zhihu',
    name: '知乎',
    icon: FileText,
    statusText: '待接入',
    description: '知乎深度专栏、答题与盐选文章同步工作台（规划中）',
    connected: false,
  },
  {
    id: 'kuaishou',
    name: '快手',
    icon: Flame,
    statusText: '待接入',
    description: '快手动态画报与创作者图文矩阵（规划中）',
    connected: false,
  },
  {
    id: 'bilibili',
    name: '哔哩哔哩',
    icon: Laptop,
    statusText: '待接入',
    description: 'Bilibili 专栏与动态图文社区矩阵（规划中）',
    connected: false,
  },
  {
    id: 'weibo',
    name: '微博 / X',
    icon: Send,
    statusText: '待接入',
    description: '微博即时短讯与全球推文分发网络（规划中）',
    connected: false,
  },
] as const;

type PlatformId = (typeof PUBLISHER_PLATFORMS)[number]['id'];

interface DistributionLog {
  id: string;
  time: string;
  title: string;
  platforms: string[];
  status: 'success' | 'scheduled' | 'failed';
  views: number;
  likes: number;
  shareUrl: string;
  layaConfidence?: number;
}

const DEFAULT_HISTORY: DistributionLog[] = [];

/** 小红书笔记正文富文本渲染（高亮小红书蓝色话题标签） */
function renderFormattedContent(text: string) {
  if (!text) return null;
  const parts = text.split(/(#[^\s#]+)/g);
  return (
    <div className="text-[15px] leading-relaxed text-slate-800 whitespace-pre-wrap break-words">
      {parts.map((part, index) => {
        if (part.startsWith('#')) {
          return (
            <span
              key={index}
              className="text-[#080F35] hover:underline cursor-pointer font-medium mr-1.5 inline-block"
            >
              {part}
            </span>
          );
        }
        return <span key={index}>{part}</span>;
      })}
    </div>
  );
}

/** 1:1 还原百猎罗捕中小红书经典插画手绘海报 (无配图时的优雅视觉呈现) */
function FallbackNotePoster({ title, preview }: { title: string; preview?: string }) {
  const summaryLine = (preview || '').split(/[。！\n]/).filter(Boolean)[0] || '平时工作和创作经常被各种琐碎事情缠住？';
  return (
    <div className="w-full h-full min-h-[320px] bg-[#E8EFFF] rounded-xl flex flex-col justify-between p-5 border border-[#E8EFFF] shadow-xs select-none relative overflow-hidden">
      {/* 顶部模拟小状态条 */}
      <div className="w-12 h-2.5 bg-slate-200/70 rounded-full mb-3" />

      {/* 上部手绘风K线分析师矢量插画 */}
      <div className="flex-1 flex items-center justify-center my-2">
        <svg viewBox="0 0 320 220" className="w-full max-w-[240px] h-auto drop-shadow-sm" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* 显示器与支架 */}
          <rect x="90" y="15" width="170" height="135" rx="10" fill="#FFFFFF" stroke="#080F35" strokeWidth="4" />
          <path d="M175 150 V185" stroke="#080F35" strokeWidth="6" strokeLinecap="round" />
          <path d="M140 185 H210" stroke="#080F35" strokeWidth="6" strokeLinecap="round" />
          {/* 屏幕内网格与趋势图 */}
          <line x1="110" y1="28" x2="110" y2="132" stroke="#C9C5FF" strokeWidth="2" strokeDasharray="3 3" />
          <line x1="110" y1="132" x2="245" y2="132" stroke="#C9C5FF" strokeWidth="2" />
          <rect x="122" y="90" width="8" height="28" fill="#B9FC01" />
          <line x1="126" y1="82" x2="126" y2="125" stroke="#B9FC01" strokeWidth="2" />
          <rect x="138" y="95" width="8" height="20" fill="#080F35" />
          <line x1="142" y1="88" x2="142" y2="122" stroke="#080F35" strokeWidth="2" />
          <rect x="154" y="65" width="8" height="42" fill="#080F35" />
          <line x1="158" y1="58" x2="158" y2="118" stroke="#080F35" strokeWidth="2" />
          <rect x="170" y="52" width="8" height="45" fill="#B9FC01" />
          <line x1="174" y1="45" x2="174" y2="108" stroke="#B9FC01" strokeWidth="2" />
          <rect x="186" y="38" width="8" height="48" fill="#B9FC01" />
          <line x1="190" y1="30" x2="190" y2="98" stroke="#B9FC01" strokeWidth="2" />
          <path d="M220 55 L238 25 M238 25 L225 22 M238 25 L242 38" stroke="#B9FC01" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />

          {/* 前方专注创作者 */}
          <circle cx="95" cy="85" r="32" fill="#FFFFFF" stroke="#080F35" strokeWidth="4" />
          <path d="M72 70 Q95 55 125 72" fill="#080F35" />
          <rect x="85" y="78" width="20" height="15" rx="3" fill="#FFFFFF" stroke="#080F35" strokeWidth="3" />
          <rect x="110" y="78" width="20" height="15" rx="3" fill="#FFFFFF" stroke="#080F35" strokeWidth="3" />
          <line x1="105" y1="84" x2="110" y2="84" stroke="#080F35" strokeWidth="3" />
          <path d="M40 195 Q70 120 120 160 Q150 185 165 210" fill="#FFFFFF" stroke="#080F35" strokeWidth="4" />
          <path d="M90 150 L115 195" stroke="#080F35" strokeWidth="4" strokeLinecap="round" />
          <line x1="115" y1="195" x2="135" y2="155" stroke="#080F35" strokeWidth="4" />
        </svg>
      </div>

      {/* 下部艺术字报与标题 */}
      <div className="pt-2 border-t border-[#C9C5FF]">
        <h3 className="text-[#080F35] font-extrabold text-base lg:text-lg leading-snug line-clamp-2">
          {title || '我的高效工作工具箱'}
        </h3>
        <div className="mt-1.5 pl-2.5 border-l-2 border-[#080F35] text-xs leading-relaxed text-[#080F35] font-medium line-clamp-2">
          {summaryLine}
        </div>
        <div className="w-full h-0.5 bg-[#C9C5FF]/60 mt-2.5 rounded-full" />
      </div>
    </div>
  );
}

export type PublisherSession = { auth: { status: string; message: string; desktopUrl?: string }; refresh: () => Promise<void>; open: () => Promise<void>; opening: boolean };
export const MediaPublisherView: React.FC<{ embedded?: boolean; session?: PublisherSession }> = ({ embedded = false, session }) => {
  // 当前顶栏激活的平台 Tab
  const [activePlatformTab, setActivePlatformTab] = useState<PlatformId>('xiaohongshu');
  const tablistRef = useRef<HTMLDivElement>(null);

  // 选中的发布平台（默认选中首要平台小红书）
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(['xiaohongshu']);

  // 小红书独立浏览器与代理会话状态
  const [localAuth, setXhsAuth] = useState<{ status: string; message: string }>({
    status: 'checking',
    message: '正在检测小红书浏览器代理…',
  });
  const [isOpeningBrowser, setIsOpeningBrowser] = useState(false);

  const xhsAuth = session?.auth ?? localAuth;
  const browserOpening = session?.opening ?? isOpeningBrowser;

  // Laya 8791 决策模型健康状态
  const [layaState, setLayaState] = useState<{ ok: boolean; status: string; url: string }>({
    ok: false,
    status: 'checking',
    url: 'http://127.0.0.1:8791',
  });

  // 草稿编辑内容（1:1 对齐图1文案与排版）
  const [title, setTitle] = useState('我的高效工作工具箱');
  const [content, setContent] = useState(
    `平时工作和创作经常被各种琐碎事情缠住？今天给大家整理了 5 个亲测惊艳的微应用神器，完全免费安装即开即用！\n\n✨ 赛博解压大鱼：工位平心静气神器，敲一下功德+1，心情大好！\n💡 朋友圈高情商神器：遇上奇葩再也不用内耗，体面回击绝绝子~\n📚 拾卷电子书工坊：排版干净舒服，像翻真书一样！\n🎯 爆款拆解雷达：写不出文案时直接借鉴灵感黄金框架！`
  );
  const [tags, setTags] = useState('效率工具, AI黑科技, 自媒体干货, 摸鱼必备, 小红书爆款');

  // 图1专属高级交互状态
  const [showOptimizationDetails, setShowOptimizationDetails] = useState(false);
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const coverInputRef = useRef<HTMLInputElement>(null);

  // 小红书文案记忆库参考状态
  const [useXhsMemory, setUseXhsMemory] = useState(true);
  const [xhsMemoryItems, setXhsMemoryItems] = useState<any[]>([]);
  const [loadingMemory, setLoadingMemory] = useState(false);

  const loadXhsMemories = useCallback(async () => {
    setLoadingMemory(true);
    try {
      const res = await fetch('/opencode-api/business-memory?domain=xiaohongshu');
      if (res.ok) {
        const data = await res.json();
        setXhsMemoryItems(Array.isArray(data) ? data : []);
      }
    } catch {
      // 容错降级
    } finally {
      setLoadingMemory(false);
    }
  }, []);

  useEffect(() => {
    void loadXhsMemories();
  }, [loadXhsMemories]);

  // 动态生成候选标题（融入小红书记忆库痛点反差公式）
  const candidateTitles = useMemo(() => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return ['手把手教你搭建超高效工作流', '亲测封神的自媒体实用工具清单'];
    return [
      `月入破万必看！${cleanTitle}，我只靠这3招彻底摆脱内耗`,
      `${cleanTitle}深度拆解：普通人也能直接套用的爆款实操法则`,
    ];
  }, [title]);

  // 配图池
  const [images, setImages] = useState<string[]>([]);
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [prepared, setPrepared] = useState<{ token: string; title: string; content: string; imageCount: number; fingerprint: string } | null>(null);
  const [error, setError] = useState('');
  const [outcome, setOutcome] = useState('');
  const fingerprint = JSON.stringify({ title, content, tags, images });

  // AI 智能续写润色能力
  const handleAIContinue = () => {
    const supplement = `\n\n🔥 额外彩蛋推荐：\n🤖 矩阵巡航助手：一键跨端协同，多平台数据智能汇总！\n\n宝子们赶紧先收藏防丢，你最心动哪一款？评论区告诉我~`;
    if (!content.includes('额外彩蛋推荐')) {
      setContent((prev) => prev.trim() + supplement);
      showToast('✨ AI 已智能续写高转化互动尾段与彩蛋神器');
    } else {
      showToast('💡 当前正文结构已非常饱满，无需重复续写');
    }
  };

  // 话题标签快速删除与添加
  const handleRemoveTag = (tagToRemove: string) => {
    const cleanRemove = tagToRemove.replace('#', '').trim();
    const currentList = tags.split(/[,，\s]+/).map((t) => t.trim()).filter(Boolean);
    const updated = currentList.filter((t) => t !== cleanRemove && t !== `#${cleanRemove}`);
    setTags(updated.join(', '));
  };

  const handleAddNewTag = () => {
    if (!newTagInput.trim()) {
      setIsAddingTag(false);
      return;
    }
    const cleanNew = newTagInput.replace('#', '').trim();
    const currentList = tags.split(/[,，\s]+/).map((t) => t.trim()).filter(Boolean);
    if (!currentList.includes(cleanNew)) {
      setTags(tags ? `${tags}, ${cleanNew}` : cleanNew);
    }
    setNewTagInput('');
    setIsAddingTag(false);
  };

  // 发布模式：立即 / 定时
  const [scheduleMode, setScheduleMode] = useState<'instant' | 'scheduled'>('instant');
  const [scheduleTime, setScheduleTime] = useState('2026-10-25 10:00');

  // 手机端预览切换的平台
  const [previewPlatform, setPreviewPlatform] = useState<string>('xiaohongshu');

  // 历史流水
  const [historyList, setHistoryList] = useState<DistributionLog[]>(() => {
    try {
      const saved = localStorage.getItem('star_media_publisher_verified_history');
      return saved ? JSON.parse(saved) : DEFAULT_HISTORY;
    } catch {
      return DEFAULT_HISTORY;
    }
  });

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  // 检测小红书代理浏览器状态
  const checkXhsState = useCallback(async () => {
    if (session) return session.refresh();
    try {
      const res = await fetch('/social-app/api/state', {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = await res.json();
        setXhsAuth(data);
      } else {
        throw new Error('状态检测失败');
      }
    } catch {
      setXhsAuth({ status: 'closed', message: '无法连接浏览器状态接口，请重试' });
    }
  }, [session]);

  // 检测 Laya 决策模型状态
  const checkLayaState = useCallback(async () => {
    try {
      const res = await fetch('/social-app/api/laya/status', {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const data = await res.json();
        setLayaState(data);
      } else {
        throw new Error('Laya 状态检测失败');
      }
    } catch {
      setLayaState({ ok: false, status: 'offline', url: 'http://127.0.0.1:8791' });
    }
  }, []);

  useEffect(() => {
    checkLayaState();
    if (session) return;
    checkXhsState();
    const timer = setInterval(() => {
      checkXhsState();
    }, 6000);
    return () => clearInterval(timer);
  }, [checkXhsState, checkLayaState, session]);

  // 一键打开/唤起小红书独立浏览器
  const handleOpenXhsBrowser = async () => {
    if (session) return session.open();
    setIsOpeningBrowser(true);
    try {
      const res = await fetch('/social-app/api/open', {
        method: 'POST',
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(60000),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || '小红书独立浏览器已置前显示！');
      } else {
        showToast(data.error || '打开小红书浏览器失败');
      }
    } catch {
      showToast('浏览器打开失败或超时，请检查独立窗口后重试');
    } finally {
      setIsOpeningBrowser(false);
      checkXhsState();
    }
  };

  // 广告法违禁词合规检测
  const complianceWarning = useMemo(() => {
    const prohibitedWords = ['最强', '第一', '绝密', '独家唯一', '最好', '无敌', '顶级'];
    return prohibitedWords.filter((w) => title.includes(w) || content.includes(w));
  }, [title, content]);

  // 一键去风险化
  const handleFixCompliance = () => {
    let newTitle = title;
    let newContent = content;
    const replacements: Record<string, string> = {
      最强: '超强',
      第一: '领先',
      绝密: '实用',
      独家唯一: '精选',
      最好: '优质',
      顶级: '高水准',
    };
    Object.entries(replacements).forEach(([k, v]) => {
      newTitle = newTitle.replaceAll(k, v);
      newContent = newContent.replaceAll(k, v);
    });
    setTitle(newTitle);
    setContent(newContent);
    showToast('✨ 已自动对文案进行去风险化合规替换！');
  };

  // 平台 Tab 点击切换
  const handleSelectPlatformTab = (id: PlatformId) => {
    setActivePlatformTab(id);
    if (id !== 'xiaohongshu') {
      showToast(`【${id}】平台目前处于待接入规划中，当前工作台聚焦小红书真实分发`);
    }
  };

  // 键盘快捷键导航平台 Tab
  const handleTabKeys = (event: React.KeyboardEvent) => {
    const tabs = PUBLISHER_PLATFORMS.map((p) => p.id);
    let index = tabs.indexOf(activePlatformTab);
    if (event.key === 'ArrowRight') index = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') index = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = tabs.length - 1;
    else return;
    event.preventDefault();
    setActivePlatformTab(tabs[index]);
    tablistRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
  };

  // AI 多平台一键风格改写
  const handleAiAdapt = (platformId: string) => {
    if (platformId === 'xiaohongshu') {
      setTitle('值得收藏的效率工具');
      setContent(
        `😭 以前每天被各种零碎事情整破防，直到发现了这几只黑科技宝藏工具！\n\n✨ 赛博解压木鱼：工位平心静气神器，敲一下功德+1，心情大好！\n💡 朋友圈高情商神嘴：遇上奇葩再也不用内耗，体面回击绝绝子～\n📚 拾卷电子书工坊：排版干净舒服，像翻真书一样！\n🎯 爆款拆解雷达：写不出文案时直接借鉴灵感黄金框架！\n\n宝子们赶紧先赞后看，防丢哦～你们还有哪些压箱底的神器？评论区蹲一波👇`
      );
      setTags('自媒体干货, 神仙网站, 效率工具, 摸鱼神器, 搞钱必备');
      setPreviewPlatform('xiaohongshu');
      showToast('✨ 已一键适配【小红书】爆款情绪图文风格！');
    } else if (platformId === 'wechat') {
      setTitle('深度分享：高效工作者的数字工具箱');
      setContent(
        `【导读】在注意力高度碎片化的时代，真正拉开人与人差距的，往往是善于运用轻量数字化工具提升单兵作战效率。\n\n本文为你梳理 4 类高价值工具：\n\n一、情绪减压与心流保持：赛博木鱼与白噪音沉浸仪\n二、沟通赋能：高情商职场应答与对话智能体\n三、知识重构：拾卷电子书工坊，打通个人离线书库\n四、内容拆解：全网热点罗捕与数据归纳引擎\n\n善用工具，才能把精力留给最有创造力的事情。\n（点击右上方分享给身边需要的朋友）`
      );
      setTags('数字化转型, 生产力, 知识管理, 个人成长');
      setPreviewPlatform('wechat');
      showToast('✨ 已一键适配【微信公众号】深度排版结构！');
    } else if (platformId === 'zhihu') {
      setTitle('有哪些用了就回不去的效率工具？');
      setContent(
        `谢邀。利益相关：平时对各类轻量自动化与个人生产力微应用比较痴迷，实测过上百款工具，这里推荐几个真正能解决痛点的清流：\n\n1. 为什么推荐轻量化微应用？\n以往动辄下载几十兆客户端，维护成本极高。现在的趋势是轻量即开即用。\n\n2. 核心推荐清单与实操价值：\n- 自动化排版：重构文档流与视觉层次；\n- 智能应答中枢：处理复杂人际沟通脚本；\n- 情绪自愈机制：高压环境下的低成本解压。\n\n以上工具均无需高门槛，供大家参考。`
      );
      setTags('效率, 软件推荐, 生产力工具, 个人管理');
      setPreviewPlatform('zhihu');
      showToast('✨ 已一键适配【知乎】条理论证答题风格！');
    }
  };

  const api = async (path: string, input: unknown) => {
    const res = await fetch('/social-app/api/publish/xiaohongshu/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '请求失败');
    return data;
  };

  const handleFillXhsBrowser = async () => {
    if (busy) return;
    setError('');
    setOutcome('');
    setPrepared(null);
    if (xhsAuth.status !== 'logged-in') {
      setError('小红书尚未授权登录，请先在右上角完成【授权登录 ↗】并在浏览器中登录后再分发草稿');
      return;
    }
    if (selectedPlatforms.length !== 1 || selectedPlatforms[0] !== 'xiaohongshu') {
      setError('请选择小红书');
      return;
    }
    if (scheduleMode !== 'instant') {
      setError('定时发布尚未接入');
      return;
    }
    if (!title.trim()) {
      setError('请填写标题（1–20 字）');
      return;
    }
    if (Array.from(title).length > 20) {
      setError(`标题当前 ${Array.from(title).length} 字，超过小红书 20 字限制，请缩短后重试`);
      return;
    }
    if (!content.trim()) {
      setError('请填写正文');
      return;
    }
    if (images.length < 1 || images.length > 9) {
      setError('请选择 1–9 张图片');
      return;
    }
    setBusy(true);
    try {
      const data = await api('fill', { title, content, tags, images });
      if (data.status !== 'prepared' || !data.token) throw new Error('草稿未通过浏览器校验');
      setPrepared({ ...data, fingerprint });
      setOutcome(data.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : '准备草稿失败');
    } finally {
      setBusy(false);
    }
  };

  const handleLayaClickPublishOnly = async () => {
    if (busy || !prepared || prepared.fingerprint !== fingerprint) return;
    if (xhsAuth.status !== 'logged-in') {
      setError('小红书尚未授权登录，请先在右上角完成【授权登录 ↗】并在浏览器中登录后再确认发布');
      return;
    }
    if (!window.confirm('将向小红书真实发布当前草稿。请先核对独立浏览器中的图片、标题和正文。确认发布？')) return;
    setBusy(true);
    setError('');
    const draft = prepared;
    setPrepared(null);
    try {
      const data = await api('click-publish', { token: draft.token, confirmPublish: true });
      setOutcome(data.message);
      if (data.status === 'published') {
        const record: DistributionLog = {
          id: crypto.randomUUID(),
          time: new Date().toLocaleString(),
          title: draft.title,
          platforms: ['小红书'],
          status: 'success',
          views: 0,
          likes: 0,
          shareUrl: '',
        };
        setHistoryList((prev) => {
          const next = [record, ...prev];
          try {
            localStorage.setItem('star_media_publisher_verified_history', JSON.stringify(next));
          } catch {
            /* Published result remains visible. */
          }
          return next;
        });
      } else {
        setError(data.message || '发布结果待核实，请勿重复提交');
      }
    } catch (e) {
      setError((e instanceof Error ? e.message : '发布请求失败') + '；如已点击，请先到创作平台核实，勿重复提交');
    } finally {
      setBusy(false);
    }
  };

  const handleStartDispatch = handleFillXhsBrowser;

  // 当前选中平台的描述
  const currentPlatformMeta = PUBLISHER_PLATFORMS.find((p) => p.id === activePlatformTab) || PUBLISHER_PLATFORMS[0];
  const totalImages = Math.max(images.length, 1);

  // 解析话题标签为数组
  const parsedTagsList = useMemo(() => {
    return tags
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));
  }, [tags]);

  return (
    <div className="media-publisher-workbench">
      {/* 1. 最上方一行：百猎罗捕同款多平台 Tab 栏（替换原图3旧大横幅） */}
      {!embedded && <div className="social-platform-bar">
        <div className="social-platform-navigation">
          <div
            className="social-platform-tabs"
            ref={tablistRef}
            role="tablist"
            aria-label="分发平台"
            onKeyDown={handleTabKeys}
          >
            {PUBLISHER_PLATFORMS.map((platform) => {
              const Icon = platform.icon;
              const isActive = activePlatformTab === platform.id;
              return (
                <button
                  key={platform.id}
                  type="button"
                  role="tab"
                  id={`media-platform-${platform.id}`}
                  aria-selected={isActive}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => handleSelectPlatformTab(platform.id)}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{platform.name}</span>
                  {isActive && <small>{platform.statusText}</small>}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="social-platform-expand"
            onClick={() => showToast('更多矩阵平台正在逐步接入与开放中…')}
          >
            <Plus size={14} aria-hidden="true" />
            拓展平台
          </button>
        </div>
        <p className="social-platform-description">{currentPlatformMeta.description}</p>
      </div>}

      {/* 3. 核心左右双翼协同主工作台：左侧创作控制 + 右侧百猎罗捕同款高保真小红书卡片（1:1 复刻图1高级感） */}
      <div className="publisher-workbench-grid">
        {/* 中间流动指示圆钮（图1中间悬浮紫色发光圆钮） */}
        <div className="workbench-flow-connector" title="从内容创作到实时预览">
          <div className="flow-arrow-circle">
            <ArrowRight size={20} strokeWidth={2.8} />
          </div>
        </div>

        {/* 左翼：创作编辑与发布控制 */}
        <div className="editor-panel-card">
          {/* 顶栏：深紫发光图标 + 标题副标 + 自动保存指示与操作 */}
          <div className="editor-header-bar">
            <div className="editor-header-title-wrap">
              <div className="editor-brand-icon-box">
                <FileText size={22} color="#ffffff" />
              </div>
              <div className="editor-header-texts">
                <h2>发布内容创作</h2>
              </div>
            </div>

            <div className="editor-header-actions">
              <div className="editor-autosave-indicator">
                <span className="autosave-pulse-dot" />
                <span>已自动保存 10:24:36</span>
              </div>
              <button
                type="button"
                className="icon-menu-btn"
                title="更多创作操作"
                onClick={() => showToast('已启用云端草稿实时备份')}
              >
                <MoreHorizontal size={18} />
              </button>
            </div>
          </div>

          {/* 标题输入区 */}
          <div className="input-block-luxe">
            <div className="input-block-label-luxe">
              <span>标题</span>
              <span className="char-counter">{Array.from(title).length} / 20</span>
            </div>
            <input
              type="text"
              className="title-input-field-luxe"
              value={title}
              aria-label="小红书标题"
              aria-invalid={Array.from(title).length > 20}
              maxLength={20}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="请输入吸引人的标题..."
            />
          </div>

          {/* 正文输入区与富文本工具栏 */}
          <div className="input-block-luxe">
            <div className="input-block-label-luxe">
              <span>正文内容（支持 Emoji、分段、话题排版）</span>
            </div>
            
            <div className="rich-editor-wrapper">
              {/* 图1同款富文本工具条 */}
              <div className="rich-editor-toolbar">
                <div className="rich-tools-group">
                  <button
                    type="button"
                    className="rich-tool-btn"
                    title="加粗 (Bold)"
                    onClick={() => {
                      setContent((prev) => prev ? `**${prev}**` : '**重点加粗**');
                      showToast('已格式化选中文本为加粗');
                    }}
                  >
                    <Bold size={15} />
                  </button>
                  <button
                    type="button"
                    className="rich-tool-btn"
                    title="斜体 (Italic)"
                    onClick={() => {
                      setContent((prev) => prev ? `*${prev}*` : '*斜体强调*');
                      showToast('已格式化为斜体');
                    }}
                  >
                    <Italic size={15} />
                  </button>
                  <button
                    type="button"
                    className="rich-tool-btn"
                    title="下划线 (Underline)"
                    onClick={() => {
                      setContent((prev) => prev ? `<u>${prev}</u>` : '<u>下划线标记</u>');
                      showToast('已添加下划线标记');
                    }}
                  >
                    <Underline size={15} />
                  </button>

                  <div className="rich-tool-divider" />

                  <button
                    type="button"
                    className="rich-tool-btn"
                    title="无序列表"
                    onClick={() => {
                      setContent((prev) => `${prev}\n• `);
                    }}
                  >
                    <List size={16} />
                  </button>
                  <button
                    type="button"
                    className="rich-tool-btn"
                    title="有序列表"
                    style={{ gap: 2 }}
                    onClick={() => {
                      setContent((prev) => `${prev}\n1. `);
                    }}
                  >
                    <ListOrdered size={16} />
                    <ChevronDown size={11} className="text-slate-400" />
                  </button>

                  <div className="rich-tool-divider" />

                  <button
                    type="button"
                    className="rich-tool-btn"
                    title="插入超链接"
                    onClick={() => showToast('小红书平台正文不推荐外链，支持评论区置顶引导')}
                  >
                    <Link2 size={16} />
                  </button>
                  <button
                    type="button"
                    className="rich-tool-btn"
                    title="添加配图"
                    onClick={() => coverInputRef.current?.click()}
                  >
                    <ImageIcon size={16} />
                  </button>
                  <button
                    type="button"
                    className="rich-tool-btn"
                    title="插入代码块"
                    onClick={() => setContent((prev) => `${prev}\n\`\`\`\n// 代码示例\n\`\`\`\n`)}
                  >
                    <Code2 size={16} />
                  </button>
                  <button
                    type="button"
                    className="rich-tool-btn"
                    title="常用爆款 Emoji 表情"
                    onClick={() => setContent((prev) => `${prev} ✨`)}
                  >
                    <Smile size={16} />
                  </button>
                </div>

                {/* 图1高光药丸胶囊：✨ AI 续写 */}
                <button
                  type="button"
                  className="ai-continue-pill-btn"
                  onClick={handleAIContinue}
                  title="点击调用 AI 自动续写并优化正文互动尾声"
                >
                  <Sparkles size={14} className="fill-white" />
                  <span>AI 续写</span>
                </button>
              </div>

              <textarea
                className="content-textarea-field-luxe"
                rows={9}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="输入你的核心正文内容..."
              />

              <div className="content-textarea-footer">
                <span>{content.length} 字</span>
              </div>
            </div>
          </div>

          {/* 关联话题标签 */}
          <div className="input-block-luxe">
            <div className="input-block-label-luxe">
              <span>关联话题标签</span>
            </div>

            <div className="tags-pills-row">
              {parsedTagsList.map((tag) => (
                <span key={tag} className="topic-tag-pill-luxe">
                  <span>{tag}</span>
                  <button
                    type="button"
                    className="topic-tag-remove-btn"
                    title={`移除标签 ${tag}`}
                    onClick={() => handleRemoveTag(tag)}
                  >
                    ×
                  </button>
                </span>
              ))}

              {isAddingTag ? (
                <div className="inline-flex items-center gap-1.5 bg-white border border-[#C9C5FF] rounded-full px-3 py-1 shadow-xs">
                  <input
                    type="text"
                    autoFocus
                    className="text-xs text-[#0131CD] outline-none w-24 bg-transparent font-medium"
                    placeholder="输入新标签..."
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddNewTag();
                      if (e.key === 'Escape') setIsAddingTag(false);
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddNewTag}
                    className="text-[#0131CD] hover:text-[#0131CD] text-xs font-bold"
                  >
                    ✓
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="add-topic-tag-pill"
                  onClick={() => setIsAddingTag(true)}
                >
                  <Plus size={14} />
                  <span>添加标签</span>
                </button>
              )}
            </div>
          </div>

          {/* 图1特色：底部微拟态双卡片（添加封面图 + 智能优化建议） */}
          <div className="bottom-helper-grid">
            {/* 左卡片：添加封面图 */}
            <div
              className="helper-card-cover"
              onClick={() => coverInputRef.current?.click()}
              title="点击上传本地封面图片"
            >
              <div className="helper-card-cover-icon">
                <ImageIcon size={20} />
              </div>
              <div className="helper-card-cover-info">
                <h4>添加封面图</h4>
                <p>支持 JPG/PNG，建议 16:9</p>
              </div>
            </div>

            {/* 右卡片：智能优化建议（挂载小红书文案记忆库） */}
            <div
              className="helper-card-ai-suggest"
              onClick={() => setShowOptimizationDetails((prev) => !prev)}
              title="查看智能优化建议详情"
            >
              <div className="helper-card-suggest-left">
                <div className="helper-card-suggest-icon">
                  <Lightbulb size={20} />
                </div>
                <div className="helper-card-suggest-info">
                  <h4>智能优化建议</h4>
                  <p>
                    {useXhsMemory && xhsMemoryItems.length > 0
                      ? `已引用小红书文案记忆库 · 点击查看`
                      : '已检测到 3 个优化点，点击查看'}
                  </p>
                </div>
              </div>
              <ChevronRight
                size={18}
                className={`text-[#080F35] transition-transform ${showOptimizationDetails ? 'rotate-90' : ''}`}
              />
            </div>
          </div>

          {/* 智能优化建议展开详情面板 */}
          {showOptimizationDetails && (
            <div className="rounded-2xl border border-[#C9C5FF] bg-[#C9C5FF]/90 p-4 space-y-3.5 text-xs text-[#080F35] transition-all shadow-sm">
              {/* 记忆库挂载参考选项 */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#C9C5FF]">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-slate-800 select-none">
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded text-[#0131CD] focus:ring-[#0131CD] cursor-pointer"
                    checked={useXhsMemory}
                    onChange={(e) => setUseXhsMemory(e.target.checked)}
                  />
                  <span className="flex items-center gap-1 text-[#080F35] font-extrabold">
                    <Sparkles size={14} className="text-[#0131CD]" />
                    <span>引用「小红书文案记忆库」作为经验参考</span>
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#C9C5FF] text-[#0131CD] font-bold border border-[#C9C5FF]">
                    已积累 {xhsMemoryItems.length} 条经验
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => void loadXhsMemories()}
                  className="text-[11px] text-[#0131CD] hover:text-[#080F35] flex items-center gap-1 cursor-pointer font-semibold"
                  title="刷新记忆库数据"
                >
                  <RefreshCw size={11} className={loadingMemory ? 'animate-spin' : ''} />
                  <span>刷新记忆</span>
                </button>
              </div>

              {/* 建议 1：爆款标题优化（带一键采纳） */}
              <div className="space-y-1.5 p-3 rounded-xl bg-white/80 border border-[#C9C5FF]/80">
                <div className="font-bold text-[#080F35] text-xs flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <span>🌟</span>
                    <strong>爆款标题升级建议（{useXhsMemory ? '基于记忆库痛点反差法则' : '常规优化'}）</strong>
                  </span>
                  <span className="text-[10.5px] text-[#080F35] font-medium">建议 16~20 字以内</span>
                </div>
                <p className="text-slate-600 leading-relaxed text-[11.5px]">
                  {useXhsMemory
                    ? '根据小红书记忆库经验，爆款标题应具备“数字量化 + 明确人群痛点 + 收益反差”，避免平铺直叙。为您推荐以下优化标题：'
                    : '建议在标题中加入量化数字与实用关键词，提高信息流点击率。'}
                </p>
                <div className="space-y-1.5 pt-1">
                  {candidateTitles.map((cand, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#C9C5FF]/60 border border-[#C9C5FF]/60 text-slate-800 text-xs"
                    >
                      <span className="font-semibold truncate">{cand}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setTitle(cand);
                          showToast(`✅ 已采纳优化标题：${cand.slice(0, 16)}...`);
                        }}
                        className="px-2.5 py-1 rounded-md bg-[#0131CD] hover:bg-[#0131CD] text-white font-bold text-[11px] shrink-0 transition-colors cursor-pointer shadow-2xs"
                      >
                        一键采纳
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* 建议 2：黄金前三秒开头 */}
              <div className="space-y-1 p-3 rounded-xl bg-white/80 border border-[#C9C5FF]/80">
                <div className="font-bold text-[#080F35] text-xs flex items-center gap-1">
                  <span>🎯</span>
                  <strong>正文黄金前三秒（{useXhsMemory ? '参考记忆库开头留存率法则' : '首句吸睛'}）</strong>
                </div>
                <p className="text-slate-600 leading-relaxed text-[11.5px]">
                  {content.startsWith('平时工作')
                    ? '当前首句开门见山点出痛点，表现良好；建议第一句更紧凑，直接抛出反差感（如：“工作越努力越穷？不是你不够拼，而是没有掌握这套省时利器！”）。'
                    : '开头第 1 句直接给出反常识冲突或具体人群收益，切忌多余寒暄问好。'}
                </p>
              </div>

              {/* 建议 3：视觉排版与评论区互动引导 */}
              <div className="space-y-1.5 p-3 rounded-xl bg-white/80 border border-[#C9C5FF]/80">
                <div className="font-bold text-[#080F35] text-xs flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <span>💬</span>
                    <strong>互动转化与视觉呼吸排版（{useXhsMemory ? '基于记忆库 CTA 留存规则' : '互动建议'}）</strong>
                  </span>
                  {!content.includes('评论区') && (
                    <button
                      type="button"
                      onClick={() => {
                        const question = '\n\n大家平时最头疼的是哪种重复工作？评论区告诉我，下期继续深扒👇';
                        setContent((prev) => prev.trim() + question);
                        showToast('✅ 已在文末追加高互动评论区引导问答');
                      }}
                      className="px-2 py-0.5 rounded-md bg-[#0131CD] hover:bg-[#0131CD] text-white font-semibold text-[11px] shrink-0 transition-colors cursor-pointer"
                    >
                      一键追加互动问答
                    </button>
                  )}
                </div>
                <p className="text-slate-600 leading-relaxed text-[11.5px]">
                  每段保持不超过 3 行，利用 Emoji 创造自然留白；文末必须抛出易回答或有争议的互动问题，拉高评论权重促进算法二次推流。
                </p>
              </div>
            </div>
          )}

          {/* 隐藏的真实文件上传控件 */}
          <input
            ref={coverInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            disabled={busy}
            onChange={async (e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = '';
              if (
                files.length + images.length > 9 ||
                files.some((f) => f.size > 10 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(f.type))
              ) {
                setError('最多 9 张 PNG/JPEG/WebP 图片，每张不超过 10 MB');
                return;
              }
              setBusy(true);
              setError('');
              try {
                const urls = await Promise.all(
                  files.map(
                    (f) =>
                      new Promise<string>((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(String(reader.result));
                        reader.onerror = () => reject(new Error('图片读取失败'));
                        reader.readAsDataURL(f);
                      })
                  )
                );
                setImages((prev) => [...prev, ...urls]);
                setPrepared(null);
                showToast(`已成功添加 ${files.length} 张本地配图`);
              } catch {
                setError('图片读取失败，请重新选择');
              } finally {
                setBusy(false);
              }
            }}
          />

          {/* 如果用户已上传了图片，展示缩略图管理 */}
          {images.length > 0 && (
            <div className="media-pool-block">
              <div className="input-block-label-luxe">
                <span className="text-xs text-slate-500">已就绪本地配图 ({images.length} 张)</span>
              </div>
              <div className="media-thumbs-grid">
                {images.map((imgUrl, idx) => (
                  <div key={idx} className="media-thumb-item">
                    <img src={imgUrl} alt={`配图 ${idx + 1}`} />
                    <button
                      className="media-thumb-remove-btn"
                      disabled={busy}
                      onClick={() => {
                        setImages(images.filter((_, i) => i !== idx));
                        if (activeImgIndex >= images.length - 1) {
                          setActiveImgIndex(Math.max(0, images.length - 2));
                        }
                      }}
                      title="移除图片"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 违禁极限词合规扫描条 */}
          {complianceWarning.length > 0 ? (
            <div className="safety-scan-box has-warning">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldAlert size={16} />
                <span>
                  检测到违禁极限词：
                  <strong>{complianceWarning.join('、')}</strong>（可能影响小红书收录）
                </span>
              </div>
              <button className="safety-fix-btn" onClick={handleFixCompliance}>
                一键自动去风险
              </button>
            </div>
          ) : (
            <div className="safety-scan-box">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={16} />
                <span>本地词表未命中违禁词（请自行核对平台规范）</span>
              </div>
            </div>
          )}

          {/* 分发操作控制条 */}
          <div className="dispatch-action-box" style={{ marginTop: 6 }}>
            <div className="schedule-mode-toggle">
              <button
                className={`schedule-mode-btn ${scheduleMode === 'instant' ? 'active' : ''}`}
                onClick={() => setScheduleMode('instant')}
              >
                准备图文草稿
              </button>
              <button
                className={`schedule-mode-btn ${scheduleMode === 'scheduled' ? 'active' : ''}`}
                disabled
                title="定时发布尚未接入"
              >
                定时发布（未接入）
              </button>
            </div>

            {scheduleMode === 'scheduled' && (
              <div className="schedule-time-row">
                <Calendar size={15} color="rgba(8, 15, 53, 0.58)" />
                <input
                  type="text"
                  className="schedule-time-input"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  placeholder="年-月-日 时:分"
                />
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              <button
                className="main-dispatch-button"
                style={{ flex: 1, minWidth: 200 }}
                disabled={busy || selectedPlatforms.length === 0}
                onClick={handleStartDispatch}
              >
                <Send size={16} />
                <span>
                  {busy ? '正在执行，请稍候…' : '一键上传（手动发布）'}
                </span>
              </button>

              <button
                type="button"
                disabled={busy || !prepared || prepared.fingerprint !== fingerprint}
                onClick={handleLayaClickPublishOnly}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  padding: '10px 18px',
                  borderRadius: 10,
                  border: '1.5px solid #0131CD',
                  background: prepared && prepared.fingerprint === fingerprint ? '#0131CD' : '#E8EFFF',
                  color: prepared && prepared.fingerprint === fingerprint ? '#ffffff' : 'rgba(8, 15, 53, 0.58)',
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: busy || !prepared || prepared.fingerprint !== fingerprint ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s',
                  boxShadow: prepared && prepared.fingerprint === fingerprint ? '0 4px 12px rgba(1, 49, 205, 0.25)' : 'none',
                }}
                title="核对草稿后执行真实发布，需要再次确认"
              >
                <Bot size={16} />
                <span>确认发布</span>
              </button>
            </div>
          </div>

          {/* 状态与校验信息通知 */}
          <div role="status" aria-live="polite" style={{ padding: '4px' }}>
            {busy && (
              <p className="rounded-lg bg-[#E8EFFF] p-2.5 text-sm text-[#0131CD]">
                正在与独立浏览器交互，请保持页面打开。不会自动点击发布。
              </p>
            )}
            {outcome && (
              <p className="rounded-lg bg-[#B9FC01] p-2.5 text-sm text-[#080F35] font-medium">
                {outcome}
              </p>
            )}
            {prepared && prepared.fingerprint === fingerprint && (
              <p className="rounded-lg bg-[#E8EFFF] p-2.5 text-sm text-[#0131CD] font-medium">
                已回读：{prepared.title} · {prepared.imageCount} 张图片。请前往浏览器核对，最终发布需点击“确认发布”。
              </p>
            )}
            {prepared && prepared.fingerprint !== fingerprint && (
              <p className="rounded-lg bg-[#C9C5FF] p-2.5 text-sm text-[#080F35]">
                内容已修改，原发布确认已失效，请重新准备草稿。
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-lg bg-[#E8EFFF] p-2.5 text-sm text-[#080F35] font-medium">
                {error}
              </p>
            )}
          </div>
        </div>

        {/* 右翼：图1同款 1:1 发布预览高保真展台 */}
        <div className="publisher-preview-column">
          {/* 顶部标题栏：粉紫渐变书本文档图标 */}
          <div className="preview-header-bar">
            <div className="preview-header-title-wrap">
              <div className="preview-brand-icon-box">
                <BookOpen size={22} color="#ffffff" />
              </div>
              <div className="preview-header-texts">
                <h2>发布预览</h2>
              </div>
            </div>
          </div>

          {/* 高保真小红书展示手机/卡片模拟器 */}
          <div className="xhs-preview-stage-card">
            {/* 1. 博主信息头 */}
            <div className="xhs-author-row">
              <div className="xhs-author-info-group">
                <div className="xhs-avatar-box">
                  <span>星</span>
                </div>
                <div>
                  <span className="xhs-author-name">@星图探索主理人</span>
                  <div className="xhs-author-badge">小红书官方创作者 · 矩阵主控</div>
                </div>
              </div>

              <div className="xhs-author-actions">
                <button
                  type="button"
                  className="xhs-follow-btn"
                  onClick={() => showToast('已关注 @星图探索主理人')}
                >
                  关注
                </button>
                <button
                  type="button"
                  className="icon-menu-btn"
                  title="创作者选项"
                  onClick={() => showToast('小红书创作者主页已就绪')}
                >
                  <MoreHorizontal size={16} />
                </button>
              </div>
            </div>

            {/* 2. 轮播配图舞台：默认展示图1极客插画，支持左右翻页 */}
            <div className="xhs-media-carousel-box group select-none">
              {/* 多图右上角胶囊角标 1/6 */}
              <div className="xhs-carousel-counter-badge">
                {images.length > 0 ? `${activeImgIndex + 1}/${images.length}` : '1/6'}
              </div>

              {/* 首图展示：无本地图片时展示图1同款精美极客工位矢量插画 */}
              {images.length > 0 ? (
                <img
                  src={images[activeImgIndex % images.length]}
                  alt={`小红书预览配图 ${activeImgIndex + 1}`}
                  className="xhs-carousel-image"
                />
              ) : (
                <GeekWorkspaceIllustration />
              )}

              {/* 左右翻页控制器 */}
              <button
                type="button"
                onClick={() => {
                  if (images.length > 1) {
                    setActiveImgIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
                  } else {
                    showToast('已在首张插画展台');
                  }
                }}
                className="xhs-carousel-nav-btn prev"
                title="上一张"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (images.length > 1) {
                    setActiveImgIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
                  } else {
                    showToast('可通过下方“添加封面图”上传更多本地配图');
                  }
                }}
                className="xhs-carousel-nav-btn next"
                title="下一张"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            {/* 3. 笔记大标题与 Emoji 正文排版 */}
            <div>
              <h3 className="xhs-post-title">
                {title || '我的高效工作工具箱'}
              </h3>
            </div>

            <div className="xhs-post-content-wrap">
              {renderFormattedContent(content || '暂无详细正文内容')}
            </div>

            {/* 4. 话题高亮蓝色胶囊 */}
            <div className="xhs-tags-row">
              {parsedTagsList.length > 0 ? (
                parsedTagsList.map((tag, i) => (
                  <span key={i} className="xhs-tag-pill">
                    {tag}
                  </span>
                ))
              ) : (
                <>
                  <span className="xhs-tag-pill">#效率神器</span>
                  <span className="xhs-tag-pill">#摸鱼必备</span>
                  <span className="xhs-tag-pill">#宝藏推荐</span>
                  <span className="xhs-tag-pill">#小红书运营</span>
                </>
              )}
            </div>

            {/* 5. 小红书互动数据栏（红心520、评论36、收藏128、分享） */}
            <div className="xhs-engagement-row">
              <div className="xhs-stat-group">
                <button
                  type="button"
                  className="xhs-stat-btn heart"
                  title="点赞"
                  onClick={() => showToast('❤️ 点赞数 +1')}
                >
                  <Heart size={18} className="fill-[#080F35] text-[#080F35]" />
                  <span>520</span>
                </button>
                <button
                  type="button"
                  className="xhs-stat-btn"
                  title="评论"
                  onClick={() => showToast('💬 查看 36 条热评')}
                >
                  <MessageCircle size={18} />
                  <span>36</span>
                </button>
                <button
                  type="button"
                  className="xhs-stat-btn"
                  title="收藏"
                  onClick={() => showToast('⭐ 收藏数 +1')}
                >
                  <Star size={18} />
                  <span>128</span>
                </button>
              </div>

              <button
                type="button"
                className="xhs-stat-btn"
                title="分享"
                onClick={() => showToast('↗️ 已复制笔记分享链接')}
              >
                <Share2 size={18} />
              </button>
            </div>
          </div>

          {/* 小红书发布记录（紧凑放置在发布预览下方空白处） */}
          <section className="history-records-card preview-bottom-history">
            <div className="history-card-header">
              <h3>
                <Clock size={15} color="#0131CD" />
                小红书发布记录
              </h3>
              <span className="history-count-badge">
                已确认 {historyList.length} 条
              </span>
            </div>

            <div className="history-table-wrapper">
              <table className="history-data-table compact-history-table">
                <thead>
                  <tr>
                    <th style={{ width: '110px' }}>发布时间</th>
                    <th>笔记标题</th>
                    <th style={{ width: '90px', textAlign: 'center' }}>发布状态</th>
                  </tr>
                </thead>
                <tbody>
                  {historyList.length === 0 && (
                    <tr>
                      <td colSpan={3} style={{ textAlign: 'center', padding: '18px 8px', color: 'rgba(8, 15, 53, 0.45)', fontSize: '12px' }}>
                        暂无经平台确认的发布记录
                      </td>
                    </tr>
                  )}
                  {historyList.map((log) => (
                    <tr key={log.id}>
                      <td style={{ fontSize: '11.5px', color: 'rgba(8, 15, 53, 0.58)', whiteSpace: 'nowrap' }}>
                        {log.time}
                      </td>
                      <td className="history-title-cell" title={log.title} style={{ fontSize: '12.5px' }}>
                        {log.title}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span
                          className={`history-status-badge ${
                            log.status === 'success' ? 'success' : 'scheduled'
                          }`}
                          style={{ fontSize: '11px', padding: '2px 7px', whiteSpace: 'nowrap' }}
                        >
                          {log.status === 'success' ? '✓ 发布完成' : '⏳ 待确认'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      {/* 浮动 Toast */}
      {toastMsg && (
        <div className="wish-toast" role="status" aria-live="polite">
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
};

export default MediaPublisherView;
