/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 事件流程 (Event Flow) 核心数据模型与大模型交互接口
 * 规范：
 * 1. 以“事件 (Event)”为基本单元，分为进行中 (in_progress) 和已完成 (completed) 两个库
 * 2. 底层以自解释、高语义强度的标准 JSON 表示，易于大模型 (LLM) 秒级理解与指令生成
 * 3. 支持下一步创建新分支 (branching)，支持全生命周期闭环 (closure)
 * 4. 节点与边模型同时与 Vue Flow / React Flow 规范 100% 对应
 */

export type EventStatus = 'in_progress' | 'completed';
export type EventPriority = 'high' | 'medium' | 'low';
export type EventCategory = '业务攻坚' | '架构演进' | '流程审批' | '学习探索' | '日常事务';

export type FlowNodeType =
  | 'start'      // 起始节点
  | 'process'    // 核心推进节点
  | 'decision'   // 决策分流节点
  | 'branch'     // 并行/条件分支节点
  | 'milestone'  // 里程碑节点
  | 'closure';   // 闭环节点

export type FlowNodeStatus = 'pending' | 'in_progress' | 'completed' | 'blocked';

/** 流程节点 (易于 LLM 理解的标准结构) */
export interface FlowNodeItem {
  id: string;
  name: string;
  type: FlowNodeType;
  status: FlowNodeStatus;
  description?: string;
  assignee?: string;           // 责任人 / 智能体
  publishDate?: string;        // 发布日期 (YYYY-MM-DD)
  dueDate?: string;            // 兼容旧字段
  branchId?: string;           // 归属的分支ID (主干为主流程)
  outputs?: string[];          // 产出物 / 交付物
  notes?: string;              // 推进备注
}

/** 流程连接边 */
export interface FlowEdgeItem {
  id: string;
  source: string;              // 起始节点 ID
  target: string;              // 目标节点 ID
  label?: string;              // 流转逻辑说明 (例如: "下一步", "评审通过", "分支衍生")
  condition?: string;          // 流转条件
}

/** 分支结构 (Branch) */
export interface FlowBranchItem {
  id: string;
  name: string;
  sourceNodeId: string;        // 分支发起的源节点 ID
  status: 'active' | 'merged' | 'abandoned';
  description?: string;
  createdAt: string;
}

/** 事件关联资源类型：太玄手记文档 | 太玄演阵画布 | 外部链接 | 本地文件 */
export type EventResourceType = 'journal_doc' | 'canvas' | 'link' | 'file';

/** 事件关联资源条目 */
export interface EventResource {
  id: string;
  type: EventResourceType;
  title: string;
  sourceId?: string; // 文档 ID 或画布 ID
  kbId?: string;     // 太玄手记文档所属知识库 ID
  subtitle?: string; // 知识库名称 / URL / 文件大小等辅助说明
  url?: string;      // 外部链接或本地文件 DataURL
  addedAt: string;
}

/** 事件流程核心数据模型 (每个事件底层用此 JSON 完整表达) */
export interface EventFlow {
  id: string;
  title: string;
  status: EventStatus;         // in_progress: 进行中库 | completed: 已完成库
  category: EventCategory;
  priority: EventPriority;
  description: string;
  currentStage: string;        // 当前所在阶段摘要
  createdAt: string;           // ISO 8601
  updatedAt: string;           // ISO 8601
  closedAt?: string | null;    // 闭环归档时间
  closureSummary?: string;     // 闭环复盘总结报告 (由人工或 AI 提炼)
  tags: string[];
  nodes: FlowNodeItem[];       // 流程节点集合
  edges: FlowEdgeItem[];       // 流程拓扑关联边
  branches: FlowBranchItem[];  // 分支体系
  resources?: EventResource[]; // 关联的平台资源（太玄手记文档、太玄演阵画布、链接、附件）
  folderId?: string | null;    // 所属多级目录分组ID
  attachments?: any[];         // 配套图文附件清单
  blocks?: any[];              // 块编辑器组件节点
  globalFontSize?: string;     // 全局正文字号
  llmMetadata?: {              // 针对大模型推理优化的辅助元数据
    targetGoal: string;
    nextRecommendedAction?: string;
    riskAlert?: string;
  };
}

