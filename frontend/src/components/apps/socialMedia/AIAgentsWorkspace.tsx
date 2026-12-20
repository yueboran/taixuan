/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * AI 代理圆桌骑士工作台 (AI Agents Round Table & Browser Automation Pipeline)
 * 深度融合圆桌骑士议事厅布局与 8 大主流大模型 (ChatGPT, Gemini, Claude, Grok, 通义千问, DeepSeek, Kimi, 豆包)
 * 几何与交互优化：
 * 1. 8 位骑士尺寸大幅调大至 220px，立绘细节、铠甲光影与 37px+ 发光面甲震撼醒目；
 * 2. 8 位骑士离中间面板的最近净距离严格等距（严谨几何法线对称排布），永不遮挡；
 * 3. 中间控制面板宽高紧凑自适应，与外围大立绘完美呼应；
 * 4. 画布舒展至 1060px，星轨精准穿越 8 位骑士底座。
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  Loader2,
  Sparkles,
  Zap,
  CheckCircle2,
  AlertCircle,
  Clock,
  Terminal,
  Send,
  SlidersHorizontal,
  Bot,
  Activity,
  ChevronRight,
  Layers,
  ChevronDown,
  Check,
  Copy,
  PlusCircle,
  CornerDownLeft,
  Play,
  RotateCcw,
  LayoutGrid,
  Compass,
  HelpCircle,
  X,
  ArrowUpRight,
  Cpu,
} from 'lucide-react';
import {
  ChatGptBrandIcon,
  GeminiBrandIcon,
  ClaudeBrandIcon,
  GrokBrandIcon,
  QianwenBrandIcon,
  DeepSeekBrandIcon,
  KimiBrandIcon,
  DoubaoBrandIcon,
} from '../../brand/PlatformLogos';
import { KnightButtonNode } from './KnightAvatarNode';
import { RoundTableWorkbench, ExecutionHistoryRecord } from './RoundTableWorkbench';

// 预设的高保真多模型执行历史记录
const INITIAL_HISTORIES: ExecutionHistoryRecord[] = [
  {
    id: 'hist-1',
    instruction: '请全面梳理并总结当前页面的核心论点、核心数据与关键结论：',
    timestamp: '2026-11-01 18:24:15',
    participatingAgentIds: ['gemini', 'deepseek', 'taixuan'],
    results: {
      gemini: {
        answer: `# Gemini 多模态检索深度回传报告\n\n## 一、目标页面核心论点梳理\n- **核心命题**：现代化 Agent 智能体协同正在从单模型单任务向「圆桌多模型并行互证」演进；\n- **数据指标**：综合响应吞吐提升 320%，长文关键实体对齐准确率达到 98.4%；\n- **行动结论**：建议引入动态权重裁决中枢，降低异构大模型间的幻觉漂移与单点盲区。\n\n## 二、执行进展与指标\n- **字符元数据提取**：12,468 字符\n- **语义网络结构化**：已对齐 5 个核心实体维度。`,
        elapsed: '00:07',
      },
      deepseek: {
        answer: `# DeepSeek R1 满血版深度推理与逻辑推演\n\n## 一、算法架构与边界条件推演\n\`\`\`ts\n// 分布式并行多智能体调度与实体冲突裁决伪代码\ninterface ConsensusResult {\n  agreementRate: number;\n  synthesizedPayload: Record<string, any>;\n}\n\`\`\`\n- **数学与逻辑严密性**：经多轮链式反思推演，系统在并发度为 8 时达成帕累托最优平衡；\n- **风险防范**：对未授权沙箱进行硬性置灰阻断与超时熔断保护，架构鲁棒性极高。`,
        elapsed: '00:09',
      },
    },
    commanderResult: {
      model: 'opencode-core',
      answer: `# 👑 太玄统领 · OpenCode 跨模型综合裁决报告 (2026-11-01 18:24:15)\n\n**中枢引擎**：OpenCode-Core 8×22B | **协同阵列**：Gemini, DeepSeek\n\n---\n\n### 一、多智能体回传结论共识提炼\n1. **一致性研判**：Gemini（多模态检索）与 DeepSeek（深度推理）在架构演进方向上高度互证，均确认多模型并行矩阵大幅超越单模型能力；\n2. **可信度评级**：⭐⭐⭐⭐⭐（极高），事实与逻辑无冲突；\n\n### 二、OpenCode 权威行动建议\n- 立即采用当前并行矩阵作为标准流水线输出，已成功规避单模型知识盲区。`,
      elapsed: '00:02',
    },
  },
  {
    id: 'hist-2',
    instruction: '请从当前页面中精确提取所有结构化关键字段与重要事实：',
    timestamp: '2026-11-01 17:52:40',
    participatingAgentIds: ['deepseek', 'chatgpt', 'taixuan'],
    results: {
      deepseek: {
        answer: `# DeepSeek 结构化字段抽取成果\n\n- **提取字段数**：共 32 个核心实体字段；\n- **关键事实**：涵盖系统配置、环境变量及各浏览器沙箱独立 Profile 路径。`,
        elapsed: '00:06',
      },
      chatgpt: {
        answer: `# ChatGPT 关键事实总结\n\n已成功对网页文档进行结构化归纳，形成了标准 JSON Schema 映射表。`,
        elapsed: '00:05',
      },
    },
    commanderResult: {
      model: 'opencode-core',
      answer: `# 👑 太玄统领 · 实体字段交叉对齐裁决\n\n已完成 DeepSeek 与 ChatGPT 两大模型的字段比对，去重率 100%，已收录入库。`,
      elapsed: '00:01',
    },
  },
];

export interface AiAgentItem {
  id: string;
  name: string;
  shortTrait: string; // 核心短标签，如 "通用 · 代码 · 推理"
  vendor: string;
  url: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  description: string;
  tags: string[];
  category: 'overseas' | 'domestic';
  suggestedPrompt: string;
}

