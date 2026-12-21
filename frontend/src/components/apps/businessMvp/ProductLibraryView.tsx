/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 产品库 (Product Studio & Multi-modal Storytelling)
 * 1:1 复刻 Forma Studio 现代工业与艺术级原型展厅设计理念
 * 左侧产品合集侧栏 + 右侧全景叙事实录、Hero 巨幕与多模态资产展柜
 */

import React, { useState, useMemo } from 'react';
import {
  Package,
  Plus,
  GitCommit,
  ExternalLink,
  Layers,
  History,
  Tag,
  Edit2,
  Trash2,
  X,
  Code,
  FileText,
  Clock,
  Sparkles,
  Link2,
  PenTool,
  Image as ImageIcon,
  Video,
  Table as TableIcon,
  Eye,
  CheckCircle2,
  ChevronRight,
  Play,
  Film,
  FileSpreadsheet,
  ArrowUpRight,
  ArrowRight,
  Sliders,
  Copy,
  Search,
  Check,
  Maximize2,
  Compass,
  Bookmark,
} from 'lucide-react';
import { useCanvasModal } from '../../canvas';
import {
  BusinessProject,
  ProductPrototype,
  ProductFormType,
  ProductVersion,
  FactLevel,
  ProductResourceItem,
  ProductResourceType,
} from './businessMvpTypes';
import { FACT_LEVEL_MAP } from './businessMvpData';
import { ProductResourceViewerModal } from './ProductResourceViewerModal';

interface ProductLibraryViewProps {
  projects: BusinessProject[];
  products: ProductPrototype[];
  selectedProjectId?: string;
  onSaveProduct: (product: ProductPrototype) => void;
  onDeleteProduct: (id: string) => void;
}

const PRODUCT_TYPE_BADGES: Record<
  ProductFormType,
  { label: string; text: string; bg: string; border: string }
> = {
  physical: { label: '实体硬件 · 交互设计', text: 'text-[#080F35]', bg: 'bg-[#C9C5FF]', border: 'border-[#C9C5FF]' },
  software: { label: '数字产品 · SaaS工具', text: 'text-[#0131CD]', bg: 'bg-[#E8EFFF]', border: 'border-[#C9C5FF]' },
  service: { label: '交付方案 · 咨询体系', text: 'text-[#080F35]', bg: 'bg-[#B9FC01]', border: 'border-[#080F35]/25' },
  course: { label: '数字资产 · 专栏教程', text: 'text-[#0131CD]', bg: 'bg-[#C9C5FF]', border: 'border-[#C9C5FF]' },
  package: { label: '商业套餐 · 软硬一体', text: 'text-slate-800', bg: 'bg-slate-100', border: 'border-slate-300' },
};

