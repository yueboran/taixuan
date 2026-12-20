/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 项目内开箱即用对话智能体弹窗工具组件 (AgentChatToolModal)
 * 允许在任何业务页面中一键呼出 AI 智能体对话助手，支持大模型切换、联网搜索、深度规划与上下文多轮问答
 */

import React, { useEffect } from 'react';
import { ReusableAgentChat } from './ReusableAgentChat';
import type { AgentChatModalProps } from '../../types/agentChat';

export const AgentChatToolModal: React.FC<AgentChatModalProps> = ({
  isOpen,
  onClose,
  title = '星图智言 · 对话智能体',
  width = '92vw',
  height = '88vh',
  defaultSessionId,
  hideSidebar = false,
  onNavigate,
  initialPrompt,
  className = '',
  style,
}) => {
  // 监听 ESC 键自动关闭
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 ${className}`}
        style={{
          width: typeof width === 'number' ? `${width}px` : width,
          height: typeof height === 'number' ? `${height}px` : height,
          maxWidth: '96vw',
          maxHeight: '94vh',
          ...style,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <ReusableAgentChat
          mode="modal"
          title={title}
          showClose={true}
          onClose={onClose}
          defaultSessionId={defaultSessionId}
          hideSidebar={hideSidebar}
          onNavigate={onNavigate}
          initialPrompt={initialPrompt}
          className="w-full h-full"
        />
      </div>
    </div>
  );
};

AgentChatToolModal.displayName = 'AgentChatToolModal';