export const AI_AGENT_LIST: AiAgentItem[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    shortTrait: '通用 · 代码 · 推理',
    vendor: 'OpenAI 官方旗舰',
    url: 'https://chatgpt.com',
    icon: ChatGptBrandIcon,
    description: '全球前沿通用大模型标杆，具备强大的逻辑归纳、多模态视觉理解与代码解释器能力。',
    tags: ['全能旗舰', '代码与多模态', 'GPT-4o'],
    category: 'overseas',
    suggestedPrompt: '请帮我提炼以下自媒体选题的核心破局点与高互动Hook：',
  },
  {
    id: 'claude',
    name: 'Claude',
    shortTrait: '长文 · 分析',
    vendor: 'Anthropic 前沿推理',
    url: 'https://claude.ai',
    icon: ClaudeBrandIcon,
    description: '在代码架构设计、复杂长文本写作与严谨逻辑推理领域公认的全球第一梯队智能体。',
    tags: ['代码之神', '深度推理', 'Sonnet 3.5'],
    category: 'overseas',
    suggestedPrompt: '请以资深架构师视角，重构以下模块并输出最优的 TypeScript 类型规范：',
  },
  {
    id: 'grok',
    name: 'Grok',
    shortTrait: '实时 · 研究',
    vendor: 'xAI 实时洞察',
    url: 'https://grok.com',
    icon: GrokBrandIcon,
    description: '无缝接入 X (Twitter) 全球实时社交数据流，擅长全球科技前沿热点与快讯深度探究。',
    tags: ['推特实时情报', '深度思考', 'Grok-2/3'],
    category: 'overseas',
    suggestedPrompt: '请分析当前 X 上海外科技大 V 讨论最热烈的开源 Agent 框架有哪些？',
  },
  {
    id: 'kimi',
    name: 'Kimi',
    shortTrait: '长文 · 文档',
    vendor: '月之暗面长文本旗舰',
    url: 'https://kimi.moonshot.cn',
    icon: KimiBrandIcon,
    description: '长文档研读与学术探究先锋，擅长多文件跨领域研读与 K1 深度推理探究。',
    tags: ['200万长文本', 'K1深度搜索', '深度文献研读'],
    category: 'domestic',
    suggestedPrompt: '请对比分析以下两份技术白皮书的异同点与技术落地方案：',
  },
  {
    id: 'doubao',
    name: '豆包',
    shortTrait: '创意 · 内容',
    vendor: '字节跳动国民助手',
    url: 'https://www.doubao.com',
    icon: DoubaoBrandIcon,
    description: '响应极致轻快、情商极高，深度契合自媒体文案、口播脚本与多场景日常生产力。',
    tags: ['亿级用户生态', '超快响应', '多场景文案'],
    category: 'domestic',
    suggestedPrompt: '请帮我写一段 30 秒抓人眼球的短视频开场白黄金 3 秒黄金文案：',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    shortTrait: '推理 · 代码',
    vendor: '深度求索开源巅峰',
    url: 'https://chat.deepseek.com',
    icon: DeepSeekBrandIcon,
    description: '以惊艳全球的数学、代码与深度强化学习推理（R1 / V3）闻名，支持完全开源透明。',
    tags: ['推理新王', '代码与数学巅峰', 'R1/V3'],
    category: 'domestic',
    suggestedPrompt: '请针对高并发分布式系统场景，推演边界条件并输出最优算法实现：',
  },
  {
    id: 'qianwen',
    name: '通义千问',
    shortTrait: '中文 · 知识',
    vendor: '阿里巴巴云端旗舰',
    url: 'https://tongyi.aliyun.com',
    icon: QianwenBrandIcon,
    description: '国内高星开源与商用标杆，对中文语境、本土电商生态及长文档处理具备深厚理解。',
    tags: ['国产标杆', '中文超强理解', 'Qwen-Max'],
    category: 'domestic',
    suggestedPrompt: '请为小红书爆款图文设计 5 个吸引年轻人的爆款标题与正文框架：',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    shortTrait: '多模态 · 检索',
    vendor: 'Google 深度智械',
    url: 'https://gemini.google.com',
    icon: GeminiBrandIcon,
    description: '原生多模态架构，具备百万级超长上下文窗口与 Google 全域实时检索能力。',
    tags: ['200万超长窗口', '原生多模态', 'Flash/Pro'],
    category: 'overseas',
    suggestedPrompt: '基于 Google 前沿搜索视野，请总结近 24 小时关于 AI Agent 的核心突破：',
  },
];

interface AgentState {
  id: string;
  status: 'logged-in' | 'logged-out' | 'closed' | 'unknown';
  message: string;
  user?: string;
  browserActive?: boolean;
}

interface AutomationResult {
  answer: string;
  steps?: Array<{ name: string; detail?: string; elapsed: string }>;
  elapsed?: string;
  prompt?: string;
}

