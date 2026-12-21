/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 知识图谱与时间线画布组件 (KnowledgeRelationsCanvas)
 * 1. 深度无缝嵌入太玄手记右侧卡片工作台，实现笔记编辑与图谱时间线双模切换
 * 2. 支持时间线（Timeline）与自由拓扑（Graph）双视角
 * 3. 完美支持从左侧树形目录拖拽卡片进画布放置
 * 4. 自由定义节点连线、箭头方向（单向/双向/无向）与语义关系标签（前置依赖、演进升级等）
 * 5. 全程本地持久化保存节点位置与关联关系
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  GitBranch,
  ArrowRight,
  ArrowLeftRight,
  Minus,
  Trash2,
  Maximize2,
  RotateCcw,
  Plus,
  Calendar,
  Tag,
  FileText,
  Clock,
  Sparkles,
  Layers,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  Link as LinkIcon,
  X,
  Sliders,
  Move,
  ZoomIn,
  ZoomOut,
  ArrowUpRight,
  ExternalLink,
  HelpCircle,
} from 'lucide-react';
import type { KnowledgeBase, KnowledgeDocEntry } from '../../hooks/useKnowledgeBase';

export interface CanvasCardNode {
  id: string; // 对应文档 ID
  title: string;
  date: string;
  tags?: string[];
  x: number;
  y: number;
  width: number;
  height: number;
  // 外部卡片与来源归属标识
  isExternal?: boolean;
  sourceFolderId?: string | null;
  sourceFolderName?: string;
}

export type EdgeDirection = 'forward' | 'backward' | 'both' | 'none';

export interface CanvasCardEdge {
  id: string;
  fromId: string;
  toId: string;
  direction: EdgeDirection;
  label?: string;
  style?: 'solid' | 'dashed';
  color?: string;
}

interface KnowledgeRelationsCanvasProps {
  activeDocId: string;
  knowledgeBase: KnowledgeBase;
  allDocs: KnowledgeDocEntry[];
  folders?: { id: string; name: string }[];
  currentFolderId?: string | null;
  onSelectFolder?: (folderId: string | null) => void;
  onSelectDoc: (docId: string) => void;
  onCloseCanvas: () => void;
  onToast?: (message: string) => void;
}

// 常用关系预设标签（严格限定六色体系：亮宝蓝 #0131CD / 午夜蓝 #080F35）
const PRESET_RELATIONS = [
  { label: '演进升级', color: '#0131CD' },
  { label: '前置依赖', color: '#080F35' },
  { label: '技术底座', color: '#0131CD' },
  { label: '实践复盘', color: '#080F35' },
  { label: '参考引用', color: '#080F35' },
  { label: '业务落地', color: '#0131CD' },
];

