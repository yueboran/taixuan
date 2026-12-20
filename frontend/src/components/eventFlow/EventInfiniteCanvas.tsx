/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 事件无限画布组件 (EventInfiniteCanvas)
 * 核心特性：
 * 1. 左侧多级目录分组映射为样式鲜明的画布区域框，事件呈现为紧凑的「可展开/收起列表形式卡片」
 * 2. 通过 ResizeObserver 实时测量卡片真实 DOM 高度，展开/收起时同组下方卡片自动顺延不遮挡，外层区域框精确自适应大小
 * 3. 事件之间直接用清晰可见的箭头连线自动连接（提升 SVG 连线层级至分组框之上，绝不被遮挡）
 */

import React, { useMemo, useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  ConnectionMode,
  useReactFlow,
  useUpdateNodeInternals,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type NodeProps,
  type Connection,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Folder,
  FolderOpen,
  Plus,
  Link2,
  LayoutGrid,
  Maximize2,
  Eye,
  EyeOff,
  ArrowLeftRight,
  Trash2,
  X,
  Check,
  PanelRightOpen,
  ChevronDown,
  ChevronRight,
  Layers,
  BookOpen,
  Layout,
  Paperclip,
  ExternalLink,
} from 'lucide-react';
import { openEventResource } from '../../utils/eventResources';
import type {
  EventFlow,
  EventFlowFolder,
  EventRelation,
  EventRelationType,
  EventResource,
  CanvasPosition,
} from '../../types/eventFlow';

// 分组区域框鲜明配色方案
const FOLDER_THEME_PALETTE = [
  {
    border: 'border-[#C9C5FF]',
    bg: 'bg-[#E8EFFF]/55',
    headerBg: 'bg-[#E8EFFF]/80',
    headerBorder: 'border-[#C9C5FF]',
    icon: 'text-[#0131CD]',
    title: 'text-[#080F35]',
    badge: 'bg-[#0131CD] text-white',
  },
  {
    border: 'border-[#C9C5FF]',
    bg: 'bg-[#E8EFFF]/55',
    headerBg: 'bg-[#E8EFFF]/80',
    headerBorder: 'border-[#C9C5FF]',
    icon: 'text-[#0131CD]',
    title: 'text-[#080F35]',
    badge: 'bg-[#0131CD] text-white',
  },
  {
    border: 'border-[#C9C5FF]',
    bg: 'bg-[#E8EFFF]/65',
    headerBg: 'bg-[#FFFFFF]/90',
    headerBorder: 'border-[#C9C5FF]',
    icon: 'text-[#0131CD]',
    title: 'text-[#080F35]',
    badge: 'bg-[#B9FC01] text-[#080F35]',
  },
  {
    border: 'border-[#C9C5FF]',
    bg: 'bg-[#E8EFFF]/65',
    headerBg: 'bg-[#FFFFFF]/90',
    headerBorder: 'border-[#C9C5FF]',
    icon: 'text-[#080F35]',
    title: 'text-[#080F35]',
    badge: 'bg-[#C9C5FF] text-[#080F35]',
  },
  {
    border: 'border-[#C9C5FF]',
    bg: 'bg-[#E8EFFF]/65',
    headerBg: 'bg-[#FFFFFF]/90',
    headerBorder: 'border-[#C9C5FF]',
    icon: 'text-[#0131CD]',
    title: 'text-[#080F35]',
    badge: 'bg-[#0131CD] text-white',
  },
  {
    border: 'border-[#C9C5FF]',
    bg: 'bg-[#E8EFFF]/65',
    headerBg: 'bg-[#FFFFFF]/90',
    headerBorder: 'border-[#C9C5FF]',
    icon: 'text-[#080F35]',
    title: 'text-[#080F35]',
    badge: 'bg-[#080F35] text-white',
  },
];

// 排版尺寸常量
const CARD_WIDTH = 304;
const CARD_DEFAULT_COLLAPSED_H = 50;
const FOLDER_PAD_X = 16;
const FOLDER_HEADER_H = 50;
const FOLDER_PAD_BOTTOM = 16;
const CARD_GAP_Y = 12;
const FOLDER_MIN_WIDTH = CARD_WIDTH + FOLDER_PAD_X * 2;
const FOLDER_MIN_HEIGHT = 132;
const FOLDER_COL_GAP = 96;
const FOLDER_ROW_GAP = 64;
const FOLDER_MAX_COLS = 3;

/** 分组区域框数据结构 */
interface FolderContainerData extends Record<string, unknown> {
  folderId: string;
  name: string;
  breadcrumb?: string;
  eventCount: number;
  width: number;
  height: number;
  themeIndex: number;
  isUnassigned?: boolean;
  onCreateEventInFolder: (folderId: string | null) => void;
}