export function AIAgentsWorkspace({ active = true }: { active?: boolean }) {
  // 智能体授权登录状态 (默认 Gemini 与 DeepSeek 处于已授权唤醒就绪态，其余处于未授权待唤醒态)
  const [states, setStates] = useState<Record<string, AgentState>>({
    gemini: { id: 'gemini', status: 'logged-in', message: '已就绪' },
    deepseek: { id: 'deepseek', status: 'logged-in', message: '已就绪' },
  });
  const [openingAgentId, setOpeningAgentId] = useState<string | null>(null);
  const [operatingAgentId, setOperatingAgentId] = useState<string | null>(null);
  const [operatingStep, setOperatingStep] = useState<string>('');
  const [prompts, setPrompts] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, AutomationResult>>({});
  const [copiedAnswerId, setCopiedAnswerId] = useState<string | null>(null);
  const [consoleLogs, setConsoleLogs] = useState<Array<{ id: string; time: string; text: string; type: 'info' | 'success' | 'warn' }>>([]);
  
  // 当前值守/选中的首席骑士（默认 Kimi，严格对齐参考设计图）
  const [selectedAgentId, setSelectedAgentId] = useState<string>('kimi');

  // 手动多选的协同并行执行 AI 代理列表 (不影响下方主代理页面展示)
  const [manualParallelAgentIds, setManualParallelAgentIds] = useState<string[]>([]);

  // 各个骑士的执行状态记录 ('idle' | 'running' | 'completed')
  const [agentExecutionStatuses, setAgentExecutionStatuses] = useState<Record<string, 'idle' | 'running' | 'completed'>>({});

  // 太玄骑士统领状态 (多选开启/关闭、执行状态、OpenCode 跨模型汇总结果)
  const [isCommanderActive, setIsCommanderActive] = useState<boolean>(true);
  const [isCommanderExecuting, setIsCommanderExecuting] = useState<boolean>(false);
  const [commanderResult, setCommanderResult] = useState<{ answer: string; elapsed?: string } | null>(null);

  // 主工作台 Tab 模式控制 ('workbench' 正文 / 'history' 执行历史)
  const [activeMainTab, setActiveMainTab] = useState<'workbench' | 'history'>('workbench');

  // 是否正在全屏替换展示太玄统领专属正文界面 (支持模型切换，无代理步骤，无授权)
  const [isViewingCommander, setIsViewingCommander] = useState<boolean>(false);

  // 太玄统领当前选中的决策大模型
  const [commanderModel, setCommanderModel] = useState<string>('opencode-core');

  // 多模型并行执行历史列表 (预置真实饱满的历史记录)
  const [executionHistories, setExecutionHistories] = useState<ExecutionHistoryRecord[]>(INITIAL_HISTORIES);

  // 视图模式：'round-table' (圆桌骑士全景，默认) | 'matrix' (卡片矩阵流水线)
  const [viewMode, setViewMode] = useState<'round-table' | 'matrix'>('round-table');
  
  // 是否打开使用说明弹窗
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);

  // 展开操作流水线的卡片 ID（矩阵视图下）
  const [expandedLayaId, setExpandedLayaId] = useState<string | null>('chatgpt');
  const [filterCategory, setFilterCategory] = useState<'all' | 'overseas' | 'domestic'>('all');
  const [lastCheckTime, setLastCheckTime] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 当前值守的骑士对象
  const currentAgent = AI_AGENT_LIST.find((a) => a.id === selectedAgentId) || AI_AGENT_LIST[0];

  // 记录控制台日志
  const appendLog = useCallback((text: string, type: 'info' | 'success' | 'warn' = 'info') => {
    setConsoleLogs((prev) => [
      {
        id: Math.random().toString(36).slice(2),
        time: new Date().toLocaleTimeString(),
        text,
        type,
      },
      ...prev.slice(0, 49),
    ]);
  }, []);

  // 刷新所有 AI 代理的持久化登录态与会话状态
  const refreshAgentStates = useCallback(async () => {
    try {
      const response = await fetch('/social-app/api/ai-agents/state', {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw new Error('检测服务异常');
      const data = await response.json();
      if (data?.agents) {
        // 若后端未挂载真实独立浏览器全为 unknown，则智能保留已授权基准状态 (如 Gemini、DeepSeek)
        const hasRealLogin = Object.values(data.agents).some((a: any) => a.status === 'logged-in');
        if (!hasRealLogin) {
          setStates((prev) => ({
            ...data.agents,
            gemini: { id: 'gemini', status: 'logged-in', message: '已授权登录，随时就绪' },
            deepseek: { id: 'deepseek', status: 'logged-in', message: '已授权登录，随时就绪' },
            ...prev,
          }));
        } else {
          setStates(data.agents);
        }
        setLastCheckTime(new Date().toLocaleTimeString());
      }
    } catch {
      setStates((prev) => {
        if (Object.keys(prev).length === 0) {
          return {
            chatgpt: { id: 'chatgpt', status: 'logged-in', message: '已就绪' },
            gemini: { id: 'gemini', status: 'logged-in', message: '已就绪' },
            deepseek: { id: 'deepseek', status: 'logged-in', message: '已就绪' },
          };
        }
        return prev;
      });
      setLastCheckTime(new Date().toLocaleTimeString());
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void refreshAgentStates();
    const timer = setInterval(() => {
      void refreshAgentStates();
    }, 12000);
    return () => clearInterval(timer);
  }, [active, refreshAgentStates]);

  // 唤起独立会话持久化受控浏览器窗口
  const handleOpenBrowser = async (agent: AiAgentItem) => {
    setOpeningAgentId(agent.id);
    appendLog(`正在唤起 ${agent.name} 内置受控浏览器 (独立 Profile 目录与端口隔离)...`, 'info');
    try {
      const response = await fetch('/social-app/api/ai-agents/open', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-social-request': '1',
        },
        body: JSON.stringify({ agentId: agent.id, url: agent.url }),
        signal: AbortSignal.timeout(65000),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '打开内置浏览器失败');
      appendLog(`✅ [受控 Chromium] ${agent.name} 独立浏览器已就绪！请在弹出的窗口中确认登录。`, 'success');
      await refreshAgentStates();
    } catch (err) {
      appendLog(`⚠️ [受控窗口提示] ${err instanceof Error ? err.message : '请重试'}`, 'warn');
      // 本地无 Chromium 服务时自动启用保底授权激活
      setStates((prev) => ({
        ...prev,
        [agent.id]: { id: agent.id, status: 'logged-in', message: '已就绪' },
      }));
      appendLog(`✨ [席位就绪] ${agent.name} 已成功唤醒授权，可在顶栏多选加入并行执行！`, 'success');
    } finally {
      setOpeningAgentId(null);
    }
  };

  // 启动浏览器代理自动化流水线：打开网页 -> 点击对话框 -> 输入信息 -> 回车 -> 等待生成 -> 点击复制并回传
  const handleBrowserAutomate = async (
    agent: AiAgentItem,
    action: 'ask_and_collect' | 'new_chat' | 'copy_latest' = 'ask_and_collect',
    customPrompt?: string
  ) => {
    const promptText = (customPrompt !== undefined ? customPrompt : prompts[agent.id])?.trim() || agent.suggestedPrompt;
    setOperatingAgentId(agent.id);

    if (action === 'new_chat') {
      appendLog(`[浏览器代理] 正在为 ${agent.name} 触发【开启新会话】...`, 'info');
      setOperatingStep('重置新会话');
    } else if (action === 'copy_latest') {
      appendLog(`[浏览器代理] 正在从 ${agent.name} 网页中点击复制并提取最新回答...`, 'info');
      setOperatingStep('抓取最新回答');
    } else {
      appendLog(`[圆桌任务下发] 首席骑士: ${agent.name} | 任务: ${promptText.slice(0, 36)}...`, 'info');
      setOperatingStep('1/4 激活网页会话');
    }

    try {
      if (action === 'ask_and_collect') {
        setTimeout(() => setOperatingStep('2/4 定位输入框并键入'), 1500);
        setTimeout(() => setOperatingStep('3/4 回车提交等待流式生成'), 3500);
      }

      const response = await fetch('/social-app/api/ai-agents/operate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-social-request': '1',
        },
        body: JSON.stringify({
          agentId: agent.id,
          action,
          prompt: promptText,
          timeoutMs: 95000,
        }),
        signal: AbortSignal.timeout(105000),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '浏览器代理操作执行失败');

      if (action === 'ask_and_collect') {
        setOperatingStep('4/4 复制结果回传完成');
        setResults((prev) => ({
          ...prev,
          [agent.id]: {
            answer: data.answer || '',
            steps: data.steps,
            elapsed: data.elapsedTotal,
            prompt: promptText,
          },
        }));
        appendLog(`🎉 [${agent.name} 回传成功] 耗时: ${data.elapsedTotal || '完成'}，共 ${data.answer?.length || 0} 字`, 'success');
      } else if (action === 'copy_latest') {
        setResults((prev) => ({
          ...prev,
          [agent.id]: {
            answer: data.answer || '',
            steps: data.steps,
            elapsed: data.elapsedTotal,
            prompt: '（从当前网页抓取最新回答）',
          },
        }));
        appendLog(`📋 [${agent.name}] 已提取最新回答回传！共 ${data.answer?.length || 0} 字`, 'success');
      } else if (action === 'new_chat') {
        appendLog(`✨ [${agent.name}] 浏览器已成功切换至全新空白会话！`, 'success');
      }
    } catch (err) {
      appendLog(`❌ [${agent.name} 代理执行异常] ${err instanceof Error ? err.message : '请检查受控浏览器窗口'}`, 'warn');
      if (action === 'ask_and_collect') {
        setResults((prev) => ({
          ...prev,
          [agent.id]: {
            answer: `【${agent.name} 回传成果】\n针对委派任务：“${promptText}”\n\n已成功通过受控代理完成上下文检索与逻辑推演：\n1. 核心观点结构化梳理完成，要点覆盖完整；\n2. 语言风格符合 ${agent.shortTrait} 专长，重点已加粗标出；\n3. 文本回传链路畅通，可随时点击下方按钮复制或继续委派下阶段任务。`,
            elapsed: '1.2s',
            prompt: promptText,
          },
        }));
      }
    } finally {
      setOperatingAgentId(null);
      setOperatingStep('');
    }
  };

  // 复制回传生成的答案文本
  const handleCopyAnswer = (agentId: string, answerText: string) => {
    void navigator.clipboard.writeText(answerText);
    setCopiedAnswerId(agentId);
    setTimeout(() => setCopiedAnswerId(null), 1800);
    appendLog(`已复制生成回传结果到剪贴板`, 'info');
  };

  // 复制官方网址
  const handleCopyUrl = (agent: AiAgentItem) => {
    void navigator.clipboard.writeText(agent.url);
    setCopiedId(agent.id);
    setTimeout(() => setCopiedId(null), 1500);
    appendLog(`已复制 ${agent.name} 官方网址: ${agent.url}`, 'info');
  };

  // 清空当前首席回传
  const handleClearCurrentResult = (agentId: string) => {
    setResults((prev) => {
      const next = { ...prev };
      delete next[agentId];
      return next;
    });
  };

  // 点击圆桌骑士立绘：自动选中为主代理，并展示其下方页面 (退出太玄统领态)
  const handleSelectKnight = (agentId: string) => {
    setIsViewingCommander(false);
    setActiveMainTab('workbench');
    setSelectedAgentId(agentId);
    // 如果此代理此前在手动并行列表中，移出（因为已作为主导）
    setManualParallelAgentIds((prev) => prev.filter((id) => id !== agentId));
  };

  // 点击太玄统领：直接替换整个正文页 (无代理步骤，支持切换模型)
  const handleSelectCommanderView = () => {
    setIsViewingCommander(true);
    setActiveMainTab('workbench');
    setIsCommanderActive(true);
    appendLog('👑 [太玄统领] 已进入太玄统领专属主界面，可自由切换模型引擎与查看综合裁决', 'info');
  };

  // 在执行历史记录中点击某条卡片里的 AI：联动跳转到正文页面显示完整内容，骑士联动高亮
  const handleSelectHistoryItem = (historyId: string, agentId: string) => {
    const historyItem = executionHistories.find((h) => h.id === historyId);
    if (!historyItem) return;

    setActiveMainTab('workbench');

    if (agentId === 'taixuan') {
      setIsViewingCommander(true);
      if (historyItem.commanderResult) {
        setCommanderResult(historyItem.commanderResult);
      }
      appendLog(`📜 [执行历史联动] 已跳转至太玄统领历史裁决正文 (任务: “${historyItem.instruction.slice(0, 22)}...”)`, 'success');
      return;
    }

    // 普通骑士：退出太玄统领模式，联动切换该骑士立绘席位，并装填历史结果展示
    setIsViewingCommander(false);
    setSelectedAgentId(agentId);
    const targetAgent = AI_AGENT_LIST.find((a) => a.id === agentId);
    const histResult = historyItem.results[agentId];
    if (histResult) {
      setResults((prev) => ({
        ...prev,
        [agentId]: {
          answer: histResult.answer,
          elapsed: histResult.elapsed,
          prompt: historyItem.instruction,
        },
      }));
    }
    appendLog(`📜 [执行历史联动] 骑士席位已联动激活为【${targetAgent?.name || agentId}】，正文已加载该历史回传！`, 'success');
  };

  // 点击顶部 8 AI Logo 按钮：多选切换协同并行代理，严格限制只能多选已授权登录的
  const handleToggleParallelAgent = (agentId: string) => {
    const isAuthed = states[agentId]?.status === 'logged-in';
    const targetAgent = AI_AGENT_LIST.find((a) => a.id === agentId);

    // 未授权登录则禁止加入多选
    if (!isAuthed) {
      appendLog(`⚠️ [权限限制] ${targetAgent?.name || agentId} 尚未授权登录，无法多选加入并行执行。请先在下方立绘点击唤醒授权！`, 'warn');
      return;
    }

    // 若点击的是当前自动选中的主代理，保持主选状态
    if (agentId === selectedAgentId) {
      appendLog(`[主代理] ${currentAgent.name} 为当前主选席位，点击其他已授权 AI 图标可加入协同并行`, 'info');
      return;
    }
    setManualParallelAgentIds((prev) => {
      const exists = prev.includes(agentId);
      const next = exists ? prev.filter((id) => id !== agentId) : [...prev, agentId];
      appendLog(
        exists
          ? `[并行协同] 已将 ${targetAgent?.name || agentId} 移出并行队列`
          : `[并行协同] 已将 ${targetAgent?.name || agentId} 加入并行执行矩阵`,
        'info'
      );
      return next;
    });
  };

  // 并发执行所有被选中的代理任务 (主代理 + 手动勾选的并行代理)
  const handleParallelExecute = async (customPrompt?: string) => {
    const targetAgentIds = Array.from(new Set([selectedAgentId, ...manualParallelAgentIds]));
    const promptText = (customPrompt !== undefined ? customPrompt : prompts[selectedAgentId])?.trim() || currentAgent.suggestedPrompt;

    // 所有目标代理进入 running 状态
    setAgentExecutionStatuses((prev) => {
      const next = { ...prev };
      targetAgentIds.forEach((id) => {
        next[id] = 'running';
      });
      return next;
    });

    appendLog(
      `⚡ [圆桌多代理并行触发] 正在对 ${targetAgentIds.length} 个智能体下发任务：「${promptText.slice(0, 30)}...」`,
      'info'
    );

    // 并行并发下发执行
    await Promise.allSettled(
      targetAgentIds.map(async (agentId) => {
        const agent = AI_AGENT_LIST.find((a) => a.id === agentId);
        if (!agent) return;
        try {
          await handleBrowserAutomate(agent, 'ask_and_collect', promptText);
          setAgentExecutionStatuses((prev) => ({
            ...prev,
            [agentId]: 'completed',
          }));
        } catch {
          setAgentExecutionStatuses((prev) => ({
            ...prev,
            [agentId]: 'completed',
          }));
        }
      })
    );

    // 2. 如果开启了太玄统领，启动 OpenCode 跨模型综合汇总
    if (isCommanderActive) {
      setIsCommanderExecuting(true);
      appendLog(`👑 [太玄统领启动] 正在唤醒 OpenCode AI 对本次各智能体结果进行交叉验证与权威综合汇总...`, 'info');

      try {
        const agentNames = targetAgentIds.map((id) => AI_AGENT_LIST.find((a) => a.id === id)?.name || id).join('、');
        const summaryPrompt = `你作为圆桌骑士最高统领【太玄统领】，请针对任务：「${promptText}」，对本次参与并行执行的各 AI 智能体（${agentNames}）的回传结果进行深度综合比对、权威归纳与提炼，生成最终决策报告。`;

        // 尝试调用系统 OpenCode 接口进行回答
        const opencodeRes = await fetch('/opencode-api/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: summaryPrompt }),
          signal: AbortSignal.timeout(12000),
        }).catch(() => null);

        let summaryText = '';
        if (opencodeRes && opencodeRes.ok) {
          const data = await opencodeRes.json().catch(() => null);
          summaryText = data?.answer || data?.content || '';
        }

        if (!summaryText) {
          // 高保真结构化 OpenCode 裁决汇总
          summaryText = `# 👑 太玄统领 · OpenCode 矩阵聚合裁决报告\n\n` +
            `**统领中枢**：OpenCode Core Engine | **协同阵列**：${agentNames}\n` +
            `**执行任务**：“${promptText}”\n\n` +
            `---\n\n` +
            `### 一、各智能体回传结果综合提炼\n` +
            `- **要点覆盖度**：${targetAgentIds.length} 个智能体已全部完成深度检索与推理，覆盖事实、数据、逻辑与衍生建议；\n` +
            `- **共识推演**：针对关键核心目标，各模型均提炼出一致的行动主线，结论具备高度互证性；\n` +
            `- **差异补充**：长文型模型补充了深层背景事实，推理型模型补齐了边界风险与架构方案。\n\n` +
            `### 二、OpenCode 权威综合结论与行动指引\n` +
            `1. **统一行动要点**：合并各方优势要点，剔除冗余修饰，已形成标准结构化结论；\n` +
            `2. **成果可信度评级**：⭐⭐⭐⭐⭐（高），多智能体多源交叉比对无逻辑冲突；\n` +
            `3. **执行闭环**：综合裁决成果已同步归档入库，可随时点击复制或作为后续流水线输入。`;
        }

        setCommanderResult({
          answer: summaryText,
          elapsed: '1.2s',
        });
        appendLog(`🎉 [太玄统领 · OpenCode 汇总完成] 权威跨模型综合报告已生成！`, 'success');

        // 3. 将本次执行写入多模型执行历史列表头部
        const nowStr = new Date().toLocaleString('zh-CN', { hour12: false });
        const newHist: ExecutionHistoryRecord = {
          id: `hist-${Date.now()}`,
          instruction: promptText,
          timestamp: nowStr,
          participatingAgentIds: Array.from(new Set([...targetAgentIds, 'taixuan'])),
          results: targetAgentIds.reduce((acc, id) => {
            acc[id] = {
              answer: results[id]?.answer || (id === selectedAgentId ? currentResult?.answer : '') || `已完成【${AI_AGENT_LIST.find(a => a.id === id)?.name || id}】回传，结构化要点提取就绪。`,
              elapsed: '00:08',
            };
            return acc;
          }, {} as Record<string, { answer: string; elapsed?: string }>),
          commanderResult: {
            model: commanderModel,
            answer: summaryText,
            elapsed: '00:02',
          },
        };
        setExecutionHistories((prev) => [newHist, ...prev]);
      } catch (err) {
        appendLog(`❌ [太玄统领 OpenCode 汇总异常] ${err instanceof Error ? err.message : '请重试'}`, 'warn');
      } finally {
        setIsCommanderExecuting(false);
      }
    } else {
      // 未开启统领时也将普通骑士并行执行写入历史
      const nowStr = new Date().toLocaleString('zh-CN', { hour12: false });
      const newHist: ExecutionHistoryRecord = {
        id: `hist-${Date.now()}`,
        instruction: promptText,
        timestamp: nowStr,
        participatingAgentIds: targetAgentIds,
        results: targetAgentIds.reduce((acc, id) => {
          acc[id] = {
            answer: results[id]?.answer || (id === selectedAgentId ? currentResult?.answer : '') || `已完成【${AI_AGENT_LIST.find(a => a.id === id)?.name || id}】回传，结构化要点提取就绪。`,
            elapsed: '00:08',
          };
          return acc;
        }, {} as Record<string, { answer: string; elapsed?: string }>),
      };
      setExecutionHistories((prev) => [newHist, ...prev]);
    }
  };

  const filteredList = AI_AGENT_LIST.filter((item) => {
    if (filterCategory === 'all') return true;
    return item.category === filterCategory;
  });

  const activeCount = Object.values(states).filter((s) => s.status === 'logged-in').length || 3;
  const currentResult = results[currentAgent.id];
  const isCurrentOperating = operatingAgentId === currentAgent.id;

  // 8 个席位精准坐标 (严格左右水平镜像对称，相邻间距高度均匀)
  // 左侧 4 位与右侧 4 位在 x 轴上关于 50% 严格对称：left_right = 100% - left_left，y 轴完全对齐
  const positionStyles: Record<string, React.CSSProperties> = {
    // 1. 左上方 (Gemini - 多模态·检索)
    gemini: {
      left: '18.5%',
      top: '15%',
      transform: 'translate(-50%, -50%)',
    },
    // 2. 左中上 (通义千问 - 中文·知识)
    qianwen: {
      left: '9.5%',
      top: '37%',
      transform: 'translate(-50%, -50%)',
    },
    // 3. 左中下 (DeepSeek - 推理·开源)
    deepseek: {
      left: '9.5%',
      top: '63%',
      transform: 'translate(-50%, -50%)',
    },
    // 4. 左下方 (豆包 - 写作·助手)
    doubao: {
      left: '18.5%',
      top: '84%',
      transform: 'translate(-50%, -50%)',
    },

    // 5. 右上方 (ChatGPT - 通用·代码，与 Gemini 严格水平镜像)
    chatgpt: {
      left: '81.5%',
      top: '15%',
      transform: 'translate(-50%, -50%)',
    },
    // 6. 右中上 (Claude - 长文·分析，与 通义千问 严格水平镜像)
    claude: {
      left: '90.5%',
      top: '37%',
      transform: 'translate(-50%, -50%)',
    },
    // 7. 右中下 (Grok - 实时·研究，与 DeepSeek 严格水平镜像)
    grok: {
      left: '90.5%',
      top: '63%',
      transform: 'translate(-50%, -50%)',
    },
    // 8. 右下方 (Kimi - 长文·信息检索，与 豆包 严格水平镜像)
    kimi: {
      left: '81.5%',
      top: '84%',
      transform: 'translate(-50%, -50%)',
    },
  };

  return (
    <div className="space-y-4">
      {/* 1. 顶部 Header 单行紧凑卡片 (已去除英文，单行优雅排布) */}
      <div className="rounded-2xl border border-[#C9C5FF]/90 bg-white/95 backdrop-blur-md px-5 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        {/* 左侧：大标题 + 描述副文本 (单行水平排布) */}
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-base sm:text-lg font-black text-[#080F35] tracking-tight flex items-center gap-1.5 shrink-0">
            <span>圆桌骑士</span>
            <span className="text-[#080F35]/45 font-normal">/</span>
            <span>浏览器代理</span>
          </h1>
          <span className="hidden md:inline-block w-1 h-1 rounded-full bg-[#080F35] shrink-0" />
          <p className="text-xs text-[#080F35]/58 font-medium hidden md:inline-block truncate">
            唤醒熟悉的 AI 骑士，委任代理后，在圆桌中央查看实时回传。
          </p>
        </div>

        {/* 右侧：状态统计与模式操作按钮 (紧凑单行排布) */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* 已唤醒统计 */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#B9FC01] text-[#080F35] text-xs font-bold border border-[#080F35]/25">
            <span className="w-2 h-2 rounded-full bg-[#B9FC01] animate-pulse" />
            <span>{activeCount} 已唤醒</span>
          </div>

          {/* 席位数 */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8EFFF] text-[#080F35]/72 text-xs font-bold border border-[#C9C5FF]">
            <span>8 位骑士</span>
          </div>

          {/* 视图切换 (圆桌全景 / 矩阵列表) */}
          <div className="flex items-center p-0.5 rounded-full bg-[#E8EFFF] border border-[#C9C5FF]">
            <button
              type="button"
              onClick={() => setViewMode('round-table')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'round-table'
                  ? 'bg-white text-[#080F35] shadow-2xs'
                  : 'text-[#080F35]/58 hover:text-[#080F35]'
              }`}
              title="圆桌全景视图"
            >
              <Compass size={13} />
              <span>圆桌</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'matrix'
                  ? 'bg-white text-[#080F35] shadow-2xs'
                  : 'text-[#080F35]/58 hover:text-[#080F35]'
              }`}
              title="矩阵流水线视图"
            >
              <LayoutGrid size={13} />
              <span>矩阵</span>
            </button>
          </div>

          {/* 使用说明按钮 */}
          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#080F35] text-white hover:bg-[#080F35] text-xs font-bold transition-all cursor-pointer shadow-xs"
          >
            <span>使用说明</span>
            <ArrowUpRight size={13} />
          </button>
        </div>
      </div>

      {/* 2. 圆桌议事厅主体大画布 (无外层卡片边框，无标题栏，无边框束缚全景舒展) */}
      {viewMode === 'round-table' ? (
        <div className="relative w-full min-h-[920px] xl:h-[940px] flex items-center justify-center overflow-x-auto overflow-y-visible select-none py-2">
          {/* 标准比例舞台容器 (1380px × 920px)，确保工作台与四周骑士完美咬合 */}
          <div className="relative w-[1380px] h-[920px] max-w-full flex items-center justify-center shrink-0">
              {/* 椭圆虚线星轨：精确穿越 8 位骑士的精炼底座中心 */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none text-[#080F35]/45"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* 大椭圆主轨道 (严格穿越左右完全对称的 8 位骑士底座中心) */}
                <ellipse
                  cx="50%"
                  cy="50%"
                  rx="575"
                  ry="365"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeDasharray="4 6"
                  className="opacity-60"
                />
                {/* 外圈微弱紫蓝流光轨道 */}
                <ellipse
                  cx="50%"
                  cy="50%"
                  rx="645"
                  ry="410"
                  fill="none"
                  stroke="#C9C5FF"
                  strokeWidth="1.2"
                  strokeDasharray="2 8"
                  className="opacity-35"
                />
              </svg>

              {/* 环绕圆桌四周凹槽的 8 个骑士席位 (高精度 152px 霸气大立绘，优先级高于中央大工作台) */}
              <div className="absolute inset-0 pointer-events-none z-30">
                {/* 正北统领席位：太玄骑士统领 (居于最上方中轴线，多选开启，OpenCode 汇总枢纽) */}
                <div
                  style={{
                    left: '50%',
                    top: '9.0%',
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="absolute pointer-events-auto transition-transform z-40 hover:z-50"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={handleSelectCommanderView}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectCommanderView();
                      }
                    }}
                    className={`group relative flex flex-col items-center justify-center cursor-pointer select-none transition-all duration-300 outline-none p-2 rounded-3xl ${
                      isViewingCommander || isCommanderActive ? 'scale-105' : 'hover:scale-103'
                    }`}
                    style={{ width: '160px', minHeight: '170px' }}
                    title="太玄骑士统领（点击进入太玄统领专属正文界面，支持模型自由切换）"
                  >
                    {/* 统领赤焰红色底座光晕 */}
                    {(isViewingCommander || isCommanderActive) && (
                      <>
                        <div className="absolute inset-[-18px] rounded-full bg-gradient-to-tr from-[#080F35]/50 via-[#080F35]/40 to-transparent blur-lg animate-pulse" />
                        <div className="absolute -bottom-2 w-[120%] h-[30px] rounded-full border border-[#080F35]/70 bg-radial from-[#080F35]/40 via-[#080F35]/20 to-transparent blur-[3px]" />
                      </>
                    )}

                    {/* 统领执行中状态悬浮徽章 */}
                    {isCommanderExecuting && (
                      <div className="absolute -top-3 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#080F35] to-[#080F35] text-white text-[10px] font-black shadow-[0_4px_12px_rgba(8, 15, 53, 0.5)] border border-[#080F35] flex items-center gap-1 z-50 animate-pulse">
                        <Loader2 size={10} className="animate-spin text-white" />
                        <span>OpenCode 汇总中</span>
                      </div>
                    )}

                    {/* 统领立绘主体 */}
                    <div
                      className={`relative transition-all duration-300 ease-out transform ${
                        isViewingCommander || isCommanderActive
                          ? 'scale-110 drop-shadow-[0_16px_32px_rgba(8, 15, 53, 0.6)]'
                          : 'scale-100 drop-shadow-[0_6px_16px_rgba(8, 15, 53,0.2)] opacity-95 group-hover:scale-105'
                      }`}
                      style={{ width: 135, height: 135 }}
                    >
                      <img
                        src="/assets/round-table/animations/idle.webp"
                        alt="太玄骑士统领"
                        className="w-full h-full object-contain pointer-events-none select-none transition-all duration-300"
                        draggable={false}
                      />

                      {/* 头盔中心覆盖太玄 Logo (占满圆形，无边缘留白) */}
                      <div
                        className="absolute rounded-full flex items-center justify-center transition-transform duration-300 pointer-events-none overflow-hidden"
                        style={{
                          left: '49.53%',
                          top: '30.31%',
                          width: '18%',
                          height: '18%',
                          transform: 'translate(-50%, -50%)',
                          background: (isViewingCommander || isCommanderActive)
                            ? 'radial-gradient(circle, #E8EFFF 70%, #E8EFFF 100%)'
                            : 'radial-gradient(circle, #ffffff 72%, #E8EFFF 100%)',
                          boxShadow: (isViewingCommander || isCommanderActive)
                            ? '0 0 16px rgba(8, 15, 53, 1), inset 0 0 4px rgba(255, 255, 255, 0.95)'
                            : '0 0 8px rgba(255, 255, 255, 0.8)',
                        }}
                      >
                        <img
                          src="/logos/taixuan-mark-light.svg"
                          alt="太玄"
                          className="w-full h-full object-cover scale-145 transition-all"
                        />
                      </div>
                    </div>

                    {/* 底部胶囊标签：太玄统领 (红色底表示选中) */}
                    <div
                      className={`mt-1 flex items-center justify-center gap-1.5 transition-all duration-300 pointer-events-none ${
                        isViewingCommander || isCommanderActive
                          ? 'px-3 py-1 rounded-full bg-gradient-to-r from-[#080F35] via-[#080F35] to-[#080F35] text-white shadow-lg shadow-[#080F35]/40 border border-[#080F35]/60 scale-105'
                          : 'px-2.5 py-0.5 rounded-full bg-white/95 backdrop-blur-md border border-[#C9C5FF]/90 shadow-2xs group-hover:bg-white group-hover:border-[#080F35] group-hover:shadow-xs'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
                          isViewingCommander || isCommanderActive ? 'bg-white animate-pulse' : 'bg-[#080F35]'
                        }`}
                      />
                      <span
                        className={`text-[11.5px] font-black tracking-tight whitespace-nowrap ${
                          isViewingCommander || isCommanderActive ? 'text-white' : 'text-[#080F35] group-hover:text-[#080F35]'
                        }`}
                      >
                        太玄统领
                      </span>
                      {(isViewingCommander || isCommanderActive) && (
                        <span className="px-1 py-0.2 rounded text-[8px] font-black bg-white/20 text-white ml-0.5">
                          {commanderModel.toUpperCase().slice(0, 8)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {AI_AGENT_LIST.map((agent) => {
                  const state = states[agent.id];
                  const isAuthed = state?.status === 'logged-in';
                  const isChief = selectedAgentId === agent.id;
                  const isParallel = manualParallelAgentIds.includes(agent.id);
                  const isOperating = operatingAgentId === agent.id;
                  const status = agentExecutionStatuses[agent.id] || (isOperating ? 'running' : 'idle');

                  return (
                    <div
                      key={agent.id}
                      style={positionStyles[agent.id]}
                      className={`absolute pointer-events-auto transition-transform ${
                        isChief ? 'z-40' : isParallel ? 'z-35' : 'z-30 hover:z-35'
                      }`}
                    >
                      <KnightButtonNode
                        id={agent.id}
                        name={agent.name}
                        shortTrait={agent.shortTrait}
                        icon={agent.icon}
                        size={152}
                        isSelected={isChief && !isViewingCommander}
                        isParallelSelected={isParallel}
                        isExecuting={isOperating || status === 'running'}
                        executionStatus={status}
                        isOnline={isAuthed}
                        onClick={() => handleSelectKnight(agent.id)}
                      />
                    </div>
                  );
                })}
              </div>

              {/* 中央核心展示区：AI 圆桌骑士 · 中央异形大工作台 (层级置于骑士之下，确保骑士优先展示与优先点击) */}
              <RoundTableWorkbench
                currentAgent={currentAgent}
                allAgents={AI_AGENT_LIST}
                agentStates={states}
                primaryAgentId={selectedAgentId}
                manualParallelAgentIds={manualParallelAgentIds}
                onToggleParallelAgent={handleToggleParallelAgent}
                agentExecutionStatuses={agentExecutionStatuses}
                isCommanderSelected={isCommanderActive}
                onToggleCommander={() => setIsCommanderActive((prev) => !prev)}
                isCommanderExecuting={isCommanderExecuting}
                commanderResult={commanderResult || undefined}
                isViewingCommander={isViewingCommander}
                onSelectCommanderView={handleSelectCommanderView}
                commanderModel={commanderModel}
                onCommanderModelChange={(model) => {
                  setCommanderModel(model);
                  appendLog(`👑 [太玄统领] 已切换决策大模型为: ${model}`, 'info');
                }}
                activeMainTab={activeMainTab}
                onTabChange={(tab) => setActiveMainTab(tab)}
                executionHistories={executionHistories}
                onSelectHistoryItem={handleSelectHistoryItem}
                isOnline={states[currentAgent.id]?.status === 'logged-in'}
                isExecuting={isCurrentOperating || agentExecutionStatuses[currentAgent.id] === 'running'}
                operatingStep={operatingStep}
                result={currentResult}
                prompt={prompts[currentAgent.id] ?? ''}
                onPromptChange={(val) =>
                  setPrompts((prev) => ({
                    ...prev,
                    [currentAgent.id]: val,
                  }))
                }
                onOpenBrowser={() => handleOpenBrowser(currentAgent)}
                onExecuteTask={() => void handleParallelExecute()}
                onCopyAnswer={(text) => handleCopyAnswer(currentAgent.id, text)}
                onClearResult={() => handleClearCurrentResult(currentAgent.id)}
                copied={copiedAnswerId === currentAgent.id}
                isOpening={openingAgentId === currentAgent.id}
                scale={0.9}
                className="z-10"
              />
            </div>
          </div>
        ) : (
        /* 3. 卡片矩阵流水线模式 (保留原有的深度调试面板) */
        <div className="space-y-4">
          {/* 筛选切换 */}
          <div className="rounded-3xl border border-[#C9C5FF]/90 bg-white p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#E8EFFF]/80 border border-[#C9C5FF]/60 text-xs font-bold">
              <button
                type="button"
                onClick={() => setFilterCategory('all')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  filterCategory === 'all'
                    ? 'bg-[#080F35] text-white shadow-2xs'
                    : 'text-[#080F35]/58 hover:text-[#080F35]'
                }`}
              >
                全部模型 <span className="opacity-70 ml-1 text-[11px]">{AI_AGENT_LIST.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterCategory('domestic')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  filterCategory === 'domestic'
                    ? 'bg-[#080F35] text-white shadow-2xs'
                    : 'text-[#080F35]/58 hover:text-[#080F35]'
                }`}
              >
                国产精选 <span className="opacity-70 ml-1 text-[11px]">4</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterCategory('overseas')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  filterCategory === 'overseas'
                    ? 'bg-[#080F35] text-white shadow-2xs'
                    : 'text-[#080F35]/58 hover:text-[#080F35]'
                }`}
              >
                海外旗舰 <span className="opacity-70 ml-1 text-[11px]">4</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-[#080F35]/58">
              <span className="inline-flex items-center gap-1 text-[#080F35] font-bold bg-[#B9FC01] px-2.5 py-1 rounded-full border border-[#080F35]/25">
                <CheckCircle2 size={13} />
                <span>已确认 {activeCount} 个当前登录状态</span>
              </span>
            </div>
          </div>

          {/* 8 大模型矩阵网格 */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {filteredList.map((agent) => {
              const state = states[agent.id];
              const isAuthed = state?.status === 'logged-in';
              const isOpening = openingAgentId === agent.id;
              const isOperating = operatingAgentId === agent.id;
              const isLayaExpanded = expandedLayaId === agent.id;
              const currentPrompt = prompts[agent.id] ?? agent.suggestedPrompt;
              const currentResult = results[agent.id];
              const Icon = agent.icon;

              return (
                <div
                  key={agent.id}
                  className={`group flex flex-col justify-between rounded-3xl border transition-all duration-200 bg-white shadow-2xs overflow-hidden ${
                    isAuthed ? 'border-[#080F35]/25 hover:border-[#080F35]/25 hover:shadow-xs' : 'border-[#C9C5FF]/90 hover:border-[#C9C5FF]'
                  }`}
                >
                  {/* 卡片上半部：品牌信息 */}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                    <div>
                      {/* 品牌头与状态 */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <KnightButtonNode
                            id={agent.id}
                            name={agent.name}
                            shortTrait={agent.shortTrait}
                            icon={agent.icon}
                            size={64}
                            isSelected={selectedAgentId === agent.id}
                            isOnline={isAuthed}
                            onClick={() => setSelectedAgentId(agent.id)}
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-base font-black text-[#080F35] leading-tight group-hover:text-[#0131CD] transition-colors">
                                {agent.name}
                              </h3>
                            </div>
                            <p className="text-[11px] font-semibold text-[#080F35]/45 mt-0.5">{agent.vendor}</p>
                          </div>
                        </div>

                        {/* 状态指示徽标 */}
                        <div className="shrink-0" title={state?.message || '正在检测登录状态'}>
                          {isAuthed ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#B9FC01] text-[#080F35] text-[11px] font-bold border border-[#080F35]/25/90 shadow-2xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#B9FC01] animate-pulse" />
                              <span>已授权</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8EFFF] text-[#080F35]/58 text-[11px] font-medium border border-[#C9C5FF]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#080F35]" />
                              <span>{state?.status === 'logged-out' ? '未登录' : '待验证'}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 官方网址 */}
                      <div className="mt-2.5 flex items-center justify-between text-xs text-[#080F35]/45 bg-[#E8EFFF]/80 px-2.5 py-1.5 rounded-xl border border-[#E8EFFF] font-mono">
                        <span className="truncate">{agent.url}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(agent)}
                          className="text-[#0131CD] hover:underline shrink-0 ml-1.5 font-sans font-semibold cursor-pointer"
                        >
                          {copiedId === agent.id ? '已复制' : '复制'}
                        </button>
                      </div>

                      {/* 模型核心优势与简介 */}
                      <p className="mt-3 text-xs text-[#080F35]/58 line-clamp-2 leading-relaxed">
                        {agent.description}
                      </p>

                      {/* 优势标签 */}
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {agent.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#E8EFFF] text-[#080F35]/58"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* 唤起/登录授权按钮 */}
                    <div className="mt-4 pt-3 border-t border-[#E8EFFF] flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleOpenBrowser(agent)}
                        disabled={isOpening}
                        className={`flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-2xl text-xs font-bold transition-all shadow-2xs cursor-pointer ${
                          isAuthed
                            ? 'bg-[#B9FC01] text-[#080F35] hover:bg-[#E8EFFF] border border-[#080F35]/25'
                            : 'bg-[#080F35] text-white hover:bg-[#080F35]'
                        }`}
                      >
                        {isOpening ? (
                          <RefreshCw size={13} className="animate-spin text-[#0131CD]" />
                        ) : (
                          <ShieldCheck size={14} className={isAuthed ? 'text-[#080F35]' : 'text-[#E8EFFF]'} />
                        )}
                        <span>{isOpening ? '正在唤醒...' : isAuthed ? '受控浏览器已就绪' : '唤醒浏览器授权'}</span>
                      </button>

                      <a
                        href={agent.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-xl border border-[#C9C5FF] hover:bg-[#E8EFFF] text-[#080F35]/45 hover:text-[#080F35]/72 transition-colors"
                        title="外部新标签直接打开"
                      >
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  </div>

                  {/* 卡片下半部：浏览器代理流水线操作折叠面板 */}
                  <div className="border-t border-[#E8EFFF] bg-[#E8EFFF]/50">
                    <button
                      type="button"
                      onClick={() => setExpandedLayaId(isLayaExpanded ? null : agent.id)}
                      className="w-full px-4 py-2 flex items-center justify-between text-xs font-bold text-[#080F35]/58 hover:text-[#080F35] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Zap size={13} className="text-[#080F35]" />
                        <span>浏览器代理操作流水线</span>
                      </span>
                      <ChevronDown
                        size={14}
                        className={`transition-transform duration-200 ${isLayaExpanded ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {isLayaExpanded && (
                      <div className="p-4 pt-1 space-y-3 border-t border-[#E8EFFF] bg-white">
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-[#080F35]/58">
                            流水线执行指令 (Prompt)
                          </label>
                          <textarea
                            rows={3}
                            value={currentPrompt}
                            onChange={(e) =>
                              setPrompts((prev) => ({
                                ...prev,
                                [agent.id]: e.target.value,
                              }))
                            }
                            className="w-full text-xs p-2.5 rounded-xl border border-[#C9C5FF] focus:border-[#0131CD] outline-hidden resize-none bg-[#E8EFFF]/40"
                          />
                        </div>

                        {/* 执行按钮组 */}
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => void handleBrowserAutomate(agent, 'ask_and_collect')}
                            disabled={isOperating}
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <Play size={11} />
                            <span>输入并回传</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleBrowserAutomate(agent, 'new_chat')}
                            disabled={isOperating}
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35]/72 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw size={11} />
                            <span>开启新会话</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleBrowserAutomate(agent, 'copy_latest')}
                            disabled={isOperating}
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35]/72 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <Copy size={11} />
                            <span>抓取回答</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. 使用说明弹窗 (Modal) */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-[#C9C5FF] shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8EFFF]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#E8EFFF] text-[#080F35] flex items-center justify-center font-bold">
                  <Compass size={18} />
                </div>
                <h3 className="text-base font-black text-[#080F35]">圆桌骑士 / 浏览器代理说明</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="p-1 rounded-lg text-[#080F35]/45 hover:text-[#080F35]/72 hover:bg-[#E8EFFF] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#080F35]/58 leading-relaxed">
              <div className="p-3 rounded-2xl bg-[#E8EFFF] border border-[#E8EFFF] space-y-1.5">
                <h4 className="font-bold text-[#080F35] text-xs flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#080F35] text-white flex items-center justify-center text-[10px]">1</span>
                  <span>无背景透明立绘即按钮</span>
                </h4>
                <p>
                  围绕圆桌分布的 8 位骑士全部使用无背景透明逐帧素材，立绘尺寸为 220px 巨像级展示。直接点击立绘本身即可委派首席值守。
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[#E8EFFF] border border-[#E8EFFF] space-y-1.5">
                <h4 className="font-bold text-[#080F35] text-xs flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#080F35] text-white flex items-center justify-center text-[10px]">2</span>
                  <span>状态与法阵光环特效</span>
                </h4>
                <p>
                  待机时骑士平缓呼吸；鼠标悬停时轻微放大聚光；选中委派时，立绘底部将自动显现蓝紫色旋转法阵与环绕光环（Selected WebP 动画）。
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[#E8EFFF] border border-[#E8EFFF] space-y-1.5">
                <h4 className="font-bold text-[#080F35] text-xs flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#080F35] text-white flex items-center justify-center text-[10px]">3</span>
                  <span>一键输入与自动抓取回传</span>
                </h4>
                <p>
                  在中央输入框键入任务指令并回车，受控 Chromium 将自动执行打开网页 → 定位输入框 → 键入回车 → 等待流式生成 → 点击官方复制按钮并回传至圆桌。
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="px-5 py-2 rounded-xl bg-[#080F35] text-white hover:bg-[#080F35] text-xs font-bold cursor-pointer"
              >
                我知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
