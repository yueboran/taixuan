/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 通用多级目录树形侧边栏与原生拖拽路径归档系统 (UniversalTreeSidebar)
 * 严格复刻图 2 标准设计规范：
 * 1. 顶部饱满紫色大胶囊新建按钮 + 新建根目录图标 + 折叠/展开控制
 * 2. 搜索框实时筛选与自动匹配
 * 3. 无限级嵌套目录树（展开/折叠、新建子目录、内联重命名、删除）
 * 4. 原生 HTML5 拖拽快速调整存放路径（文件夹高亮吸附、未归档根目录移出）
 * 5. 底部条目统计与“实时持久化”状态指示
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
  Folder,
  FolderOpen,
  FolderPlus,
  ChevronRight,
  ChevronDown,
  MoreVertical,
  Trash2,
  Edit2,
  Edit3,
  GripVertical,
  FolderInput,
  ArrowRightLeft,
  Check,
  Clock,
  Inbox,
  FileUp,
} from 'lucide-react';

export interface BaseTreeFolder {
  id: string;
  name: string;
  parentId?: string | null;
  createdAt: number;
  isExpanded?: boolean;
}

export interface UniversalTreeSidebarProps<T extends { id: string; title: string; folderId?: string | null }> {
  items: T[];
  folders: BaseTreeFolder[];
  activeId?: string;
  activeItemId?: string;
  isOpen?: boolean;
  isCollapsed?: boolean;
  onToggleOpen?: () => void;
  onToggleCollapse?: () => void;
  onSelectItem?: ((id: string) => void) | ((item: T) => void);
  onCreateNewItem?: (folderId?: string | null) => void;
  onAddNewItem?: () => void;
  onImportDocuments?: (targetFolderId?: string | null) => void;
  onDropImportFiles?: (files: FileList | File[], targetFolderId: string | null) => void;
  importTooltip?: string;
  onDeleteItem?: (id: string) => void;
  onEditItem?: (item: T) => void;
  // 目录操作
  onCreateFolder: (name: string, parentId?: string | null) => void;
  onRenameFolder: (id: string, newName: string) => void;
  onDeleteFolder: (id: string) => void;
  onToggleFolderExpand: (id: string) => void;
  onMoveItemToFolder: (itemId: string, targetFolderId: string | null) => void;
  otherSpaces?: Array<{ id: string; name: string }>;
  onMoveItemToSpace?: (itemId: string, targetSpaceId: string) => void | Promise<boolean | void>;
  onReorderItem?: (sourceId: string, targetId: string, position: 'before' | 'after') => void;
  onReorderFolder?: (sourceId: string, targetId: string, position: 'before' | 'after') => void;
  showToast?: (msg: string) => void;
  // 垃圾箱专属属性（可选）
  trashCount?: number;
  isTrashActive?: boolean;
  onOpenTrash?: () => void;
  // 文案与定制渲染插槽
  createBtnText?: string;
  newButtonText?: string;
  itemNoun?: string; // 例如 "篇日记", "个知识卡片", "篇研报", "位传记人物"
  searchPlaceholder?: string;
  renderItemIcon?: (item: T) => React.ReactNode;
  renderItemBadge?: (item: T) => React.ReactNode;
  renderItemSubtext?: (item: T) => React.ReactNode;
  renderItemTitle?: (item: T) => React.ReactNode;
  renderItemMeta?: (item: T) => React.ReactNode;
  renderItemTrailing?: (item: T) => React.ReactNode;
  title?: string;
  subtitle?: string;
  folderPlaceholder?: string;
  emptyStateText?: string;
  storageKey?: string;
}