export const ProductLibraryView: React.FC<ProductLibraryViewProps> = ({
  projects,
  products,
  selectedProjectId,
  onSaveProduct,
  onDeleteProduct,
}) => {
  // 当前选中的聚焦展示产品 ID (默认首个)
  const [activeProductId, setActiveProductId] = useState<string>(() => {
    return products[0]?.id || '';
  });

  // 资源展柜内的分类过滤 Tab
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<ProductResourceType | 'all'>('all');

  // 资源展柜内关键词过滤
  const [assetSearchQuery, setAssetSearchQuery] = useState('');

  // 复制提示
  const [copiedLink, setCopiedLink] = useState(false);

  // 多模态分类资源全屏预览查看中枢
  const [viewerModalState, setViewerModalState] = useState<{
    isOpen: boolean;
    product: ProductPrototype | null;
    initialResourceId?: string;
    initialType?: ProductResourceType | 'all';
  }>({
    isOpen: false,
    product: null,
  });

  // 新建/编辑产品模态窗
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Partial<ProductPrototype> | null>(null);

  // 记录新版本弹窗
  const [isVersionModalOpen, setIsVersionModalOpen] = useState(false);
  const [newVersionData, setNewVersionData] = useState<ProductVersion>({
    version: 'V0.9',
    date: new Date().toISOString().slice(0, 10),
    changes: '',
    reason: '',
    feedback: '',
  });

  // 项目内可复用画布工具 Hook (用于绘制原型架构与草图)
  const { openCanvas, CanvasModalComponent } = useCanvasModal({
    title: '产品原型与业务流程推演白板',
    storageKey: 'hk_product_prototypes_scratch_canvas',
  });

  // 当前聚焦的产品对象
  const activeProduct = useMemo(() => {
    return (
      products.find((p) => p.id === activeProductId) ||
      products[0] ||
      null
    );
  }, [products, activeProductId]);

  // 当前产品下的所有分类资源
  const activeResources = useMemo(() => {
    return activeProduct?.resources || [];
  }, [activeProduct]);

  // 根据分类与关键词筛选后的资产列表
  const displayedAssets = useMemo(() => {
    return activeResources.filter((res) => {
      if (activeCategoryFilter !== 'all' && res.type !== activeCategoryFilter) return false;
      if (assetSearchQuery.trim()) {
        const q = assetSearchQuery.toLowerCase();
        const matchTitle = res.title.toLowerCase().includes(q);
        const matchDesc = res.description?.toLowerCase().includes(q);
        const matchTag = res.formatTag?.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchTag) return false;
      }
      return true;
    });
  }, [activeResources, activeCategoryFilter, assetSearchQuery]);

  // 打开多模态大弹窗预览
  const handleOpenViewer = (initialType: ProductResourceType | 'all' = 'all', resId?: string) => {
    if (!activeProduct) return;
    setViewerModalState({
      isOpen: true,
      product: activeProduct,
      initialType,
      initialResourceId: resId,
    });
  };

  // 在预览中枢中更新资源列表
  const handleUpdateProductResourcesFromViewer = (updatedResources: ProductResourceItem[]) => {
    if (!activeProduct) return;
    const updatedProd: ProductPrototype = {
      ...activeProduct,
      resources: updatedResources,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    onSaveProduct(updatedProd);
  };

  // 复制产品简介
  const handleCopyOneLiner = () => {
    if (!activeProduct) return;
    const text = activeProduct.name + ' - ' + (activeProduct.subtitle || activeProduct.description);
    void navigator.clipboard.writeText(text);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // 打开创建新产品
  const handleOpenCreate = () => {
    setEditingProduct({
      id: 'prod-' + Date.now(),
      name: '',
      subtitle: '',
      type: 'physical',
      statusText: '验证中',
      description: '',
      coverImage: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1200&q=80',
      demoUrl: '',
      repoOrDocUrl: '',
      features: ['极致简约几何美学', '模块化极速装配结构', '低门槛高毛利商业闭环'],
      resources: [],
      versions: [
        {
          version: 'V0.1',
          date: new Date().toISOString().slice(0, 10),
          changes: '首期原型定义与核心物料打样',
          reason: '极低成本验证核心外观可行性与客户试用意愿',
          feedback: '待收集首批目标客群真实反馈',
        },
      ],
      factLevel: 'speculation',
      updatedAt: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString().slice(0, 10),
    });
    setIsModalOpen(true);
  };

  // 保存新建/编辑产品
  const handleSubmitSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.name?.trim()) return;

    const finalProduct: ProductPrototype = {
      id: editingProduct.id || 'prod-' + Date.now(),
      projectId: editingProduct.projectId || undefined,
      name: editingProduct.name.trim(),
      subtitle: editingProduct.subtitle?.trim() || undefined,
      type: (editingProduct.type as ProductFormType) || 'physical',
      description: editingProduct.description?.trim() || '',
      statusText: editingProduct.statusText || '验证中',
      coverImage: editingProduct.coverImage?.trim() || undefined,
      demoUrl: editingProduct.demoUrl?.trim() || '',
      repoOrDocUrl: editingProduct.repoOrDocUrl?.trim() || '',
      features: editingProduct.features || [],
      pillars: editingProduct.pillars || activeProduct?.pillars || [
        { number: '01', title: '核心美学语言', desc: '虚拟动态流光，营造自然宁静的空间包裹感。' },
        { number: '02', title: '极简结构组合', desc: '无外露螺丝结构，兼顾视觉纯粹与便携性。' },
        { number: '03', title: '直觉化交互体验', desc: '触感阻尼与智能感应，让操作自然融入空间呼吸。' },
      ],
      resources: editingProduct.resources || [],
      versions: editingProduct.versions || [],
      factLevel: (editingProduct.factLevel as FactLevel) || 'fact',
      updatedAt: new Date().toISOString().slice(0, 10),
      createdAt: editingProduct.createdAt || new Date().toISOString().slice(0, 10),
    };

    onSaveProduct(finalProduct);
    setActiveProductId(finalProduct.id);
    setIsModalOpen(false);
    setEditingProduct(null);
  };

  // 添加版本迭代
  const handleOpenAddVersion = () => {
    if (!activeProduct) return;
    const lastVer = activeProduct.versions[activeProduct.versions.length - 1];
    let nextVerTag = 'V0.9';
    if (lastVer) {
      if (lastVer.version.includes('0.8')) nextVerTag = 'V0.9';
      else if (lastVer.version.includes('0.9')) nextVerTag = 'V1.0';
      else nextVerTag = 'V' + (parseFloat(lastVer.version.replace('V', '')) + 0.1).toFixed(1);
    }

    setNewVersionData({
      version: nextVerTag,
      date: new Date().toISOString().slice(0, 10),
      changes: '',
      reason: '',
      feedback: '',
    });
    setIsVersionModalOpen(true);
  };

  const handleSubmitAddVersion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct || !newVersionData.version) return;

    const updatedVersions = [...activeProduct.versions, { ...newVersionData }];
    const updatedProduct: ProductPrototype = {
      ...activeProduct,
      versions: updatedVersions,
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    onSaveProduct(updatedProduct);
    setIsVersionModalOpen(false);
  };

  if (!activeProduct) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center space-y-4">
        <Package size={48} className="mx-auto text-slate-300" />
        <h3 className="text-base font-bold text-slate-800">暂无产品原型</h3>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
        >
          创建第一个产品原型
        </button>
      </div>
    );
  }

  // 计算版本号数字
  const latestVersionStr = activeProduct.versions[activeProduct.versions.length - 1]?.version || 'V0.8';
  const cleanVersionNum = latestVersionStr.replace(/^V/i, '');

  return (
    <div className="space-y-8 select-none">
      {/* 核心双栏策展布局：左侧产品合集侧栏 + 右侧全景叙事展厅 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* 左侧：产品合集切换侧栏 (xl:col-span-3) */}
        <aside className="xl:col-span-3 space-y-5 sticky top-4">
          {/* 小标题与总数 */}
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">
              COLLECTION / 产品清单
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {products.length} 个资产
            </span>
          </div>

          {/* 产品合集微卡片列表 */}
          <div className="space-y-2">
            {products.map((p) => {
              const isSelected = p.id === activeProduct.id;
              const typeCfg = PRODUCT_TYPE_BADGES[p.type] || PRODUCT_TYPE_BADGES.physical;
              const initialLetter = p.name.charAt(0).toUpperCase();

              return (
                <div
                  key={p.id}
                  onClick={() => setActiveProductId(p.id)}
                  className={`relative p-3 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center gap-3 ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-slate-900/10'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:shadow-2xs'
                  }`}
                >
                  {/* 首字母方块徽标 */}
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm select-none shrink-0 border ${
                      isSelected
                        ? 'bg-white/10 text-white border-white/20'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {initialLetter}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4
                      className={`text-xs font-bold truncate leading-tight ${
                        isSelected ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {p.name}
                    </h4>
                    <p
                      className={`text-[11px] truncate mt-0.5 ${
                        isSelected ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {typeCfg.label}
                    </p>
                  </div>

                  {isSelected && (
                    <div className="w-1.5 h-1.5 rounded-full bg-[#B9FC01] shrink-0" />
                  )}
                </div>
              );
            })}
          </div>

          {/* 新增产品按钮 */}
          <button
            type="button"
            onClick={handleOpenCreate}
            className="w-full py-2.5 px-3 rounded-2xl border border-dashed border-slate-300 hover:border-slate-400 bg-white/70 hover:bg-white text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs"
          >
            <Plus size={14} />
            <span>添加新产品原型</span>
          </button>

          {/* 底部大师品味金句签名档 (图1同款) */}
          <div className="pt-6 border-t border-slate-200/80 text-[11px] text-slate-400 leading-relaxed px-1 space-y-1">
            <p className="font-serif italic text-slate-500">“Great work deserves to be seen.”</p>
            <p className="text-[10px] text-slate-400">探索优质原型 · 品味产品细节</p>
          </div>
        </aside>

        {/* 右侧：聚焦产品原型的全景叙事实录展厅 (xl:col-span-9) */}
        <main className="xl:col-span-9 space-y-8">
          {/* 1. 顶部面包屑与轻量操作控制栏 */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-150 text-xs">
            <div className="flex items-center gap-2 text-slate-400">
              <span>MVP STUDIO</span>
              <span>/</span>
              <span>产品展厅</span>
              <span>/</span>
              <span className="font-semibold text-slate-900 uppercase">
                {activeProduct.name.split('·')[0].trim()}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyOneLiner}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer shadow-2xs transition-colors"
              >
                {copiedLink ? <Check size={12} className="text-[#080F35]" /> : <Copy size={12} />}
                <span>{copiedLink ? '已复制' : '复制简介'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  openCanvas({
                    title: `${activeProduct.name} - 流程推演与架构草图`,
                    storageKey: `hk_canvas_${activeProduct.id}`,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer shadow-xs transition-colors"
                title="一键唤起该原型的可复用推演架构白板"
              >
                <PenTool size={13} className="text-[#0131CD]" />
                <span>白板模式</span>
              </button>
            </div>
          </div>

          {/* 2. 标题区与三维核心指标牌 */}
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="text-[11px] font-bold font-mono tracking-widest text-slate-400 uppercase">
                PORTFOLIO / PRODUCT 001
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 font-serif">
                {activeProduct.name}
              </h1>
              <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed max-w-xl">
                {activeProduct.subtitle ||
                  activeProduct.description ||
                  '以产品为中心的多模态叙事实录，用具象化沉淀为商业验证提速。讲好每一个产品的故事。'}
              </p>
            </div>

            {/* 右上角高格调三维指标牌 (图1同款 0.8 | 10 | 验证中) */}
            <div className="flex items-center gap-6 sm:gap-8 pt-2">
              <div className="text-right">
                <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                  {cleanVersionNum}
                </div>
                <div className="text-[10px] text-slate-400 font-medium">当前版本</div>
              </div>

              <div className="w-px h-8 bg-slate-200" />

              <div className="text-right">
                <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                  {activeResources.length}
                </div>
                <div className="text-[10px] text-slate-400 font-medium">聚合资源</div>
              </div>

              <div className="w-px h-8 bg-slate-200" />

              <div className="text-right">
                <div className="text-lg font-black text-[#080F35] tracking-tight">
                  {activeProduct.statusText || '验证中'}
                </div>
                <div className="text-[10px] text-[#080F35] font-semibold flex items-center justify-end gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B9FC01] animate-pulse" />
                  <span>产品状态</span>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Hero 巨幕画卷 (Master Showcase Billboard，图1同款暗色高质感展台) */}
          <div className="relative rounded-3xl bg-[#080F35] text-white p-8 sm:p-12 overflow-hidden shadow-2xl border border-white/5">
            {/* 背景氛围晕染光斑 */}
            <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#C9C5FF]/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-80 h-80 bg-[#0131CD]/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
              {/* 左侧文字与标语 */}
              <div className="space-y-4 max-w-md">
                <div className="text-[10px] font-mono tracking-widest text-slate-400 uppercase">
                  — A STUDY OF PRODUCT / 2026
                </div>
                <h2 className="text-3xl sm:text-5xl font-black tracking-tight font-serif">
                  {activeProduct.name.split('·')[0].trim()}.
                </h2>
                <p className="text-lg sm:text-xl font-bold text-slate-200 leading-snug">
                  {activeProduct.heroBanner?.slogan || '让产品，以更有温度的方式存在。'}
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {activeProduct.heroBanner?.subSlogan ||
                    activeProduct.description ||
                    '一粒为导向流出设计融合与探索过程。几何、发明、也把硬核技术，消解成一种空间与心境。'}
                </p>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleOpenViewer('all')}
                    className="inline-flex items-center gap-2 text-xs font-bold text-[#E8EFFF] hover:text-white transition-colors cursor-pointer group/btn"
                  >
                    <span>{activeProduct.heroBanner?.actionText || '探索产品故事'}</span>
                    <ArrowRight size={14} className="transition-transform group-hover/btn:translate-x-1" />
                  </button>
                </div>
              </div>

              {/* 右侧大画幅视觉聚焦图 */}
              <div className="relative w-64 h-64 sm:w-80 sm:h-80 shrink-0 flex items-center justify-center">
                <div className="w-full h-full rounded-2xl overflow-hidden shadow-2xl border border-white/10 relative group/heroimg">
                  <img
                    src={
                      activeProduct.heroBanner?.image ||
                      activeProduct.coverImage ||
                      'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1200&q=80'
                    }
                    alt={activeProduct.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover/heroimg:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                </div>
              </div>
            </div>

            {/* 巨幕底角快捷操作 */}
            <div className="relative z-10 pt-6 mt-6 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono text-[11px]">01 // PROTOTYPE STORY</span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenViewer('all')}
                  className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium transition-colors cursor-pointer"
                >
                  浏览全部资源
                </button>
                {activeProduct.demoUrl && (
                  <a
                    href={activeProduct.demoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    在线体验
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* 4. 3 联核心设计/价值主张卡片 (Three Pillars，图1同款 01/02/03) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(activeProduct.pillars || [
              { number: '01', title: '核心光学语言', desc: '虚拟动态光晕与漫反射流光，营造自然、宁静的空间包裹感。' },
              { number: '02', title: '榫卯化组合方式', desc: '建筑美学与便携结构打磨，随意调转不同角度投射角度。' },
              { number: '03', title: '直觉化交互体验', desc: '触感调光与重力感应感应，让操作自然融入空间呼吸。' },
            ]).map((pillar, idx) => (
              <div
                key={idx}
                className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-2 hover:bg-white hover:shadow-xs transition-all"
              >
                <div className="font-serif italic text-base font-bold text-slate-400">
                  {pillar.number}
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {pillar.title}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>

          {/* 5. 🌟 “探索产品的每一面 (DEFINE THE PRODUCT / The Collection)” 多模态分类展柜 */}
          <div className="space-y-5 pt-4">
            {/* 展柜标题区 */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono tracking-widest text-slate-400 uppercase">
                  DEFINE THE PRODUCT
                </div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-950 font-serif flex items-center gap-2">
                  <span>探索产品的每一面</span>
                  <span className="text-slate-400 font-sans font-normal text-sm">/ The Collection</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  多模态分类归档。沉浸式浏览产品原型：图片、文档、视频与表格数据，用交互触感呈现商业价值。
                </p>
              </div>

              <div className="text-right">
                <span className="text-[11px] font-mono text-slate-400">
                  {activeResources.length} SELECTED ASSETS — 2026
                </span>
              </div>
            </div>

            {/* 分类过滤器条 + 搜索框 */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-2 bg-slate-100/80 rounded-2xl border border-slate-200/80 text-xs">
              <div className="flex items-center gap-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter('all')}
                  className={`px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer ${
                    activeCategoryFilter === 'all'
                      ? 'bg-white text-slate-950 font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  全部资源 ({activeResources.length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter('image')}
                  className={`px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer ${
                    activeCategoryFilter === 'image'
                      ? 'bg-white text-slate-950 font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  图片/图纸 ({activeResources.filter((r) => r.type === 'image').length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter('document')}
                  className={`px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer ${
                    activeCategoryFilter === 'document'
                      ? 'bg-white text-slate-950 font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  文档/PRD ({activeResources.filter((r) => r.type === 'document').length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter('video')}
                  className={`px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer ${
                    activeCategoryFilter === 'video'
                      ? 'bg-white text-slate-950 font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  视频/短片 ({activeResources.filter((r) => r.type === 'video').length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter('table')}
                  className={`px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer ${
                    activeCategoryFilter === 'table'
                      ? 'bg-white text-slate-950 font-bold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  表格/BOM ({activeResources.filter((r) => r.type === 'table').length})
                </button>
              </div>

              {/* 搜索框 */}
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={assetSearchQuery}
                  onChange={(e) => setAssetSearchQuery(e.target.value)}
                  placeholder="查找内容..."
                  className="w-40 pl-8 pr-3 py-1 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-slate-800"
                />
              </div>
            </div>

            {/* 🌟 多模态资产展柜卡片网格 (The Asset Grid，图1同款精湛排版) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayedAssets.map((asset) => {
                return (
                  <div
                    key={asset.id}
                    onClick={() => handleOpenViewer(asset.type, asset.id)}
                    className="group/asset relative rounded-2xl border border-slate-200/90 bg-white hover:border-slate-400 hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col justify-between cursor-pointer"
                  >
                    {/* 上部：根据类型拟真渲染各资产封面 */}
                    <div className="relative h-44 w-full bg-slate-950 overflow-hidden flex items-center justify-center">
                      {/* 图1样式的左上角半透明胶囊标签 */}
                      <div className="absolute top-3 left-3 z-20">
                        <span className="px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-[10px] font-mono text-white/90 border border-white/10 uppercase">
                          {asset.type === 'image' && '图纸 / SVG'}
                          {asset.type === 'video' && '视频 / MP4'}
                          {asset.type === 'document' && '文档 / DOCUMENT'}
                          {asset.type === 'table' && '数据表 / CSV'}
                        </span>
                      </div>

                      {/* 1. 图类型封面 */}
                      {asset.type === 'image' && (
                        <img
                          src={asset.thumbnail || asset.url}
                          alt={asset.title}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover/asset:scale-105 opacity-90"
                        />
                      )}

                      {/* 2. 视频类型封面 (带毛玻璃播放按键) */}
                      {asset.type === 'video' && (
                        <div className="relative w-full h-full flex items-center justify-center">
                          <img
                            src={asset.thumbnail || 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=600&q=80'}
                            alt={asset.title}
                            className="w-full h-full object-cover opacity-80"
                          />
                          {/* 居中毛玻璃大播放键 */}
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-xl transition-transform duration-300 group-hover/asset:scale-110">
                              <Play size={18} className="fill-white ml-0.5" />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* 3. 文档类型封面 (图1同款优雅折角与居中白卡) */}
                      {asset.type === 'document' && (
                        <div className="w-full h-full bg-[#E8EFFF] p-5 flex items-center justify-center relative">
                          <div className="w-4/5 h-28 bg-white rounded-lg shadow-md border border-slate-200/80 p-3 transform -rotate-1 transition-transform group-hover/asset:rotate-0 flex flex-col justify-between">
                            <div className="text-[10px] font-mono text-slate-400">FORMA STUDIO // DOCUMENT</div>
                            <div className="font-bold text-slate-900 text-xs text-center line-clamp-2">
                              {asset.title}
                            </div>
                            <div className="text-[9px] text-slate-400 text-center">核心架构、技术边界与标准规范</div>
                          </div>
                        </div>
                      )}

                      {/* 4. 表格类型封面 (图1同款精巧表格切片) */}
                      {asset.type === 'table' && (
                        <div className="w-full h-full bg-[#E8EFFF] p-4 flex items-center justify-center">
                          <div className="w-full h-full bg-white rounded-lg border border-slate-200 p-2.5 text-[9px] font-mono text-slate-600 space-y-1.5 shadow-2xs">
                            <div className="flex items-center justify-between pb-1 border-b border-slate-200 text-slate-800 font-bold">
                              <span>项目 / 物料</span>
                              <span>规格型号</span>
                              <span>成本</span>
                            </div>
                            <div className="flex items-center justify-between text-slate-500">
                              <span>定制光学球罩</span>
                              <span>聚碳酸酯高透</span>
                              <span>¥38.5</span>
                            </div>
                            <div className="flex items-center justify-between text-slate-500">
                              <span>航空铝立柱</span>
                              <span>阳极氧化喷砂</span>
                              <span>¥46.0</span>
                            </div>
                            <div className="flex items-center justify-between text-slate-500">
                              <span>双色温驱动板</span>
                              <span>{'CRI>98 柔光'}</span>
                              <span>¥22.0</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 下部：元信息与导航箭头 */}
                    <div className="p-4 bg-white flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          {asset.formatTag || `${asset.type.toUpperCase()} · ${asset.createdAt || '2026.10'}`}
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 truncate mt-0.5 group-hover/asset:text-[#0131CD] transition-colors">
                          {asset.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {asset.description || '点击全屏沉浸式交互预览'}
                        </p>
                      </div>

                      <div className="w-7 h-7 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 group-hover/asset:text-slate-900 group-hover/asset:border-slate-400 shrink-0 transition-colors">
                        <ArrowRight size={12} className="transition-transform group-hover/asset:translate-x-0.5" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6. 底部典雅金句签名档 (图1同款) */}
          <div className="pt-16 pb-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <p className="font-serif italic text-base text-slate-600">
              “一个好产品，值得有自己的叙事方式。”
            </p>
            <p className="text-[11px] font-mono tracking-widest uppercase text-slate-400">
              FORMA STUDIO — CREATE · COLLECT · UNDERSTAND
            </p>
          </div>
        </main>
      </div>

      {/* 新建/编辑产品模态弹窗 */}
      {isModalOpen && editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-150 bg-slate-50/70">
              <h3 className="text-sm font-bold text-slate-900">
                {editingProduct.name ? '编辑产品与策展信息' : '创建新产品原型'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitSave} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  产品原型名称 <span className="text-[#080F35]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="例如：LUME · 光的另一种形态"
                  value={editingProduct.name || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-slate-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  策展叙事副标题
                </label>
                <input
                  type="text"
                  placeholder="例如：以产品为中心的多模态叙事实录，讲好每一个产品的故事。"
                  value={editingProduct.subtitle || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, subtitle: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-slate-800 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    形态类别
                  </label>
                  <select
                    value={editingProduct.type || 'physical'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        type: e.target.value as ProductFormType,
                      })
                    }
                    className="w-full p-2 rounded-xl border border-slate-200 focus:border-slate-800 focus:outline-none bg-white cursor-pointer"
                  >
                    {Object.entries(PRODUCT_TYPE_BADGES).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    验证状态标签
                  </label>
                  <input
                    type="text"
                    placeholder="例如：验证中 / 已小步落地"
                    value={editingProduct.statusText || '验证中'}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, statusText: e.target.value })
                    }
                    className="w-full p-2 rounded-xl border border-slate-200 focus:border-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  封面/Hero 大图 URL (支持 Unsplash 或直链)
                </label>
                <input
                  type="text"
                  placeholder="https://images.unsplash.com/..."
                  value={editingProduct.coverImage || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, coverImage: e.target.value })
                  }
                  className="w-full p-2 rounded-xl border border-slate-200 focus:border-slate-800 focus:outline-none font-mono text-[11px]"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  产品详细描述
                </label>
                <textarea
                  rows={2}
                  placeholder="说明产品的核心技术、受众痛点与设计理念..."
                  value={editingProduct.description || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:border-slate-800 focus:outline-none resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-150 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer shadow-xs transition-colors"
                >
                  保存原型
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 🌟 多模态分类资源全屏沉浸式高级预览中枢 */}
      {viewerModalState.isOpen && viewerModalState.product && (
        <ProductResourceViewerModal
          isOpen={viewerModalState.isOpen}
          onClose={() => setViewerModalState({ isOpen: false, product: null })}
          product={viewerModalState.product}
          initialType={viewerModalState.initialType}
          initialResourceId={viewerModalState.initialResourceId}
          onUpdateProductResources={handleUpdateProductResourcesFromViewer}
        />
      )}

      {/* 可复用白板弹窗 */}
      {CanvasModalComponent}
    </div>
  );
};
