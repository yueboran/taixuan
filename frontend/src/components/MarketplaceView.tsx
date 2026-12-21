/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄大殿核心视图组件 (Taixuan Marketplace View)
 * 殿阁核心矩阵设计：
 * 1. 统一采用现代东方科技美学的方案 A · 异形分割卡 (TaixuanSplitCapabilityCard)；
 * 2. 汇聚太玄八大核心殿阁：玄门问道、太玄演阵、太玄手记、太玄道藏、太玄秘境、拾卷、万象归枢、万宝阁；
 * 3. 每个殿阁卡片配备专属生成的东方科技场景背景图与官方 3D 悬浮徽标；
 * 4. 彻底去除下方多余普通卡片与筛选搜索栏，呈现纯粹大气、底蕴深厚的大殿体验。
 */

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  Lightbulb,
  MessageSquare,
  Globe,
} from 'lucide-react';
import { FrostedFolderLookbook, type FolderSheet } from './ui/frosted-folder-lookbook';
import { WishPoolTab } from './marketplace/WishPoolTab';
import { FeedbackTab } from './marketplace/FeedbackTab';
import { SiteQuickNavTab } from './marketplace/SiteQuickNavTab';

// 导入 8 大核心殿阁专属场景背景图
import xuanmenSceneImage from '../assets/capability-scene-xuanmen.png';
import yanzhenSceneImage from '../assets/capability-scene-yanzhen.png';
import shoujiSceneImage from '../assets/capability-scene-shouji.png';
import daocangSceneImage from '../assets/capability-scene-daozang.png';
import mijingSceneImage from '../assets/capability-scene-mijing.png';
import shijuanSceneImage from '../assets/capability-scene-shijuan.png';
import wanxiangSceneImage from '../assets/capability-scene-wanxiang.png';
import wanbaoSceneImage from '../assets/capability-scene-wanbao.png';

// 导入 8 大核心殿阁专属 3D 徽标
import { TaixuanDadianLogo } from './brand/TaixuanDadianLogo';
import { XuanmenWendaoLogo } from './brand/XuanmenWendaoLogo';
import { TaixuanYanzhenLogo } from './brand/TaixuanYanzhenLogo';
import { CangzhiLogo } from './brand/CangzhiLogo';
import { TaixuanDaocangLogo } from './brand/TaixuanDaocangLogo';
import { TaixuanMijingLogo } from './brand/TaixuanMijingLogo';
import { ShijuanLogo } from './apps/pageStudio/ShijuanLogo';
import { BailieluobuLogo } from './apps/socialMedia/BailieluobuLogo';
import { WanbaogeLogo } from './brand/WanbaogeLogo';

interface MarketplaceViewProps {
  onOpenKnowledgeDetail?: (keyword: string) => void;
  onNavigateToView?: (viewName: string) => void;
  onSaveToKnowledge?: (content: string, category: string, title: string) => void;
}

