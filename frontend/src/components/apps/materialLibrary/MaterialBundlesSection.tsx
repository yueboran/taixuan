import React, { useEffect, useMemo, useState } from 'react';
import {
  Package,
  Plus,
  Search,
  Trash2,
  Edit3,
  ExternalLink,
  BookOpen,
  FileText,
  Github,
  Compass,
  FolderArchive,
  Check,
  X,
  Sparkles,
  Loader2,
  Tag,
  LayoutGrid,
  GalleryHorizontalEnd,
} from 'lucide-react';
import { ResourceBundleRail } from '../../ui/resource-bundle-rail';
import {
  DEFAULT_BUNDLE_CATEGORIES,
  loadBundleCategoriesFromStorage,
  loadCrossPageCandidates,
  saveBundleCategoriesToStorage,
  type BundleResourceRef,
  type BundleSourceType,
  type MaterialLikeItem,
  type ResourceBundle,
} from './materialBundles';

interface MaterialBundlesSectionProps {
  bundles: ResourceBundle[];
  onChangeBundles: (next: ResourceBundle[]) => void;
  materialResources: MaterialLikeItem[];
  createModalOpen: boolean;
  onCreateModalOpenChange: (open: boolean) => void;
}

type SourceFilter = 'all' | BundleSourceType | 'create-custom';

const BUNDLE_COLORS = [
  { label: '太玄宝蓝', value: '#0131CD' },
  { label: '午夜星图', value: '#080F35' },
  { label: '天青靛蓝', value: '#2563EB' },
  { label: '紫微靛青', value: '#4F46E5' },
  { label: '翡翠青绿', value: '#059669' },
];

const CUSTOM_ASSET_TYPES = ['文档', '书籍', '图片', '视频', '3D模型', 'Skill', '提示词', '开源项目', '其他'];

function getSourceBadgeStyle(sourceType: BundleSourceType) {
  switch (sourceType) {
    case 'note':
      return { bg: 'bg-[#E8EFFF] text-[#0131CD] border-[#C9C5FF]', icon: FileText };
    case 'github':
      return { bg: 'bg-[#080F35] text-white border-[#080F35]', icon: Github };
    case 'ai-tool':
      return { bg: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]', icon: Compass };
    case 'custom':
      return { bg: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]', icon: Sparkles };
    default:
      return { bg: 'bg-[#E8EFFF] text-[#080F35] border-[#C9C5FF]', icon: FolderArchive };
  }
}

