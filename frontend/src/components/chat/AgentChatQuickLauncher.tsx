/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 全局/局部对话智能体悬浮快捷呼出挂件 (AgentChatQuickLauncher)
 * 浮动在界面右下侧，支持一键唤起独立 AI 智能体对话弹窗，支持多大模型与深度规划
 */

import React, { useState, useEffect } from 'react';
import { Bot, Sparkles } from 'lucide-react';
import { AgentChatToolModal } from './AgentChatToolModal';

export interface AgentChatQuickLauncherProps {
  /** 悬浮按钮提示文案 */
  tooltip?: string;
  /** 弹窗标题 */
  modalTitle?: string;
  /** 悬浮按钮自定义样式 */
  className?: string;
  /** 是否监听全局快捷键 (默认 Alt + A) */
  enableHotkey?: boolean;
  /** 页面路由导航回调 */
  onNavigate?: (tabName: string) => void;
  /** 初始输入框提示语 */
  initialPrompt?: string;
}

export const AgentChatQuickLauncher: React.FC<AgentChatQuickLauncherProps> = ({
  tooltip = '打开 AI 智能体对话 (Alt+A)',
  modalTitle = '星图智言 · 对话智能体',
  className = '',
  enableHotkey = true,
  onNavigate,
  initialPrompt,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  // 全局快捷键监听 (Alt + A)
  useEffect(() => {
    if (!enableHotkey) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableHotkey]);

  return (
    <>
      {/* 悬浮唤起智能体按钮 */}
      <div className={`fixed bottom-20 right-6 z-40 ${className}`}>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="group relative flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#0131CD] via-[#0131CD] to-[#0131CD] text-white shadow-xl shadow-[#0131CD]/25 hover:shadow-[#0131CD]/40 hover:scale-105 active:scale-95 transition-all cursor-pointer"
          title={tooltip}
          aria-label={tooltip}
        >
          <Bot size={22} className="group-hover:scale-110 group-hover:rotate-6 transition-transform" />
          <span className="sr-only">{tooltip}</span>

          {/* 悬浮呼吸动态高光微光点 */}
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#C9C5FF] opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-[#0131CD] border-2 border-white shadow-sm" />
          </span>

          {/* 角标小火花装饰 */}
          <Sparkles size={10} className="absolute bottom-1 right-1 text-[#E8EFFF] opacity-0 group-hover:opacity-100 transition-opacity" />
        </button>
      </div>

      {/* 呼出的对话智能体弹窗 */}
      <AgentChatToolModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={modalTitle}
        onNavigate={onNavigate}
        initialPrompt={initialPrompt}
      />
    </>
  );
};

AgentChatQuickLauncher.displayName = 'AgentChatQuickLauncher';