export function UniversalTreeSidebar<T extends { id: string; title: string; folderId?: string | null }>({
  items,
  folders,
  activeId,
  activeItemId,
  isOpen,
  isCollapsed,
  onToggleOpen,
  onToggleCollapse,
  onSelectItem,
  onCreateNewItem,
  onAddNewItem,
  onImportDocuments,
  onDropImportFiles,
  importTooltip = '导入文档到未归档',
  onDeleteItem = () => {},
  onEditItem,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onToggleFolderExpand,
  onMoveItemToFolder,
  otherSpaces,
  onMoveItemToSpace,
  onReorderItem,
  onReorderFolder,
  showToast = () => {},
  trashCount,
  isTrashActive = false,
  onOpenTrash,
  createBtnText,
  newButtonText,
  itemNoun = '条目',
  searchPlaceholder = '搜索名称、内容或标签...',
  renderItemIcon,
  renderItemBadge,
  renderItemSubtext,
  renderItemTitle,
  renderItemMeta,
  renderItemTrailing,
}: UniversalTreeSidebarProps<T>) {
  // 安全解析展开状态：默认展开 true
  const resolvedIsOpen = isOpen !== undefined ? isOpen : (isCollapsed !== undefined ? !isCollapsed : true);
  const resolvedToggleOpen = onToggleOpen || onToggleCollapse || (() => {});
  const resolvedActiveId = isTrashActive ? '' : (activeId || activeItemId || '');
  const resolvedCreateBtnText = createBtnText || newButtonText || '新建条目';

  // 未归档条目分组折叠状态（支持记忆偏好）
  const [isUnclassifiedExpanded, setIsUnclassifiedExpanded] = useState<boolean>(() => {
    try {
      return localStorage.getItem('taixuan-tree-unclassified-expanded') !== 'false';
    } catch {
      return true;
    }
  });

  const handleToggleUnclassified = () => {
    setIsUnclassifiedExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('taixuan-tree-unclassified-expanded', String(next));
      } catch {
        // 忽略存储异常
      }
      return next;
    });
  };

  // 当选中文档发生变化（如打开笔记、点击内部链接跳转）时，自动展开所属各级父目录或未归档收件箱，并平滑滚动至对应位置
  const lastFocusedActiveIdRef = useRef<string>('');
  useEffect(() => {
    if (!resolvedActiveId) {
      lastFocusedActiveIdRef.current = '';
      return;
    }
    const isNewActive = lastFocusedActiveIdRef.current !== resolvedActiveId;
    if (!isNewActive) return;

    const activeItem = items.find((t) => t.id === resolvedActiveId);
    if (!activeItem) return;
    lastFocusedActiveIdRef.current = resolvedActiveId;

    // 1. 追溯并自动展开所属祖先目录
    if (activeItem.folderId && folders.some((f) => f.id === activeItem.folderId)) {
      let currentFolderId: string | null | undefined = activeItem.folderId;
      const visited = new Set<string>();
      while (currentFolderId && !visited.has(currentFolderId)) {
        visited.add(currentFolderId);
        const targetFolder = folders.find((f) => f.id === currentFolderId);
        if (!targetFolder) break;
        if (targetFolder.isExpanded === false) {
          onToggleFolderExpand(targetFolder.id);
        }
        currentFolderId = targetFolder.parentId;
      }
    } else if (!isUnclassifiedExpanded) {
      // 2. 若位于未归档收件箱且处于收起状态，自动展开
      setIsUnclassifiedExpanded(true);
    }

    // 3. 延迟一帧等待展开 DOM 渲染完毕后平滑滚动至可视区域
    const timer = setTimeout(() => {
      const targetEl = document.querySelector(`[data-tree-item-id="${resolvedActiveId}"]`) as HTMLElement | null;
      if (targetEl && typeof targetEl.scrollIntoView === 'function') {
        targetEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [resolvedActiveId, items, folders, isUnclassifiedExpanded, onToggleFolderExpand]);

  const handleTriggerCreate = (folderId?: string | null) => {
    if (onCreateNewItem) {
      onCreateNewItem(folderId);
    } else if (onAddNewItem) {
      onAddNewItem();
    }
  };

  const handleTriggerSelect = (item: T) => {
    if (!onSelectItem) return;
    try {
      (onSelectItem as (id: string) => void)(item.id);
    } catch {
      (onSelectItem as (i: T) => void)(item);
    }
  };

  // 搜索关键字
  const [searchKeyword, setSearchKeyword] = useState('');

  // 正在拖拽的条目 ID
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);
  const [draggingFolderId, setDraggingFolderId] = useState<string | null>(null);
  const [reorderTarget, setReorderTarget] = useState<{
    kind: 'folder' | 'item'; id: string; position: 'before' | 'after';
  } | null>(null);
  const dropPosition = (event: React.DragEvent<HTMLElement>): 'before' | 'after' => {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientY > rect.top + rect.height / 2 ? 'after' : 'before';
  };
  const clearDrag = () => {
    setDraggingItemId(null);
    setDraggingFolderId(null);
    setDragOverTargetId(null);
    setReorderTarget(null);
  };
  // 当前鼠标拖拽悬停的目标放置区域（文件夹 ID 或 '__root__'）
  const [dragOverTargetId, setDragOverTargetId] = useState<string | null>(null);

  // 内联创建目录状态：parentId (null 表示根级，string 表示子级，undefined 表示关闭)
  const [creatingParentId, setCreatingParentId] = useState<string | null | undefined>(undefined);
  const [creatingNameInput, setCreatingNameInput] = useState('');

  // 内联重命名目录状态
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderInput, setRenameFolderInput] = useState('');

  // 目录与条目的浮动三点菜单状态
  const [activeMenuItemId, setActiveMenuItemId] = useState<string | null>(null);
  const [activeMenuFolderId, setActiveMenuFolderId] = useState<string | null>(null);

  // 快捷移动路径的弹出子菜单
  const [movingItemId, setMovingItemId] = useState<string | null>(null);
  const [movingSpaceItemId, setMovingSpaceItemId] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const createFolderContainerRef = useRef<HTMLDivElement | null>(null);

  // 监听点击外部：若新建目录时未输入任何内容，点击其它地方自动取消创建
  useEffect(() => {
    if (creatingParentId === undefined) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        createFolderContainerRef.current &&
        !createFolderContainerRef.current.contains(e.target as Node)
      ) {
        if (!creatingNameInput.trim()) {
          setCreatingParentId(undefined);
          setCreatingNameInput('');
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [creatingParentId, creatingNameInput]);

  // 全局点击监听关闭三点菜单
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActiveMenuItemId(null);
        setActiveMenuFolderId(null);
        setMovingItemId(null);
        setMovingSpaceItemId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // 拖拽释放处理
  const handleDropToFolder = (targetFolderId: string | null, targetName: string) => {
    if (!draggingItemId) return;
    const dragged = items.find((t) => t.id === draggingItemId);
    onMoveItemToFolder(draggingItemId, targetFolderId);
    showToast(`已将《${dragged?.title || '条目'}》移动至【${targetName}】`);
    setDraggingItemId(null);
    setDragOverTargetId(null);
  };

  // 提交新建目录
  const handleSaveNewFolder = () => {
    if (creatingNameInput.trim()) {
      onCreateFolder(creatingNameInput.trim(), creatingParentId);
      showToast(`已创建目录「${creatingNameInput.trim()}」`);
    }
    setCreatingParentId(undefined);
    setCreatingNameInput('');
  };

  // 提交重命名目录
  const handleSaveRenameFolder = (folderId: string) => {
    if (renameFolderInput.trim()) {
      onRenameFolder(folderId, renameFolderInput.trim());
      showToast('已修改目录名称');
    }
    setRenamingFolderId(null);
  };

  // 递归计算某个目录（包括其所有深层子目录）包含的全部条目数量
  const getFolderTotalCount = (folderId: string): number => {
    const directCount = items.filter((t) => t.folderId === folderId).length;
    const childFolders = folders.filter((f) => f.parentId === folderId);
    const childTotal = childFolders.reduce((sum, cf) => sum + getFolderTotalCount(cf.id), 0);
    return directCount + childTotal;
  };

  // 搜索过滤匹配的条目
  const isItemMatching = (item: T): boolean => {
    if (!searchKeyword.trim()) return true;
    const kw = searchKeyword.trim().toLowerCase();
    return item.title.toLowerCase().includes(kw);
  };

  // 顶级根目录与未归档条目
  const rootFolders = useMemo(() => folders.filter((f) => !f.parentId), [folders]);
  const unclassifiedItems = useMemo(
    () =>
      items.filter((t) => {
        if (!t.folderId) return true;
        return !folders.some((f) => f.id === t.folderId);
      }),
    [items, folders]
  );

  // 侧边栏收起时的极简模式（复刻太玄演阵收起态 w-14 样式）
  if (!resolvedIsOpen) {
    return (
      <div className="universal-tree-sidebar h-full w-14 shrink-0 bg-white border-r border-[#E8EFFF] flex flex-col select-none transition-all duration-300 overflow-hidden">
        <div className="p-3 border-b border-[#E8EFFF] flex flex-col items-center gap-2 bg-[#E8EFFF]">
          <button
            type="button"
            onClick={() => handleTriggerCreate(null)}
            title={resolvedCreateBtnText}
            className="w-10 h-10 rounded-full bg-[#080F35] hover:bg-[#080F35] text-white flex items-center justify-center shadow-xs cursor-pointer transition-all"
          >
            <Plus size={18} />
          </button>
          <button
            type="button"
            onClick={resolvedToggleOpen}
            title="展开目录树"
            className="p-2 rounded-xl text-[#080F35/65] hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors cursor-pointer"
          >
            <PanelLeftOpen size={16} />
          </button>
        </div>
      </div>
    );
  }


  // 递归渲染文件夹节点组件
  const renderFolderNode = (folder: BaseTreeFolder, depth: number = 0) => {
    const isExpanded = folder.isExpanded !== false;
    const childFolders = folders.filter((f) => f.parentId === folder.id);
    const folderItems = items.filter((t) => t.folderId === folder.id);
    const filteredFolderItems = folderItems.filter(isItemMatching);
    const totalCount = getFolderTotalCount(folder.id);
    const isDropOver = dragOverTargetId === folder.id;

    // 如果搜索有关键字，且当前目录及子孙目录均无匹配项，则收起隐藏
    const hasMatchingDescendants =
      filteredFolderItems.length > 0 ||
      childFolders.some((cf) => getFolderTotalCount(cf.id) > 0);
    if (searchKeyword.trim() && !hasMatchingDescendants) {
      return null;
    }

    const isRootGroup = depth === 0;
    const hasChildren = childFolders.length > 0 || filteredFolderItems.length > 0 || creatingParentId === folder.id;

    return (
      <div
        key={folder.id}
        className={`relative select-none ${isRootGroup ? 'tree-group-card' : ''}`}
      >
        {/* 文件夹主控条目：一级目录使用浅蓝灰分组标题栏 */}
        <div
          draggable={!!onReorderFolder && renamingFolderId !== folder.id}
          title={onReorderFolder ? '拖动调整同级文件夹顺序' : undefined}
          data-drop-position={reorderTarget?.kind === 'folder' && reorderTarget.id === folder.id ? reorderTarget.position : undefined}
          data-dragging={draggingFolderId === folder.id}
          onDragStart={(e) => {
            e.stopPropagation();
            e.dataTransfer.setData('text/plain', `folder:${folder.id}`);
            e.dataTransfer.effectAllowed = 'move';
            setDraggingFolderId(folder.id);
            setDraggingItemId(null);
          }}
          onDragEnd={clearDrag}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (draggingFolderId && onReorderFolder) {
              const source = folders.find(f => f.id === draggingFolderId);
              setReorderTarget(source && source.id !== folder.id &&
                (source.parentId || null) === (folder.parentId || null)
                ? { kind: 'folder', id: folder.id, position: dropPosition(e) } : null);
            } else if (draggingItemId || (onDropImportFiles && e.dataTransfer?.types?.includes('Files'))) {
              setReorderTarget(null);
              setDragOverTargetId(folder.id);
            }
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (dragOverTargetId === folder.id) {
              setDragOverTargetId(null);
            }
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setReorderTarget(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (onDropImportFiles && e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
              setDragOverTargetId(null);
              setReorderTarget(null);
              onDropImportFiles(e.dataTransfer.files, folder.id);
              return;
            }
            if (draggingFolderId) {
              const source = folders.find(f => f.id === draggingFolderId);
              if (source && source.id !== folder.id &&
                  (source.parentId || null) === (folder.parentId || null) && onReorderFolder) {
                onReorderFolder(source.id, folder.id, reorderTarget?.id === folder.id ? reorderTarget.position : dropPosition(e));
                showToast('已调整同级文件夹顺序');
              }
              clearDrag();
            } else {
              handleDropToFolder(folder.id, folder.name);
            }
          }}
          className={`tree-folder-row group flex items-center justify-between px-2.5 py-1.5 text-[14px] font-semibold cursor-pointer transition-colors ${
            isRootGroup
              ? `tree-group-header ${isExpanded && hasChildren ? 'rounded-t-[8px] border-b border-[#E8EFFF]' : 'rounded-[8px]'}`
              : 'rounded-[7px] hover:bg-[#E8EFFF] text-[#080F35]'
          } ${
            isDropOver
              ? '!bg-[#E8EFFF] ring-1 ring-dashed ring-[#0131CD] text-[#0131CD]'
              : ''
          }`}
        >
          {/* 左侧：折叠箭头 + 图标 + 名称 + 数量 */}
          <div
            className="flex items-center gap-1.5 flex-1 min-w-0"
            onClick={() => onToggleFolderExpand(folder.id)}
          >
            <button
              type="button"
              className="p-0.5 rounded text-[#080F35]/45 hover:text-[#080F35]/72 transition-colors shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFolderExpand(folder.id);
              }}
            >
              {isExpanded ? (
                <ChevronDown size={14} className="text-[#080F35]/58" />
              ) : (
                <ChevronRight size={14} className="text-[#080F35]/45" />
              )}
            </button>

            {isExpanded ? (
              <FolderOpen size={15} className="text-[#0131CD] shrink-0" />
            ) : (
              <Folder size={15} className="text-[#0131CD] shrink-0" />
            )}

            {/* 内联重命名或正常展示名称 */}
            {renamingFolderId === folder.id ? (
              <input
                type="text"
                autoFocus
                value={renameFolderInput}
                onChange={(e) => setRenameFolderInput(e.target.value)}
                onBlur={() => handleSaveRenameFolder(folder.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveRenameFolder(folder.id);
                  if (e.key === 'Escape') setRenamingFolderId(null);
                }}
                onClick={(e) => e.stopPropagation()}
                className="flex-1 min-w-0 w-full px-1.5 py-0.5 text-xs bg-white border border-[#0131CD] rounded outline-none text-[#080F35]"
              />
            ) : (
              <>
                <span className="tree-folder-name truncate text-[#080F35] text-[14px] font-semibold leading-normal" title={folder.name}>{folder.name}</span>
                <span className="tree-folder-count text-[11.5px] text-[#080F35/65] bg-white/80 px-1.5 py-0.2 rounded-md border border-[#E8EFFF]/80 font-medium shrink-0 tabular-nums">
                  {totalCount}
                </span>
              </>
            )}
          </div>

          {/* 右侧悬浮快捷操作菜单（重命名状态下隐藏，防止遮挡穿模） */}
          {renamingFolderId !== folder.id && (
          <div className="tree-folder-actions flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
            {/* 新建子条目 */}
            <button
              type="button"
              title={`在此目录下新建${itemNoun}`}
              onClick={(e) => {
                e.stopPropagation();
                onCreateNewItem(folder.id);
              }}
              className="p-1 rounded text-[#080F35]/45 hover:text-[var(--notebook-action,#0131CD)] hover:bg-white transition-colors"
            >
              <Plus size={13} />
            </button>

            {/* 更多菜单按钮 */}
            <button
              type="button"
              title="目录设置"
              onClick={(e) => {
                e.stopPropagation();
                setActiveMenuFolderId(activeMenuFolderId === folder.id ? null : folder.id);
                setActiveMenuItemId(null);
              }}
              className="p-1 rounded text-[#080F35]/45 hover:text-[#080F35]/72 hover:bg-white transition-colors"
            >
              <MoreVertical size={13} />
            </button>
          </div>
          )}
        </div>

        {/* 目录操作浮动菜单 */}
        {activeMenuFolderId === folder.id && (
          <div
            ref={menuRef}
            className="absolute right-2 top-8 z-50 w-36 bg-white rounded-lg shadow-lg border border-[#C9C5FF] py-1 text-xs text-[#080F35]/72"
          >
            <button
              type="button"
              onClick={() => {
                setCreatingParentId(folder.id);
                setCreatingNameInput('');
                setActiveMenuFolderId(null);
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#E8EFFF] text-left"
            >
              <FolderPlus size={13} className="text-[#080F35]/58" />
              <span>新建子目录</span>
            </button>
            {onImportDocuments && (
              <button
                type="button"
                onClick={() => {
                  setActiveMenuFolderId(null);
                  onImportDocuments(folder.id);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#E8EFFF] text-left text-[#0131CD] font-medium"
              >
                <FileUp size={13} className="text-[#0131CD]" />
                <span>导入文档</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setRenamingFolderId(folder.id);
                setRenameFolderInput(folder.name);
                setActiveMenuFolderId(null);
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#E8EFFF] text-left"
            >
              <Edit2 size={13} className="text-[#080F35]/58" />
              <span>重命名</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteFolder(folder.id);
                setActiveMenuFolderId(null);
                showToast(`已删除目录「${folder.name}」`);
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#E8EFFF] text-[#080F35] text-left border-t border-[#E8EFFF]"
            >
              <Trash2 size={13} />
              <span>删除目录</span>
            </button>
          </div>
        )}

        {/* 内联创建子目录输入框 */}
        {creatingParentId === folder.id && (
          <div
            ref={createFolderContainerRef}
            className="flex items-center gap-1.5 py-1 px-2 my-0.5 rounded-lg bg-white border-2 border-[#0131CD] shadow-xs"
            style={{ paddingLeft: `${(depth + 1) * 14 + 8}px` }}
          >
            <FolderPlus size={14} className="text-[#0131CD] shrink-0" />
            <input
              type="text"
              autoFocus
              placeholder="子目录名称..."
              value={creatingNameInput}
              onChange={(e) => setCreatingNameInput(e.target.value)}
              onBlur={(e) => {
                if (createFolderContainerRef.current?.contains(e.relatedTarget as Node)) {
                  return;
                }
                if (!creatingNameInput.trim()) {
                  setCreatingParentId(undefined);
                  setCreatingNameInput('');
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (creatingNameInput.trim()) {
                    handleSaveNewFolder();
                  } else {
                    setCreatingParentId(undefined);
                    setCreatingNameInput('');
                  }
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setCreatingParentId(undefined);
                  setCreatingNameInput('');
                }
              }}
              className="flex-1 min-w-0 px-1 py-0.5 text-xs text-[#080F35] placeholder:text-[#080F35/45] bg-transparent border-none outline-none"
            />
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleSaveNewFolder}
                className="w-5 h-5 rounded bg-[#0131CD] text-white hover:bg-[#0131CD] flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                title="回车创建子目录 (Enter)"
              >
                <Check size={11} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setCreatingParentId(undefined);
                  setCreatingNameInput('');
                }}
                className="w-5 h-5 rounded bg-[#E8EFFF] text-[#080F35/65] hover:text-[#080F35] hover:bg-[#E8EFFF] flex items-center justify-center transition-colors cursor-pointer"
                title="取消创建 (Esc)"
              >
                <X size={11} strokeWidth={2.5} />
              </button>
            </div>
          </div>
        )}

        {/* 展开内容：带细线树状连接线的嵌套子目录与条目 */}
        {isExpanded && (childFolders.length > 0 || filteredFolderItems.length > 0) && (
          <div className="tree-branch-list space-y-0.5">
            {childFolders.map((child) => (
              <div key={child.id} className="tree-branch-node">
                {renderFolderNode(child, depth + 1)}
              </div>
            ))}
            {filteredFolderItems.map((item) => (
              <div key={item.id} className="tree-branch-node">
                {renderTreeItem(item, depth + 1)}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // 渲染单个条目（支持拖拽）
  const renderTreeItem = (item: T, depth: number = 0) => {
    const isActive = item.id === resolvedActiveId;
    const isDragging = draggingItemId === item.id;

    const hasSubMeta = Boolean(renderItemBadge || renderItemSubtext || renderItemMeta);

    return (
      <div
        key={item.id}
        data-tree-item-id={item.id}
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.setData('text/plain', item.id);
          try {
            e.dataTransfer.setData(
              'application/json',
              JSON.stringify({
                type: 'knowledge-card',
                id: item.id,
                title: item.title,
                date: (item as any).date,
                tags: (item as any).tags,
                folderId: item.folderId || null,
              })
            );
          } catch {
            /* 忽略序列化失败 */
          }
          e.dataTransfer.effectAllowed = 'copyMove';
          setDraggingItemId(item.id);
          setDraggingFolderId(null);
        }}
        onDragEnd={clearDrag}
        data-drop-position={reorderTarget?.kind === 'item' && reorderTarget.id === item.id ? reorderTarget.position : undefined}
        onDragOver={(e) => {
          const source = items.find(node => node.id === draggingItemId);
          if (!onReorderItem || !source || source.id === item.id ||
              (source.folderId || null) !== (item.folderId || null)) return;
          e.preventDefault();
          e.stopPropagation();
          setDragOverTargetId(null);
          setReorderTarget({ kind: 'item', id: item.id, position: dropPosition(e) });
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setReorderTarget(null);
        }}
        onDrop={(e) => {
          if (!onReorderItem || !draggingItemId) return;
          e.preventDefault();
          e.stopPropagation();
          const source = items.find(node => node.id === draggingItemId);
          if (source && source.id !== item.id &&
              (source.folderId || null) === (item.folderId || null)) {
            onReorderItem(source.id, item.id, reorderTarget?.id === item.id ? reorderTarget.position : dropPosition(e));
            showToast('已调整同级笔记顺序');
          }
          clearDrag();
        }}
        onClick={() => handleTriggerSelect(item)}
        data-tree-item-active={isActive}
        title={item.title}
        className={`group relative flex items-center justify-between rounded-[7px] px-2 py-1.5 min-h-[38px] cursor-pointer transition-all border ${
          isActive
            ? 'bg-[#E8EFFF] text-[#0131CD] font-semibold border-transparent shadow-[inset_3px_0_0_#0131CD]'
            : 'text-[#080F35/85] hover:bg-[#E8EFFF] border-transparent'
        } ${isDragging ? 'opacity-40 scale-98' : 'opacity-100'}`}
      >
        {/* 左侧主体：拖拽抓手 + 简洁线性图标 + 最多两行完整标题 */}
        <div className="flex items-start gap-1.5 flex-1 min-w-0 pr-1.5">
          {/* 拖动抓手与图标 */}
          <div className="flex items-center gap-0.5 shrink-0 pt-[2px]">
            <span
              className="cursor-grab opacity-0 group-hover:opacity-60 hover:opacity-100 transition-opacity text-[#080F35/65] -ml-1"
              title="拖拽可快速调整归档路径"
            >
              <GripVertical size={12} />
            </span>
            {renderItemIcon && (
              <span
                className={`tree-item-icon-wrap flex items-center justify-center shrink-0 transition-colors ${
                  isActive ? 'text-[#0131CD]' : 'text-[#080F35/65] group-hover:text-[#080F35/75]'
                }`}
              >
                {renderItemIcon(item)}
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <span
              className={`tree-item-title line-clamp-2 break-words text-[13.5px] leading-[1.38] ${
                isActive ? 'text-[#0131CD] font-semibold' : 'text-[#080F35/85] font-medium'
              }`}
            >
              {renderItemTitle ? renderItemTitle(item) : item.title}
            </span>

            {/* 可选副文本/状态徽标（仅在提供插槽时占空间，保持紧凑） */}
            {hasSubMeta && (
              <div className="tree-item-meta flex items-center gap-2 mt-0.5 text-[12px] font-normal text-[#080F35/65]">
                {renderItemBadge && renderItemBadge(item)}
                {renderItemSubtext && renderItemSubtext(item)}
                {renderItemMeta && renderItemMeta(item)}
              </div>
            )}
          </div>
        </div>

        {/* 右侧：辅助信息（如日期）与悬浮三点菜单操作 */}
        <div className="flex items-center gap-1 shrink-0">
          {renderItemTrailing && (
            <span
              className={`text-[11.5px] font-normal tabular-nums transition-opacity ${
                isActive ? 'text-[#0131CD]/80' : 'text-[#080F35/45]'
              } ${activeMenuItemId === item.id ? 'hidden' : 'group-hover:hidden'}`}
            >
              {renderItemTrailing(item)}
            </span>
          )}
          <button
            type="button"
            title="更多操作"
            onClick={(e) => {
              e.stopPropagation();
              setActiveMenuItemId(activeMenuItemId === item.id ? null : item.id);
              setActiveMenuFolderId(null);
            }}
            className={`p-1 rounded-md text-[#080F35/65] hover:text-[#080F35] hover:bg-[#E8EFFF]/70 transition-all cursor-pointer ${
              activeMenuItemId === item.id
                ? 'opacity-100 flex'
                : renderItemTrailing
                  ? 'hidden group-hover:flex opacity-100'
                  : isActive
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            <MoreVertical size={13} />
          </button>
        </div>

        {/* 条目浮动操作菜单 */}
        {activeMenuItemId === item.id && (
          <div
            ref={menuRef}
            className="absolute right-2 top-8 z-50 w-44 bg-white rounded-2xl shadow-xl border border-[#E8EFFF] py-1.5 text-xs text-[#080F35/85]"
            onClick={(e) => e.stopPropagation()}
          >
            {onEditItem && (
              <button
                type="button"
                onClick={() => {
                  onEditItem(item);
                  setActiveMenuItemId(null);
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#E8EFFF] hover:text-[#0131CD] text-left transition-colors cursor-pointer"
              >
                <Edit3 size={13} className="text-[#080F35/65]" />
                <span>编辑属性</span>
              </button>
            )}

            {/* 快速移动路径子菜单开关 */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setMovingItemId(movingItemId === item.id ? null : item.id);
                  setMovingSpaceItemId(null);
                }}
                className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#E8EFFF] hover:text-[#0131CD] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <FolderInput size={13} className="text-[#080F35/65]" />
                  <span>移动至文件夹...</span>
                </div>
                <ChevronRight size={12} className="text-[#080F35/65]" />
              </button>

              {movingItemId === item.id && (
                <div className="p-1 bg-[#E8EFFF] border-t border-b border-[#E8EFFF] max-h-40 overflow-y-auto space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onMoveItemToFolder(item.id, null);
                      showToast(`已将《${item.title}》移至根目录未归档`);
                      setActiveMenuItemId(null);
                      setMovingItemId(null);
                    }}
                    className="w-full px-2 py-1 text-left rounded-lg hover:bg-[#E8EFFF] text-[11px] text-[#080F35/85] truncate cursor-pointer"
                  >
                    📂 移出至根目录
                  </button>
                  {folders.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        onMoveItemToFolder(item.id, f.id);
                        showToast(`已移动至「${f.name}」`);
                        setActiveMenuItemId(null);
                        setMovingItemId(null);
                      }}
                      className="w-full px-2 py-1 text-left rounded-lg hover:bg-[#E8EFFF] text-[11px] text-[#080F35/85] truncate cursor-pointer"
                    >
                      📁 {f.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 移动至其他知识空间的未归档 */}
            {otherSpaces && otherSpaces.length > 0 && onMoveItemToSpace && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setMovingSpaceItemId(movingSpaceItemId === item.id ? null : item.id);
                    setMovingItemId(null);
                  }}
                  className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#E8EFFF] hover:text-[#0131CD] text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <ArrowRightLeft size={13} className="text-[#080F35/65]" />
                    <span>移动至其他空间...</span>
                  </div>
                  <ChevronRight size={12} className="text-[#080F35/65]" />
                </button>

                {movingSpaceItemId === item.id && (
                  <div className="p-1 bg-[#E8EFFF] border-t border-b border-[#E8EFFF] max-h-40 overflow-y-auto space-y-0.5">
                    <div className="px-2 py-0.5 text-[10px] text-[#080F35/45]">
                      移入目标空间的「未归档」
                    </div>
                    {otherSpaces.map((space) => (
                      <button
                        key={space.id}
                        type="button"
                        onClick={() => {
                          onMoveItemToSpace(item.id, space.id);
                          setActiveMenuItemId(null);
                          setMovingSpaceItemId(null);
                        }}
                        className="w-full px-2 py-1 text-left rounded-lg hover:bg-[#E8EFFF] text-[11px] text-[#080F35/85] truncate cursor-pointer flex items-center justify-between gap-1"
                        title={`移至「${space.name}」的未归档`}
                      >
                        <span className="truncate">📦 {space.name}</span>
                        <span className="text-[10px] text-[#080F35/45] shrink-0">未归档</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="my-1 border-t border-[#E8EFFF]" />

            <button
              type="button"
              onClick={() => {
                onDeleteItem(item.id);
                setActiveMenuItemId(null);
                showToast(`已删除《${item.title}》`);
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[#E8EFFF] text-[#080F35] text-left transition-colors cursor-pointer"
            >
              <Trash2 size={13} />
              <span>删除该条目</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="universal-tree-sidebar h-full w-full bg-white border-r border-[#E8EFFF] flex flex-col select-none transition-all duration-300 overflow-hidden">
      {/* 侧栏顶部操作栏：精致硬朗圆角与太玄天青板岩深色微渐变 */}
      <div className="tree-controls p-3 border-b border-[#E8EFFF] flex items-center gap-2 bg-[#E8EFFF]">
        <button
          type="button"
          onClick={() => handleTriggerCreate(null)}
          className="flex-1 min-w-0 py-2 px-4 rounded-full bg-[#080F35] hover:bg-[#080F35] active:bg-[#080F35] active:scale-[0.98] text-white text-[14px] font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap"
        >
          <Plus size={14} className="shrink-0 stroke-[2.5]" />
          <span className="truncate tracking-wide">{resolvedCreateBtnText}</span>
        </button>

        {/* 导入多格式文档到未归档按钮 */}
        {onImportDocuments && (
          <button
            type="button"
            onClick={() => onImportDocuments(null)}
            title={importTooltip}
            aria-label="导入文档到未归档"
            className="p-2 rounded-xl border border-[#E8EFFF] bg-white hover:bg-[#E8EFFF] hover:border-[#C9C5FF] text-[#080F35]/65 hover:text-[#0131CD] shadow-2xs transition-all cursor-pointer shrink-0"
          >
            <FileUp size={15} />
          </button>
        )}

        {/* 新建根目录图标按钮 */}
        <button
          type="button"
          onClick={() => {
            setCreatingParentId(null);
            setCreatingNameInput('');
          }}
          title="新建根目录"
          className="p-2 rounded-xl border border-[#E8EFFF] bg-white hover:bg-[#E8EFFF] hover:border-[#C9C5FF] text-[#080F35]/65 hover:text-[#0131CD] shadow-2xs transition-all cursor-pointer shrink-0"
        >
          <FolderPlus size={15} />
        </button>

        {/* 收起侧边栏按钮 */}
        <button
          type="button"
          onClick={resolvedToggleOpen}
          title="收起侧边栏"
          className="p-2 rounded-xl border border-[#E8EFFF] bg-white hover:bg-[#E8EFFF] hover:border-[#C9C5FF] text-[#080F35]/65 hover:text-[#0131CD] shadow-2xs transition-all cursor-pointer shrink-0"
        >
          <PanelLeftClose size={15} />
        </button>
      </div>

      {/* 展开态下的搜索过滤框 */}
      <div className="px-3 pt-3 pb-1">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#080F35]/65"
          />
          <input
            type="text"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-8.5 pr-8 py-2 rounded-xl bg-[#E8EFFF] border border-[#E8EFFF] focus:border-[#C9C5FF] focus:bg-white text-[14px] text-[#080F35] placeholder:text-[13px] placeholder:text-[#080F35/45] outline-hidden shadow-2xs transition-all"
          />
          {searchKeyword && (
            <button
              type="button"
              onClick={() => setSearchKeyword('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#080F35/65] hover:text-[#080F35] cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 根级新建文件夹内联输入 */}
      {creatingParentId === null && (
        <div
          ref={createFolderContainerRef}
          className="mx-2.5 mt-2 px-2.5 py-1.5 bg-white border-2 border-[#0131CD] rounded-xl flex items-center gap-1.5 shadow-sm animate-in fade-in zoom-in-95 duration-150"
        >
          <FolderPlus size={15} className="text-[#0131CD] shrink-0 ml-0.5" />
          <input
            type="text"
            autoFocus
            placeholder="根目录名称..."
            value={creatingNameInput}
            onChange={(e) => setCreatingNameInput(e.target.value)}
            onBlur={(e) => {
              if (createFolderContainerRef.current?.contains(e.relatedTarget as Node)) {
                return;
              }
              if (!creatingNameInput.trim()) {
                setCreatingParentId(undefined);
                setCreatingNameInput('');
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (creatingNameInput.trim()) {
                  handleSaveNewFolder();
                } else {
                  setCreatingParentId(undefined);
                  setCreatingNameInput('');
                }
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setCreatingParentId(undefined);
                setCreatingNameInput('');
              }
            }}
            className="flex-1 min-w-0 px-1 py-0.5 text-xs text-[#080F35] placeholder:text-[#080F35/45] bg-transparent border-none outline-none"
          />
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleSaveNewFolder}
              className="w-6 h-6 rounded-md bg-[#0131CD] hover:bg-[#0131CD] text-white flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
              title="回车创建根目录 (Enter)"
            >
              <Check size={13} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setCreatingParentId(undefined);
                setCreatingNameInput('');
              }}
              className="w-6 h-6 rounded-md bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35/65] hover:text-[#080F35] flex items-center justify-center transition-colors cursor-pointer"
              title="取消创建 (Esc)"
            >
              <X size={13} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      )}

      {/* 多级树滚动主容器（轻量分组卡片 + 12px 间距 + 细线滚动条） */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2.5 space-y-3 notebook-thin-scrollbar">
        {/* 多级文件夹渲染 */}
        {rootFolders.map((folder) => renderFolderNode(folder, 0))}

        {/* 独立未归档笔记收件箱（低饱和度暖色图标区分，拖拽提示仅在拖拽时显现） */}
        {(unclassifiedItems.length > 0 || draggingItemId !== null) && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (draggingItemId || (onDropImportFiles && e.dataTransfer?.types?.includes('Files'))) {
                setDragOverTargetId('__root__');
              }
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (dragOverTargetId === '__root__') {
                setDragOverTargetId(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (onDropImportFiles && e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
                setDragOverTargetId(null);
                onDropImportFiles(e.dataTransfer.files, null);
                return;
              }
              handleDropToFolder(null, '未归档收件箱');
            }}
            className={`tree-inbox-card transition-all ${
              dragOverTargetId === '__root__'
                ? '!bg-[#E8EFFF] ring-1 ring-dashed ring-[#0131CD]'
                : ''
            }`}
          >
            <div
              onClick={handleToggleUnclassified}
              className={`tree-inbox-header px-2.5 py-2 flex items-center justify-between select-none cursor-pointer transition-colors ${
                (isUnclassifiedExpanded || searchKeyword.trim()) && unclassifiedItems.length > 0
                  ? 'rounded-t-[8px] border-b border-[#C9C5FF]/40'
                  : 'rounded-[8px]'
              }`}
              title={isUnclassifiedExpanded ? '点击折叠未归档收件箱' : '点击展开未归档收件箱'}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                {isUnclassifiedExpanded || searchKeyword.trim() ? (
                  <ChevronDown size={14} className="text-[#0131CD]/70 shrink-0" />
                ) : (
                  <ChevronRight size={14} className="text-[#0131CD]/70 shrink-0" />
                )}
                <Inbox size={15} className="text-[#0131CD] shrink-0" />
                <span className="text-[14px] font-semibold text-[#080F35] truncate">
                  未归档收件箱
                </span>
                <span className="text-[11.5px] text-[#0131CD] bg-white/90 px-1.5 py-0.2 rounded-md border border-[#C9C5FF]/70 font-medium shrink-0 tabular-nums">
                  {unclassifiedItems.length}
                </span>
              </div>
              {draggingItemId && (
                <span className="text-[11px] text-[#0131CD] font-medium shrink-0 animate-pulse">
                  松开移入收件箱
                </span>
              )}
            </div>
            {(isUnclassifiedExpanded || searchKeyword.trim()) && unclassifiedItems.length > 0 && (
              <div className="p-1.5 space-y-0.5">
                {unclassifiedItems.filter(isItemMatching).map((t) => renderTreeItem(t, 0))}
              </div>
            )}
          </div>
        )}

        {/* 空状态 */}
        {items.length === 0 && (
          <div className="py-8 text-center text-[13px] text-[#080F35/45]">
            暂无条目，点击上方按钮创建
          </div>
        )}
      </div>

      {/* 垃圾箱入口栏（软删除与14天保护） */}
      {onOpenTrash && (
        <div className="px-2.5 py-1.5 border-t border-[#E8EFFF] bg-white">
          <button
            type="button"
            onClick={onOpenTrash}
            className={`w-full px-2.5 py-2 flex items-center justify-between rounded-xl text-[13px] transition-all cursor-pointer ${
              isTrashActive
                ? 'bg-[#E8EFFF] text-[#080F35] font-medium border border-[#080F35] shadow-sm'
                : 'text-[#080F35/65] hover:bg-[#E8EFFF] hover:text-[#080F35]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Trash2 size={14} className={isTrashActive ? 'text-[#080F35]' : 'text-[#080F35/65]'} />
              <span className="font-medium">垃圾箱</span>
            </div>
            {typeof trashCount === 'number' && trashCount > 0 ? (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold leading-none ${
                  isTrashActive ? 'bg-[#080F35] text-white' : 'bg-[#E8EFFF] text-[#080F35/75]'
                }`}
              >
                {trashCount}
              </span>
            ) : (
              <span className="text-[11px] text-[#080F35/45]">0</span>
            )}
          </button>
        </div>
      )}

      {/* 底部持久化与统计状态栏（复刻图1太玄演阵底部栏） */}
      <div className="tree-status p-3 border-t border-[#E8EFFF] bg-[#E8EFFF] flex items-center justify-between text-[12px] font-normal text-[#080F35/65]">
        <span>
          共 {items.length} {itemNoun}
        </span>
        <span className="flex items-center gap-1.5 text-[#080F35/65]">
          <Clock size={12} className="text-[#0131CD]" />
          <span>实时持久化</span>
        </span>
      </div>
    </div>
  );
}
