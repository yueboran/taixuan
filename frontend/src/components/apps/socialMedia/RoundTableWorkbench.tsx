/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * AI 圆桌骑士 · 中央异形工作台高保真组件 (RoundTableWorkbench)
 * 1:1 像素级复刻「万象归枢 · AI 代理矩阵」参考设计图：
 * 1. 顶栏标题：「万象归枢 · AI 代理矩阵 / 多智能体协同 · 浏览器代理 · 任务自动化」；
 * 2. 当前代理信息栏：圆底 Logo、状态标签、4 个特性小胶囊（✦ 通用型、⚙ 支持长文本、◎ 中文优秀、⊡ 200万上下文）与双按钮；
 * 3. 五栏 Tab 导航：圆桌回传 (高亮)、浏览器代理、多智能体、上下文、工具箱；
 * 4. 左侧 Markdown 回传流式面板：# 圆桌已就绪、## 一、任务理解、## 二、执行进展与呼吸光标；
 * 5. 右侧步骤流水线：6 步执行进度、耗时记录与 67% 紫蓝渐变进度条；
 * 6. 快捷操作条：总结当前页面、提取关键信息、生成思维导图、翻译并对比、多代理讨论、更多；
 * 7. 底部任务输入栏：曲别针、真实输入框、Shift+Enter 提示与「发送任务 ✈」深蓝胶囊按钮。
 */

import React, { useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  Send,
  Loader2,
  Trash2,
  ExternalLink,
  ChevronDown,
  Paperclip,
  CheckCircle2,
  FileText,
  Search,
  Workflow,
  Languages,
  Users,
  Grid,
  Zap,
  History,
  Clock,
  ArrowRight,
  Bot,
  Sliders,
  Layers,
} from 'lucide-react';

export interface ExecutionHistoryRecord {
  id: string;
  instruction: string;
  timestamp: string;
  participatingAgentIds: string[];
  results: Record<string, {
    answer: string;
    elapsed?: string;
  }>;
  commanderResult?: {
    model: string;
    answer: string;
    elapsed?: string;
  };
}

export interface RoundTableWorkbenchProps {
  currentAgent: {
    id: string;
    name: string;
    shortTrait: string;
    category?: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  };
  // 所有 8 位 AI 代理列表
  allAgents?: Array<{
    id: string;
    name: string;
    shortTrait: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }>;
  // 自动选中的主代理 ID
  primaryAgentId?: string;
  // 手动多选的协同并行代理 ID 列表
  manualParallelAgentIds?: string[];
  // 点击 Logo 触发多选 (仅切换并行勾选，不改变下方页面)
  onToggleParallelAgent?: (agentId: string) => void;
  // 各个骑士的执行状态映射 ('idle' | 'running' | 'completed')
  agentExecutionStatuses?: Record<string, 'idle' | 'running' | 'completed'>;
  // 各个骑士的真实授权登录状态映射 (用于严格限制只能多选已授权登录的，未授权置灰)
  agentStates?: Record<string, { status: string; message?: string }>;

  // 太玄骑士统领状态与回调 (OpenCode 多模型结果聚合汇总)
  isCommanderSelected?: boolean;
  onToggleCommander?: () => void;
  isCommanderExecuting?: boolean;
  commanderResult?: {
    answer: string;
    timestamp?: string;
    elapsed?: string;
  };
  // 是否正在全屏独立展示太玄统领专属主界面 (替换整个正文页)
  isViewingCommander?: boolean;
  onSelectCommanderView?: () => void;
  // 太玄统领当前模型切换
  commanderModel?: string;
  onCommanderModelChange?: (model: string) => void;

  // 主面板 Tab 视图控制 ('workbench' 工作台 / 'history' 执行历史)
  activeMainTab?: 'workbench' | 'history';
  onTabChange?: (tab: 'workbench' | 'history') => void;

  // 多模型执行历史记录数据与点击跳转联动回调
  executionHistories?: ExecutionHistoryRecord[];
  onSelectHistoryItem?: (historyId: string, agentId: string) => void;

  isOnline?: boolean;
  isExecuting?: boolean;
  operatingStep?: string;
  result?: {
    answer: string;
    timestamp?: string;
    elapsed?: string;
  };
  prompt: string;
  onPromptChange: (val: string) => void;
  onOpenBrowser: () => void;
  onExecuteTask: () => void;
  onCopyAnswer: (text: string) => void;
  onClearResult?: () => void;
  copied?: boolean;
  isOpening?: boolean;
  scale?: number; // 默认 0.92，完美舒展于大画布中
  className?: string;
}

