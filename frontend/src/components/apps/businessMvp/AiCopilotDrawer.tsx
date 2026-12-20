/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - AI 商业助手 (AI Business Co-pilot)
 * 三种工作方式：自由对话 / 深度研究 / 辅助整理
 * 核心能力：支持将对话与研究中的结论「一键沉淀为竞品档案或风险资产」
 */

import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  X,
  MessageSquare,
  Search,
  CheckSquare,
  BookmarkPlus,
  ExternalLink,
  ChevronRight,
  ShieldAlert,
  Coins,
  Globe,
  Plus,
} from 'lucide-react';
import {
  CoPilotMessage,
  CoPilotMode,
  BusinessProject,
  CompetitorItem,
  RiskItem,
  BusinessModelOption,
} from './businessMvpTypes';

interface AiCopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeProject?: BusinessProject | null;
  messages: CoPilotMessage[];
  onSendMessage: (text: string, mode: CoPilotMode) => void;
  onSaveAsCompetitor: (comp: CompetitorItem) => void;
  onSaveAsRisk: (risk: RiskItem) => void;
  onSaveAsModel: (model: BusinessModelOption) => void;
}

export const AiCopilotDrawer: React.FC<AiCopilotDrawerProps> = ({
  isOpen,
  onClose,
  activeProject,
  messages,
  onSendMessage,
  onSaveAsCompetitor,
  onSaveAsRisk,
  onSaveAsModel,
}) => {
  const [inputText, setInputText] = useState('');
  const [selectedMode, setSelectedMode] = useState<CoPilotMode>('chat');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || isProcessing) return;

    const query = inputText.trim();
    setInputText('');
    onSendMessage(query, selectedMode);
  };

  const handleQuickPrompt = (prompt: string, mode: CoPilotMode) => {
    setSelectedMode(mode);
    onSendMessage(prompt, mode);
  };

  return (
    <div className={`mvp-copilot-drawer ${!isOpen ? 'collapsed' : ''}`}>
      {/* 抽屉顶部标题 */}
      <div className="p-4 border-b border-[#C9C5FF] flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-[#080F35] text-white flex items-center justify-center">
            <Sparkles size={13} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#080F35] m-0">AI 商业助手</h3>
            <span className="text-[11px] text-[#080F35]/58">
              {activeProject ? `当前项目：${activeProject.name}` : '全局探索'}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-[#080F35]/45 hover:text-[#080F35] p-1 rounded"
        >
          <X size={16} />
        </button>
      </div>

      {/* 工作方式快捷切换 */}
      <div className="px-4 py-2.5 bg-[#E8EFFF] border-b border-[#C9C5FF] flex items-center justify-between text-xs">
        <span className="text-[#080F35]/58 font-semibold">工作方式：</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSelectedMode('chat')}
            className={`px-2 py-1 rounded text-xs transition-all ${
              selectedMode === 'chat'
                ? 'bg-[#080F35] text-white font-medium'
                : 'text-[#080F35]/72 hover:bg-[#C9C5FF]'
            }`}
          >
            自由对话
          </button>
          <button
            type="button"
            onClick={() => setSelectedMode('deep_research')}
            className={`px-2 py-1 rounded text-xs transition-all ${
              selectedMode === 'deep_research'
                ? 'bg-[#080F35] text-white font-medium'
                : 'text-[#080F35]/72 hover:bg-[#C9C5FF]'
            }`}
          >
            深度研究
          </button>
          <button
            type="button"
            onClick={() => setSelectedMode('organize')}
            className={`px-2 py-1 rounded text-xs transition-all ${
              selectedMode === 'organize'
                ? 'bg-[#080F35] text-white font-medium'
                : 'text-[#080F35]/72 hover:bg-[#C9C5FF]'
            }`}
          >
            辅助整理
          </button>
        </div>
      </div>

      {/* 对话消息流区域 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[90%] rounded-lg p-3 leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-[#080F35] text-white'
                  : 'bg-[#E8EFFF] text-[#080F35] border border-[#C9C5FF]'
              }`}
            >
              {msg.content}

              {/* 来源外链展示 */}
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-2 pt-2 border-t border-black/10 text-[11px] text-[#080F35]/72">
                  <span className="font-semibold block mb-0.5">可信数据源与参考：</span>
                  {msg.sources.map((s, idx) => (
                    <a
                      key={idx}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#0131CD] hover:underline flex items-center gap-1 truncate"
                    >
                      <ExternalLink size={10} /> {s.title}
                    </a>
                  ))}
                </div>
              )}

              {/* 一键资产沉淀按钮 */}
              {msg.suggestedAction && (
                <div className="mt-2.5 pt-2 border-t border-black/10 flex items-center justify-between">
                  <span className="text-[11px] text-[#080F35]/58">发现高价值商业线索</span>
                  {msg.suggestedAction.type === 'add_competitor' && (
                    <button
                      type="button"
                      onClick={() => onSaveAsCompetitor(msg.suggestedAction!.payload)}
                      className="mvp-btn mvp-btn-sm mvp-btn-primary"
                    >
                      <Globe size={11} />
                      <span>{msg.suggestedAction.label}</span>
                    </button>
                  )}
                  {msg.suggestedAction.type === 'add_risk' && (
                    <button
                      type="button"
                      onClick={() => onSaveAsRisk(msg.suggestedAction!.payload)}
                      className="mvp-btn mvp-btn-sm mvp-btn-primary"
                    >
                      <ShieldAlert size={11} />
                      <span>{msg.suggestedAction.label}</span>
                    </button>
                  )}
                  {msg.suggestedAction.type === 'add_model' && (
                    <button
                      type="button"
                      onClick={() => onSaveAsModel(msg.suggestedAction!.payload)}
                      className="mvp-btn mvp-btn-sm mvp-btn-primary"
                    >
                      <Coins size={11} />
                      <span>{msg.suggestedAction.label}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            <span className="text-[10px] text-[#080F35]/45 mt-1 px-1">
              {msg.createdAt}
            </span>
          </div>
        ))}
      </div>

      {/* 快捷研究提示语 */}
      <div className="p-2.5 border-t border-[#E8EFFF] bg-[#FFFFFF] flex flex-wrap gap-1.5 text-[11px]">
        <button
          type="button"
          onClick={() =>
            handleQuickPrompt(
              '这个生意的底层盈利逻辑和单位经济学怎么算？',
              'chat'
            )
          }
          className="text-[#080F35]/72 hover:text-[#080F35] bg-white border border-[#C9C5FF] px-2 py-0.5 rounded"
        >
          💡 测算盈利逻辑
        </button>
        <button
          type="button"
          onClick={() =>
            handleQuickPrompt(
              '帮我深度调查国内市场中类似的服务商、收费模式和客户真实差评',
              'deep_research'
            )
          }
          className="text-[#080F35]/72 hover:text-[#080F35] bg-white border border-[#C9C5FF] px-2 py-0.5 rounded"
        >
          🔍 调查竞品收费与差评
        </button>
        <button
          type="button"
          onClick={() =>
            handleQuickPrompt(
              '列出该项目在落地执行时，可能在资金、账期、交付或合规上遇到的关键现实阻碍',
              'organize'
            )
          }
          className="text-[#080F35]/72 hover:text-[#080F35] bg-white border border-[#C9C5FF] px-2 py-0.5 rounded"
        >
          ⚡ 排查落地阻碍
        </button>
      </div>

      {/* 底部输入框 */}
      <form onSubmit={handleSend} className="p-3 bg-white border-t border-[#C9C5FF] flex gap-2">
        <input
          type="text"
          placeholder={
            selectedMode === 'deep_research'
              ? '输入产品、竞品或行业，开始深度调查...'
              : selectedMode === 'organize'
              ? '整理资料并转存为竞品或风险清单...'
              : '向 AI 提问任何商业疑问...'
          }
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          className="mvp-editable-block flex-1 text-xs py-1.5"
        />
        <button
          type="submit"
          disabled={!inputText.trim() || isProcessing}
          className="mvp-btn mvp-btn-primary px-3"
        >
          <Send size={13} />
        </button>
      </form>
    </div>
  );
};