export const MaterialBundlesSection: React.FC<MaterialBundlesSectionProps> = ({
  bundles,
  onChangeBundles,
  materialResources,
  createModalOpen,
  onCreateModalOpenChange,
}) => {
  const [selectedBundleId, setSelectedBundleId] = useState<string>(() => bundles[0]?.id || '');
  const [bundleSearch, setBundleSearch] = useState('');
  const [bundleViewMode, setBundleViewMode] = useState<'rail' | 'grid'>('rail');
  const [categories, setCategories] = useState<string[]>(loadBundleCategoriesFromStorage);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [detailSourceFilter, setDetailSourceFilter] = useState<'all' | BundleSourceType>('all');

  // 新建 / 编辑资源包弹窗状态
  const [editingBundle, setEditingBundle] = useState<ResourceBundle | null>(null);
  const [bundleName, setBundleName] = useState('');
  const [bundleDesc, setBundleDesc] = useState('');
  const [bundleCategory, setBundleCategory] = useState<string>('综合实战');
  const [bundleTags, setBundleTags] = useState('');
  const [bundleColor, setBundleColor] = useState('#0131CD');

  // 跨页面添加资源弹窗状态
  const [pickerBundleId, setPickerBundleId] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<BundleResourceRef[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [pickerSource, setPickerSource] = useState<SourceFilter>('all');
  const [pickerSearch, setPickerSearch] = useState('');
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<Set<string>>(new Set());

  // 自定义资源表单
  const [customTitle, setCustomTitle] = useState('');
  const [customAssetType, setCustomAssetType] = useState('文档');
  const [customUrl, setCustomUrl] = useState('');
  const [customSummary, setCustomSummary] = useState('');
  const [customTags, setCustomTags] = useState('');

  // 确保选中的资源包始终有效
  useEffect(() => {
    if (!bundles.some((b) => b.id === selectedBundleId)) {
      setSelectedBundleId(bundles[0]?.id || '');
    }
  }, [bundles, selectedBundleId]);

  // 当外部触发新建弹窗时重置表单
  useEffect(() => {
    if (createModalOpen && !editingBundle) {
      setBundleName('');
      setBundleDesc('');
      setBundleCategory(activeCategory !== 'all' ? activeCategory : categories[0] || '综合实战');
      setBundleTags('');
      setBundleColor('#0131CD');
    }
  }, [createModalOpen, editingBundle, activeCategory, categories]);

  const openEditBundleModal = (bundle: ResourceBundle) => {
    setEditingBundle(bundle);
    setBundleName(bundle.name);
    setBundleDesc(bundle.description);
    setBundleCategory(bundle.category || categories[0] || '综合实战');
    setBundleTags(bundle.tags.join(', '));
    setBundleColor(bundle.accentColor || '#0131CD');
    onCreateModalOpenChange(true);
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    if (!categories.includes(trimmed)) {
      const next = [...categories, trimmed];
      setCategories(next);
      saveBundleCategoriesToStorage(next);
    }
    setActiveCategory(trimmed);
    setNewCategoryName('');
    setCreatingCategory(false);
  };

  const handleDeleteCategory = (cat: string) => {
    const next = categories.filter((c) => c !== cat);
    setCategories(next);
    saveBundleCategoriesToStorage(next);
    if (activeCategory === cat) {
      setActiveCategory('all');
    }
  };

  const closeBundleModal = () => {
    setEditingBundle(null);
    onCreateModalOpenChange(false);
  };

  const handleSaveBundle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundleName.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const parsedTags = bundleTags
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    if (editingBundle) {
      const next = bundles.map((b) =>
        b.id === editingBundle.id
          ? {
              ...b,
              name: bundleName.trim(),
              description: bundleDesc.trim(),
              category: bundleCategory,
              tags: parsedTags,
              accentColor: bundleColor,
              updatedAt: today,
            }
          : b
      );
      onChangeBundles(next);
    } else {
      const newBundle: ResourceBundle = {
        id: `bundle-${Date.now()}`,
        name: bundleName.trim(),
        description: bundleDesc.trim() || '自定义跨页面资产聚合资源包',
        category: bundleCategory,
        accentColor: bundleColor,
        tags: parsedTags,
        items: [],
        createdAt: today,
        updatedAt: today,
      };
      onChangeBundles([newBundle, ...bundles]);
      setSelectedBundleId(newBundle.id);
      if (activeCategory !== 'all' && activeCategory !== bundleCategory) {
        setActiveCategory(bundleCategory);
      }
    }
    closeBundleModal();
  };

  const handleDeleteBundle = (bundleId: string) => {
    const next = bundles.filter((b) => b.id !== bundleId);
    onChangeBundles(next);
  };

  const handleOpenPicker = async (bundleId: string) => {
    setPickerBundleId(bundleId);
    setSelectedBundleId(bundleId);
    setPickerSource('all');
    setPickerSearch('');
    setSelectedCandidateIds(new Set());
    setLoadingCandidates(true);
    try {
      const list = await loadCrossPageCandidates(materialResources);
      setCandidates(list);
    } finally {
      setLoadingCandidates(false);
    }
  };

  const pickerTargetBundle = useMemo(
    () => bundles.find((b) => b.id === pickerBundleId) || null,
    [bundles, pickerBundleId]
  );

  const existingIdsInPickerBundle = useMemo(
    () => new Set((pickerTargetBundle?.items || []).map((item) => item.id)),
    [pickerTargetBundle]
  );

  const filteredCandidates = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return candidates.filter((item) => {
      const matchSource = pickerSource === 'all' || item.sourceType === pickerSource;
      const matchQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.assetType.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q));
      return matchSource && matchQuery;
    });
  }, [candidates, pickerSource, pickerSearch]);

  const toggleCandidate = (id: string) => {
    if (existingIdsInPickerBundle.has(id)) return;
    setSelectedCandidateIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmAddCandidates = () => {
    if (!pickerBundleId || selectedCandidateIds.size === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const toAdd = candidates
      .filter((c) => selectedCandidateIds.has(c.id))
      .map((c) => ({ ...c, addedAt: today }));

    const next = bundles.map((b) => {
      if (b.id !== pickerBundleId) return b;
      const existing = new Set(b.items.map((i) => i.id));
      const merged = [...b.items, ...toAdd.filter((i) => !existing.has(i.id))];
      return { ...b, items: merged, updatedAt: today };
    });
    onChangeBundles(next);
    setPickerBundleId(null);
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickerBundleId || !customTitle.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const customRef: BundleResourceRef = {
      id: `custom:${Date.now()}`,
      sourceType: 'custom',
      sourceLabel: '自定义',
      assetType: customAssetType,
      title: customTitle.trim(),
      summary: customSummary.trim() || '用户自定义添加的资源条目',
      url: customUrl.trim() || undefined,
      tags: customTags
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      addedAt: today,
    };

    const next = bundles.map((b) =>
      b.id === pickerBundleId
        ? { ...b, items: [customRef, ...b.items], updatedAt: today }
        : b
    );
    onChangeBundles(next);
    setCustomTitle('');
    setCustomUrl('');
    setCustomSummary('');
    setCustomTags('');
    setPickerBundleId(null);
  };

  const handleRemoveItemFromBundle = (bundleId: string, itemId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    onChangeBundles(
      bundles.map((b) =>
        b.id === bundleId
          ? { ...b, items: b.items.filter((i) => i.id !== itemId), updatedAt: today }
          : b
      )
    );
  };

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: bundles.length };
    categories.forEach((cat) => {
      map[cat] = 0;
    });
    bundles.forEach((b) => {
      const cat = b.category || '综合实战';
      map[cat] = (map[cat] || 0) + 1;
    });
    return map;
  }, [bundles, categories]);

  const filteredBundles = useMemo(() => {
    const q = bundleSearch.trim().toLowerCase();
    return bundles.filter((b) => {
      const cat = b.category || '综合实战';
      const matchCat = activeCategory === 'all' || cat === activeCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q)) ||
        b.items.some((i) => i.title.toLowerCase().includes(q))
      );
    });
  }, [bundles, bundleSearch, activeCategory]);

  const activeBundle = useMemo(
    () => filteredBundles.find((b) => b.id === selectedBundleId) || filteredBundles[0] || null,
    [filteredBundles, selectedBundleId]
  );

  const visibleBundleItems = useMemo(() => {
    if (!activeBundle) return [];
    if (detailSourceFilter === 'all') return activeBundle.items;
    return activeBundle.items.filter((i) => i.sourceType === detailSourceFilter);
  }, [activeBundle, detailSourceFilter]);

  const sourceCountStats = useMemo(() => {
    const counts: Record<string, number> = { all: candidates.length, note: 0, github: 0, material: 0, 'ai-tool': 0 };
    candidates.forEach((c) => {
      counts[c.sourceType] = (counts[c.sourceType] || 0) + 1;
    });
    return counts;
  }, [candidates]);

  return (
    <div className="space-y-4">
      {/* 单行白色圆角资源包控制栏 */}
      <div className="min-h-[54px] bg-white/96 px-4 py-2 rounded-2xl border border-[#C9C5FF] shadow-[0_4px_20px_-4px_rgba(8,15,53,0.05)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center gap-2 text-[14px] font-bold text-[#080F35]">
            <Package size={17} className="text-[#0131CD]" />
            <span>我的资源包</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] font-bold">
              {bundles.length} 个
            </span>
          </div>
          <span className="hidden md:inline text-xs text-[#080F35]/55">
            支持跨页面聚合万宝阁资源、太玄手记文档、GitHub 收藏与 AI 导航工具
          </span>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <div className="relative w-48 sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/45" />
            <input
              type="text"
              value={bundleSearch}
              onChange={(e) => setBundleSearch(e.target.value)}
              placeholder="搜索资源包名称或内容…"
              className="w-full h-[38px] pl-8 pr-7 text-[13px] rounded-xl border border-[#C9C5FF]/70 bg-[#F8FAFF] focus:bg-white focus:outline-none focus:border-[#0131CD] transition-all"
            />
            {bundleSearch && (
              <button
                type="button"
                onClick={() => setBundleSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#080F35]/45 hover:text-[#080F35]"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-0.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/70 p-0.5">
            <button
              type="button"
              onClick={() => setBundleViewMode('rail')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                bundleViewMode === 'rail'
                  ? 'bg-[#0131CD] text-white shadow-xs'
                  : 'text-[#080F35]/70 hover:text-[#0131CD]'
              }`}
              title="物理滑轨挂架视图"
            >
              <GalleryHorizontalEnd size={13} />
              <span>滑轨挂架</span>
            </button>
            <button
              type="button"
              onClick={() => setBundleViewMode('grid')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                bundleViewMode === 'grid'
                  ? 'bg-[#0131CD] text-white shadow-xs'
                  : 'text-[#080F35]/70 hover:text-[#0131CD]'
              }`}
              title="卡片网格视图"
            >
              <LayoutGrid size={13} />
              <span>平铺网格</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingBundle(null);
              onCreateModalOpenChange(true);
            }}
            className="inline-flex items-center gap-1.5 h-[38px] px-3.5 rounded-xl bg-[#0131CD] hover:bg-[#080F35] text-white text-[13px] font-bold shadow-[0_4px_12px_rgba(1,49,205,0.22)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus size={15} className="text-[#B9FC01]" />
            <span>新建资源包</span>
          </button>
        </div>
      </div>

      {/* 资源包分类 Tab 切换栏：支持内置与自定义创建书籍、图片、文档等分类，点击切换对应滑轨模块 */}
      <div
        role="tablist"
        aria-label="资源包分类"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#C9C5FF] bg-white px-4 py-2.5 shadow-2xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === 'all'}
          onClick={() => setActiveCategory('all')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
            activeCategory === 'all'
              ? 'bg-[#0131CD] text-white shadow-xs'
              : 'border border-[#C9C5FF] bg-[#E8EFFF]/55 text-[#080F35] hover:border-[#0131CD] hover:text-[#0131CD]'
          }`}
        >
          <span>全部分类</span>
          <span
            className={`rounded-full px-1.5 py-0.2 text-[10.5px] font-bold ${
              activeCategory === 'all' ? 'bg-[#B9FC01] text-[#080F35]' : 'bg-white text-[#0131CD]'
            }`}
          >
            {categoryCounts.all ?? 0}
          </span>
        </button>

        {categories.map((cat) => {
          const isSelectedCat = activeCategory === cat;
          const isDefault = DEFAULT_BUNDLE_CATEGORIES.includes(cat);
          return (
            <div key={cat} className="group/cat relative inline-flex items-center">
              <button
                type="button"
                role="tab"
                aria-selected={isSelectedCat}
                onClick={() => setActiveCategory(cat)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  isSelectedCat
                    ? 'bg-[#0131CD] text-white shadow-xs'
                    : 'border border-[#C9C5FF] bg-white text-[#080F35] hover:border-[#0131CD] hover:bg-[#E8EFFF] hover:text-[#0131CD]'
                } ${!isDefault ? 'pr-7' : ''}`}
              >
                <span>{cat}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10.5px] font-bold ${
                    isSelectedCat ? 'bg-[#B9FC01] text-[#080F35]' : 'bg-[#E8EFFF] text-[#0131CD]'
                  }`}
                >
                  {categoryCounts[cat] ?? 0}
                </span>
              </button>
              {!isDefault && (
                <button
                  type="button"
                  aria-label={`删除分类 ${cat}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteCategory(cat);
                  }}
                  className={`absolute right-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[10px] transition-colors cursor-pointer ${
                    isSelectedCat
                      ? 'text-white/80 hover:bg-white/20 hover:text-white'
                      : 'text-[#080F35]/45 hover:bg-[#080F35] hover:text-white'
                  }`}
                  title={`删除自定义分类「${cat}」`}
                >
                  <X size={11} />
                </button>
              )}
            </div>
          );
        })}

        {creatingCategory ? (
          <form onSubmit={handleCreateCategory} className="inline-flex items-center gap-1.5 ml-auto sm:ml-1">
            <input
              type="text"
              autoFocus
              aria-label="新分类名称"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="输入分类名（如：音频）"
              className="h-[32px] w-36 rounded-xl border border-[#0131CD] bg-white px-2.5 text-xs text-[#080F35] focus:outline-none"
            />
            <button
              type="submit"
              className="h-[32px] rounded-xl bg-[#0131CD] px-2.5 text-xs font-bold text-white hover:bg-[#080F35] cursor-pointer"
            >
              确定
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingCategory(false);
                setNewCategoryName('');
              }}
              className="h-[32px] rounded-xl border border-[#C9C5FF] bg-white px-2 text-xs font-semibold text-[#080F35]/70 hover:bg-[#E8EFFF] cursor-pointer"
            >
              取消
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setCreatingCategory(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-dashed border-[#0131CD]/55 bg-[#E8EFFF]/45 px-3 py-1.5 text-xs font-bold text-[#0131CD] hover:border-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
          >
            <Plus size={13} />
            <span>新建分类</span>
          </button>
        )}
      </div>

      {/* 资源包滑轨挂架 / 卡片网格 */}
      {filteredBundles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#C9C5FF] p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center mx-auto">
            <Package size={24} />
          </div>
          <h3 className="text-base font-bold text-[#080F35]">
            {activeCategory === 'all' ? '暂无匹配的云端资源包' : `「${activeCategory}」分类下暂无资源包`}
          </h3>
          <p className="text-xs text-[#080F35]/60">
            点击下方按钮即可在该分类下创建资源包，挂载到滑轨上自由滑动翻阅。
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingBundle(null);
              onCreateModalOpenChange(true);
            }}
            className="inline-flex items-center gap-1.5 h-[38px] px-4 rounded-xl bg-[#0131CD] text-white text-xs font-bold cursor-pointer"
          >
            <Plus size={14} className="text-[#B9FC01]" />
            <span>{activeCategory === 'all' ? '立即创建第一个资源包' : `在「${activeCategory}」中新建资源包`}</span>
          </button>
        </div>
      ) : bundleViewMode === 'rail' ? (
        <ResourceBundleRail
          key={activeCategory}
          bundles={filteredBundles}
          selectedBundleId={activeBundle?.id || ''}
          onSelectBundle={(id) => {
            setSelectedBundleId(id);
            setDetailSourceFilter('all');
          }}
          onAddResource={(id) => handleOpenPicker(id)}
          onEditBundle={(b) => openEditBundleModal(b)}
          onDeleteBundle={(id) => handleDeleteBundle(id)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredBundles.map((bundle) => {
            const isSelected = activeBundle?.id === bundle.id;
            const noteCount = bundle.items.filter((i) => i.sourceType === 'note').length;
            const githubCount = bundle.items.filter((i) => i.sourceType === 'github').length;
            const otherCount = bundle.items.length - noteCount - githubCount;

            return (
              <div
                key={bundle.id}
                onClick={() => {
                  setSelectedBundleId(bundle.id);
                  setDetailSourceFilter('all');
                }}
                className={`group relative rounded-2xl bg-white p-4 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'border-[#0131CD] ring-2 ring-[#0131CD]/15 shadow-[0_10px_28px_-8px_rgba(1,49,205,0.22)]'
                    : 'border-[#C9C5FF]/80 hover:border-[#0131CD]/50 shadow-2xs hover:shadow-md'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 shadow-xs"
                        style={{ backgroundColor: bundle.accentColor || '#0131CD' }}
                      >
                        <Package size={18} />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-bold text-[#080F35] truncate">{bundle.name}</h3>
                        <span className="text-[11px] text-[#080F35]/50">
                          共 {bundle.items.length} 项资源 · 更新于 {bundle.updatedAt}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openEditBundleModal(bundle)}
                        title="编辑资源包"
                        className="w-7 h-7 rounded-lg text-[#080F35]/45 hover:text-[#0131CD] hover:bg-[#E8EFFF] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBundle(bundle.id)}
                        title="删除资源包"
                        className="w-7 h-7 rounded-lg text-[#080F35]/45 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#080F35]/65 line-clamp-2 leading-relaxed">{bundle.description}</p>

                  {/* 来源分布胶囊 */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {noteCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] font-semibold">
                        太玄手记 {noteCount}
                      </span>
                    )}
                    {githubCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#080F35] text-white font-semibold">
                        GitHub {githubCount}
                      </span>
                    )}
                    {otherCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[#080F35]/75 font-semibold">
                        站内资源 {otherCount}
                      </span>
                    )}
                    {bundle.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="px-2 py-0.5 rounded-full bg-[#F8FAFF] border border-[#C9C5FF]/60 text-[#080F35]/65">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div
                  className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBundleId(bundle.id);
                      setDetailSourceFilter('all');
                    }}
                    className="text-xs font-semibold text-[#0131CD] hover:underline cursor-pointer"
                  >
                    {isSelected ? '正在查看包内资源' : '查看包内资源'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenPicker(bundle.id)}
                    className="inline-flex items-center gap-1 h-[30px] px-2.5 rounded-lg bg-[#E8EFFF] hover:bg-[#0131CD] text-[#0131CD] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>添加资源</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 当前选中资源包详情区域 */}
      {activeBundle && (
        <section className="bg-white rounded-2xl border border-[#C9C5FF] shadow-[0_4px_20px_-4px_rgba(8,15,53,0.05)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
                style={{ backgroundColor: activeBundle.accentColor || '#0131CD' }}
              >
                <Package size={20} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-extrabold text-[#080F35]">{activeBundle.name}</h2>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] font-bold">
                    {activeBundle.items.length} 项资产
                  </span>
                </div>
                <p className="text-xs text-[#080F35]/60 truncate">{activeBundle.description}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'note', label: '太玄手记' },
                  { id: 'github', label: 'GitHub收藏' },
                  { id: 'material', label: '万宝阁' },
                  { id: 'ai-tool', label: 'AI导航' },
                  { id: 'custom', label: '自定义' },
                ] as const
              ).map((tab) => {
                const isSelected = detailSourceFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDetailSourceFilter(tab.id)}
                    className={`h-[34px] px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#0131CD] text-white shadow-xs'
                        : 'bg-[#F8FAFF] text-[#080F35]/72 hover:bg-[#E8EFFF] hover:text-[#0131CD]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleOpenPicker(activeBundle.id)}
                className="inline-flex items-center gap-1.5 h-[34px] px-3.5 rounded-xl bg-[#0131CD] hover:bg-[#080F35] text-white text-xs font-bold transition-colors cursor-pointer ml-1"
              >
                <Plus size={14} className="text-[#B9FC01]" />
                <span>添加跨页面资源</span>
              </button>
            </div>
          </div>

          {visibleBundleItems.length === 0 ? (
            <div className="py-10 text-center space-y-2.5">
              <p className="text-sm font-semibold text-[#080F35]/70">当前分类下暂无资源</p>
              <p className="text-xs text-[#080F35]/50">
                可点击「添加跨页面资源」，从太玄手记文档、万象归枢 GitHub 收藏或万宝阁资源中勾选添加。
              </p>
              <button
                type="button"
                onClick={() => handleOpenPicker(activeBundle.id)}
                className="inline-flex items-center gap-1.5 h-[36px] px-4 rounded-xl bg-[#E8EFFF] hover:bg-[#0131CD] text-[#0131CD] hover:text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus size={14} />
                <span>立即添加资源</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {visibleBundleItems.map((item) => {
                const badgeStyle = getSourceBadgeStyle(item.sourceType);
                const SourceIcon = badgeStyle.icon;
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200/90 bg-[#F8FAFF]/60 hover:bg-white p-4 flex flex-col justify-between gap-3 transition-all hover:shadow-md hover:border-[#C9C5FF]"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${badgeStyle.bg}`}
                        >
                          <SourceIcon size={12} />
                          <span>{item.sourceLabel}</span>
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[#080F35]/70 font-medium">
                          {item.assetType}
                        </span>
                      </div>

                      <h3 className="text-[14px] font-bold text-[#080F35] line-clamp-2 leading-snug">
                        {item.title}
                      </h3>

                      <p className="text-xs text-[#080F35]/65 line-clamp-2 leading-relaxed">
                        {item.summary}
                      </p>

                      {item.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {item.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="text-[10.5px] px-1.5 py-0.5 rounded bg-white border border-slate-200/80 text-slate-600"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between gap-2 text-xs">
                      <span className="text-[11px] text-[#080F35]/50 truncate">
                        {item.meta || `添加于 ${item.addedAt}`}
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.url && (
                          <a
                            href={item.url}
                            target={item.url.startsWith('#') ? undefined : '_blank'}
                            rel={item.url.startsWith('#') ? undefined : 'noopener noreferrer'}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8EFFF] hover:bg-[#0131CD] text-[#0131CD] hover:text-white font-semibold transition-colors"
                          >
                            <span>{item.url.startsWith('#') ? '前往' : '打开'}</span>
                            <ExternalLink size={11} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveItemFromBundle(activeBundle.id, item.id)}
                          title="从当前资源包移除"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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
        </section>
      )}

      {/* 弹窗 1：新建 / 编辑资源包 */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F35]/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#C9C5FF] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#0131CD] to-[#080F35] text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Package size={17} className="text-[#B9FC01]" />
                <span>{editingBundle ? '编辑资源包' : '新建资源包'}</span>
              </div>
              <button
                type="button"
                onClick={closeBundleModal}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveBundle} className="p-5 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-[#080F35] mb-1.5">资源包名称 *</label>
                <input
                  type="text"
                  required
                  value={bundleName}
                  onChange={(e) => setBundleName(e.target.value)}
                  placeholder="例如：AI 科研资料包 / 前端架构精选"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#C9C5FF] bg-[#F8FAFF] focus:bg-white focus:outline-none focus:border-[#0131CD]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#080F35] mb-1.5">所属分类 Tab</label>
                <select
                  aria-label="所属分类 Tab"
                  value={bundleCategory}
                  onChange={(e) => setBundleCategory(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#C9C5FF] bg-[#F8FAFF] focus:bg-white focus:outline-none focus:border-[#0131CD] text-[#080F35]"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#080F35] mb-1.5">简介说明</label>
                <textarea
                  rows={3}
                  value={bundleDesc}
                  onChange={(e) => setBundleDesc(e.target.value)}
                  placeholder="描述该资源包的用途、适用场景或包含内容..."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#C9C5FF] bg-[#F8FAFF] focus:bg-white focus:outline-none focus:border-[#0131CD] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#080F35] mb-1.5">标签（空格或逗号分隔）</label>
                <div className="relative">
                  <Tag size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={bundleTags}
                    onChange={(e) => setBundleTags(e.target.value)}
                    placeholder="例如：AI Agent, 设计灵感, 学习归档"
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#C9C5FF] bg-[#F8FAFF] focus:bg-white focus:outline-none focus:border-[#0131CD]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#080F35] mb-1.5">主题标识色</label>
                <div className="flex items-center gap-2.5">
                  {BUNDLE_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setBundleColor(c.value)}
                      title={c.label}
                      className={`w-7 h-7 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                        bundleColor === c.value ? 'scale-110 ring-2 ring-offset-2 ring-[#0131CD]' : ''
                      }`}
                      style={{ backgroundColor: c.value }}
                    >
                      {bundleColor === c.value && <Check size={13} className="text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeBundleModal}
                  className="h-[38px] px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="h-[38px] px-4 rounded-xl bg-[#0131CD] hover:bg-[#080F35] text-white text-xs font-bold cursor-pointer"
                >
                  {editingBundle ? '保存修改' : '确认创建'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 弹窗 2：向资源包添加跨页面资源（万宝阁 + AI导航 + 太玄手记文档 + GitHub收藏 + 自定义） */}
      {pickerBundleId && pickerTargetBundle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F35]/45 backdrop-blur-xs p-4">
          <div className="w-full max-w-4xl max-h-[86vh] rounded-2xl bg-white border border-[#C9C5FF] shadow-2xl flex flex-col overflow-hidden">
            {/* 头部 */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#0131CD] to-[#080F35] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Package size={18} className="text-[#B9FC01]" />
                <div>
                  <h3 className="font-bold text-sm">向「{pickerTargetBundle.name}」添加资源</h3>
                  <p className="text-[11px] text-white/75">
                    支持从太玄手记文档、万象归枢 GitHub 收藏、万宝阁资源与 AI 导航工具中直接挑选加入
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPickerBundleId(null)}
                className="text-white/70 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* 来源筛选 Tab 与搜索 */}
            <div className="px-5 py-3 border-b border-slate-100 bg-[#F8FAFF] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `全部来源 (${sourceCountStats.all || 0})` },
                    { id: 'note', label: `太玄手记文档 (${sourceCountStats.note || 0})` },
                    { id: 'github', label: `GitHub 收藏 (${sourceCountStats.github || 0})` },
                    { id: 'material', label: `万宝阁 (${sourceCountStats.material || 0})` },
                    { id: 'ai-tool', label: `AI 导航 (${sourceCountStats['ai-tool'] || 0})` },
                    { id: 'create-custom', label: '+ 自定义录入' },
                  ] as const
                ).map((tab) => {
                  const active = pickerSource === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPickerSource(tab.id)}
                      className={`h-[34px] px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0131CD] text-white shadow-xs'
                          : 'bg-white border border-[#C9C5FF]/60 text-[#080F35]/75 hover:bg-[#E8EFFF] hover:text-[#0131CD]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {pickerSource !== 'create-custom' && (
                <div className="relative w-full sm:w-60">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="搜索标题、标签、摘要…"
                    className="w-full h-[34px] pl-8 pr-3 text-xs rounded-xl border border-[#C9C5FF] bg-white focus:outline-none focus:border-[#0131CD]"
                  />
                </div>
              )}
            </div>

            {/* 内容列表或自定义表单 */}
            <div className="flex-1 overflow-y-auto p-5">
              {pickerSource === 'create-custom' ? (
                <form onSubmit={handleAddCustomItem} className="max-w-xl mx-auto space-y-4 text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#080F35] mb-1">资源名称 *</label>
                      <input
                        type="text"
                        required
                        value={customTitle}
                        onChange={(e) => setCustomTitle(e.target.value)}
                        placeholder="例如：Prompt Engineering Guide"
                        className="w-full px-3 py-2 rounded-xl border border-[#C9C5FF] bg-[#F8FAFF] focus:bg-white focus:outline-none focus:border-[#0131CD]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#080F35] mb-1">实际分类</label>
                      <select
                        value={customAssetType}
                        onChange={(e) => setCustomAssetType(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#C9C5FF] bg-[#F8FAFF] focus:bg-white focus:outline-none"
                      >
                        {CUSTOM_ASSET_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#080F35] mb-1">链接地址 (可选)</label>
                    <input
                      type="text"
                      value={customUrl}
                      onChange={(e) => setCustomUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-xl border border-[#C9C5FF] bg-[#F8FAFF] focus:bg-white focus:outline-none focus:border-[#0131CD]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#080F35] mb-1">资源摘要 / 备注</label>
                    <textarea
                      rows={3}
                      value={customSummary}
                      onChange={(e) => setCustomSummary(e.target.value)}
                      placeholder="简述该资源的用途或核心亮点..."
                      className="w-full px-3 py-2 rounded-xl border border-[#C9C5FF] bg-[#F8FAFF] focus:bg-white focus:outline-none focus:border-[#0131CD] resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#080F35] mb-1">标签 (空格或逗号分隔)</label>
                    <input
                      type="text"
                      value={customTags}
                      onChange={(e) => setCustomTags(e.target.value)}
                      placeholder="例如：文档, 提示词, 实战"
                      className="w-full px-3 py-2 rounded-xl border border-[#C9C5FF] bg-[#F8FAFF] focus:bg-white focus:outline-none focus:border-[#0131CD]"
                    />
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      className="h-[38px] px-5 rounded-xl bg-[#0131CD] hover:bg-[#080F35] text-white text-xs font-bold cursor-pointer"
                    >
                      立即添加到资源包
                    </button>
                  </div>
                </form>
              ) : loadingCandidates ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
                  <Loader2 size={24} className="animate-spin text-[#0131CD]" />
                  <span className="text-xs">正在聚合太玄手记文档、GitHub 收藏与万宝阁资源…</span>
                </div>
              ) : filteredCandidates.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <BookOpen size={28} className="mx-auto text-slate-300" />
                  <p className="text-sm font-semibold text-slate-600">当前筛选条件下暂无可添加资源</p>
                  <p className="text-xs text-slate-400">
                    若为太玄手记或 GitHub 收藏，请确保已在对应模块创建文档或收藏仓库，也可切换至「+ 自定义录入」。
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredCandidates.map((item) => {
                    const alreadyIn = existingIdsInPickerBundle.has(item.id);
                    const checked = selectedCandidateIds.has(item.id);
                    const badgeStyle = getSourceBadgeStyle(item.sourceType);
                    const SourceIcon = badgeStyle.icon;

                    return (
                      <div
                        key={item.id}
                        onClick={() => toggleCandidate(item.id)}
                        className={`rounded-xl border p-3.5 transition-all flex items-start justify-between gap-3 ${
                          alreadyIn
                            ? 'bg-slate-50 border-slate-200 opacity-65 cursor-not-allowed'
                            : checked
                            ? 'bg-[#E8EFFF]/70 border-[#0131CD] ring-1 ring-[#0131CD] cursor-pointer'
                            : 'bg-white border-slate-200 hover:border-[#C9C5FF] hover:bg-[#F8FAFF] cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-bold border ${badgeStyle.bg}`}
                            >
                              <SourceIcon size={11} />
                              <span>{item.sourceLabel}</span>
                            </span>
                            <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                              {item.assetType}
                            </span>
                            {item.meta && (
                              <span className="text-[10.5px] text-slate-400 truncate">{item.meta}</span>
                            )}
                          </div>
                          <h4 className="text-[13.5px] font-bold text-[#080F35] truncate">{item.title}</h4>
                          <p className="text-xs text-[#080F35]/60 line-clamp-2">{item.summary}</p>
                        </div>

                        <div className="shrink-0 pt-1">
                          {alreadyIn ? (
                            <span className="text-[11px] font-semibold text-slate-400">已在包内</span>
                          ) : (
                            <span
                              className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                                checked
                                  ? 'bg-[#0131CD] border-[#0131CD] text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {checked && <Check size={13} />}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 底部确认栏 */}
            {pickerSource !== 'create-custom' && (
              <div className="px-5 py-3 border-t border-slate-100 bg-white flex items-center justify-between shrink-0">
                <span className="text-xs text-[#080F35]/65">
                  已勾选 <strong className="text-[#0131CD]">{selectedCandidateIds.size}</strong> 项跨页面资源
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerBundleId(null)}
                    className="h-[36px] px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    disabled={selectedCandidateIds.size === 0}
                    onClick={handleConfirmAddCandidates}
                    className="h-[36px] px-4 rounded-xl bg-[#0131CD] hover:bg-[#080F35] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    确认添加到资源包
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