export const RoundTableWorkbench: React.FC<RoundTableWorkbenchProps> = ({
  currentAgent,
  allAgents,
  primaryAgentId,
  manualParallelAgentIds = [],
  onToggleParallelAgent,
  agentExecutionStatuses = {},
  agentStates = {},
  isCommanderSelected = false,
  onToggleCommander,
  isCommanderExecuting = false,
  commanderResult,
  isViewingCommander = false,
  onSelectCommanderView,
  commanderModel = 'opencode-core',
  onCommanderModelChange,
  activeMainTab = 'workbench',
  onTabChange,
  executionHistories = [],
  onSelectHistoryItem,
  isOnline = true,
  isExecuting = false,
  operatingStep = '',
  result,
  prompt,
  onPromptChange,
  onOpenBrowser,
  onExecuteTask,
  onCopyAnswer,
  onClearResult,
  copied = false,
  isOpening = false,
  scale = 0.92,
  className = '',
}) => {
  // 当前展示模式：'content' (回传正文) | 'process' (浏览器代理执行过程) | 'commander' (太玄统领·OpenCode汇总)
  const [viewTab, setViewTab] = useState<'content' | 'process' | 'commander'>('content');

  // 快捷 Prompt 预设 (1:1 对齐参考图)
  const quickPrompts = [
    { label: '总结当前页面', icon: FileText, text: '请全面梳理并总结当前页面的核心论点、核心数据与关键结论：' },
    { label: '提取关键信息', icon: Search, text: '请从当前页面中精确提取所有结构化关键字段与重要事实：' },
    { label: '生成思维导图', icon: Workflow, text: '请将该主题的内容脉络整理为层级清晰的 Markdown 思维导图大纲：' },
    { label: '翻译并对比', icon: Languages, text: '请将上述内容翻译为流畅的中英双语，并进行核心差异对照：' },
    { label: '多代理讨论', icon: Users, text: '请组织圆桌内多模型智能体针对该议题展开多视角深度推演：' },
  ];

  // 键盘快捷发送支持 (Enter 发送, Shift+Enter 换行)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (prompt.trim() && !isExecuting) {
        onExecuteTask();
      }
    }
  };

  const AgentIcon = currentAgent.icon;

  // 13 个静态底图层路径配置
  const layerPath = (filename: string) => `/assets/round-table/workbench/full_canvas_layers/${filename}.png`;

  const width = Math.round(1140 * scale);
  const height = Math.round(900 * scale);

  return (
    <div
      className={`relative select-none ${className}`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
      }}
    >
      {/* 1140 × 900 等比缩放容器 */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '1140px',
          height: '900px',
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          isolation: 'isolate',
        }}
      >
        {/* =========================================================================
            1. 异形工作台外壳底板与四极宝石 (已移除多余的紫色背景底图 01_shell)
            ========================================================================= */}
        {/* <img src={layerPath('01_shell')} className="absolute inset-0 w-full h-full pointer-events-none select-none z-1" alt="" /> */}
        <img src={layerPath('02_rim')} className="absolute inset-0 w-full h-full pointer-events-none select-none z-2" alt="" />
        <img src={layerPath('03_gem_top')} className="absolute inset-0 w-full h-full pointer-events-none select-none z-3" alt="" />
        <img src={layerPath('04_gem_bottom')} className="absolute inset-0 w-full h-full pointer-events-none select-none z-3" alt="" />
        <img src={layerPath('05_gem_left')} className="absolute inset-0 w-full h-full pointer-events-none select-none z-3" alt="" />
        <img src={layerPath('06_gem_right')} className="absolute inset-0 w-full h-full pointer-events-none select-none z-3" alt="" />
        <img src={layerPath('07_brand_icon')} className="absolute inset-0 w-full h-full pointer-events-none select-none z-4" alt="" />

        {/* =========================================================================
            2. 纯 DOM 现代 UI 渲染体系 (绝无双层重影，所有卡片/按钮/文本唯一渲染)
            ========================================================================= */}
        <div className="absolute inset-0 pointer-events-auto z-10 font-sans text-[#080F35]">
          
          {/* -----------------------------------------------------------------------
              2.0 顶层 8 AI Logo 并行协同栏 (全靠左排布) + 最右侧 Tab 控制与太玄统领
              ----------------------------------------------------------------------- */}
          <div className="absolute left-[220px] top-[142px] w-[700px] h-[48px] rounded-2xl bg-white/95 backdrop-blur-md border border-[#C9C5FF]/90 shadow-[0_4px_16px_rgba(8, 15, 53,0.06)] px-3.5 flex items-center justify-between z-20">
            {/* 左侧：1/8 计数标签 + 8 个 AI Logo 紧凑靠左排布 */}
            <div className="flex items-center gap-2 select-none min-w-0">
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-black bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF] shadow-2xs shrink-0">
                {1 + (manualParallelAgentIds?.length || 0)}/8
              </span>

              <div className="w-[1px] h-4 bg-[#E8EFFF] shrink-0 mx-0.5" />

              {/* 8 个 AI 纯 Logo 按钮 (全部紧贴靠左排布，未授权置灰禁用) */}
              <div className="flex items-center gap-2">
                {(allAgents || []).map((agent) => {
                  const isPrimary = !isViewingCommander && agent.id === (primaryAgentId || currentAgent.id);
                  const isAuthed = agentStates?.[agent.id]?.status === 'logged-in';
                  const isManual = isAuthed && manualParallelAgentIds?.includes(agent.id);
                  const status = agentExecutionStatuses?.[agent.id] || (isPrimary && isExecuting ? 'running' : 'idle');
                  const AgentLogo = agent.icon;

                  return (
                    <button
                      key={agent.id}
                      type="button"
                      data-agent-btn={agent.id}
                      disabled={!isAuthed}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isAuthed) return;
                        onToggleParallelAgent?.(agent.id);
                      }}
                      className={`relative w-[32px] h-[32px] rounded-full overflow-hidden flex items-center justify-center transition-all select-none shrink-0 ${
                        !isAuthed
                          ? 'opacity-30 grayscale cursor-not-allowed border border-[#C9C5FF]/60 bg-[#E8EFFF]/90 shadow-none'
                          : isPrimary
                          ? 'cursor-pointer shadow-md ring-[2.5px] ring-[#0131CD] ring-offset-2 scale-108 z-10'
                          : isManual
                          ? 'cursor-pointer shadow-sm ring-[2.5px] ring-[#0131CD] ring-offset-1 scale-104 z-10'
                          : 'cursor-pointer border border-[#C9C5FF]/90 hover:border-[#C9C5FF] shadow-2xs hover:scale-105'
                      }`}
                      title={
                        !isAuthed
                          ? `${agent.name}（未授权登录，请先在圆桌立绘点击唤醒授权）`
                          : isPrimary
                          ? `${agent.name}（当前自动选中的主代理）`
                          : isManual
                          ? `${agent.name}（已勾选为协同并行代理，点击取消）`
                          : `${agent.name}（已授权登录，点击多选加入并行执行）`
                      }
                    >
                      {/* 执行状态小指示角标 (仅已授权代理显示) */}
                      {isAuthed && status === 'running' && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#0131CD] ring-2 ring-white animate-ping z-20" />
                      )}
                      {isAuthed && status === 'completed' && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#B9FC01] ring-2 ring-white flex items-center justify-center z-20">
                          <Check size={7} strokeWidth={3} className="text-white" />
                        </span>
                      )}

                      {/* 纯 AI Logo 图标 (未授权黑白置灰，已授权全彩充满) */}
                      <div className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center pointer-events-none ${!isAuthed ? 'grayscale contrast-75' : ''}`}>
                        <AgentLogo size={32} className="!w-full !h-full !rounded-full" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 最右侧：太玄统领 Logo + 竖线 + [正文 / 执行历史] Tab 控制器 */}
            <div className="flex items-center gap-2.5 shrink-0 pl-2">
              {/* 太玄 Logo 统领按钮 (点击仅切换协同汇总多选态，不切换页面；点击太玄骑士立绘才切换页面) */}
              <button
                type="button"
                data-agent-btn="taixuan"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCommander?.();
                }}
                className={`relative w-[34px] h-[34px] rounded-full overflow-hidden flex items-center justify-center transition-all cursor-pointer select-none shrink-0 ${
                  isCommanderSelected
                    ? 'bg-gradient-to-tr from-[#080F35] via-[#080F35] to-[#080F35] shadow-md ring-[2.5px] ring-[#080F35] ring-offset-2 scale-108 z-10'
                    : 'bg-white hover:bg-[#E8EFFF] border border-[#C9C5FF]/90 hover:border-[#080F35] shadow-2xs hover:scale-105'
                }`}
                title={isCommanderSelected ? "太玄统领（已开启协同汇总，点击取消）" : "太玄统领（未开启协同汇总，点击开启）"}
              >
                {/* 统领执行状态小角标 */}
                {isCommanderExecuting && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#080F35] ring-2 ring-white animate-ping z-20" />
                )}

                {/* 太玄 Logo 图标 (占满圆形全部大小，无边缘留白) */}
                <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center pointer-events-none p-0">
                  <img
                    src="/logos/taixuan-mark-light.svg"
                    alt="太玄统领"
                    className={`w-full h-full object-cover scale-145 transition-all ${
                      isCommanderSelected ? 'brightness-200 drop-shadow-xs' : 'brightness-95'
                    }`}
                  />
                </div>
              </button>

              {/* 竖线隔开 */}
              <div className="w-[1px] h-5 bg-[#E8EFFF]/90" />

              {/* 最右侧 Tab 控制器：工作台正文 vs 执行历史 */}
              <div className="inline-flex items-center p-0.5 rounded-xl bg-[#E8EFFF]/90 border border-[#C9C5FF]/80 shadow-2xs">
                <button
                  type="button"
                  onClick={() => onTabChange?.('workbench')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    activeMainTab === 'workbench'
                      ? 'bg-white text-[#0131CD] shadow-xs'
                      : 'text-[#080F35]/58 hover:text-[#080F35]/72'
                  }`}
                  title="查看当前正文页面"
                >
                  <FileText size={11} className={activeMainTab === 'workbench' ? 'text-[#0131CD]' : 'text-[#080F35]/45'} />
                  <span>正文</span>
                </button>
                <button
                  type="button"
                  onClick={() => onTabChange?.('history')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    activeMainTab === 'history'
                      ? 'bg-white text-[#0131CD] shadow-xs'
                      : 'text-[#080F35]/58 hover:text-[#080F35]/72'
                  }`}
                  title="查看执行历史记录"
                >
                  <History size={11} className={activeMainTab === 'history' ? 'text-[#0131CD]' : 'text-[#080F35]/45'} />
                  <span>历史</span>
                  {executionHistories.length > 0 && (
                    <span className="px-1 py-0.2 rounded-full text-[9px] font-mono font-bold bg-[#E8EFFF] text-[#0131CD]">
                      {executionHistories.length}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* -----------------------------------------------------------------------
              2.1 全宽回传与代理大看板 (居中一体化大面板：正文 / 太玄统领 / 执行历史)
              ----------------------------------------------------------------------- */}
          <div className="absolute left-[220px] top-[198px] w-[700px] h-[570px] rounded-3xl bg-white/95 backdrop-blur-md border border-[#C9C5FF]/90 shadow-[0_6px_28px_rgba(8, 15, 53,0.08)] px-6 py-4 flex flex-col justify-between overflow-hidden">
            {/* Header 头部区域：根据视图状态智能切换 */}
            {activeMainTab === 'history' ? (
              /* 头部 A：执行历史记录 Header */
              <div className="flex items-center justify-between pb-2.5 border-b border-[#E8EFFF]/90 h-[44px]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center font-bold">
                    <History size={15} />
                  </div>
                  <div>
                    <h3 className="text-[13.5px] font-black text-[#080F35] flex items-center gap-2">
                      <span>多模型并行执行历史</span>
                      <span className="text-[11px] font-mono font-medium text-[#080F35]/45">
                        (共 {executionHistories.length} 条记录)
                      </span>
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onTabChange?.('workbench')}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35]/72 transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                >
                  <FileText size={11} />
                  <span>返回当前正文</span>
                </button>
              </div>
            ) : isViewingCommander ? (
              /* 头部 B：太玄统领专属 Header (可切换模型，无代理步骤，无授权和切换代理) */
              <div className="flex items-center justify-between pb-2.5 border-b border-[#080F35]/90 h-[44px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-[34px] h-[34px] rounded-full overflow-hidden flex items-center justify-center shadow-md bg-gradient-to-tr from-[#080F35] to-[#080F35] shrink-0 ring-2 ring-[#080F35]/40 p-0">
                    <img src="/logos/taixuan-mark-light.svg" alt="太玄统领" className="w-full h-full object-cover scale-145 brightness-200" />
                  </div>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[12px] font-bold text-[#080F35]">当前代理</span>
                    <span className="w-2 h-2 rounded-full bg-[#080F35] animate-pulse shrink-0" />
                    <span className="text-[15px] font-black text-[#080F35] tracking-tight">太玄统领</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-[#E8EFFF] text-[#080F35] border border-[#080F35] font-bold ml-1">
                      跨模型决策中枢
                    </span>
                  </div>
                </div>

                {/* 右侧：模型切换下拉框 + 复制按钮 */}
                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1.5 bg-[#E8EFFF]/90 border border-[#C9C5FF]/90 rounded-xl px-2.5 py-1 shadow-2xs">
                    <Sliders size={12} className="text-[#080F35] shrink-0" />
                    <span className="text-[11px] font-bold text-[#080F35]/58 shrink-0">模型:</span>
                    <select
                      value={commanderModel}
                      onChange={(e) => onCommanderModelChange?.(e.target.value)}
                      className="bg-transparent text-[11px] font-bold text-[#080F35] outline-none cursor-pointer pr-1"
                    >
                      <option value="opencode-core">OpenCode-Core 8×22B (矩阵多维裁决 · 推荐)</option>
                      <option value="deepseek-r1">DeepSeek-R1 满血版 (深度推理)</option>
                      <option value="qwen-2.5-coder">Qwen-2.5-Coder 32B (代码架构)</option>
                      <option value="claude-3.5-sonnet">Claude-3.5-Sonnet (长文脉络)</option>
                      <option value="gpt-4o">GPT-4o (全能通用调度)</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => onCopyAnswer(commanderResult?.answer || '太玄统领综合裁决报告已就绪。')}
                    className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-[#E8EFFF] hover:bg-[#E8EFFF] text-[#080F35] border border-[#080F35] transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                  >
                    <Copy size={11} />
                    <span>复制裁决</span>
                  </button>
                </div>
              </div>
            ) : (
              /* 头部 C：常规 AI 骑士 Header (仅保留正文与代理步骤Tab，移除太玄汇总Tab) */
              <div className="flex items-center justify-between pb-2.5 border-b border-[#E8EFFF]/90 h-[44px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-[34px] h-[34px] rounded-full overflow-hidden flex items-center justify-center shadow-md border border-[#C9C5FF]/90 shrink-0 ring-2 ring-[#0131CD]/30">
                    <AgentIcon size={34} className="!w-full !h-full !rounded-full" />
                  </div>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[12px] font-bold text-[#080F35]/45">当前代理</span>
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
                        isOnline ? 'bg-[#B9FC01] animate-pulse' : 'bg-[#080F35]'
                      }`}
                      title={isOnline ? '已授权登录' : '未授权登录'}
                    />
                    <span className="text-[15px] font-black text-[#080F35] tracking-tight">
                      {currentAgent.name}
                    </span>
                    <span className="text-[11.5px] text-[#080F35]/45 font-medium truncate max-w-[190px] hidden sm:inline">
                      {isOnline ? '(已授权登录 · 随时就绪)' : '(未授权登录 · 需先唤醒)'}
                    </span>
                  </div>
                </div>

                {/* 右侧：回传正文 / 浏览器代理步骤 胶囊 + 重新授权与切换代理 */}
                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-[#E8EFFF]/90 border border-[#C9C5FF]/80 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setViewTab('content')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                        viewTab === 'content'
                          ? 'bg-white text-[#0131CD] shadow-xs'
                          : 'text-[#080F35]/58 hover:text-[#080F35]/72'
                      }`}
                      title="查看执行回传的 Markdown 正文成果"
                    >
                      <FileText size={11.5} className={viewTab === 'content' ? 'text-[#0131CD]' : 'text-[#080F35]/45'} />
                      <span>回传正文</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewTab('process')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                        viewTab === 'process'
                          ? 'bg-white text-[#0131CD] shadow-xs'
                          : 'text-[#080F35]/58 hover:text-[#080F35]/72'
                      }`}
                      title="查看浏览器代理执行过程与链路步骤"
                    >
                      <Zap size={11.5} className={viewTab === 'process' ? 'text-[#0131CD]' : 'text-[#080F35]/45'} />
                      <span>代理步骤</span>
                    </button>
                  </div>

                  {/* 重新授权 / 唤醒授权 按钮 */}
                  <button
                    type="button"
                    onClick={onOpenBrowser}
                    disabled={isOpening}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer shadow-2xs ${
                      !isOnline
                        ? 'bg-[#0131CD] text-white border-[#0131CD] hover:bg-[#0131CD]'
                        : 'bg-white hover:bg-[#E8EFFF] text-[#080F35]/86 border-[#C9C5FF]'
                    }`}
                    title={isOnline ? '重新打开内置浏览器会话' : '打开内置浏览器完成登录授权'}
                  >
                    {isOpening ? '唤醒中...' : isOnline ? '重新授权' : '唤醒授权'}
                  </button>

                  {/* 切换代理 */}
                  <button
                    type="button"
                    onClick={onOpenBrowser}
                    className="px-2.5 py-1 rounded-xl bg-[#E8EFFF] hover:bg-[#C9C5FF] text-[#0131CD] text-[11px] font-bold border border-[#C9C5FF] transition-all cursor-pointer flex items-center gap-0.5 shadow-2xs"
                    title="唤醒或切换当前代理浏览器沙箱"
                  >
                    <span>切换代理</span>
                    <ChevronDown size={11} />
                  </button>

                  <button
                    type="button"
                    onClick={onOpenBrowser}
                    className="text-[#080F35]/45 hover:text-[#080F35]/58 cursor-pointer p-1 transition-colors"
                    title="在新窗口查看受控网页"
                  >
                    <ExternalLink size={13} />
                  </button>
                </div>
              </div>
            )}

            {/* 主内容区域：根据 activeMainTab 与 isViewingCommander 切换展示 */}
            <div className="flex-1 overflow-y-auto pr-1 mt-2.5 text-[12.5px] leading-relaxed text-[#080F35]/86 select-text">
              {activeMainTab === 'history' ? (
                /* =============================================================
                   页面 1：执行历史页面 (每条包括执行指令、时间、参与AI、各AI回传卡片)
                   ============================================================= */
                <div className="space-y-3.5 pr-1 py-1">
                  {executionHistories.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-24 text-[#080F35]/45 space-y-2">
                      <History size={36} className="text-[#080F35]/45" />
                      <p className="text-[13px] font-bold">暂无多模型执行历史记录</p>
                      <p className="text-[11px]">在下方发送指令并完成多 AI 并行后，历史记录将自动沉淀于此</p>
                    </div>
                  ) : (
                    executionHistories.map((hist, idx) => (
                      <div
                        key={hist.id || idx}
                        className="rounded-2xl border border-[#C9C5FF]/90 bg-[#E8EFFF]/70 hover:bg-[#E8EFFF] p-4 space-y-3 transition-all shadow-2xs"
                      >
                        {/* 顶部：指令 + 时间 */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2 min-w-0">
                            <span className="w-5 h-5 rounded-md bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                              #{idx + 1}
                            </span>
                            <p className="text-[13px] font-black text-[#080F35] leading-snug">
                              {hist.instruction}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 text-[11px] font-mono text-[#080F35]/45 shrink-0">
                            <Clock size={11} />
                            <span>{hist.timestamp}</span>
                          </div>
                        </div>

                        {/* 参与的 AI 列表 */}
                        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                          <span className="text-[#080F35]/45 font-bold shrink-0">参与 AI:</span>
                          {hist.participatingAgentIds.map((agentId) => {
                            const agent = (allAgents || []).find((a) => a.id === agentId);
                            const AgentLogo = agent?.icon;
                            const isCommander = agentId === 'taixuan';
                            return (
                              <span
                                key={agentId}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${
                                  isCommander
                                    ? 'bg-[#E8EFFF] text-[#080F35] border-[#080F35]'
                                    : 'bg-white text-[#080F35]/72 border-[#C9C5FF] shadow-2xs'
                                }`}
                              >
                                {isCommander ? (
                                  <img src="/logos/taixuan-mark-light.svg" alt="" className="w-3 h-3 object-contain" />
                                ) : AgentLogo ? (
                                  <AgentLogo size={12} className="rounded-full" />
                                ) : null}
                                <span>{isCommander ? '太玄统领' : agent?.name || agentId}</span>
                              </span>
                            );
                          })}
                        </div>

                        {/* 各 AI 执行返回内容卡片 (点击跳转到正文页面显示完整内容，骑士联动) */}
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-[#080F35]/45">
                            各 AI 回传内容卡片 (点击即刻联动跳转至正文显示完整成果):
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {hist.participatingAgentIds.map((agentId) => {
                              const agent = (allAgents || []).find((a) => a.id === agentId);
                              const isCommander = agentId === 'taixuan';
                              const resultData = isCommander ? hist.commanderResult : hist.results[agentId];
                              const rawText = resultData?.answer || '已完成回传，成果就绪。';
                              const preview = rawText.replace(/[#*`>-]/g, '').slice(0, 80) + '...';
                              const AgentLogo = agent?.icon;

                              return (
                                <div
                                  key={agentId}
                                  onClick={() => onSelectHistoryItem?.(hist.id, agentId)}
                                  className="group relative p-2.5 rounded-xl border border-[#C9C5FF]/90 bg-white hover:border-[#0131CD] hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between"
                                  title={`点击跳转至正文，联动唤醒 ${isCommander ? '太玄统领' : agent?.name}`}
                                >
                                  <div>
                                    <div className="flex items-center justify-between pb-1 mb-1 border-b border-[#E8EFFF]">
                                      <div className="flex items-center gap-1.5">
                                        {isCommander ? (
                                          <div className="w-4 h-4 rounded-full bg-[#080F35] p-0.5 flex items-center justify-center">
                                            <img src="/logos/taixuan-mark-light.svg" alt="" className="w-full h-full object-contain brightness-200" />
                                          </div>
                                        ) : AgentLogo ? (
                                          <AgentLogo size={16} className="rounded-full" />
                                        ) : null}
                                        <span className="text-[11.5px] font-black text-[#080F35]">
                                          {isCommander ? '太玄统领 · 综合裁决' : agent?.name}
                                        </span>
                                      </div>
                                      <span className="text-[9.5px] font-mono text-[#080F35] bg-[#B9FC01] px-1.5 py-0.2 rounded font-bold">
                                        {resultData?.elapsed || '00:08'}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[#080F35]/58 line-clamp-2 leading-relaxed">
                                      {preview}
                                    </p>
                                  </div>

                                  <div className="mt-2 pt-1.5 border-t border-[#E8EFFF]/80 flex items-center justify-between text-[10.5px] font-bold text-[#0131CD] group-hover:text-[#0131CD]">
                                    <span>跳转正文显示完整内容 (联动骑士)</span>
                                    <ArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : isViewingCommander ? (
                /* =============================================================
                   页面 2：太玄统领专属主界面 (直接替换整个正文页，无代理步骤，支持模型切换)
                   ============================================================= */
                <div className="space-y-3 pt-0.5">
                  <div className="pb-2 border-b border-[#080F35] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-[#E8EFFF] text-[#080F35] flex items-center justify-center font-bold">
                        <img src="/logos/taixuan-mark-light.svg" alt="" className="w-4 h-4 object-contain" />
                      </div>
                      <div>
                        <h4 className="text-[13px] font-black text-[#080F35]">太玄统领 · 全局跨模型裁决中枢</h4>
                        <p className="text-[11px] text-[#080F35]/45">
                          当前模型引擎: {commanderModel.toUpperCase()} | 汇聚多智能体并行动能，去冗输出最高权威共识
                        </p>
                      </div>
                    </div>
                  </div>

                  {isCommanderExecuting ? (
                    <div className="py-14 flex flex-col items-center justify-center text-center space-y-2">
                      <Loader2 className="w-7 h-7 text-[#080F35] animate-spin" />
                      <p className="text-[13px] font-bold text-[#080F35]">太玄统领正在运行 {commanderModel} 决策引擎综合裁决...</p>
                      <p className="text-[11px] text-[#080F35]/45">正在跨模型聚合实体、验证观点一致性并归纳权威行动建议</p>
                    </div>
                  ) : commanderResult?.answer ? (
                    <pre className="whitespace-pre-wrap font-sans text-[12.5px] text-[#080F35] leading-relaxed select-text bg-[#E8EFFF]/20 p-3.5 rounded-2xl border border-[#080F35]/80">
                      {commanderResult.answer}
                    </pre>
                  ) : (
                    <div className="p-4 rounded-2xl bg-[#E8EFFF]/40 border border-[#080F35]/80 space-y-2.5">
                      <h4 className="text-[13.5px] font-black text-[#080F35] flex items-center gap-1.5">
                        <span>👑 太玄统领已接管正文 · 跨模型总调度就绪</span>
                      </h4>
                      <p className="text-[12px] text-[#080F35]/72 leading-relaxed">
                        太玄统领无需受控浏览器与账号登录，直接作为 <strong>高维决策调度中枢</strong>。在下方发送任何任务，或进行多骑士并行后，均由太玄统领基于当前选择的 <strong>{commanderModel}</strong> 模型直接输出综合裁决。
                      </p>
                      <div className="p-3 rounded-xl bg-white/90 border border-[#080F35] text-[11.5px] text-[#080F35]/58 space-y-1.5">
                        <div className="font-bold text-[#080F35]">太玄统领核心特性：</div>
                        <p>• <strong>模型自由切换</strong>：右上角可随意切换 DeepSeek-R1、OpenCode、GPT-4o、Claude-3.5 等顶尖底座；</p>
                        <p>• <strong>多源互证汇总</strong>：自动消除各 AI 的单点偏误，生成可信度评级与结构化结论；</p>
                        <p>• <strong>一键切回骑士</strong>：点击周围任意圆桌骑士立绘，即可随时退出统领界面，回到骑士正文页。</p>
                      </div>

                      {/* 当前待命协同阵列状态 */}
                      <div className="p-3 rounded-xl bg-[#E8EFFF]/90 border border-[#C9C5FF]/90 space-y-2 mt-2">
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#080F35]/72">
                          <span className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#B9FC01] animate-pulse" />
                            <span>协同待命队列 ({1 + (manualParallelAgentIds?.length || 0)}/8)</span>
                          </span>
                          <span className="text-[#080F35]/45 font-mono text-[10px]">
                            点击顶部 Logo 可增删并行智能体
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(allAgents || []).map((ag) => {
                            const isSelected = !isViewingCommander && ag.id === (primaryAgentId || currentAgent.id);
                            const isManual = manualParallelAgentIds?.includes(ag.id);
                            const isAuthed = agentStates?.[ag.id]?.status === 'logged-in';
                            const inActiveQueue = isSelected || isManual;
                            return (
                              <div
                                key={ag.id}
                                className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold flex items-center gap-1 border transition-all ${
                                  inActiveQueue
                                    ? 'bg-[#E8EFFF] text-[#080F35] border-[#080F35] shadow-2xs'
                                    : isAuthed
                                    ? 'bg-white text-[#080F35]/72 border-[#C9C5FF]'
                                    : 'bg-[#E8EFFF] text-[#080F35]/45 border-[#C9C5FF]/60 opacity-60'
                                }`}
                              >
                                <span>{ag.name}</span>
                                {inActiveQueue ? (
                                  <span className="text-[9px] text-[#080F35] font-black">● 协同</span>
                                ) : isAuthed ? (
                                  <span className="text-[9px] text-[#080F35]">✓ 就绪</span>
                                ) : (
                                  <span className="text-[9px] text-[#080F35]/45">未授权</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : isExecuting ? (
                /* 正在执行流水线态 */
                <div className="h-full flex flex-col items-center justify-center text-center space-y-2 py-16">
                  <Loader2 className="w-8 h-8 text-[#0131CD] animate-spin" />
                  <p className="text-[13.5px] font-bold text-[#080F35]">
                    {operatingStep || '正在执行浏览器代理操作...'}
                  </p>
                  <p className="text-[11.5px] text-[#080F35]/45">
                    正在与受控 Chromium 网页会话同步交互中，请稍候
                  </p>
                </div>
              ) : viewTab === 'process' ? (
                /* =============================================================
                   页面 3：常规骑士 · 正文区域纵向完整展示浏览器的代理步骤
                   ============================================================= */
                <div className="py-2 px-1 space-y-3.5">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E8EFFF]">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center font-bold">
                        <Zap size={13} />
                      </div>
                      <div>
                        <h4 className="text-[13px] font-black text-[#080F35]">浏览器代理执行全链路记录</h4>
                        <p className="text-[11px] text-[#080F35]/45">受控 Chromium 网页沙箱流水线已执行完毕，各项指标回传正常</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25">
                      <CheckCircle2 size={11.5} className="text-[#080F35]" />
                      <span>已全部完成 (总耗时 00:23)</span>
                    </span>
                  </div>

                  {/* 纵向时间轴流式步骤 */}
                  <div className="relative pl-6 space-y-3 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-3 before:w-0.5 before:bg-[#E8EFFF]">
                    {/* Step 1 */}
                    <div className="relative">
                      <div className="absolute -left-6 top-1 w-4.5 h-4.5 rounded-full bg-[#B9FC01] text-[#080F35] flex items-center justify-center shadow-xs ring-4 ring-white">
                        <Check size={10} strokeWidth={3} />
                      </div>
                      <div className="bg-[#E8EFFF]/90 hover:bg-[#E8EFFF] p-2.5 rounded-xl border border-[#C9C5FF]/80 transition-all">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-bold text-[#080F35]">1. 启动受控浏览器代理环境</span>
                          <span className="text-[9.5px] font-mono font-bold text-[#080F35] bg-[#B9FC01] px-2 py-0.5 rounded">耗时 00:01</span>
                        </div>
                        <p className="text-[11px] text-[#080F35]/58 mt-0.5">
                          初始化 Chromium 无头沙箱内核，注入隔离会话环境并挂载自动化扩展指令集。
                        </p>
                      </div>
                    </div>

                    {/* Step 2 */}
                    <div className="relative">
                      <div className="absolute -left-6 top-1 w-4.5 h-4.5 rounded-full bg-[#B9FC01] text-[#080F35] flex items-center justify-center shadow-xs ring-4 ring-white">
                        <Check size={10} strokeWidth={3} />
                      </div>
                      <div className="bg-[#E8EFFF]/90 hover:bg-[#E8EFFF] p-2.5 rounded-xl border border-[#C9C5FF]/80 transition-all">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-bold text-[#080F35]">2. 访问并加载目标受控网页</span>
                          <span className="text-[9.5px] font-mono font-bold text-[#080F35] bg-[#B9FC01] px-2 py-0.5 rounded">耗时 00:03</span>
                        </div>
                        <p className="text-[11px] text-[#080F35]/58 mt-0.5">
                          自动导航至目标网页，等待网络空闲 (NetworkIdle) 并完成动态 JavaScript 异步渲染树构建。
                        </p>
                      </div>
                    </div>

                    {/* Step 3 */}
                    <div className="relative">
                      <div className="absolute -left-6 top-1 w-4.5 h-4.5 rounded-full bg-[#B9FC01] text-[#080F35] flex items-center justify-center shadow-xs ring-4 ring-white">
                        <Check size={10} strokeWidth={3} />
                      </div>
                      <div className="bg-[#E8EFFF]/90 hover:bg-[#E8EFFF] p-2.5 rounded-xl border border-[#C9C5FF]/80 transition-all">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-bold text-[#080F35]">3. 遍历 DOM 提取正文高价值元数据</span>
                          <span className="text-[9.5px] font-mono font-bold text-[#080F35] bg-[#B9FC01] px-2 py-0.5 rounded">耗时 00:06</span>
                        </div>
                        <p className="text-[11px] text-[#080F35]/58 mt-0.5">
                          过滤页面冗余脚本、广告及导航条，成功抽取核心正文 12,468 字符及结构化语义段落。
                        </p>
                      </div>
                    </div>

                    {/* Step 4 */}
                    <div className="relative">
                      <div className="absolute -left-6 top-1 w-4.5 h-4.5 rounded-full bg-[#B9FC01] text-[#080F35] flex items-center justify-center shadow-xs ring-4 ring-white">
                        <Check size={10} strokeWidth={3} />
                      </div>
                      <div className="bg-[#E8EFFF]/90 hover:bg-[#E8EFFF] p-2.5 rounded-xl border border-[#C9C5FF]/80 transition-all">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-bold text-[#080F35]">4. 语义分析与核心要素提炼</span>
                          <span className="text-[9.5px] font-mono font-bold text-[#080F35] bg-[#B9FC01] px-2 py-0.5 rounded">耗时 00:07</span>
                        </div>
                        <p className="text-[11px] text-[#080F35]/58 mt-0.5">
                          调用多模态推理模型解析文章论证脉络，识别关键技术指标、论点并提取实体关系。
                        </p>
                      </div>
                    </div>

                    {/* Step 5 */}
                    <div className="relative">
                      <div className="absolute -left-6 top-1 w-4.5 h-4.5 rounded-full bg-[#B9FC01] text-[#080F35] flex items-center justify-center shadow-xs ring-4 ring-white">
                        <Check size={10} strokeWidth={3} />
                      </div>
                      <div className="bg-[#E8EFFF]/90 hover:bg-[#E8EFFF] p-2.5 rounded-xl border border-[#C9C5FF]/80 transition-all">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-bold text-[#080F35]">5. 生成结构化多维度总结</span>
                          <span className="text-[9.5px] font-mono font-bold text-[#080F35] bg-[#B9FC01] px-2 py-0.5 rounded">耗时 00:04</span>
                        </div>
                        <p className="text-[11px] text-[#080F35]/58 mt-0.5">
                          遵循圆桌骑士排版规范，输出分层要点、任务理解及深度见解 Markdown 结构。
                        </p>
                      </div>
                    </div>

                    {/* Step 6 */}
                    <div className="relative">
                      <div className="absolute -left-6 top-1 w-4.5 h-4.5 rounded-full bg-[#B9FC01] text-[#080F35] flex items-center justify-center shadow-xs ring-4 ring-white">
                        <Check size={10} strokeWidth={3} />
                      </div>
                      <div className="bg-[#E8EFFF]/90 hover:bg-[#E8EFFF] p-2.5 rounded-xl border border-[#C9C5FF]/80 transition-all">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-bold text-[#080F35]">6. 将分析成果实时推送至圆桌主屏</span>
                          <span className="text-[9.5px] font-mono font-bold text-[#080F35] bg-[#B9FC01] px-2 py-0.5 rounded">耗时 00:02</span>
                        </div>
                        <p className="text-[11px] text-[#080F35]/58 mt-0.5">
                          同步更新当前议事厅状态，通知主代理就绪，支持一键复制与快捷后续追问。
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : result?.answer ? (
                /* =============================================================
                   页面 4：常规骑士 · 真实 Markdown 输出成果
                   ============================================================= */
                <div className="space-y-2.5">
                  <div className="pb-1.5 border-b border-[#E8EFFF] flex items-center justify-between">
                    <span className="text-[11.5px] font-bold text-[#080F35]">执行回传成果</span>
                    <button
                      type="button"
                      onClick={() => onCopyAnswer(result.answer)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0131CD] hover:underline cursor-pointer"
                    >
                      {copied ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copied ? '已复制' : '复制结果'}</span>
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-[12.5px] text-[#080F35] leading-relaxed select-text">
                    {result.answer}
                  </pre>
                </div>
              ) : (
                /* =============================================================
                   页面 5：常规骑士 · 默认结构化成果呈现
                   ============================================================= */
                <div className="space-y-2.5 pt-0.5">
                  <h3 className="text-[15px] font-black text-[#080F35] tracking-tight flex items-center justify-between">
                    <span># 圆桌已就绪</span>
                    <button
                      type="button"
                      onClick={() => onCopyAnswer('圆桌已就绪：当前主代理正在进行信息检索与整理。')}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#080F35]/45 hover:text-[#0131CD] transition-colors"
                    >
                      <Copy size={11} />
                      <span>复制</span>
                    </button>
                  </h3>
                  <p className="text-[#080F35]/58 text-[12px] leading-relaxed">
                    欢迎回到 <strong className="text-[#080F35]">AI 圆桌议事厅</strong>，当前由{' '}
                    <strong className="text-[#0131CD] font-bold">{currentAgent.name}</strong> 作为主代理执行任务。
                    我已接收到您的任务，正在进行信息检索与整理，以下是实时进展：
                  </p>

                  <div className="space-y-1 pt-0.5">
                    <h4 className="text-[12.5px] font-bold text-[#080F35]">
                      ## 一、任务理解
                    </h4>
                    <div className="pl-2 space-y-0.5 text-[#080F35]/58 text-[11.5px]">
                      <p>• 任务目标：整理当前网页的核心观点，并提取关键信息与结构化字段。</p>
                      <p>• 输入范围：当前页面（已由浏览器代理获取 12,468 字符元数据）。</p>
                      <p>• 输出形式：结构化总结（要点 + 结论 + 参考来源与逻辑推理）。</p>
                    </div>
                  </div>

                  <div className="space-y-1 pt-0.5">
                    <h4 className="text-[12.5px] font-bold text-[#080F35]">
                      ## 二、执行进展
                    </h4>
                    <div className="pl-2 space-y-1 text-[#080F35]/58 text-[11.5px]">
                      <p className="flex items-center gap-1.5 text-[#080F35] font-medium">
                        <CheckCircle2 size={13} className="text-[#080F35] shrink-0" />
                        <span>已完成：页面内容读取（提取 12,468 字）</span>
                      </p>
                      <p className="flex items-center gap-1.5 text-[#080F35] font-medium">
                        <CheckCircle2 size={13} className="text-[#080F35] shrink-0" />
                        <span>已完成：内容结构化与主题识别</span>
                      </p>
                      <p className="flex items-center gap-1.5 text-[#0131CD] font-semibold">
                        <span className="w-3 h-3 rounded-full border-2 border-[#0131CD] bg-white inline-block shrink-0" />
                        <span>进行中：核心观点提炼与多维度总结推演...</span>
                        <span className="w-1.5 h-3.5 bg-[#0131CD] inline-block animate-pulse ml-0.5" />
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* -----------------------------------------------------------------------
              2.6 快捷操作条 (宽700px居中)
              ----------------------------------------------------------------------- */}
          <div className="absolute left-[220px] top-[776px] w-[700px] h-[42px] rounded-full bg-white/85 backdrop-blur-md border border-[#C9C5FF]/80 shadow-[0_2px_12px_rgba(8, 15, 53,0.06)] px-3.5 flex items-center justify-between">
            {/* ⚡ 快捷操作 标头 */}
            <div className="flex items-center gap-1 text-[11.5px] font-black text-[#080F35] shrink-0">
              <span className="text-[#080F35] font-bold">⚡</span>
              <span>快捷操作</span>
            </div>

            {/* 药丸操作按钮组 */}
            <div className="flex items-center gap-1.5">
              {quickPrompts.map((item) => {
                const IconComp = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => onPromptChange(item.text)}
                    className="px-2.5 py-1 rounded-full bg-[#E8EFFF] hover:bg-white text-[#080F35]/72 hover:text-[#0131CD] border border-[#C9C5FF]/90 hover:border-[#C9C5FF] text-[10.5px] font-bold shadow-2xs transition-all cursor-pointer flex items-center gap-1"
                    title={`快速填入：「${item.text}」`}
                  >
                    <IconComp size={11} className="text-[#080F35]/58" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 更多 按钮 */}
            <button
              type="button"
              className="px-2 py-1 rounded-full bg-[#E8EFFF] hover:bg-white text-[#080F35]/58 text-[10.5px] font-bold border border-[#C9C5FF]/90 shadow-2xs transition-all cursor-pointer flex items-center gap-0.5"
            >
              <Grid size={11} />
              <span>更多</span>
              <ChevronDown size={10} />
            </button>
          </div>

          {/* -----------------------------------------------------------------------
              2.7 任务输入栏 (宽700px居中)
              ----------------------------------------------------------------------- */}
          <div className="absolute left-[220px] top-[826px] w-[700px] h-[66px] rounded-full bg-white/95 backdrop-blur-md border border-[#C9C5FF]/90 shadow-[0_4px_20px_rgba(8, 15, 53,0.12)] px-5 flex items-center gap-3.5">
            <button
              type="button"
              className="text-[#080F35]/45 hover:text-[#080F35]/58 transition-colors cursor-pointer shrink-0"
              title="添加网页上下文或附件"
            >
              <Paperclip size={17} />
            </button>

            {/* 输入框 */}
            <textarea
              rows={1}
              value={prompt}
              onChange={(e) => onPromptChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="交付任务，例如：总结当前网页的核心观点，并提取关键信息..."
              className="flex-1 bg-transparent border-none outline-none resize-none text-[13px] font-medium text-[#080F35] placeholder:text-[#080F35]/45 py-3 leading-tight"
            />

            {/* 提示文案 */}
            <span className="text-[9.5px] text-[#080F35]/45 font-mono shrink-0 select-none hidden sm:inline">
              Shift + Enter 换行
            </span>

            {/* 发送任务 ✈ 按钮 */}
            <button
              type="button"
              onClick={onExecuteTask}
              disabled={!prompt.trim() || isExecuting}
              className={`px-4.5 h-[38px] rounded-full flex items-center justify-center gap-1.5 text-[12.5px] font-black tracking-tight text-white shadow-md transition-all shrink-0 cursor-pointer ${
                prompt.trim() && !isExecuting
                  ? 'bg-gradient-to-r from-[#080F35] to-[#080F35] hover:from-[#080F35] hover:to-[#0131CD] active:scale-98 shadow-[#0131CD]/20'
                  : 'bg-[#080F35] opacity-90 hover:opacity-100'
              }`}
              title="发送任务指令给当前代理智能体"
            >
              {isExecuting ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>执行中...</span>
                </>
              ) : (
                <>
                  <span>发送任务</span>
                  <Send size={12} className="relative top-[-0.5px]" />
                </>
              )}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