export interface PalaceCapabilityItem {
  id: string;
  title: string;
  description: string;
  category: string;
  callCount: string;
  developer: string;
  tags: string[];
  coverImage: string;
  logoNode: React.ReactNode;
  invokeButtonText: string;
  targetView: string;
}

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  onOpenKnowledgeDetail,
  onNavigateToView,
  onSaveToKnowledge,
}) => {
  // 顶层主标签：apps(太玄大殿矩阵), site-nav(网站快速导航), wishes(创意许愿池), feedback(用户反馈与支持台)
  const [activeTab, setActiveTab] = useState<'apps' | 'site-nav' | 'wishes' | 'feedback'>('apps');
  const [activeFolderItem, setActiveFolderItem] = useState<PalaceCapabilityItem | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalFolderOpen, setModalFolderOpen] = useState(false);
  const modalTimerRef = useRef<number[]>([]);
  const [headerPortal, setHeaderPortal] = useState<HTMLElement | null>(null);

  const clearModalTimers = useCallback(() => {
    modalTimerRef.current.forEach((id) => window.clearTimeout(id));
    modalTimerRef.current = [];
  }, []);

  const openCenterFolder = useCallback(
    (item: PalaceCapabilityItem) => {
      clearModalTimers();
      setActiveFolderItem(item);
      setModalVisible(false);
      setModalFolderOpen(false);
      window.requestAnimationFrame(() => {
        setModalVisible(true);
      });
      const openTimer = window.setTimeout(() => {
        setModalFolderOpen(true);
      }, 110);
      modalTimerRef.current.push(openTimer);
    },
    [clearModalTimers]
  );

  const closeCenterFolder = useCallback(() => {
    clearModalTimers();
    setModalFolderOpen(false);
    setModalVisible(false);
    const unmountTimer = window.setTimeout(() => {
      setActiveFolderItem(null);
    }, 260);
    modalTimerRef.current.push(unmountTimer);
  }, [clearModalTimers]);

  useEffect(() => clearModalTimers, [clearModalTimers]);

  useEffect(() => {
    if (!activeFolderItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCenterFolder();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeFolderItem, closeCenterFolder]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 定位顶部蓝色标题栏的太玄大殿 Portal 容器
  useEffect(() => {
    const resolvePortal = () => setHeaderPortal(document.getElementById('marketplace-header-portal'));
    resolvePortal();
    const rafId = window.requestAnimationFrame(resolvePortal);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 2500);
  }, []);

  // 太玄八大核心殿阁卡片定义 (统一采用方案 A 异形分割卡规范)
  const palaceCapabilities: PalaceCapabilityItem[] = useMemo(
    () => [
      {
        id: 'palace-xuanmen',
        title: '玄门问道 · 智能问答',
        description: '让太玄帮你处理一些事务吧。全能大模型多智能体实时协同，支持知识检索、联网推演与工作流自动化编排。',
        category: '问道智能体',
        callCount: '12,840',
        developer: '太玄智策',
        tags: ['智能问答', '知识检索', '全域协同'],
        coverImage: xuanmenSceneImage,
        logoNode: <XuanmenWendaoLogo size={34} className="text-[#0131CD]" />,
        invokeButtonText: '立即问道',
        targetView: 'agent-chat',
      },
      {
        id: 'palace-yanzhen',
        title: '太玄演阵 · 多智能体推演',
        description: '现代东方科技阵图与沙盘推演系统。支持多智能体对抗对弈、流程模拟、自动化逻辑推演与可视化阵图编排。',
        category: '推演沙盘',
        callCount: '8,920',
        developer: '太玄演阵司',
        tags: ['沙盘推演', '策略对弈', '阵图编排'],
        coverImage: yanzhenSceneImage,
        logoNode: <TaixuanYanzhenLogo size={34} className="text-[#0131CD]" />,
        invokeButtonText: '立即推演',
        targetView: 'free-canvas',
      },
      {
        id: 'palace-shouji',
        title: '太玄手记 · 纯单一大文档流',
        description: '纯单一大文档流架构，内部块化深度沉淀。支持表格图片即时拖放与图谱溯源，让工程复盘与构想灵感永不遗失。',
        category: '知识复盘',
        callCount: '16,450',
        developer: '华夏元启',
        tags: ['大文档流', '工程复盘', '实时持久化'],
        coverImage: shoujiSceneImage,
        logoNode: <CangzhiLogo size={34} className="text-[#0131CD]" />,
        invokeButtonText: '打开手记',
        targetView: 'personal-knowledge',
      },
      {
        id: 'palace-daozang',
        title: '太玄道藏 · 全域典籍图谱',
        description: '汇聚东方智慧古籍与现代大模型前沿提示词、Skills与能力库，构建立体神经网络化知识图谱与典籍索引。',
        category: '典籍道藏',
        callCount: '9,310',
        developer: '太玄文津阁',
        tags: ['海量典籍', '提示词库', '知识图谱'],
        coverImage: daocangSceneImage,
        logoNode: <TaixuanDaocangLogo size={34} className="text-[#0131CD]" />,
        invokeButtonText: '查阅道藏',
        targetView: 'prompt-skills',
      },
      {
        id: 'palace-mijing',
        title: '太玄秘境 · 商业MVP工坊',
        description: '轻量化商业想法与 MVP 探索工作台。随时记录、AI 分析、尝试、验证，直击商业三问，以极低成本减少关键失误。',
        category: '创新孵化',
        callCount: '6,830',
        developer: '华夏元启 · 商业实验室',
        tags: ['商业三问', 'MVP验证', '敏捷探索'],
        coverImage: mijingSceneImage,
        logoNode: <TaixuanMijingLogo size={34} className="text-[#0131CD]" />,
        invokeButtonText: '探访秘境',
        targetView: 'business-mvp',
      },
      {
        id: 'palace-shijuan',
        title: '拾卷 · 电子书与书页工坊',
        description: '本地电子书沉浸排版与阅读工坊。从 QQ 阅读、笔趣阁保存图文，并通过微信读书官方复制拼接正文，按队列制作带目录的高质感电子书。',
        category: '书卷阅读',
        callCount: '11,200',
        developer: '华夏元启 · 应用工坊',
        tags: ['电子书排版', '网文归档', '优雅阅读'],
        coverImage: shijuanSceneImage,
        logoNode: <ShijuanLogo size={34} className="text-[#0131CD]" />,
        invokeButtonText: '开始翻阅',
        targetView: 'page-studio',
      },
      {
        id: 'palace-wanxiang',
        title: '万象归枢 · 圆桌骑士与雷达',
        description: '圆桌骑士 8 大主流大模型受控浏览器代理矩阵，配合 GitHub 涨星雷达、小红书、X 与多平台社媒情报一处汇聚。',
        category: '全网归枢',
        callCount: '23,600',
        developer: '星图矩阵工作台',
        tags: ['圆桌骑士', '社媒矩阵', '全网雷达'],
        coverImage: wanxiangSceneImage,
        logoNode: <BailieluobuLogo size={34} className="text-[#0131CD]" />,
        invokeButtonText: '执掌万象',
        targetView: 'social-media',
      },
      {
        id: 'palace-wanbao',
        title: '万宝阁 · 资产与法宝商厦',
        description: '汇聚智能体装备、数据算力道具、精选提示词模板与数字资产。支持一键兑换、装备集成与能力资产流通。',
        category: '万宝灵阁',
        callCount: '7,450',
        developer: '太玄司宝局',
        tags: ['智能体资产', '数字藏宝', '算力商城'],
        coverImage: wanbaoSceneImage,
        logoNode: <WanbaogeLogo size={34} className="text-[#0131CD]" />,
        invokeButtonText: '进入宝阁',
        targetView: 'material-library',
      },
    ],
    []
  );

  // 统一的卡片点击与进入路由联动处理
  const handleCardNavigate = (item: PalaceCapabilityItem) => {
    if (onNavigateToView && item.targetView) {
      onNavigateToView(item.targetView);
    } else {
      showToast(`正在进入「${item.title}」...`);
    }
  };

  // 为每个殿阁生成磨砂文件夹内部展开的 4 张核心能力卡片
  const buildPalaceSheets = useCallback(
    (item: PalaceCapabilityItem): FolderSheet[] => [
      {
        image: item.coverImage,
        alt: `${item.title} 主视觉`,
        code: '核心',
        title: item.tags[0] || item.category,
        detail: item.developer,
      },
      {
        image: item.coverImage,
        alt: `${item.title} 能力特性`,
        code: '特性',
        title: item.tags[1] || '协同推演',
        detail: `${item.callCount} 次调用`,
      },
      {
        image: item.coverImage,
        alt: `${item.title} 生态联动`,
        code: '联动',
        title: item.tags[2] || '全域互联',
        detail: item.category,
      },
      {
        image: item.coverImage,
        alt: `立即前往 ${item.title}`,
        code: '入口',
        title: item.invokeButtonText,
        detail: '点击卡片进入',
      },
    ],
    []
  );

  // 顶部蓝色标题栏融合视图：嵌入式一级 Tab 导航 + 右侧动态操作
  const portalHeaderBar = (
    <>
      <nav className="flex items-center gap-1.5 h-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="大殿模式切换">
        {(
          [
            {
              key: 'apps',
              label: '太玄大殿',
              icon: null,
            },
            {
              key: 'site-nav',
              label: '网站快速导航',
              icon: Globe,
            },
            {
              key: 'wishes',
              label: '创意许愿池',
              icon: Lightbulb,
            },
            {
              key: 'feedback',
              label: '用户反馈与支持台',
              icon: MessageSquare,
            },
          ] as const
        ).map((item) => {
          const active = activeTab === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(item.key)}
              className={`relative h-[38px] px-3.5 rounded-lg text-[13.5px] transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
                active
                  ? 'bg-white/18 text-white font-bold shadow-2xs'
                  : 'text-white/75 hover:text-white hover:bg-white/10 font-medium'
              }`}
            >
              {Icon ? (
                <Icon size={15} className={active ? 'text-[#B9FC01]' : ''} />
              ) : (
                <TaixuanDadianLogo size={17} />
              )}
              <span>{item.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-2.5 right-2.5 -bottom-[11px] h-[2.5px] rounded-full bg-gradient-to-r from-[#38BDF8] to-[#B9FC01]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* 右侧动态信息与快捷操作区（随当前 Tab 动态切换） */}
      <div className="flex items-center gap-2 shrink-0">
        {activeTab === 'apps' && (
          <>
            <div className="hidden 2xl:flex items-center gap-2 text-xs text-white/80 mr-1">
              <span>
                <strong className="text-[#B9FC01] font-bold">100%</strong> 开放式敏捷孵化
              </span>
              <span className="text-white/30">·</span>
              <span>
                <strong className="text-[#B9FC01] font-bold">50票</strong> 即进入极速开发排期
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('wishes')}
              className="h-[34px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Lightbulb size={14} className="text-[#B9FC01]" />
              <span>投递脑洞</span>
            </button>
          </>
        )}
        {activeTab === 'site-nav' && (
          <button
            type="button"
            onClick={() => setActiveTab('feedback')}
            className="h-[34px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquare size={14} className="text-[#B9FC01]" />
            <span>提交站点建议</span>
          </button>
        )}
        {activeTab === 'wishes' && (
          <button
            type="button"
            onClick={() => setActiveTab('apps')}
            className="h-[34px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles size={14} className="text-[#B9FC01]" />
            <span>返回殿阁矩阵</span>
          </button>
        )}
        {activeTab === 'feedback' && (
          <button
            type="button"
            onClick={() => setActiveTab('wishes')}
            className="h-[34px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Lightbulb size={14} className="text-[#B9FC01]" />
            <span>前往许愿池</span>
          </button>
        )}
      </div>
    </>
  );

  return (
    <div className="relative min-h-[calc(100vh-64px)] w-full bg-[#E8EFFF] p-4 sm:p-5 overflow-hidden font-sans">
      {/* 将一级 Tab 导航与动态操作直接融入顶部蓝色标题栏 */}
      {headerPortal && createPortal(portalHeaderBar, headerPortal)}

      {/* 六色呼吸光晕：冰川浅蓝(#E8EFFF) + 淡薰衣草紫(#C9C5FF) + 亮宝蓝(#0131CD) */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-96 h-96 rounded-full bg-[#E8EFFF] blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute top-20 -right-40 w-96 h-96 rounded-full bg-[#C9C5FF]/25 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute bottom-10 right-10 w-80 h-80 rounded-full bg-[#0131CD]/[0.05] blur-3xl" aria-hidden="true" />

      {/* 极简网格微点阵 */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage: 'radial-gradient(rgba(8, 15, 53, 0.45) 1.1px, transparent 1.1px)',
          backgroundSize: '24px 24px',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto w-full max-w-[1680px] space-y-4">
        {/* 无 Portal 容器时的回退一级 Tab 导航栏 */}
        {!headerPortal && (
          <div className="taixuan-primary-tab-bar shrink-0">
            <div className="taixuan-primary-tab-navigation">
              <div className="taixuan-primary-tabs" role="tablist" aria-label="大殿模式切换">
                {/* 1. 太玄大殿 */}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'apps'}
                  onClick={() => setActiveTab('apps')}
                  className={`taixuan-primary-tab-item ${activeTab === 'apps' ? 'is-active' : ''}`}
                >
                  <TaixuanDadianLogo size={20} />
                  <span className="tab-name">太玄大殿</span>
                  <span className="taixuan-primary-tab-badge">{palaceCapabilities.length} 核心殿阁就绪</span>
                </button>

                {/* 2. 网站快速导航 */}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'site-nav'}
                  onClick={() => setActiveTab('site-nav')}
                  className={`taixuan-primary-tab-item ${activeTab === 'site-nav' ? 'is-active' : ''}`}
                >
                  <Globe size={16} className={activeTab === 'site-nav' ? 'text-[#B9FC01]' : 'text-[#080F35]/60'} />
                  <span className="tab-name">网站快速导航</span>
                  <span className="taixuan-primary-tab-badge">持久化多账号</span>
                </button>

                {/* 3. 创意许愿池 */}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'wishes'}
                  onClick={() => setActiveTab('wishes')}
                  className={`taixuan-primary-tab-item ${activeTab === 'wishes' ? 'is-active' : ''}`}
                >
                  <Lightbulb size={16} className={activeTab === 'wishes' ? 'text-[#B9FC01]' : 'text-[#080F35]/60'} />
                  <span className="tab-name">创意许愿池</span>
                  <span className="taixuan-primary-tab-badge">🔥 投票加速中</span>
                </button>

                {/* 4. 用户反馈与支持台 */}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'feedback'}
                  onClick={() => setActiveTab('feedback')}
                  className={`taixuan-primary-tab-item ${activeTab === 'feedback' ? 'is-active' : ''}`}
                >
                  <MessageSquare size={16} className={activeTab === 'feedback' ? 'text-[#B9FC01]' : 'text-[#080F35]/60'} />
                  <span className="tab-name">用户反馈与支持台</span>
                  <span className="taixuan-primary-tab-badge">🎁 留资送算力</span>
                </button>
              </div>
            </div>

            {/* 右侧指标描述条 */}
            <div className="taixuan-primary-tab-description flex items-center gap-2 text-xs text-slate-500">
              <span>
                <strong className="text-[#0131CD] font-bold">100%</strong> 开放式敏捷孵化
              </span>
              <span className="text-slate-300">·</span>
              <span>
                <strong className="text-[#0131CD] font-bold">50票</strong> 即进入极速开发排期
              </span>
            </div>
          </div>
        )}

        {/* 视图 1：太玄大殿核心矩阵 */}
        {activeTab === 'apps' && (
          <div className="animate-in fade-in duration-200">
            <section>
              {/* 八大殿阁交互式磨砂文件夹网格（固定 4 列，点击居中逐渐放大打开） */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4 py-2">
                {palaceCapabilities.map((item) => {
                  const [shortTitle, subTitle] = item.title.split(' · ');
                  const isActive = activeFolderItem?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`relative transition-opacity duration-200 ${isActive ? 'opacity-25' : 'opacity-100'}`}
                    >
                      <FrostedFolderLookbook
                        title={shortTitle}
                        subtitle={subTitle || item.category}
                        line={`${item.developer} · ${item.callCount} 次调用`}
                        footer="点击放大展开"
                        wordmark=""
                        sheets={buildPalaceSheets(item)}
                        openLabel={`打开 ${shortTitle}`}
                        closeLabel={`收起 ${shortTitle}`}
                        tint="#0131CD"
                        paper="#FFFFFF"
                        background="transparent"
                        theme="light"
                        open={false}
                        onFolderClick={() => openCenterFolder(item)}
                        height="340px"
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* 视图 2：网站快速导航与多账号登录态切换 */}
        {activeTab === 'site-nav' && (
          <SiteQuickNavTab onToast={showToast} />
        )}

        {/* 视图 3：创意许愿池 */}
        {activeTab === 'wishes' && (
          <div className="animate-in fade-in duration-200">
            <WishPoolTab
              onOpenApp={(targetId) => {
                const matched = palaceCapabilities.find((p) => p.targetView === targetId || p.id === targetId);
                if (matched && onNavigateToView) {
                  onNavigateToView(matched.targetView);
                } else if (onNavigateToView) {
                  onNavigateToView(targetId);
                }
              }}
              onSwitchToFeedback={() => setActiveTab('feedback')}
            />
          </div>
        )}

        {/* 视图 3：用户反馈与支持台 */}
        {activeTab === 'feedback' && (
          <div className="animate-in fade-in duration-200">
            <FeedbackTab
              onSwitchToWishPool={() => setActiveTab('wishes')}
            />
          </div>
        )}
      </div>

      {/* 居中逐渐放大展开的磨砂文件夹舞台（点击外部空白处或按 Esc 自动收回关闭） */}
      {activeFolderItem && (() => {
        const [shortTitle, subTitle] = activeFolderItem.title.split(' · ');
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${shortTitle} 殿阁档案`}
            className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 transition-all duration-260 ease-out ${
              modalVisible
                ? 'bg-[#080F35]/35 backdrop-blur-xs opacity-100'
                : 'bg-[#080F35]/0 backdrop-blur-none opacity-0'
            }`}
            onClick={(e) => {
              if (e.target === e.currentTarget) closeCenterFolder();
            }}
          >
            <div
              className={`w-full max-w-[1060px] transition-all duration-300 ease-out ${
                modalVisible ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
              }`}
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target === e.currentTarget || target.classList.contains('ffl-root') || target.classList.contains('ffl-rig')) {
                  closeCenterFolder();
                }
              }}
            >
              <FrostedFolderLookbook
                title={shortTitle}
                subtitle={subTitle || activeFolderItem.category}
                line={`${activeFolderItem.developer} · ${activeFolderItem.callCount} 次调用`}
                footer="点击外部空白处收回"
                wordmark=""
                sheets={buildPalaceSheets(activeFolderItem)}
                openLabel={`展开 ${shortTitle}`}
                closeLabel={`收起 ${shortTitle}`}
                tint="#0131CD"
                paper="#FFFFFF"
                background="transparent"
                theme="dark"
                open={modalFolderOpen}
                onOpenChange={(nextOpen) => {
                  if (!nextOpen) closeCenterFolder();
                }}
                height="520px"
                onSheetClick={() => {
                  closeCenterFolder();
                  handleCardNavigate(activeFolderItem);
                }}
              />
            </div>
          </div>
        );
      })()}

      {/* 提示气泡 */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900/90 backdrop-blur-md text-white text-xs px-4 py-2 rounded-full shadow-lg border border-slate-700 animate-in fade-in duration-200">
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default MarketplaceView;