/** 可展开列表式事件卡片数据结构 */
interface EventListCardData extends Record<string, unknown> {
  event: EventFlow;
  isActive: boolean;
  isExpanded: boolean;
  isDimmed: boolean;
  onToggleExpand: (eventId: string) => void;
  onOpenDetail: (eventId: string) => void;
  onStartConnectFrom: (eventId: string) => void;
  onOpenResourcePicker: (eventId: string) => void;
  onRemoveResource: (eventId: string, resourceId: string) => void;
  onOpenResource: (resource: EventResource) => void;
  onMeasureHeight: (eventId: string, height: number) => void;
}

/** 样式鲜明的分组区域框节点 */
const FolderContainerNode: React.FC<NodeProps> = ({ data }) => {
  const d = data as unknown as FolderContainerData;
  const theme = FOLDER_THEME_PALETTE[d.themeIndex % FOLDER_THEME_PALETTE.length];

  return (
    <div
      style={{ width: d.width, height: d.height }}
      className={`rounded-2xl border-2 ${theme.border} ${theme.bg} shadow-sm transition-[width,height] duration-200 select-none overflow-hidden flex flex-col`}
    >
      <div
        className={`px-3.5 py-2.5 ${theme.headerBg} border-b ${theme.headerBorder} flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {d.eventCount > 0 ? (
            <FolderOpen size={15} className={`${theme.icon} shrink-0`} />
          ) : (
            <Folder size={15} className={`${theme.icon} shrink-0`} />
          )}
          <div className="min-w-0">
            {d.breadcrumb && (
              <div className="text-[10px] text-[#080F35]/58 truncate leading-none mb-0.5">
                {d.breadcrumb}
              </div>
            )}
            <div className={`text-xs font-bold ${theme.title} truncate`}>{d.name}</div>
          </div>
          <span
            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${theme.badge}`}
          >
            {d.eventCount}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            d.onCreateEventInFolder(d.isUnassigned ? null : d.folderId);
          }}
          className="nodrag nopan p-1 rounded-lg bg-white hover:bg-[#E8EFFF] text-[#080F35]/58 hover:text-[#0131CD] border border-[#C9C5FF] shadow-2xs transition-colors cursor-pointer shrink-0"
          title={`在「${d.name}」下新建事件`}
        >
          <Plus size={13} />
        </button>
      </div>

      {d.eventCount === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-4 text-[#080F35]/58 gap-1.5">
          <span className="text-xs">暂无事件</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              d.onCreateEventInFolder(d.isUnassigned ? null : d.folderId);
            }}
            className="nodrag nopan text-xs font-semibold text-[#0131CD] hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            <Plus size={12} /> 新建事件
          </button>
        </div>
      )}
    </div>
  );
};

function getResourceBadgeIcon(type: EventResource['type']) {
  switch (type) {
    case 'journal_doc':
      return <BookOpen size={12} className="text-[#0131CD] shrink-0" />;
    case 'canvas':
      return <Layout size={12} className="text-[#0131CD] shrink-0" />;
    case 'link':
      return <Link2 size={12} className="text-[#080F35] shrink-0" />;
    case 'file':
    default:
      return <Paperclip size={12} className="text-[#080F35] shrink-0" />;
  }
}

