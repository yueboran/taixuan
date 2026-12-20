import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronRight, Folder, Search, Server, Cpu, X } from 'lucide-react';
import type { ModelHierarchyGroup } from '../../utils/modelCatalog';
import { findModelPath } from '../../utils/modelCatalog';

export interface CascadeExtraOption {
  value: string;
  label: string;
}

export interface CascadeModelSelectorProps {
  /** 按一级分类 -> 二级分类 -> 模型组织好的层级数据 */
  hierarchy: ModelHierarchyGroup[];
  /** 当前选中的提供商 ID */
  providerId: string;
  /** 当前选中的模型 ID */
  modelId: string;
  /** 选中模型回调 */
  onChange: (providerId: string, modelId: string) => void;
  /** 可选额外选项（如“自定义端点直连”、“使用默认模型”） */
  extraOptions?: CascadeExtraOption[];
  /** 当前选中的额外选项值（有值时优先显示该选项文案） */
  selectedExtraValue?: string;
  /** 选中额外选项回调 */
  onSelectExtra?: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  /** 紧凑模式（用于聊天工具栏等窄空间） */
  compact?: boolean;
  className?: string;
  title?: string;
}

/**
 * 统一三级模型选择器（一级分类 -> 二级分类 -> 模型）
 */
export const CascadeModelSelector: React.FC<CascadeModelSelectorProps> = ({
  hierarchy,
  providerId,
  modelId,
  onChange,
  extraOptions,
  selectedExtraValue,
  onSelectExtra,
  placeholder = '选择模型',
  emptyText = '暂无可用模型',
  disabled = false,
  compact = false,
  className = '',
  title,
}) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeGroupKey, setActiveGroupKey] = useState('');
  const [activeProviderId, setActiveProviderId] = useState('');
  const [pos, setPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 600,
  });

  const selectedPath = useMemo(
    () => (selectedExtraValue ? null : findModelPath(hierarchy, providerId, modelId)),
    [hierarchy, providerId, modelId, selectedExtraValue]
  );

  const selectedExtra = useMemo(
    () => (selectedExtraValue ? extraOptions?.find((o) => o.value === selectedExtraValue) : undefined),
    [extraOptions, selectedExtraValue]
  );

  // 打开浮层时，定位到当前选中的一级与二级分类，并计算弹窗坐标
  useEffect(() => {
    if (!open) return;

    let initGroup = hierarchy[0]?.key || '';
    let initProvider = hierarchy[0]?.providers[0]?.id || '';
    for (const g of hierarchy) {
      const p = g.providers.find((item) => item.id === providerId);
      if (p) {
        initGroup = g.key;
        initProvider = p.id;
        break;
      }
    }
    setActiveGroupKey(initGroup);
    setActiveProviderId(initProvider);
    setSearch('');

    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const popWidth = Math.min(640, window.innerWidth - 24);
      const popHeight = 360;
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - popWidth - 12));
      const spaceBelow = window.innerHeight - rect.bottom;
      const top =
        spaceBelow >= popHeight + 12 || spaceBelow >= rect.top
          ? rect.bottom + 6
          : Math.max(12, rect.top - popHeight - 6);
      setPos({ top, left, width: popWidth });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, hierarchy, providerId]);

  // 点击外部或 ESC 关闭浮层
  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const activeGroup = useMemo(
    () => hierarchy.find((g) => g.key === activeGroupKey) || hierarchy[0],
    [hierarchy, activeGroupKey]
  );

  const activeProvider = useMemo(
    () =>
      activeGroup?.providers.find((p) => p.id === activeProviderId) ||
      activeGroup?.providers[0],
    [activeGroup, activeProviderId]
  );

  // 搜索模式下的扁平匹配结果（保留一级分类 - 二级分类 - 模型完整路径）
  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    const list: Array<{
      groupLabel: string;
      providerId: string;
      providerName: string;
      modelId: string;
      modelName: string;
    }> = [];
    for (const g of hierarchy) {
      for (const p of g.providers) {
        for (const m of p.models) {
          const hay = `${g.label} ${p.name} ${m.name} ${m.id}`.toLowerCase();
          if (hay.includes(q)) {
            list.push({
              groupLabel: g.label,
              providerId: p.id,
              providerName: p.name,
              modelId: m.id,
              modelName: m.name || m.id,
            });
          }
        }
      }
    }
    return list;
  }, [hierarchy, search]);

  const displayLabel = selectedExtra
    ? selectedExtra.label
    : selectedPath
    ? compact
      ? `${selectedPath.groupLabel} · ${selectedPath.providerName} · ${selectedPath.modelName}`
      : `${selectedPath.groupLabel} / ${selectedPath.providerName} / ${selectedPath.modelName}`
    : hierarchy.length === 0 && (!extraOptions || extraOptions.length === 0)
    ? emptyText
    : placeholder;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        title={title || displayLabel}
        className={`flex items-center justify-between gap-2 text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          compact
            ? 'px-2.5 py-1 text-xs rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700'
            : 'w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white hover:border-slate-300 focus:outline-none focus:border-[#0131CD] text-slate-800'
        } ${className}`}
      >
        <span className="truncate">{displayLabel}</span>
        <ChevronDown size={13} className="shrink-0 text-slate-400" />
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: pos.top, left: pos.left, width: pos.width }}
            className="fixed z-[9999] rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-slate-800"
          >
            {/* 顶部搜索与额外快捷选项 */}
            <div className="p-2 border-b border-slate-100 bg-slate-50/70 space-y-1.5">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索一级分类、二级分类或模型..."
                  autoFocus
                  className="w-full pl-7 pr-7 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#0131CD]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              {extraOptions && extraOptions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {extraOptions.map((opt) => {
                    const active = selectedExtraValue === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          onSelectExtra?.(opt.value);
                          setOpen(false);
                        }}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 主体区域：搜索结果列表 或 三栏级联（一级分类 - 二级分类 - 模型） */}
            {search.trim() ? (
              <div className="max-h-[280px] overflow-y-auto p-1.5 space-y-0.5">
                {searchResults.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    未找到匹配的模型
                  </div>
                ) : (
                  searchResults.map((item) => {
                    const isSelected =
                      !selectedExtraValue &&
                      item.providerId === providerId &&
                      item.modelId === modelId;
                    return (
                      <button
                        key={`${item.providerId}::${item.modelId}`}
                        type="button"
                        onClick={() => {
                          onChange(item.providerId, item.modelId);
                          setOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="min-w-0 truncate">
                          <span className="text-slate-400">{item.groupLabel}</span>
                          <span className="mx-1 text-slate-300">/</span>
                          <span className="text-slate-500">{item.providerName}</span>
                          <span className="mx-1 text-slate-300">/</span>
                          <span className="text-slate-900">{item.modelName}</span>
                        </div>
                        {isSelected && <Check size={13} className="shrink-0 text-[#0131CD]" />}
                      </button>
                    );
                  })
                )}
              </div>
            ) : hierarchy.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                {emptyText}
              </div>
            ) : (
              <div className="grid grid-cols-3 h-[280px] divide-x divide-slate-100">
                {/* 第一栏：一级分类 */}
                <div className="overflow-y-auto p-1.5 bg-slate-50/40">
                  <div className="px-2 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    一级分类
                  </div>
                  {hierarchy.map((g) => {
                    const isActive = g.key === activeGroup?.key;
                    const modelTotal = g.providers.reduce((sum, p) => sum + p.models.length, 0);
                    return (
                      <button
                        key={g.key}
                        type="button"
                        onMouseEnter={() => {
                          setActiveGroupKey(g.key);
                          if (!g.providers.some((p) => p.id === activeProviderId)) {
                            setActiveProviderId(g.providers[0]?.id || '');
                          }
                        }}
                        onClick={() => {
                          setActiveGroupKey(g.key);
                          if (!g.providers.some((p) => p.id === activeProviderId)) {
                            setActiveProviderId(g.providers[0]?.id || '');
                          }
                        }}
                        className={`w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Folder size={12} className="shrink-0 text-[#080F35]" />
                          <span className="truncate">{g.label}</span>
                        </span>
                        <span className="flex items-center gap-0.5 text-[10px] text-slate-400 shrink-0">
                          {modelTotal}
                          <ChevronRight size={11} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 第二栏：二级分类（提供商） */}
                <div className="overflow-y-auto p-1.5">
                  <div className="px-2 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    二级分类
                  </div>
                  {(activeGroup?.providers || []).map((p) => {
                    const isActive = p.id === activeProvider?.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onMouseEnter={() => setActiveProviderId(p.id)}
                        onClick={() => setActiveProviderId(p.id)}
                        className={`w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Server size={12} className="shrink-0 text-slate-400" />
                          <span className="truncate">{p.name}</span>
                        </span>
                        <span className="flex items-center gap-0.5 text-[10px] text-slate-400 shrink-0">
                          {p.models.length}
                          <ChevronRight size={11} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 第三栏：模型 */}
                <div className="overflow-y-auto p-1.5">
                  <div className="px-2 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    模型
                  </div>
                  {(activeProvider?.models || []).map((m) => {
                    const isSelected =
                      !selectedExtraValue &&
                      activeProvider?.id === providerId &&
                      m.id === modelId;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          if (!activeProvider) return;
                          onChange(activeProvider.id, m.id);
                          setOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg text-xs text-left cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Cpu size={12} className="shrink-0 text-slate-400" />
                          <span className="truncate" title={m.name || m.id}>
                            {m.name || m.id}
                          </span>
                        </span>
                        {isSelected && <Check size={12} className="shrink-0 text-[#0131CD]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