export interface EventFlowFolder {
  id: string;
  name: string;
  parentId?: string | null;
  isExpanded?: boolean;
  createdAt: number;
}

/** 跨事件关系类型 */
export type EventRelationType =
  | 'triggers'   // 触发 / 衍生
  | 'depends_on' // 前置依赖
  | 'blocks'     // 阻塞 / 风险阻碍
  | 'relates_to' // 协同关联
  | 'sub_event'  // 子事件 / 拆解
  | 'custom';    // 自定义关系

/** 跨事件关系元信息配置（用于画布连线样式、标签和选择器） */
export const EVENT_RELATION_META: Record<
  EventRelationType,
  {
    label: string;
    shortLabel: string;
    color: string;
    bgColor: string;
    borderColor: string;
    animated?: boolean;
    dashed?: boolean;
    description: string;
  }
> = {
  triggers: {
    label: '触发衍生',
    shortLabel: '触发',
    color: '#0131CD',
    bgColor: '#E8EFFF',
    borderColor: '#C9C5FF',
    animated: true,
    dashed: false,
    description: '源事件推动或衍生出目标事件',
  },
  depends_on: {
    label: '前置依赖',
    shortLabel: '依赖',
    color: '#0131CD',
    bgColor: '#E8EFFF',
    borderColor: '#C9C5FF',
    animated: false,
    dashed: false,
    description: '目标事件依赖源事件的交付或结论',
  },
  blocks: {
    label: '阻塞阻碍',
    shortLabel: '阻塞',
    color: '#080F35',
    bgColor: '#E8EFFF',
    borderColor: '#080F35',
    animated: true,
    dashed: true,
    description: '源事件未完成前将阻塞目标事件推进',
  },
  relates_to: {
    label: '协同关联',
    shortLabel: '关联',
    color: '#080F35',
    bgColor: '#B9FC01',
    borderColor: '#B9FC01',
    animated: false,
    dashed: true,
    description: '两个事件存在主题、上下文或资源关联',
  },
  sub_event: {
    label: '拆解子事件',
    shortLabel: '拆解',
    color: '#080F35',
    bgColor: '#C9C5FF',
    borderColor: '#C9C5FF',
    animated: false,
    dashed: false,
    description: '目标事件是源事件拆解出的子任务事件',
  },
  custom: {
    label: '自定义关系',
    shortLabel: '自定义',
    color: 'rgba(8, 15, 53, 0.72)',
    bgColor: '#E8EFFF',
    borderColor: '#C9C5FF',
    animated: false,
    dashed: false,
    description: '用户自定义的跨事件逻辑关系',
  },
};

/** 跨事件关系连线模型 */
export interface EventRelation {
  id: string;
  sourceEventId: string;
  targetEventId: string;
  sourceHandle?: string;
  targetHandle?: string;
  relationType: EventRelationType;
  label?: string;
  description?: string;
  createdAt: string;
}

/** 画布二维坐标 */
export interface CanvasPosition {
  x: number;
  y: number;
}

/** 格式化为大模型最容易理解的高密度精简 JSON */
export function formatEventToLlmJson(event: EventFlow): string {
  const plain = {
    id: event.id,
    title: event.title,
    status: event.status === 'in_progress' ? '进行中' : '已完成闭环',
    category: event.category,
    priority: event.priority,
    currentStage: event.currentStage,
    description: event.description,
    createdAt: event.createdAt,
    closedAt: event.closedAt || null,
    closureSummary: event.closureSummary || null,
    nodes: event.nodes.map((n) => ({
      id: n.id,
      name: n.name,
      type: n.type,
      status: n.status,
      description: n.description || '',
      assignee: n.assignee || '未指派',
      dueDate: n.dueDate || null,
    })),
    edges: event.edges.map((e) => ({
      from: e.source,
      to: e.target,
      label: e.label || '流转',
    })),
    branches: event.branches.map((b) => ({
      id: b.id,
      name: b.name,
      fromNode: b.sourceNodeId,
      status: b.status,
    })),
  };
  return JSON.stringify(plain, null, 2);
}