/** 简洁可展开列表形式事件卡片（仅包含文字描述 + 关联资源，内置 ResizeObserver 精确上报真实高度） */
const EventListCardNode: React.FC<NodeProps> = ({ id, data }) => {
  const d = data as unknown as EventListCardData;
  const {
    event,
    isActive,
    isExpanded,
    isDimmed,
    onToggleExpand,
    onOpenDetail,
    onStartConnectFrom,
    onOpenResourcePicker,
    onRemoveResource,
    onOpenResource,
    onMeasureHeight,
  } = d;

  const cardRef = useRef<HTMLDivElement>(null);
  const updateNodeInternals = useUpdateNodeInternals();
  const resources = event.resources || [];

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const report = () => {
      // 必须使用 offsetHeight 而非 getBoundingClientRect().height，
      // 否则在画布缩放 (zoom != 1) 时会乘上缩放倍率导致间距错乱或卡片重叠
      const h = Math.ceil(el.offsetHeight);
      if (h > 0) {
        onMeasureHeight(event.id, h);
      }
      updateNodeInternals(id);
    };

    report();
    const observer = new ResizeObserver(() => {
      report();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [id, event.id, isExpanded, resources.length, event.description, onMeasureHeight, updateNodeInternals]);

  // 左右两侧连接锚点：每侧均提供叠放的 target + source Handle，确保任意方向连线均 100% 匹配对应类型
  const handleCls =
    '!w-3 !h-3 !bg-white !border-2 !border-[#0131CD] !rounded-full opacity-60 group-hover:opacity-100 hover:!scale-125 hover:!bg-[#0131CD] transition-all z-20';

  return (
    <div
      ref={cardRef}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onOpenDetail(event.id);
      }}
      style={{ width: CARD_WIDTH }}
      className={`group relative rounded-xl bg-white border transition-shadow duration-200 select-none text-left cursor-grab active:cursor-grabbing ${
        isActive
          ? 'border-[#0131CD] ring-2 ring-[#0131CD]/20 shadow-md'
          : 'border-[#C9C5FF]/90 hover:border-[#0131CD] shadow-xs hover:shadow-md'
      } ${isDimmed ? 'opacity-40 hover:opacity-100' : 'opacity-100'}`}
    >
      {/* 左侧输入连接桩 + 右侧输出连接桩（标准单桩结构，100% 匹配 React Flow 连线） */}
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        className={handleCls}
        style={{ position: 'absolute', left: -6, top: '50%', transform: 'translateY(-50%)' }}
        title="拖入此锚点建立连接"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className={handleCls}
        style={{ position: 'absolute', right: -6, top: '50%', transform: 'translateY(-50%)' }}
        title="拖拽此锚点连向其他事件"
      />

      {/* 列表主行 */}
      <div className="px-3 py-2.5 flex items-center gap-2 min-h-[48px]">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand(event.id);
          }}
          className="nodrag nopan p-0.5 rounded text-[#080F35]/58 hover:text-[#0131CD] hover:bg-[#E8EFFF] transition-colors cursor-pointer shrink-0"
          title={isExpanded ? '收起' : '展开文字描述与资源'}
        >
          {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </button>

        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            event.status === 'in_progress' ? 'bg-[#0131CD]' : 'bg-[#B9FC01]'
          }`}
          title={event.status === 'in_progress' ? '进行中' : '已完成'}
        />

        <span
          className={`text-xs font-semibold flex-1 truncate ${
            event.status === 'completed' ? 'text-[#080F35]/58' : 'text-[#080F35]'
          }`}
          title={event.title}
        >
          {event.title || '未命名事件'}
        </span>

        <span className="text-[10px] font-medium text-[#080F35]/58 bg-[#E8EFFF] px-1.5 py-0.5 rounded shrink-0">
          {resources.length} 资源
        </span>

        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onStartConnectFrom(event.id);
            }}
            className="nodrag nopan p-1 rounded text-[#080F35]/45 hover:text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer"
            title="用箭头连接到其他事件"
          >
            <Link2 size={12} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetail(event.id);
            }}
            className="nodrag nopan p-1 rounded text-[#080F35]/45 hover:text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer"
            title="编辑描述与资源"
          >
            <PanelRightOpen size={12} />
          </button>
        </div>
      </div>

      {/* 可展开区域：文字描述 + 资源列表 */}
      {isExpanded && (
        <div className="px-3.5 pb-3 pt-2.5 border-t border-[#E8EFFF] space-y-2.5 bg-[#E8EFFF]/40 rounded-b-xl">
          {/* 文字描述 */}
          <p className="text-[11px] text-[#080F35]/58 leading-relaxed whitespace-pre-line break-words">
            {event.description || '暂无文字描述（双击卡片可编辑）'}
          </p>

          {/* 关联资源清单 */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-[#080F35]/45">
                关联资源 ({resources.length})
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenResourcePicker(event.id);
                }}
                className="nodrag nopan text-[10px] font-semibold text-[#0131CD] hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <Plus size={11} /> 添加资源
              </button>
            </div>

            {resources.length > 0 && (
              <div className="space-y-1">
                {resources.map((res) => (
                  <div
                    key={res.id}
                    className="group/res flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-white border border-[#C9C5FF]/90 hover:border-[#C9C5FF] text-[11px] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenResource(res);
                      }}
                      className="nodrag nopan flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                      title={`点击打开：${res.title}`}
                    >
                      {getResourceBadgeIcon(res.type)}
                      <span className="truncate font-medium text-[#080F35]/72 group-hover/res:text-[#0131CD]">
                        {res.title}
                      </span>
                      <ExternalLink
                        size={10}
                        className="text-[#080F35]/45 opacity-0 group-hover/res:opacity-100 shrink-0"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveResource(event.id, res.id);
                      }}
                      className="nodrag nopan p-0.5 text-[#080F35]/45 hover:text-[#080F35] opacity-0 group-hover/res:opacity-100 transition-opacity cursor-pointer shrink-0"
                      title="移除资源"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export interface EventInfiniteCanvasProps {
  events: EventFlow[];
  folders: EventFlowFolder[];
  relations: EventRelation[];
  activeEventId: string | null;
  canvasPositions: Record<string, CanvasPosition>;
  onSelectEvent: (eventId: string) => void;
  onOpenEventDetail: (eventId: string) => void;
  onCreateEventInFolder: (folderId: string | null) => void;
  onOpenResourcePicker: (eventId: string) => void;
  onRemoveResource: (eventId: string, resourceId: string) => void;
  onNavigate?: (tab: string) => void;
  onAddRelation: (params: {
    sourceEventId: string;
    targetEventId: string;
    relationType: EventRelationType;
    label?: string;
    description?: string;
    sourceHandle?: string;
    targetHandle?: string;
  }) => { created: EventRelation | null; reason?: string };
  onUpdateRelation: (relationId: string, partial: Partial<EventRelation>) => void;
  onDeleteRelation: (relationId: string) => void;
  onUpdateCanvasPositions: (updates: Record<string, CanvasPosition>) => void;
  onResetCanvasPositions: () => void;
  showToast: (msg: string) => void;
}

const EventInfiniteCanvasInner: React.FC<EventInfiniteCanvasProps> = ({
  events,
  folders,
  relations,
  activeEventId,
  canvasPositions,
  onSelectEvent,
  onOpenEventDetail,
  onCreateEventInFolder,
  onOpenResourcePicker,
  onRemoveResource,
  onNavigate,
  onAddRelation,
  onUpdateRelation,
  onDeleteRelation,
  onUpdateCanvasPositions,
  onResetCanvasPositions,
  showToast,
}) => {
  const { fitView, setCenter } = useReactFlow();

  const [showFolderGroups, setShowFolderGroups] = useState(true);
  const [expandedEventIds, setExpandedEventIds] = useState<Set<string>>(() => new Set());
  // 真实 DOM 高度映射表（ResizeObserver 驱动）
  const [measuredHeights, setMeasuredHeights] = useState<Record<string, number>>({});

  const handleMeasureHeight = useCallback((eventId: string, height: number) => {
    setMeasuredHeights((prev) => {
      if (Math.abs((prev[eventId] || 0) - height) <= 1) return prev;
      return { ...prev, [eventId]: height };
    });
  }, []);

  const toggleExpandEvent = useCallback((eventId: string) => {
    setExpandedEventIds((prev) => {
      const next = new Set(prev);
      if (next.has(eventId)) {
        next.delete(eventId);
      } else {
        next.add(eventId);
      }
      return next;
    });
  }, []);

  const [selectedRelationId, setSelectedRelationId] = useState<string | null>(null);
  const selectedRelation = useMemo(
    () => relations.find((r) => r.id === selectedRelationId) || null,
    [relations, selectedRelationId]
  );
  const [editingRelLabel, setEditingRelLabel] = useState('');

  useEffect(() => {
    setEditingRelLabel(selectedRelation?.label || '');
  }, [selectedRelation]);

  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState('');
  const [connectTargetId, setConnectTargetId] = useState('');
  const [connectLabel, setConnectLabel] = useState('');

  const openConnectModal = useCallback(
    (presetSourceId?: string) => {
      const source = presetSourceId || activeEventId || events[0]?.id || '';
      const target = events.find((e) => e.id !== source)?.id || '';
      setConnectSourceId(source);
      setConnectTargetId(target);
      setConnectLabel('');
      setIsConnectModalOpen(true);
    },
    [activeEventId, events]
  );

  const nodeTypes = useMemo(
    () => ({
      folderContainerNode: FolderContainerNode,
      eventListCardNode: EventListCardNode,
    }),
    []
  );

  const folderBreadcrumbMap = useMemo(() => {
    const map = new Map<string, EventFlowFolder>();
    folders.forEach((f) => map.set(f.id, f));
    const result = new Map<string, string>();
    folders.forEach((f) => {
      const parts: string[] = [];
      let curr = f.parentId ? map.get(f.parentId) : undefined;
      let guard = 0;
      while (curr && guard < 10) {
        parts.unshift(curr.name);
        curr = curr.parentId ? map.get(curr.parentId) : undefined;
        guard += 1;
      }
      if (parts.length > 0) result.set(f.id, parts.join(' / '));
    });
    return result;
  }, [folders]);

  const folderBuckets = useMemo(() => {
    const validFolderIds = new Set(folders.map((f) => f.id));
    const buckets: Array<{
      id: string;
      folderId: string | null;
      name: string;
      breadcrumb?: string;
      isUnassigned?: boolean;
      events: EventFlow[];
    }> = folders.map((f) => ({
      id: `folder:${f.id}`,
      folderId: f.id,
      name: f.name,
      breadcrumb: folderBreadcrumbMap.get(f.id),
      events: events.filter((e) => e.folderId === f.id),
    }));

    const unassignedEvents = events.filter((e) => !e.folderId || !validFolderIds.has(e.folderId));
    if (unassignedEvents.length > 0 || buckets.length === 0) {
      buckets.push({
        id: 'folder:__unassigned__',
        folderId: null,
        name: '未归档事件',
        isUnassigned: true,
        events: unassignedEvents,
      });
    }
    return buckets;
  }, [folders, events, folderBreadcrumbMap]);

  const connectedEventIds = useMemo(() => {
    const connected = new Set<string>();
    if (!activeEventId) return connected;
    connected.add(activeEventId);
    relations.forEach((r) => {
      if (r.sourceEventId === activeEventId) connected.add(r.targetEventId);
      if (r.targetEventId === activeEventId) connected.add(r.sourceEventId);
    });
    return connected;
  }, [relations, activeEventId]);

  // 基于真实 DOM 高度做流式排版：保证同组内卡片展开/收起时绝不重叠，且外层区域框精确自适应包裹
  const computedNodes = useMemo<Node[]>(() => {
    const resultNodes: Node[] = [];

  const getCardHeight = (evt: EventFlow) => {
    const measured = measuredHeights[evt.id];
    if (measured && measured > 0) return measured;
    return CARD_DEFAULT_COLLAPSED_H;
  };

    const bucketHeights = folderBuckets.map((bucket) => {
      if (bucket.events.length === 0) return FOLDER_MIN_HEIGHT;
      const cardsTotalH = bucket.events.reduce((sum, evt) => sum + getCardHeight(evt), 0);
      return (
        FOLDER_HEADER_H +
        cardsTotalH +
        Math.max(0, bucket.events.length - 1) * CARD_GAP_Y +
        FOLDER_PAD_BOTTOM
      );
    });

    const rowHeights: number[] = [];
    bucketHeights.forEach((h, idx) => {
      const row = Math.floor(idx / FOLDER_MAX_COLS);
      rowHeights[row] = Math.max(rowHeights[row] || FOLDER_MIN_HEIGHT, h);
    });

    const rowYOffsets: number[] = [];
    let accY = 64;
    for (let r = 0; r < rowHeights.length; r++) {
      rowYOffsets[r] = accY;
      accY += rowHeights[r] + FOLDER_ROW_GAP;
    }

    folderBuckets.forEach((bucket, index) => {
      const col = index % FOLDER_MAX_COLS;
      const row = Math.floor(index / FOLDER_MAX_COLS);

      const defaultFolderX = 48 + col * (FOLDER_MIN_WIDTH + FOLDER_COL_GAP);
      const defaultFolderY = rowYOffsets[row] || 64;
      const folderPos = canvasPositions[bucket.id] || { x: defaultFolderX, y: defaultFolderY };

      // 组内卡片严格按真实高度垂直流式排布，展开时下方卡片自动顺延，绝不互相遮挡
      let currentY = folderPos.y + FOLDER_HEADER_H;
      const eventCoords = bucket.events.map((evt) => {
        const cardH = getCardHeight(evt);
        const pos = { x: folderPos.x + FOLDER_PAD_X, y: currentY };
        currentY += cardH + CARD_GAP_Y;
        return { event: evt, x: pos.x, y: pos.y, height: cardH };
      });

      const containerH =
        bucket.events.length === 0
          ? FOLDER_MIN_HEIGHT
          : Math.max(
              FOLDER_MIN_HEIGHT,
              currentY - CARD_GAP_Y + FOLDER_PAD_BOTTOM - folderPos.y
            );

      if (showFolderGroups) {
        resultNodes.push({
          id: bucket.id,
          type: 'folderContainerNode',
          position: { x: folderPos.x, y: folderPos.y },
          zIndex: 1,
          selectable: false,
          connectable: false,
          data: {
            folderId: bucket.folderId || '__unassigned__',
            name: bucket.name,
            breadcrumb: bucket.breadcrumb,
            eventCount: bucket.events.length,
            width: FOLDER_MIN_WIDTH,
            height: containerH,
            themeIndex: index,
            isUnassigned: bucket.isUnassigned,
            onCreateEventInFolder,
          } satisfies FolderContainerData,
        });
      }

      const hasFocusFilter =
        !!activeEventId &&
        relations.some(
          (r) => r.sourceEventId === activeEventId || r.targetEventId === activeEventId
        );

      eventCoords.forEach(({ event, x, y }) => {
        const isActive = event.id === activeEventId;
        const isDimmed = hasFocusFilter && !connectedEventIds.has(event.id);

        resultNodes.push({
          id: event.id,
          type: 'eventListCardNode',
          position: { x, y },
          draggable: !showFolderGroups, // 分组框显示时通过拖动分组框整体移动，避免组内错位遮挡
          zIndex: isActive ? 25 : 15,
          selected: isActive,
          data: {
            event,
            isActive,
            isExpanded: expandedEventIds.has(event.id),
            isDimmed,
            onToggleExpand: toggleExpandEvent,
            onOpenDetail: onOpenEventDetail,
            onStartConnectFrom: openConnectModal,
            onOpenResourcePicker,
            onRemoveResource,
            onOpenResource: (res) => openEventResource(res, onNavigate, showToast),
            onMeasureHeight: handleMeasureHeight,
          } satisfies EventListCardData,
        });
      });
    });

    return resultNodes;
  }, [
    folderBuckets,
    canvasPositions,
    measuredHeights,
    expandedEventIds,
    showFolderGroups,
    activeEventId,
    relations,
    connectedEventIds,
    onCreateEventInFolder,
    toggleExpandEvent,
    onOpenEventDetail,
    openConnectModal,
    onOpenResourcePicker,
    onRemoveResource,
    onNavigate,
    showToast,
    handleMeasureHeight,
  ]);

  const [flowNodes, setFlowNodes, onNodesChange] = useNodesState<Node>(computedNodes);
  useEffect(() => {
    setFlowNodes((prevNodes) => {
      const prevMap = new Map(prevNodes.map((n) => [n.id, n]));
      return computedNodes.map((cn) => {
        const prev = prevMap.get(cn.id);
        if (!prev) return cn;
        return {
          ...prev,
          ...cn,
          measured: prev.measured,
        };
      });
    });
  }, [computedNodes, setFlowNodes]);

  const dragStartPosRef = useRef<Map<string, CanvasPosition>>(new Map());

  const handleNodeDragStart: OnNodeDrag = useCallback((_event, node) => {
    dragStartPosRef.current.set(node.id, { ...node.position });
  }, []);

  const handleNodeDragStop: OnNodeDrag = useCallback(
    (_event, node) => {
      const startPos = dragStartPosRef.current.get(node.id);
      dragStartPosRef.current.delete(node.id);

      if (node.type === 'folderContainerNode') {
        const dx = startPos ? node.position.x - startPos.x : 0;
        const dy = startPos ? node.position.y - startPos.y : 0;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

        onUpdateCanvasPositions({
          [node.id]: { x: Math.round(node.position.x), y: Math.round(node.position.y) },
        });
        return;
      }

      if (node.type === 'eventListCardNode') {
        onUpdateCanvasPositions({
          [node.id]: { x: Math.round(node.position.x), y: Math.round(node.position.y) },
        });
      }
    },
    [onUpdateCanvasPositions]
  );

  // 计算原生带箭头连线（始终由 right source 连向 left target，100% 匹配）
  const computedEdges = useMemo<Edge[]>(() => {
    const validEventIds = new Set(events.map((e) => e.id));
    const hasAnyActiveRel =
      !!activeEventId &&
      relations.some(
        (r) => r.sourceEventId === activeEventId || r.targetEventId === activeEventId
      );

    return relations
      .filter((rel) => validEventIds.has(rel.sourceEventId) && validEventIds.has(rel.targetEventId))
      .map((rel) => {
        const isSelected = rel.id === selectedRelationId;
        const isHighlighted =
          !!activeEventId &&
          (rel.sourceEventId === activeEventId || rel.targetEventId === activeEventId);
        const isDimmed = hasAnyActiveRel && !isHighlighted && !isSelected;
        const strokeColor = isSelected ? '#0131CD' : isHighlighted ? '#0131CD' : '#0131CD';

        return {
          id: rel.id,
          source: rel.sourceEventId,
          target: rel.targetEventId,
          sourceHandle: 'right',
          targetHandle: 'left',
          type: 'default',
          animated: isHighlighted || isSelected,
          selected: isSelected,
          zIndex: isSelected ? 30 : 20,
          label: rel.label || undefined,
          labelStyle: { fill: isSelected ? '#FFFFFF' : '#0131CD', fontSize: 10, fontWeight: 600 },
          labelBgStyle: {
            fill: isSelected ? '#0131CD' : '#E8EFFF',
            fillOpacity: 0.95,
            stroke: '#C9C5FF',
            strokeWidth: 1,
          },
          labelBgPadding: [6, 3] as [number, number],
          labelBgBorderRadius: 6,
          interactionWidth: 24,
          style: {
            stroke: strokeColor,
            strokeWidth: isSelected ? 3 : isHighlighted ? 2.6 : 2.2,
            opacity: isDimmed ? 0.25 : 0.95,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 22,
            height: 22,
            color: strokeColor,
          },
        };
      });
  }, [events, relations, selectedRelationId, activeEventId]);

  const [flowEdges, setFlowEdges, onEdgesChange] = useEdgesState<Edge>(computedEdges);
  useEffect(() => {
    setFlowEdges(computedEdges);
  }, [computedEdges, setFlowEdges]);

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const res = onAddRelation({
        sourceEventId: connection.source,
        targetEventId: connection.target,
        sourceHandle: connection.sourceHandle || undefined,
        targetHandle: connection.targetHandle || undefined,
        relationType: 'triggers',
      });
      if (res.created) {
        showToast('已建立事件箭头连接');
      } else if (res.reason) {
        showToast(res.reason);
      }
    },
    [onAddRelation, showToast]
  );

  const prevActiveIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeEventId || activeEventId === prevActiveIdRef.current) return;
    prevActiveIdRef.current = activeEventId;
    const targetNode = computedNodes.find((n) => n.id === activeEventId);
    if (targetNode) {
      setCenter(targetNode.position.x + CARD_WIDTH / 2, targetNode.position.y + 40, {
        zoom: 0.95,
        duration: 380,
      });
    }
  }, [activeEventId, computedNodes, setCenter]);

  const handleAutoArrange = () => {
    onResetCanvasPositions();
    showToast('已按左侧列表结构重新整理布局');
    setTimeout(() => {
      fitView({ padding: 0.16, duration: 350 });
    }, 60);
  };

  const handleSubmitConnect = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddRelation({
      sourceEventId: connectSourceId,
      targetEventId: connectTargetId,
      relationType: 'triggers',
      label: connectLabel.trim() || undefined,
    });
    if (res.created) {
      setIsConnectModalOpen(false);
      showToast('已建立事件箭头连接');
    } else if (res.reason) {
      showToast(res.reason);
    }
  };

  const getEventTitle = (id: string) => events.find((e) => e.id === id)?.title || '未知事件';

  return (
    <div className="relative w-full h-full bg-[#E8EFFF] overflow-hidden event-infinite-canvas">
      {/* 提升连线层 z-index 到卡片之上，保证箭头连线始终清晰可见、绝不被遮挡 */}
      <style>{`
        .event-infinite-canvas .react-flow__edges {
          z-index: 20 !important;
        }
        .event-infinite-canvas .react-flow__node-folderContainerNode {
          z-index: 1 !important;
        }
        .event-infinite-canvas .react-flow__node-eventListCardNode {
          z-index: 10 !important;
        }
      `}</style>

      {/* 顶部单行极简悬浮工具栏 */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur-md border border-[#C9C5FF] rounded-xl px-3 py-1.5 shadow-xs flex items-center gap-2 text-xs">
          <Layers size={14} className="text-[#0131CD]" />
          <span className="font-semibold text-[#080F35]">事件关系画布</span>
          <span className="text-[11px] text-[#080F35]/45">
            {folders.length} 分组 · {events.length} 事件 · {relations.length} 连线
          </span>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto bg-white/95 backdrop-blur-md border border-[#C9C5FF] rounded-xl px-2 py-1.5 shadow-xs">
          <button
            type="button"
            onClick={() => openConnectModal()}
            disabled={events.length < 2}
            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-[#0131CD] hover:bg-[#0131CD] disabled:opacity-40 text-white transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
            title="用箭头连接两个事件"
          >
            <Link2 size={13} />
            <span>连接事件</span>
          </button>

          <button
            type="button"
            onClick={handleAutoArrange}
            className="px-2.5 py-1 text-xs font-medium rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 transition-colors flex items-center gap-1 cursor-pointer"
            title="按左侧目录结构整理画布"
          >
            <LayoutGrid size={13} className="text-[#080F35]/58" />
            <span>整理布局</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFolderGroups((prev) => !prev)}
            className={`px-2 py-1 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1 cursor-pointer ${
              showFolderGroups
                ? 'border-[#C9C5FF] bg-[#E8EFFF]/70 text-[#0131CD]'
                : 'border-[#C9C5FF] bg-white text-[#080F35]/58 hover:bg-[#E8EFFF]'
            }`}
            title="显隐分组框"
          >
            {showFolderGroups ? <Eye size={13} /> : <EyeOff size={13} />}
            <span className="hidden sm:inline">分组框</span>
          </button>

          <button
            type="button"
            onClick={() => fitView({ padding: 0.16, duration: 350 })}
            className="p-1.5 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/58 transition-colors cursor-pointer"
            title="自适应视图"
          >
            <Maximize2 size={13} />
          </button>

          {activeEventId && (
            <button
              type="button"
              onClick={() => onOpenEventDetail(activeEventId)}
              className="px-2.5 py-1 text-xs font-medium rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#0131CD] transition-colors flex items-center gap-1 cursor-pointer"
              title="打开当前选中事件详情"
            >
              <PanelRightOpen size={13} />
              <span>事件详情</span>
            </button>
          )}
        </div>
      </div>

      {/* 无限画布 */}
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStart={handleNodeDragStart}
        onNodeDragStop={handleNodeDragStop}
        onConnect={handleConnect}
        onNodeClick={(_, node) => {
          if (node.type === 'eventListCardNode') {
            onSelectEvent(node.id);
            setSelectedRelationId(null);
          }
        }}
        onEdgeClick={(_, edge) => {
          setSelectedRelationId(edge.id);
        }}
        onPaneClick={() => {
          setSelectedRelationId(null);
        }}
        nodeTypes={nodeTypes}
        connectionMode={ConnectionMode.Loose}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.2}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="#C9C5FF" />
        <Controls
          position="bottom-right"
          showInteractive={false}
          className="!rounded-xl !border !border-[#C9C5FF] !shadow-xs overflow-hidden"
        />
        <MiniMap
          position="bottom-left"
          pannable
          zoomable
          nodeColor={(node) => {
            if (node.type === 'folderContainerNode') return '#C9C5FF';
            const d = node.data as unknown as EventListCardData;
            if (d?.isActive) return '#0131CD';
            return d?.event?.status === 'completed' ? '#B9FC01' : '#0131CD';
          }}
          maskColor="rgba(232, 239, 255, 0.72)"
          className="!w-32 !h-20 !rounded-xl !border !border-[#C9C5FF] !shadow-xs"
        />
      </ReactFlow>

      {/* 选中连线时的极简悬浮编辑条 */}
      {selectedRelation && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-xl bg-white/96 backdrop-blur-md border border-[#C9C5FF] rounded-xl shadow-xl px-3.5 py-2.5 space-y-2 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-[#080F35] truncate max-w-[170px]">
                {getEventTitle(selectedRelation.sourceEventId)}
              </span>
              <span className="text-[#0131CD] font-bold shrink-0">→</span>
              <span className="font-semibold text-[#080F35] truncate max-w-[170px]">
                {getEventTitle(selectedRelation.targetEventId)}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onUpdateRelation(selectedRelation.id, {
                    sourceEventId: selectedRelation.targetEventId,
                    targetEventId: selectedRelation.sourceEventId,
                  });
                  showToast('已反转箭头方向');
                }}
                className="px-2 py-1 text-[11px] rounded-lg border border-[#C9C5FF] hover:bg-[#E8EFFF] text-[#080F35]/58 flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeftRight size={12} />
                <span>反转</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteRelation(selectedRelation.id);
                  setSelectedRelationId(null);
                  showToast('已删除连线');
                }}
                className="px-2 py-1 text-[11px] rounded-lg border border-[#080F35] bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35] flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={12} />
                <span>删除</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedRelationId(null)}
                className="p-1 rounded-lg text-[#080F35]/45 hover:text-[#080F35]/72 hover:bg-[#E8EFFF] cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={editingRelLabel}
              onChange={(e) => setEditingRelLabel(e.target.value)}
              placeholder="可选：为这条箭头添加简短备注..."
              className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-[#C9C5FF] bg-[#E8EFFF] focus:bg-white focus:outline-none focus:border-[#0131CD]"
            />
            <button
              type="button"
              onClick={() => {
                onUpdateRelation(selectedRelation.id, {
                  label: editingRelLabel.trim() || undefined,
                });
                showToast('连线已保存');
              }}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Check size={12} />
              <span>保存</span>
            </button>
          </div>
        </div>
      )}

      {/* 极简连接弹窗 */}
      {isConnectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080F35]/45 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-[#C9C5FF] w-full max-w-md p-5 space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#E8EFFF]">
              <h3 className="text-sm font-bold text-[#080F35] flex items-center gap-2">
                <Link2 size={16} className="text-[#0131CD]" />
                <span>连接不同事件</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsConnectModalOpen(false)}
                className="p-1 text-[#080F35]/45 hover:text-[#080F35]/72 rounded-lg hover:bg-[#E8EFFF] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitConnect} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#080F35]/72 mb-1">起点事件</label>
                <select
                  required
                  value={connectSourceId}
                  onChange={(e) => setConnectSourceId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] focus:bg-white focus:outline-none focus:border-[#0131CD] cursor-pointer"
                >
                  {events.map((evt) => (
                    <option key={evt.id} value={evt.id}>
                      {evt.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#080F35]/72 mb-1">指向目标事件</label>
                <select
                  required
                  value={connectTargetId}
                  onChange={(e) => setConnectTargetId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] focus:bg-white focus:outline-none focus:border-[#0131CD] cursor-pointer"
                >
                  {events.map((evt) => (
                    <option key={evt.id} value={evt.id} disabled={evt.id === connectSourceId}>
                      {evt.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#080F35]/72 mb-1">
                  箭头备注（选填，留空则显示纯箭头）
                </label>
                <input
                  type="text"
                  value={connectLabel}
                  onChange={(e) => setConnectLabel(e.target.value)}
                  placeholder="例如：前置依赖、关联推进..."
                  className="w-full p-2.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] focus:bg-white focus:outline-none focus:border-[#0131CD]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsConnectModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#C9C5FF] text-[#080F35]/58 hover:bg-[#E8EFFF] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-semibold rounded-xl bg-[#0131CD] hover:bg-[#0131CD] text-white cursor-pointer flex items-center gap-1"
                >
                  <Check size={14} />
                  <span>确认连接</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const EventInfiniteCanvas: React.FC<EventInfiniteCanvasProps> = (props) => {
  return (
    <ReactFlowProvider>
      <EventInfiniteCanvasInner {...props} />
    </ReactFlowProvider>
  );
};