export const KnowledgeRelationsCanvas: React.FC<KnowledgeRelationsCanvasProps> = ({
  activeDocId,
  knowledgeBase,
  allDocs,
  folders = [],
  currentFolderId = null,
  onSelectFolder,
  onSelectDoc,
  onCloseCanvas,
  onToast,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // 每个文件夹拥有相互独立的独立画布空间与独立存储 Key
  const folderScopeKey = currentFolderId ? `folder-${currentFolderId}` : 'unfiled';
  const storageKey = `taixuan-kb-canvas-relations-${knowledgeBase.id}-${folderScopeKey}`;

  // 文件夹切换下拉浮层状态
  const [isFolderMenuOpen, setIsFolderMenuOpen] = useState(false);
  const folderMenuRef = useRef<HTMLDivElement>(null);

  // 画布内选中的卡片节点（用于高亮边框，绝不触发跳转左侧卡片）
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // 区分拖动与点击：当发生过位移（> 3px）时标记为拖拽，防止 mouseup 触发点击事件
  const isDraggingCardRef = useRef(false);
  const dragStartMousePosRef = useRef({ x: 0, y: 0 });

  // 视图模式：时间线 timeline 或 自由拓扑图谱 graph
  const [viewMode, setViewMode] = useState<'graph' | 'timeline'>('graph');

  // 画布平移与缩放
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0 });

  // 节点与连线数据
  const [nodes, setNodes] = useState<CanvasCardNode[]>([]);
  const [edges, setEdges] = useState<CanvasCardEdge[]>([]);

  // 拖动节点
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  // 连线拉取状态
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);

  // 选中的连线（弹出关系定义浮层）
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [edgeEditPos, setEdgeEditPos] = useState<{ x: number; y: number } | null>(null);

  // 拖拽放置指示（从左侧拖入时）
  const [isDragOverCanvas, setIsDragOverCanvas] = useState(false);

  // 初始化加载画布数据（按文件夹空间绝对隔离）
  useEffect(() => {
    setSelectedEdgeId(null);
    setEdgeEditPos(null);
    setSelectedNodeId(null);

    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.nodes)) {
          setNodes(parsed.nodes);
          setEdges(Array.isArray(parsed.edges) ? parsed.edges : []);
          if (parsed.viewMode) setViewMode(parsed.viewMode);
          return;
        }
      }
    } catch {
      /* 降级到自动组装 */
    }

    // 若当前文件夹尚未保存过画布数据，初始构建属于当前文件夹的卡片
    // 筛选出属于当前文件夹的文档（若当前为未归档，则取 folderId 为空的文档）
    const folderDocs = allDocs.filter(
      (d) => (d.folderId || null) === (currentFolderId || null)
    );

    const initialNodes: CanvasCardNode[] = [];
    const initialEdges: CanvasCardEdge[] = [];

    // 最多将当前文件夹中的前 3 篇笔记作为初始卡片节点
    folderDocs.slice(0, 3).forEach((d, idx) => {
      initialNodes.push({
        id: d.id,
        title: d.title,
        date: d.date,
        tags: d.tags || [],
        x: 80 + idx * 340,
        y: 120 + (idx % 2 === 1 ? 50 : 0),
        width: 250,
        height: 125,
        isExternal: false,
        sourceFolderId: currentFolderId || null,
      });
    });

    // 默认生成一条示范连线
    if (initialNodes.length >= 2) {
      initialEdges.push({
        id: `edge-${initialNodes[0].id}-${initialNodes[1].id}`,
        fromId: initialNodes[0].id,
        toId: initialNodes[1].id,
        direction: 'forward',
        label: '演进升级',
        style: 'solid',
        color: '#0131CD',
      });
    }

    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [knowledgeBase.id, storageKey, currentFolderId]);

  // 自动防抖保存画布数据（独立持久化于当前文件夹对应的存储键）
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            nodes,
            edges,
            viewMode,
            updatedAt: Date.now(),
          })
        );
      } catch {
        /* 忽略存储满异常 */
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [nodes, edges, viewMode, storageKey]);

  // 坐标转换：屏幕事件坐标 -> 画布逻辑坐标
  const screenToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      if (!containerRef.current) return { x: 0, y: 0 };
      const rect = containerRef.current.getBoundingClientRect();
      const x = (clientX - rect.left - pan.x) / zoom;
      const y = (clientY - rect.top - pan.y) / zoom;
      return { x, y };
    },
    [pan, zoom]
  );

  // 1. 处理从左侧树形目录拖入卡片（支持跨文件夹拖入并打上外部与来源标识）
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOverCanvas) setIsDragOverCanvas(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!containerRef.current?.contains(e.relatedTarget as Node | null)) {
      setIsDragOverCanvas(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverCanvas(false);

    let docId = '';
    let docTitle = '';
    let docDate = '';
    let docTags: string[] = [];
    let docFolderId: string | null = null;

    try {
      const json = e.dataTransfer.getData('application/json');
      if (json) {
        const parsed = JSON.parse(json);
        docId = parsed.id;
        docTitle = parsed.title;
        docDate = parsed.date;
        docTags = parsed.tags;
        if (parsed.folderId !== undefined) {
          docFolderId = parsed.folderId;
        }
      }
    } catch {
      /* 回退纯文本 */
    }

    if (!docId) {
      docId = e.dataTransfer.getData('text/plain');
    }

    if (!docId) return;

    // 查找对应文档完整数据
    const doc = allDocs.find((d) => d.id === docId);
    if (!doc && !docTitle) return;

    const targetTitle = doc?.title || docTitle || '未命名笔记';
    const targetDate = doc?.date || docDate || new Date().toISOString().slice(0, 10);
    const targetTags = doc?.tags || docTags || [];
    const actualFolderId = doc ? (doc.folderId || null) : docFolderId;

    // 严谨检测是否属于外部文件夹（跨文件夹引用）
    const isExternal = actualFolderId !== (currentFolderId || null);
    let sourceFolderName = '';
    if (isExternal) {
      const foundFolder = folders.find((f) => f.id === actualFolderId);
      sourceFolderName = foundFolder ? foundFolder.name : '未归档条目';
    }

    // 检查是否已在当前画布中
    const existing = nodes.find((n) => n.id === docId);
    if (existing) {
      onToast?.(`卡片《${targetTitle}》已在当前画布中`);
      // 视觉聚焦到该卡片
      setPan({
        x: -(existing.x * zoom - 200),
        y: -(existing.y * zoom - 150),
      });
      setSelectedNodeId(docId);
      return;
    }

    const { x, y } = screenToCanvas(e.clientX, e.clientY);
    const newNode: CanvasCardNode = {
      id: docId,
      title: targetTitle,
      date: targetDate,
      tags: targetTags,
      x: Math.round(x - 125),
      y: Math.round(y - 60),
      width: 250,
      height: 125,
      isExternal,
      sourceFolderId: actualFolderId,
      sourceFolderName: isExternal ? sourceFolderName : undefined,
    };

    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(docId);

    if (isExternal) {
      onToast?.(`已将外部卡片《${targetTitle}》（来源：${sourceFolderName}）加入画布`);
    } else {
      onToast?.(`已将卡片《${targetTitle}》加入当前画布`);
    }
  };

  // 2. 节点拖拽移动位置（精准捕获移动位移，杜绝误触发点击与跳转）
  const handleNodeMouseDown = (e: React.MouseEvent, node: CanvasCardNode) => {
    e.stopPropagation();
    if (viewMode === 'timeline') return; // 时间线模式由时间轴自动定位
    setDraggingNodeId(node.id);
    dragStartMousePosRef.current = { x: e.clientX, y: e.clientY };
    isDraggingCardRef.current = false;
    const { x, y } = screenToCanvas(e.clientX, e.clientY);
    dragOffsetRef.current = { x: x - node.x, y: y - node.y };
  };

  // 3. 画布平移漫游 (空白处拖拽平移)
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    // 如果点击的是卡片节点、关系定义弹层、顶部工具栏或者按钮，不触发平移
    if (
      target.closest('.canvas-card-node') ||
      target.closest('.canvas-edge-popover') ||
      target.closest('.canvas-toolbar') ||
      target.closest('button')
    ) {
      return;
    }
    setIsPanning(true);
    panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
    setSelectedEdgeId(null);
    setSelectedNodeId(null);
  };

  // 全局 Window 鼠标移动与释放监听 (确保甩动、快速拖动不脱轨、不丢帧、极致丝滑)
  useEffect(() => {
    if (!isPanning && !draggingNodeId && !connectingFromId) return;

    const onWindowMouseMove = (e: MouseEvent) => {
      if (draggingNodeId) {
        // 超过 3 像素位移判定为真实拖拽
        const moveDist = Math.hypot(
          e.clientX - dragStartMousePosRef.current.x,
          e.clientY - dragStartMousePosRef.current.y
        );
        if (moveDist > 3) {
          isDraggingCardRef.current = true;
        }

        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const clientX = e.clientX;
        const clientY = e.clientY;
        const x = (clientX - rect.left - pan.x) / zoom;
        const y = (clientY - rect.top - pan.y) / zoom;
        setNodes((prev) =>
          prev.map((n) =>
            n.id === draggingNodeId
              ? {
                  ...n,
                  x: Math.round(x - dragOffsetRef.current.x),
                  y: Math.round(y - dragOffsetRef.current.y),
                }
              : n
          )
        );
      } else if (isPanning) {
        setPan({
          x: e.clientX - panStartRef.current.x,
          y: e.clientY - panStartRef.current.y,
        });
      }

      if (connectingFromId && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const x = (e.clientX - rect.left - pan.x) / zoom;
        const y = (e.clientY - rect.top - pan.y) / zoom;
        setMousePos({ x, y });
      }
    };

    const onWindowMouseUp = () => {
      setDraggingNodeId(null);
      setIsPanning(false);
      if (connectingFromId) {
        setConnectingFromId(null);
        setMousePos(null);
      }
      // 延后重置拖拽标记，保证捕获阶段阻止后续产生的 click 事件
      setTimeout(() => {
        isDraggingCardRef.current = false;
      }, 80);
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
    };
  }, [isPanning, draggingNodeId, connectingFromId, pan, zoom]);

  // 4. 滚轮缩放
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
    const newZoom = Math.max(0.4, Math.min(2.5, zoom * zoomFactor));
    setZoom(newZoom);
  };

  // 5. 连接桩发起连线
  const handleStartConnect = (e: React.MouseEvent, fromId: string) => {
    e.stopPropagation();
    setConnectingFromId(fromId);
    const { x, y } = screenToCanvas(e.clientX, e.clientY);
    setMousePos({ x, y });
  };

  // 6. 连接桩释放建立连线
  const handleEndConnect = (e: React.MouseEvent, toId: string) => {
    e.stopPropagation();
    if (!connectingFromId || connectingFromId === toId) {
      setConnectingFromId(null);
      setMousePos(null);
      return;
    }

    // 检查是否已存在反向或正向连线
    const exists = edges.some(
      (edge) =>
        (edge.fromId === connectingFromId && edge.toId === toId) ||
        (edge.fromId === toId && edge.toId === connectingFromId)
    );

    if (exists) {
      onToast?.('两个卡片之间已存在连线');
    } else {
      const fromNode = nodes.find((n) => n.id === connectingFromId);
      const toNode = nodes.find((n) => n.id === toId);
      const newEdge: CanvasCardEdge = {
        id: `edge-${connectingFromId}-${toId}-${Date.now()}`,
        fromId: connectingFromId,
        toId,
        direction: 'forward',
        label: '演进升级',
        style: 'solid',
        color: '#0131CD',
      };
      setEdges((prev) => [...prev, newEdge]);
      onToast?.(`已建立《${fromNode?.title || ''}》→《${toNode?.title || ''}》连接`);
    }

    setConnectingFromId(null);
    setMousePos(null);
  };

  // 7. 计算卡片中心与边缘交点 (确保箭头终点恰好到达卡片真实边缘，绝不被卡片本身遮挡)
  const getNodeEdgePoint = useCallback(
    (sourceNode: CanvasCardNode, targetPoint: { x: number; y: number }, offset = 0) => {
      // 卡片实际渲染高度通常在 136-140px 左右，取精确真实高度避免边框重叠
      const actualW = sourceNode.width || 250;
      const actualH = Math.max(sourceNode.height || 138, 138);

      const cx = sourceNode.x + actualW / 2;
      const cy = sourceNode.y + actualH / 2;
      const dx = targetPoint.x - cx;
      const dy = targetPoint.y - cy;
      if (dx === 0 && dy === 0) return { x: cx, y: cy };

      const halfW = actualW / 2 + offset;
      const halfH = actualH / 2 + offset;

      // 比较斜率决定交在水平边缘还是垂直边缘
      if (Math.abs(dy / dx) < halfH / halfW) {
        const sign = dx > 0 ? 1 : -1;
        return {
          x: cx + sign * halfW,
          y: cy + sign * halfW * (dy / dx),
        };
      } else {
        const sign = dy > 0 ? 1 : -1;
        return {
          x: cx + sign * halfH * (dx / dy),
          y: cy + sign * halfH,
        };
      }
    },
    []
  );

  const getNodeCenter = useCallback(
    (node: CanvasCardNode) => {
      const actualH = Math.max(node.height || 138, 138);
      return {
        x: node.x + node.width / 2,
        y: node.y + actualH / 2,
      };
    },
    []
  );

  // 时间线视图下的节点排列计算 (每个日期只占一列，同一天上下垂直排列，加大垂直与水平间距彻底防遮挡)
  const { timelineNodes, timelineColumns } = useMemo(() => {
    if (viewMode !== 'timeline') {
      return { timelineNodes: nodes, timelineColumns: [] };
    }

    // 1. 按日期升序排序
    const sorted = [...nodes].sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    // 2. 按唯一日期分类归属到各自的日期列
    const dateGroups = new Map<string, CanvasCardNode[]>();
    sorted.forEach((node) => {
      const d = node.date || '未设置日期';
      if (!dateGroups.has(d)) {
        dateGroups.set(d, []);
      }
      dateGroups.get(d)!.push(node);
    });

    const columns: { date: string; colIndex: number; colX: number; centerX: number; count: number; maxY: number }[] = [];
    const layoutNodes: CanvasCardNode[] = [];

    const startX = 100;
    const colStep = 450; // 列宽步长：卡片 250px + 列间距 200px，给跨列连线提供宽阔清爽的空间
    const startY = 170; // 卡片起始 Y（留出上方时间轴刻度的充足空间）
    const estimatedCardHeight = 138; // 卡片真实自适应高度
    const cardGapY = 76; // 同一天卡片上下垂直排列的充裕间距 (76px，给箭头和关系标签徽标留出充足清晰的展示空间)

    let colIdx = 0;
    dateGroups.forEach((cardList, dateStr) => {
      const colX = startX + colIdx * colStep;
      const centerX = colX + 125;

      let currentMaxY = startY;
      cardList.forEach((card, rowIdx) => {
        const cardH = Math.max(card.height || estimatedCardHeight, estimatedCardHeight);
        const nodeY = startY + rowIdx * (cardH + cardGapY);
        currentMaxY = nodeY + cardH;

        layoutNodes.push({
          ...card,
          x: colX,
          y: nodeY,
          height: cardH,
        });
      });

      columns.push({
        date: dateStr,
        colIndex: colIdx,
        colX,
        centerX,
        count: cardList.length,
        maxY: currentMaxY,
      });

      colIdx++;
    });

    return { timelineNodes: layoutNodes, timelineColumns: columns };
  }, [nodes, viewMode]);

  // 当前有效渲染节点列表
  const displayNodes = viewMode === 'timeline' ? timelineNodes : nodes;

  // 自动从时间线生成按顺序的前后推进连线
  const handleAutoConnectTimeline = () => {
    const sorted = [...displayNodes].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const newEdges: CanvasCardEdge[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const isSameDate = sorted[i].date === sorted[i + 1].date;
      newEdges.push({
        id: `timeline-edge-${sorted[i].id}-${sorted[i + 1].id}`,
        fromId: sorted[i].id,
        toId: sorted[i + 1].id,
        direction: 'forward',
        label: isSameDate ? '同日演进' : '时序推进',
        style: 'dashed',
        color: '#0131CD',
      });
    }
    setEdges(newEdges);
    onToast?.(`已按时间顺序建立 ${newEdges.length} 组时序推进箭头`);
  };

  // 8. 改变选中连线的箭头与属性
  const activeSelectedEdge = edges.find((e) => e.id === selectedEdgeId);

  const handleUpdateEdge = (updates: Partial<CanvasCardEdge>) => {
    if (!selectedEdgeId) return;
    setEdges((prev) => prev.map((e) => (e.id === selectedEdgeId ? { ...e, ...updates } : e)));
  };

  const handleDeleteEdge = (edgeId: string) => {
    setEdges((prev) => prev.filter((e) => e.id !== edgeId));
    setSelectedEdgeId(null);
    onToast?.('已移除该连接箭头');
  };

  // 9. 自适应居中所有卡片
  const handleFitView = () => {
    if (displayNodes.length === 0) return;
    const minX = Math.min(...displayNodes.map((n) => n.x));
    const maxX = Math.max(...displayNodes.map((n) => n.x + n.width));
    const minY = Math.min(...displayNodes.map((n) => n.y));
    const maxY = Math.max(...displayNodes.map((n) => n.y + n.height));

    const contentWidth = maxX - minX + 160;
    const contentHeight = maxY - minY + 160;

    if (!containerRef.current) return;
    const { clientWidth, clientHeight } = containerRef.current;
    const scale = Math.min(1.2, Math.max(0.5, Math.min(clientWidth / contentWidth, clientHeight / contentHeight)));
    setZoom(scale);
    setPan({
      x: (clientWidth - contentWidth * scale) / 2 - minX * scale + 80 * scale,
      y: (clientHeight - contentHeight * scale) / 2 - minY * scale + 80 * scale,
    });
  };

  // 连线属性定义弹层的防遮挡智能坐标计算 (自适应上下避让顶部工具条与左右边界)
  const popoverPosition = useMemo(() => {
    if (!edgeEditPos) return null;
    const screenX = edgeEditPos.x * zoom + pan.x;
    const screenY = edgeEditPos.y * zoom + pan.y;
    const containerW = containerRef.current?.clientWidth || 800;
    const containerH = containerRef.current?.clientHeight || 600;

    // 弹窗高约 270px，宽 300px
    // 如果上方空间小于 280px，或者向上展示会遮挡顶部工具条（顶部约 55px），则向下展示
    const isCloseToTop = screenY - 270 < 65;
    const placeBelow = isCloseToTop;

    // 左右防溢出
    const safeLeft = Math.max(160, Math.min(containerW - 160, screenX));

    // 上下计算
    let safeTop = placeBelow ? screenY + 20 : screenY - 14;
    if (placeBelow) {
      safeTop = Math.min(containerH - 280, safeTop);
    } else {
      safeTop = Math.max(70, safeTop);
    }

    return {
      left: safeLeft,
      top: safeTop,
      placeBelow,
    };
  }, [edgeEditPos, zoom, pan]);

  // 点击外部关闭文件夹空间下拉列表
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (folderMenuRef.current && !folderMenuRef.current.contains(e.target as Node)) {
        setIsFolderMenuOpen(false);
      }
    };
    if (isFolderMenuOpen) {
      window.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isFolderMenuOpen]);

  // 计算当前文件夹空间名称
  const currentFolder = folders.find((f) => f.id === currentFolderId);
  const currentFolderName = currentFolder ? currentFolder.name : '未归档条目';

  return (
    <div
      ref={containerRef}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onMouseDown={handleCanvasMouseDown}
      onWheel={handleWheel}
      className={`relative w-full h-full min-h-[580px] bg-[#E8EFFF] rounded-2xl border border-[#C9C5FF] overflow-hidden select-none flex flex-col ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* 极简网格微点阵背景 */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: 'radial-gradient(rgba(8, 15, 53, 0.45) 1.1px, transparent 1.1px)',
          backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
        aria-hidden="true"
      />

      {/* 顶部悬浮控制中枢 (六色极简体系) */}
      <div className="canvas-toolbar relative z-30 px-4 py-3 bg-white/95 backdrop-blur-md border-b border-[#E8EFFF] shadow-2xs flex flex-wrap items-center justify-between gap-3 shrink-0">
        {/* 左侧：返回文档与知识库标题 */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCloseCanvas}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#E8EFFF] border border-[#C9C5FF]/70 text-[#080F35] text-xs font-semibold shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer hover:border-[#0131CD]"
          >
            <ArrowLeftRight size={13} className="text-[#0131CD]" />
            <span>返回笔记卡片</span>
          </button>

          <div className="h-4 w-px bg-[#E8EFFF]" aria-hidden="true" />

          {/* 独立文件夹画布空间选择器 */}
          <div className="relative" ref={folderMenuRef}>
            <button
              type="button"
              onClick={() => setIsFolderMenuOpen(!isFolderMenuOpen)}
              className="px-2.5 py-1.5 rounded-xl bg-[#E8EFFF]/55 hover:bg-[#E8EFFF] border border-[#E8EFFF] hover:border-[#0131CD] text-[#080F35] text-xs font-semibold shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
              title="切换独立文件夹画布空间"
            >
              <Folder size={13} className="text-[#0131CD] shrink-0" />
              <span className="max-w-[140px] truncate text-[#080F35]">{currentFolderName}</span>
              <ChevronDown size={12} className="text-[#080F35]/50 shrink-0" />
            </button>

            {isFolderMenuOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-60 bg-white rounded-xl shadow-[0_14px_36px_rgba(8,15,53,0.16)] border border-[#C9C5FF]/70 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-1 text-[10px] font-bold text-[#080F35]/50 border-b border-[#E8EFFF] uppercase tracking-wider">
                  独立文件夹画布空间
                </div>
                <div className="max-h-60 overflow-y-auto py-1">
                  {folders.map((f) => {
                    const isCur = f.id === currentFolderId;
                    const count = allDocs.filter((d) => d.folderId === f.id).length;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          onSelectFolder?.(f.id);
                          setIsFolderMenuOpen(false);
                        }}
                        className={`w-full px-3 py-1.5 text-xs flex items-center justify-between text-left hover:bg-[#E8EFFF]/60 transition-colors cursor-pointer ${
                          isCur ? 'bg-[#E8EFFF] text-[#0131CD] font-bold' : 'text-[#080F35]'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <Folder size={13} className={isCur ? 'text-[#0131CD]' : 'text-[#080F35]/45'} />
                          <span className="truncate">{f.name}</span>
                        </div>
                        <span className="text-[10px] text-[#080F35]/45 shrink-0">({count})</span>
                      </button>
                    );
                  })}

                  {/* 未归档条目空间 */}
                  {(() => {
                    const isCur = !currentFolderId;
                    const unfiledCount = allDocs.filter((d) => !d.folderId).length;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectFolder?.(null);
                          setIsFolderMenuOpen(false);
                        }}
                        className={`w-full px-3 py-1.5 text-xs flex items-center justify-between text-left hover:bg-[#E8EFFF]/60 transition-colors cursor-pointer ${
                          isCur ? 'bg-[#E8EFFF] text-[#0131CD] font-bold' : 'text-[#080F35]'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <Folder size={13} className={isCur ? 'text-[#0131CD]' : 'text-[#080F35]/45'} />
                          <span className="truncate">未归档条目</span>
                        </div>
                        <span className="text-[10px] text-[#080F35]/45 shrink-0">({unfiledCount})</span>
                      </button>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-[#080F35] flex items-center gap-1.5">
              <GitBranch size={16} className="text-[#0131CD]" />
              <span>知识图谱与时间线画布</span>
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]">
              {displayNodes.length} 篇卡片 · {edges.length} 条关联
            </span>
          </div>
        </div>

        {/* 中间：双视角切换 Segments (时间线模式 / 自由图谱模式) */}
        <div className="flex items-center bg-[#E8EFFF] p-1 rounded-xl border border-[#C9C5FF]/45">
          <button
            type="button"
            onClick={() => {
              setViewMode('graph');
              onToast?.('已切换至自由拓扑关系图谱');
            }}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'graph'
                ? 'bg-[#0131CD] text-white shadow-2xs font-extrabold'
                : 'text-[#080F35]/70 hover:text-[#0131CD]'
            }`}
          >
            <Layers size={13} className={viewMode === 'graph' ? 'text-[#B9FC01]' : ''} />
            <span>自由关系网络</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('timeline');
              onToast?.('已切换至时间线演进视角');
            }}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'timeline'
                ? 'bg-[#0131CD] text-white shadow-2xs font-extrabold'
                : 'text-[#080F35]/70 hover:text-[#0131CD]'
            }`}
          >
            <Clock size={13} className={viewMode === 'timeline' ? 'text-[#B9FC01]' : ''} />
            <span>时间线时序轴</span>
          </button>
        </div>

        {/* 右侧：画布视图工具 */}
        <div className="flex items-center gap-2">
          {viewMode === 'timeline' && (
            <button
              type="button"
              onClick={handleAutoConnectTimeline}
              className="px-2.5 py-1.5 rounded-xl bg-[#E8EFFF] hover:bg-[#C9C5FF]/40 border border-[#C9C5FF] text-[#0131CD] text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer"
              title="按先后时间顺序一键为所有卡片建立演进连线"
            >
              <Sparkles size={13} />
              <span>时序自动连线</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleFitView}
            className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors shadow-2xs cursor-pointer"
            title="自适应画布居中"
          >
            <Maximize2 size={14} />
          </button>

          <div className="flex items-center border border-slate-200 rounded-xl bg-white shadow-2xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, z - 0.1))}
              className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="缩小"
            >
              <ZoomOut size={13} />
            </button>
            <span className="text-[11px] font-mono text-slate-500 px-1 font-semibold">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, z + 0.1))}
              className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="放大"
            >
              <ZoomIn size={13} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setPan({ x: 40, y: 40 });
              setZoom(1);
            }}
            className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors shadow-2xs cursor-pointer"
            title="重置视图"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {/* 从左侧拖入高光提示遮罩 */}
      {isDragOverCanvas && (
        <div className="pointer-events-none absolute inset-x-6 inset-y-16 z-30 rounded-2xl border-2 border-dashed border-[#0131CD] bg-[#E8EFFF]/75 backdrop-blur-2xs flex flex-col items-center justify-center gap-2 animate-in fade-in duration-150">
          <div className="w-12 h-12 rounded-2xl bg-white text-[#0131CD] shadow-md flex items-center justify-center">
            <Plus size={24} className="animate-bounce" />
          </div>
          <span className="text-sm font-bold text-[#0131CD]">释放鼠标，将卡片添加至当前关系画布</span>
          <span className="text-xs text-[#080F35]/65">将在此位置生成图元并接入关系网络</span>
        </div>
      )}

      {/* 画布核心视口 (支持平移与缩放) */}
      <div className="relative flex-1 min-h-0 w-full h-full overflow-hidden">
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
            width: '100%',
            height: '100%',
          }}
          className="absolute inset-0"
        >
          {/* ====================================================================
              时间线泳道主轴背景 (仅在时间线模式展示：每个日期只占一列，同天上下垂直排列)
              ==================================================================== */}
          {viewMode === 'timeline' && (
            <div className="pointer-events-none absolute inset-0 z-0">
              {/* 主横贯时间轴刻度线 (贯通所有列) */}
              <div className="absolute left-0 right-0 top-[76px] h-1 bg-gradient-to-r from-[#C9C5FF] via-[#0131CD] to-[#080F35] opacity-70 rounded-full" />

              {/* 每个唯一日期只渲染一个刻度点与一列垂直引导线 */}
              {timelineColumns.map((col) => (
                <div
                  key={`timeline-col-${col.date}`}
                  style={{ left: `${col.centerX}px` }}
                  className="absolute top-0 bottom-0 -translate-x-1/2 flex flex-col items-center"
                >
                  {/* 垂直淡天青引导辅助虚线 (穿透该列卡片向下延展) */}
                  <div
                    style={{
                      top: '90px',
                      height: `${col.maxY - 70}px`,
                    }}
                    className="absolute w-px border-l-2 border-dashed border-[#C9C5FF]/70"
                  />

                  {/* 位于主轴上的唯一日期刻度圆点 */}
                  <div className="absolute top-[76px] -translate-y-1/2 flex flex-col items-center">
                    <div className="w-4 h-4 rounded-full bg-white border-3 border-[#0131CD] shadow-xs" />

                    {/* 日期胶囊 (如果同一天有多篇，显示微徽章) */}
                    <div className="mt-2 bg-white/95 backdrop-blur-xs px-2.5 py-0.5 rounded-full border border-[#C9C5FF] shadow-2xs flex items-center gap-1.5 whitespace-nowrap">
                      <Calendar size={11} className="text-[#0131CD]" />
                      <span className="text-[11px] font-mono font-bold text-[#0131CD]">
                        {col.date}
                      </span>
                      {col.count > 1 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-[#0131CD] text-white">
                          {col.count} 篇
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ====================================================================
              SVG 连线与箭头图层 (位于卡片节点下方)
              ==================================================================== */}
          <svg className="absolute inset-0 w-[5000px] h-[5000px] pointer-events-none overflow-visible z-10">
            <defs>
              {/* 正向箭头 Marker (亮宝蓝) */}
              <marker id="canvas-arrow-forward" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0131CD" />
              </marker>

              {/* 反向箭头 Marker (亮宝蓝) */}
              <marker id="canvas-arrow-backward" viewBox="0 0 10 10" refX="0" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
                <path d="M 8 1.5 L 0 5 L 8 8.5 z" fill="#0131CD" />
              </marker>

              {/* 午夜蓝箭头 */}
              <marker id="canvas-arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#080F35" />
              </marker>
            </defs>

            {/* 绘制已保存的所有连线与箭头 (终点只到卡片边缘的点，箭头绝不被卡片挡住) */}
            {edges.map((edge) => {
              const fromNode = displayNodes.find((n) => n.id === edge.fromId);
              const toNode = displayNodes.find((n) => n.id === edge.toId);
              if (!fromNode || !toNode) return null;

              const c1Center = { x: fromNode.x + fromNode.width / 2, y: fromNode.y + fromNode.height / 2 };
              const c2Center = { x: toNode.x + toNode.width / 2, y: toNode.y + toNode.height / 2 };

              // 起点到达源卡片边缘，终点刚好到达目标卡片外边缘（留 4px 留给箭头尖端完全展现）
              const p1 = getNodeEdgePoint(fromNode, c2Center, 0);
              const p2 = getNodeEdgePoint(toNode, c1Center, 4);

              // 贝塞尔曲线控制点：同一列内垂直向下走线，跨列时沿水平开阔通道平滑跨越
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const isVertical = Math.abs(dx) < 25;

              let pathData = '';
              let midX = (p1.x + p2.x) / 2;
              let midY = (p1.y + p2.y) / 2;

              if (isVertical) {
                // 同列垂直直连
                pathData = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;
              } else {
                // 跨列平滑 S 曲线，充分利用 190px 的列间通道
                const cx1 = p1.x + Math.max(70, dx * 0.45);
                const cy1 = p1.y;
                const cx2 = p2.x - Math.max(70, dx * 0.45);
                const cy2 = p2.y;
                pathData = `M ${p1.x} ${p1.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${p2.x} ${p2.y}`;
                midX = 0.125 * p1.x + 0.375 * cx1 + 0.375 * cx2 + 0.125 * p2.x;
                midY = 0.125 * p1.y + 0.375 * cy1 + 0.375 * cy2 + 0.125 * p2.y;
              }

              const isSelected = selectedEdgeId === edge.id;
              const labelText = edge.label || '关联';
              const badgeWidth = Math.max(76, labelText.length * 12 + 24);

              return (
                <g key={edge.id} className="cursor-pointer pointer-events-auto">
                  {/* 加粗透明点击热区 */}
                  <path
                    d={pathData}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={20}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId(edge.id);
                      setEdgeEditPos({ x: midX, y: midY });
                    }}
                  />

                  {/* 实际渲染的可见平滑线 */}
                  <path
                    d={pathData}
                    fill="none"
                    stroke={isSelected ? '#080F35' : '#0131CD'}
                    strokeWidth={isSelected ? 3.5 : 2.5}
                    strokeDasharray={edge.style === 'dashed' ? '5 5' : 'none'}
                    markerEnd={edge.direction === 'forward' || edge.direction === 'both' ? 'url(#canvas-arrow-forward)' : undefined}
                    markerStart={edge.direction === 'backward' || edge.direction === 'both' ? 'url(#canvas-arrow-backward)' : undefined}
                    className="transition-all hover:stroke-[#080F35]"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId(edge.id);
                      setEdgeEditPos({ x: midX, y: midY });
                    }}
                  />

                  {/* 连线中央的关系语义胶囊徽标 (自适应文字宽度，清晰无遮挡) */}
                  <g
                    transform={`translate(${midX}, ${midY})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId(edge.id);
                      setEdgeEditPos({ x: midX, y: midY });
                    }}
                    className="select-none"
                  >
                    <rect
                      x={-badgeWidth / 2}
                      y={-12}
                      width={badgeWidth}
                      height={24}
                      rx={12}
                      fill="#FFFFFF"
                      stroke={isSelected ? '#0131CD' : '#C9C5FF'}
                      strokeWidth={isSelected ? 1.5 : 1}
                      className="shadow-xs filter drop-shadow-xs hover:stroke-[#0131CD]"
                    />
                    <text
                      x={0}
                      y={4}
                      textAnchor="middle"
                      fill="#080F35"
                      fontSize="11"
                      fontWeight="bold"
                    >
                      {labelText}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* 动态实时拉线 (从连接桩拉向鼠标) */}
            {connectingFromId && mousePos && (
              (() => {
                const sourceNode = displayNodes.find((n) => n.id === connectingFromId);
                if (!sourceNode) return null;
                const p1 = getNodeEdgePoint(sourceNode, mousePos, 0);
                return (
                  <path
                    d={`M ${p1.x} ${p1.y} L ${mousePos.x} ${mousePos.y}`}
                    fill="none"
                    stroke="#0131CD"
                    strokeWidth={2.5}
                    strokeDasharray="4 4"
                    markerEnd="url(#canvas-arrow-forward)"
                  />
                );
              })()
            )}
          </svg>

          {/* ====================================================================
              卡片节点图层 (Card Nodes Layer)
              ==================================================================== */}
          {displayNodes.map((node) => {
            const isCurrentActive = node.id === activeDocId;
            const isTargetOfConnect = connectingFromId && connectingFromId !== node.id;
            const isSelected = selectedNodeId === node.id;

            // 严谨计算外部来源与归属
            const doc = allDocs.find((d) => d.id === node.id);
            const actualFolderId = doc ? (doc.folderId || null) : (node.sourceFolderId || null);
            const isExternal = Boolean(node.isExternal || (actualFolderId !== (currentFolderId || null)));
            const sourceName = node.sourceFolderName || (actualFolderId ? folders.find((f) => f.id === actualFolderId)?.name : '未归档条目') || '外部文件夹';

            return (
              <div
                key={node.id}
                style={{
                  transform: `translate(${node.x}px, ${node.y}px)`,
                  width: `${node.width}px`,
                }}
                onMouseDown={(e) => handleNodeMouseDown(e, node)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isDraggingCardRef.current) return;
                  // 仅在画布内选中高亮卡片，绝对不跳转左侧卡片，不退动画布
                  setSelectedNodeId(node.id);
                }}
                className={`canvas-card-node group absolute top-0 left-0 z-20 rounded-2xl p-3.5 transition-all select-none cursor-pointer border ${
                  isExternal
                    ? 'border-[#C9C5FF] border-dashed bg-gradient-to-b from-[#C9C5FF]/25 to-white hover:border-[#C9C5FF]'
                    : 'border-[#C9C5FF] hover:border-[#0131CD]/60 bg-white/95 hover:bg-white'
                } ${
                  isSelected
                    ? isExternal
                      ? 'ring-2 ring-[#C9C5FF]/80 border-[#C9C5FF] shadow-md shadow-[#080F35]/10'
                      : 'ring-2 ring-[#0131CD]/60 border-[#0131CD] shadow-lg shadow-[#0131CD]/15'
                    : isCurrentActive
                    ? 'ring-1 ring-[#0131CD]/30 shadow-xs'
                    : 'shadow-2xs hover:shadow-xs'
                } ${isTargetOfConnect ? 'ring-2 ring-[#C9C5FF] bg-[#E8EFFF]' : ''}`}
              >
                {/* 顶部标签行与外部来源/状态 */}
                <div className="flex items-center justify-between gap-1.5 mb-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#080F35]/60 min-w-0">
                    <Calendar size={12} className="text-[#0131CD] shrink-0" />
                    <span className="font-mono text-[11px] font-semibold text-[#080F35]/75 truncate">{node.date || '未设置日期'}</span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {/* 标明是外部以及来源 */}
                    {isExternal ? (
                      <span
                        className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#C9C5FF]/45 text-[#080F35] border border-[#C9C5FF] flex items-center gap-1 shadow-2xs max-w-[125px]"
                        title={`外部引用卡片（原始归档位置：${sourceName}）`}
                      >
                        <ArrowUpRight size={10.5} className="text-[#0131CD] shrink-0" />
                        <span className="truncate">外部 · {sourceName}</span>
                      </span>
                    ) : isCurrentActive ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0131CD] text-white border border-[#0131CD] flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#B9FC01]" />
                        当前卡片
                      </span>
                    ) : null}

                    {/* 移出画布按钮 */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNodes((prev) => prev.filter((n) => n.id !== node.id));
                        setEdges((prev) => prev.filter((ed) => ed.fromId !== node.id && ed.toId !== node.id));
                        if (selectedNodeId === node.id) setSelectedNodeId(null);
                        onToast?.(`已将卡片《${node.title}》移出画布`);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-all cursor-pointer"
                      title="从画布移出（不删除笔记本身）"
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>

                {/* 卡片大标题 */}
                <h4
                  className="text-[13.5px] font-bold text-[#080F35] leading-snug line-clamp-2 mb-2 group-hover:text-[#0131CD] transition-colors"
                  title={node.title}
                >
                  {node.title || '未命名卡片'}
                </h4>

                {/* 标签微胶囊 */}
                <div className="flex flex-wrap items-center gap-1">
                  {(node.tags || []).slice(0, 2).map((t, tidx) => (
                    <span
                      key={tidx}
                      className="inline-flex items-center px-1.5 py-0.2 rounded-md text-[10px] font-semibold bg-[#E8EFFF] text-[#0131CD]"
                    >
                      #{t}
                    </span>
                  ))}
                  {(node.tags || []).length > 2 && (
                    <span className="text-[10px] text-[#080F35]/45 font-medium">+{node.tags!.length - 2}</span>
                  )}
                </div>

                {/* 底部微操作条：显式打开正文编辑 / 发起连线 */}
                <div className="flex items-center justify-between border-t border-[#E8EFFF] pt-2 mt-2 text-[11px] text-[#080F35]/50">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      // 仅在此处主动点击时才跳转左侧并进入正文编辑
                      onSelectDoc(node.id);
                    }}
                    className="flex items-center gap-1 text-[#080F35]/65 hover:text-[#0131CD] transition-colors cursor-pointer group/open"
                    title="跳转到正文编辑器查看与编辑此卡片"
                  >
                    <FileText size={11} className="text-[#080F35]/45 group-hover/open:text-[#0131CD]" />
                    <span>打开正文编辑</span>
                    <ExternalLink size={10} className="opacity-0 group-hover/open:opacity-100 text-[#0131CD] transition-opacity" />
                  </button>

                  {/* 建立连线触发器 */}
                  <button
                    type="button"
                    onMouseDown={(e) => handleStartConnect(e, node.id)}
                    className="px-2 py-0.5 rounded-lg bg-[#E8EFFF] hover:bg-[#C9C5FF]/45 text-[#0131CD] font-semibold flex items-center gap-1 transition-colors cursor-crosshair"
                    title="从当前卡片拖出连线拉向其他卡片"
                  >
                    <LinkIcon size={11} />
                    <span>连线</span>
                  </button>
                </div>

                {/* 四周圆形高光连线锚点桩 (Hover 时呈现) */}
                <div
                  onMouseDown={(e) => handleStartConnect(e, node.id)}
                  onMouseUp={(e) => handleEndConnect(e, node.id)}
                  className="opacity-0 group-hover:opacity-100 absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-[#0131CD] shadow-xs cursor-crosshair flex items-center justify-center transition-opacity"
                  title="拉出箭头连线"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-[#0131CD]" />
                </div>
                <div
                  onMouseDown={(e) => handleStartConnect(e, node.id)}
                  onMouseUp={(e) => handleEndConnect(e, node.id)}
                  className="opacity-0 group-hover:opacity-100 absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-[#0131CD] shadow-xs cursor-crosshair flex items-center justify-center transition-opacity"
                  title="拉出箭头连线"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-[#0131CD]" />
                </div>
                <div
                  onMouseDown={(e) => handleStartConnect(e, node.id)}
                  onMouseUp={(e) => handleEndConnect(e, node.id)}
                  className="opacity-0 group-hover:opacity-100 absolute top-1/2 -left-2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-2 border-[#0131CD] shadow-xs cursor-crosshair flex items-center justify-center transition-opacity"
                  title="拉出箭头连线"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-[#0131CD]" />
                </div>
                <div
                  onMouseDown={(e) => handleStartConnect(e, node.id)}
                  onMouseUp={(e) => handleEndConnect(e, node.id)}
                  className="opacity-0 group-hover:opacity-100 absolute top-1/2 -right-2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-2 border-[#0131CD] shadow-xs cursor-crosshair flex items-center justify-center transition-opacity"
                  title="拉出箭头连线"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-[#0131CD]" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ====================================================================
          连线属性定义弹层 (点击连线时弹出：修改箭头方向、语义关系、连线样式或删除)
          ==================================================================== */}
      {activeSelectedEdge && popoverPosition && (
        <div
          style={{
            left: `${popoverPosition.left}px`,
            top: `${popoverPosition.top}px`,
          }}
          className={`canvas-edge-popover absolute z-50 -translate-x-1/2 ${
            popoverPosition.placeBelow ? '' : '-translate-y-full'
          } w-76 bg-white rounded-2xl border border-[#C9C5FF] p-3.5 shadow-2xl space-y-2.5 animate-in fade-in zoom-in-95 duration-150`}
        >
          <div className="flex items-center justify-between border-b border-[#E8EFFF] pb-1.5">
            <span className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
              <LinkIcon size={13} className="text-[#0131CD]" />
              <span>定义卡片连接与箭头</span>
            </span>
            <button
              type="button"
              onClick={() => setSelectedEdgeId(null)}
              className="text-[#080F35]/45 hover:text-[#0131CD] cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>

          {/* 1. 箭头方向选择 */}
          <div>
            <span className="text-[11px] font-semibold text-[#080F35]/65 mb-1 block">箭头方向</span>
            <div className="grid grid-cols-4 gap-1 bg-[#E8EFFF]/70 p-1 rounded-xl border border-[#E8EFFF]">
              <button
                type="button"
                onClick={() => handleUpdateEdge({ direction: 'forward' })}
                className={`py-1 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer transition-all ${
                  activeSelectedEdge.direction === 'forward'
                    ? 'bg-[#0131CD] text-white shadow-2xs'
                    : 'text-[#080F35]/75 hover:bg-white'
                }`}
                title="单向正向箭头 →"
              >
                A → B
              </button>
              <button
                type="button"
                onClick={() => handleUpdateEdge({ direction: 'backward' })}
                className={`py-1 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer transition-all ${
                  activeSelectedEdge.direction === 'backward'
                    ? 'bg-[#0131CD] text-white shadow-2xs'
                    : 'text-[#080F35]/75 hover:bg-white'
                }`}
                title="反向箭头 ←"
              >
                A ← B
              </button>
              <button
                type="button"
                onClick={() => handleUpdateEdge({ direction: 'both' })}
                className={`py-1 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer transition-all ${
                  activeSelectedEdge.direction === 'both'
                    ? 'bg-[#0131CD] text-white shadow-2xs'
                    : 'text-[#080F35]/75 hover:bg-white'
                }`}
                title="双向箭头 ↔"
              >
                A ↔ B
              </button>
              <button
                type="button"
                onClick={() => handleUpdateEdge({ direction: 'none' })}
                className={`py-1 rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer transition-all ${
                  activeSelectedEdge.direction === 'none'
                    ? 'bg-[#0131CD] text-white shadow-2xs'
                    : 'text-[#080F35]/75 hover:bg-white'
                }`}
                title="无箭头直连 —"
              >
                A — B
              </button>
            </div>
          </div>

          {/* 2. 关系语义描述快速选择 */}
          <div>
            <span className="text-[11px] font-semibold text-[#080F35]/65 mb-1 block">语义关系标签</span>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_RELATIONS.map((r, rIdx) => (
                <button
                  key={rIdx}
                  type="button"
                  onClick={() => handleUpdateEdge({ label: r.label, color: r.color })}
                  className={`px-2 py-0.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    activeSelectedEdge.label === r.label
                      ? 'bg-[#E8EFFF] text-[#0131CD] border-[#0131CD] shadow-2xs font-bold'
                      : 'bg-white text-[#080F35]/80 border-[#E8EFFF] hover:border-[#C9C5FF]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* 自定义文字输入 */}
          <div>
            <input
              type="text"
              maxLength={20}
              value={activeSelectedEdge.label || ''}
              onChange={(e) => handleUpdateEdge({ label: e.target.value })}
              placeholder="自定义连接描述..."
              className="w-full text-xs px-2.5 py-1.5 rounded-xl border border-[#E8EFFF] bg-[#E8EFFF]/45 focus:bg-white focus:border-[#0131CD] outline-none text-[#080F35]"
            />
          </div>

          {/* 底部操作：线型切换与删除 */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
            <button
              type="button"
              onClick={() => handleUpdateEdge({ style: activeSelectedEdge.style === 'dashed' ? 'solid' : 'dashed' })}
              className="text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
            >
              {activeSelectedEdge.style === 'dashed' ? '转为实线' : '转为虚线'}
            </button>

            <button
              type="button"
              onClick={() => handleDeleteEdge(activeSelectedEdge.id)}
              className="text-[#080F35] hover:bg-[#080F35] hover:text-white px-2 py-1 rounded-lg font-semibold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Trash2 size={13} />
              <span>删除连接</span>
            </button>
          </div>
        </div>
      )}

      {/* 底部快捷帮助提示行 */}
      <div className="relative z-20 px-4 py-2 bg-white/90 border-t border-[#C9C5FF] text-[11.5px] text-slate-500 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-slate-900 font-semibold">
            <HelpCircle size={13} />
            <span>拖拽操作：从左侧树形目录直接拖拽卡片进画布</span>
          </span>
          <span className="text-slate-300">|</span>
          <span>按住卡片边缘圆点拖向其它卡片即可建立箭头连线；点击连线可定义关系与方向</span>
        </div>
        <div className="font-mono text-slate-400">
          滚轮缩放 · 空白处拖拽漫游平移
        </div>
      </div>
    </div>
  );
};