/** 针对 Vue Flow / React Flow 规范，将事件 nodes 与 edges 计算为拓扑图坐标 */
export function convertToGraphLayout(event: EventFlow) {
  const horizontalGap = 290;
  const verticalGap = 130;

  // 1. 确保连线完备：如果 event.edges 为空但节点有多个，自动构建拓扑连线
  let effectiveEdges = Array.isArray(event.edges) ? [...event.edges] : [];
  if (effectiveEdges.length === 0 && event.nodes && event.nodes.length > 1) {
    const mainNodes = event.nodes.filter((n) => !n.branchId);
    for (let i = 0; i < mainNodes.length - 1; i++) {
      effectiveEdges.push({
        id: `auto-e-${mainNodes[i].id}-${mainNodes[i + 1].id}`,
        source: mainNodes[i].id,
        target: mainNodes[i + 1].id,
        label: '推进下一步',
      });
    }

    // 分支节点连回主干源节点
    event.nodes
      .filter((n) => n.branchId)
      .forEach((bn) => {
        const branchMeta = event.branches?.find((b) => b.id === bn.branchId);
        const sourceId = branchMeta?.sourceNodeId || mainNodes[0]?.id || bn.id;
        effectiveEdges.push({
          id: `auto-e-${sourceId}-${bn.id}`,
          source: sourceId,
          target: bn.id,
          label: '分支衍生',
        });
      });
  }

  // 2. 按依赖拓扑对节点进行简单分层
  const levelMap = new Map<string, number>();
  const branchMap = new Map<string, number>();

  // 初始节点
  const startNode = event.nodes.find((n) => n.type === 'start') || event.nodes[0];
  if (startNode) {
    levelMap.set(startNode.id, 0);
  }

  // 广度遍历计算层级
  const queue = startNode ? [startNode.id] : [];
  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const currentLevel = levelMap.get(currentId) || 0;

    const outgoingEdges = effectiveEdges.filter((e) => e.source === currentId);
    outgoingEdges.forEach((e) => {
      if (!levelMap.has(e.target)) {
        levelMap.set(e.target, currentLevel + 1);
        queue.push(e.target);
      }
    });
  }

  // 分配分支 Y 轴偏移
  let branchCount = 0;
  (event.branches || []).forEach((b) => {
    branchCount += 1;
    branchMap.set(b.id, branchCount * verticalGap);
  });

  const levelRowTracker = new Map<number, number>();

  const graphNodes = event.nodes.map((n, index) => {
    const lvl = levelMap.has(n.id) ? levelMap.get(n.id)! : index;
    const branchOffset = n.branchId ? branchMap.get(n.branchId) || verticalGap : 0;
    const rowInLevel = levelRowTracker.get(lvl) || 0;
    levelRowTracker.set(lvl, rowInLevel + 1);

    const x = 50 + lvl * horizontalGap;
    const y = 80 + branchOffset + rowInLevel * verticalGap;

    return {
      id: n.id,
      type: 'customEventNode',
      position: { x, y },
      data: {
        ...n,
        eventTitle: event.title,
        priority: event.priority,
      },
    };
  });

  const graphEdges = effectiveEdges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    label: e.label,
    type: 'smoothstep',
    animated: true,
    style: { stroke: '#0131CD', strokeWidth: 2.5 },
    markerEnd: {
      type: 'arrowclosed',
      width: 20,
      height: 20,
      color: '#0131CD',
    },
  }));

  return { graphNodes, graphEdges };
}
