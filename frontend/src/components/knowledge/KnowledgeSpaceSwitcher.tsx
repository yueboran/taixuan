/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 知识空间切换器 (KnowledgeSpaceSwitcher)
 * 作为个人知识库的一级工作空间选择器，强化不同知识库（独立目录结构与文档列表）之间的边界感，
 * 采用紧凑型 Workspace Switcher 设计，不占用额外侧边栏空间。
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  BookOpen,
  ChevronsUpDown,
  Check,
  Plus,
  Edit2,
  Trash2,
  MoreHorizontal,
  Layers,
} from 'lucide-react';
import type { KnowledgeBase } from '../../hooks/useKnowledgeBase';

interface KnowledgeSpaceSwitcherProps {
  currentSpace: KnowledgeBase;
  spaces: KnowledgeBase[];
  iconMap: Record<string, React.ComponentType<{ size?: number; className?: string }>>;
  collapsed?: boolean;
  activeDocCount?: number;
  variant?: 'default' | 'header';
  onSelectSpace?: (kbId: string) => void;
  onCreateSpace?: () => void;
  onEditSpace?: (kb: KnowledgeBase) => void;
  onDeleteSpace?: (kb: KnowledgeBase) => void;
}

export const KnowledgeSpaceSwitcher: React.FC<KnowledgeSpaceSwitcherProps> = ({
  currentSpace,
  spaces,
  iconMap,
  collapsed = false,
  activeDocCount,
  variant = 'default',
  onSelectSpace,
  onCreateSpace,
  onEditSpace,
  onDeleteSpace,
}) => {
  const isHeader = variant === 'header';
  const [isOpen, setIsOpen] = useState(false);
  const [isManageOpen, setIsManageOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const CurrentIcon = iconMap[currentSpace.iconName] || BookOpen;

  // 点击外部自动关闭弹层
  useEffect(() => {
    if (!isOpen && !isManageOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setIsManageOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setIsManageOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, isManageOpen]);

  return (
    <div ref={containerRef} className="relative w-full flex items-center gap-1.5 min-w-0 select-none">
      {!collapsed ? (
        <>
          {/* 一级工作空间切换器主触发器 */}
          <button
            type="button"
            onClick={() => {
              setIsOpen((prev) => !prev);
              setIsManageOpen(false);
            }}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            title={`当前知识空间：${currentSpace.name}（点击切换或创建知识空间）`}
            className={`group flex-1 min-w-0 h-9 px-2 rounded-[10px] border transition-all duration-150 flex items-center justify-between gap-2 cursor-pointer text-left ${
              isHeader
                ? isOpen
                  ? 'bg-white/22 border-white/40 text-white shadow-xs'
                  : 'bg-white/12 border-white/20 hover:bg-white/20 hover:border-white/35 text-white'
                : isOpen
                  ? 'bg-[#E8EFFF] border-[#0131CD]/55 shadow-[0_0_0_2px_rgba(1,49,205,0.12)]'
                  : 'bg-[#E8EFFF]/45 border-[#E8EFFF] hover:bg-[#E8EFFF] hover:border-[#C9C5FF]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {/* 独立空间徽标容器 */}
              <div
                className={`w-6 h-6 rounded-[7px] flex items-center justify-center shrink-0 transition-colors ${
                  isHeader
                    ? 'bg-white/20 text-white'
                    : isOpen
                      ? 'bg-[#0131CD] text-[#B9FC01]'
                      : 'bg-white text-[#0131CD] border border-[#C9C5FF]/70 shadow-2xs'
                }`}
              >
                <CurrentIcon size={13.5} />
              </div>

              {/* 空间名称与空间切换语义提示 */}
              <div className="min-w-0 flex-1 flex items-center gap-1.5">
                <span className={`truncate text-[13.5px] font-semibold ${isHeader ? 'text-white' : 'text-[#080F35] group-hover:text-[#0131CD]'}`}>
                  {currentSpace.name}
                </span>
                {typeof activeDocCount === 'number' && (
                  <span
                    className={`text-[11px] font-medium px-1.5 py-0.2 rounded border shrink-0 tabular-nums ${
                      isHeader
                        ? 'text-white/90 bg-white/15 border-white/20'
                        : 'text-[#080F35]/70 bg-white/95 border-[#C9C5FF]/55'
                    }`}
                  >
                    {activeDocCount}
                  </span>
                )}
              </div>
            </div>

            {/* 明确的工作空间切换双向指示图标 */}
            <div className={`flex items-center gap-1 shrink-0 transition-colors ${isHeader ? 'text-white/75 group-hover:text-white' : 'text-[#080F35]/55 group-hover:text-[#0131CD]'}`}>
              <span className="text-[11px] font-medium hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity">
                切换
              </span>
              <ChevronsUpDown size={14} className="shrink-0" />
            </div>
          </button>

          {/* 当前空间设置按钮（紧凑独立图标，不挤占切换器主视觉） */}
          {(onEditSpace || onDeleteSpace) && (
            <button
              type="button"
              onClick={() => {
                setIsManageOpen((prev) => !prev);
                setIsOpen(false);
              }}
              aria-label="当前知识空间设置"
              title="当前知识空间设置（编辑 / 删除）"
              className={`w-8 h-9 rounded-[10px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isHeader
                  ? isManageOpen
                    ? 'bg-white/25 border-white/40 text-white'
                    : 'bg-white/10 border-white/15 hover:bg-white/20 text-white/85 hover:text-white'
                  : isManageOpen
                    ? 'bg-[#E8EFFF] border-[#0131CD]/45 text-[#0131CD]'
                    : 'bg-white border-transparent hover:bg-[#E8EFFF] hover:border-[#C9C5FF] text-[#080F35]/60 hover:text-[#0131CD]'
              }`}
            >
              <MoreHorizontal size={15} />
            </button>
          )}
        </>
      ) : (
        /* 折叠态：紧凑居中空间图标 */
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className={`w-full h-9 flex items-center justify-center rounded-[10px] border transition-colors cursor-pointer ${
            isOpen
              ? 'bg-[#E8EFFF] border-[#0131CD]/50 text-[#0131CD]'
              : 'bg-[#E8EFFF]/55 border-[#E8EFFF] hover:bg-[#E8EFFF] text-[#0131CD]'
          }`}
          title={`当前知识空间：${currentSpace.name}（点击切换）`}
        >
          <CurrentIcon size={16} />
        </button>
      )}

      {/* 当前知识空间快捷管理弹层 */}
      {isManageOpen && (
        <div className="absolute right-0 top-full mt-1.5 w-48 bg-white rounded-xl shadow-[0_12px_32px_rgba(8,15,53,0.16)] border border-[#C9C5FF]/65 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-1 text-[11px] font-semibold text-[#080F35]/70 border-b border-[#E8EFFF] flex items-center gap-1.5">
            <Layers size={12} className="text-[#0131CD]" />
            <span className="truncate">空间设置 · {currentSpace.name}</span>
          </div>
          {onEditSpace && (
            <button
              type="button"
              onClick={() => {
                setIsManageOpen(false);
                onEditSpace(currentSpace);
              }}
              className="w-full px-3 py-2 text-[12.5px] text-left text-[#080F35] hover:bg-[#E8EFFF] hover:text-[#0131CD] flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Edit2 size={13} className="text-[#0131CD]/60" />
              <span>编辑名称与图标</span>
            </button>
          )}
          {onDeleteSpace && (
            <button
              type="button"
              onClick={() => {
                setIsManageOpen(false);
                onDeleteSpace(currentSpace);
              }}
              className="w-full px-3 py-2 text-[12.5px] text-left text-[#080F35] hover:bg-[#080F35] hover:text-white flex items-center gap-2 cursor-pointer transition-colors group"
            >
              <Trash2 size={13} className="text-[#080F35]/60 group-hover:text-[#B9FC01]" />
              <span>删除当前空间</span>
            </button>
          )}
        </div>
      )}

      {/* 知识空间切换器弹出面板 */}
      {isOpen && (
        <div
          role="listbox"
          aria-label="切换知识空间"
          className="absolute left-0 top-full mt-1.5 w-[296px] bg-white rounded-xl shadow-[0_14px_36px_rgba(8,15,53,0.16)] border border-[#C9C5FF]/70 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150"
        >
          {/* 顶部说明栏 */}
          <div className="px-3 py-1.5 border-b border-[#E8EFFF] flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Layers size={12} className="text-[#0131CD]" />
              <span className="text-[11.5px] font-semibold text-[#080F35]">切换知识空间</span>
            </div>
            <span className="text-[11px] text-[#080F35]/55 tabular-nums">
              共 {spaces.length} 个独立空间
            </span>
          </div>

          {/* 空间列表 */}
          <div className="max-h-64 overflow-y-auto p-1.5 space-y-1">
            {spaces.map((space) => {
              const Icon = iconMap[space.iconName] || BookOpen;
              const isCurrent = space.id === currentSpace.id;

              return (
                <div
                  key={space.id}
                  role="option"
                  aria-selected={isCurrent}
                  onClick={() => {
                    onSelectSpace?.(space.id);
                    setIsOpen(false);
                  }}
                  className={`group w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]/60'
                      : 'text-[#080F35] hover:bg-[#E8EFFF]/55 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                        isCurrent
                          ? 'bg-[#0131CD] border-[#0131CD] text-[#B9FC01] shadow-2xs'
                          : 'bg-[#E8EFFF]/65 border-[#E8EFFF] text-[#080F35]/70 group-hover:text-[#0131CD]'
                      }`}
                    >
                      <Icon size={14} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate text-[13px] ${
                            isCurrent ? 'font-bold text-[#0131CD]' : 'font-medium text-[#080F35]'
                          }`}
                        >
                          {space.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#080F35]/60 truncate">
                        {space.description || '独立目录结构与文档空间'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {onEditSpace && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsOpen(false);
                          onEditSpace(space);
                        }}
                        className="p-1 rounded-md text-[#080F35]/45 hover:text-[#0131CD] hover:bg-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        title="编辑知识空间"
                      >
                        <Edit2 size={12} />
                      </button>
                    )}
                    {isCurrent && <Check size={14} className="text-[#0131CD] shrink-0" />}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 底部创建新知识空间入口 */}
          {onCreateSpace && (
            <div className="border-t border-[#E8EFFF] pt-1.5 mt-0.5 px-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onCreateSpace();
                }}
                className="w-full px-2.5 py-2 text-[12.5px] text-[#0131CD] hover:bg-[#E8EFFF] rounded-lg font-bold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Plus size={14} />
                <span>新建独立知识空间</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
