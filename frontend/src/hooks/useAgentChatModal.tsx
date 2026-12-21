/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 快捷呼出对话智能体弹窗 Hook (useAgentChatModal)
 * 提供声明式与极简命令式结合的 AI 对话助手唤起能力
 */

import React, { useState, useCallback, useMemo } from 'react';
import { AgentChatToolModal } from '../components/chat/AgentChatToolModal';
import type { AgentChatModalProps } from '../types/agentChat';

export interface UseAgentChatModalOptions extends Partial<Omit<AgentChatModalProps, 'isOpen' | 'onClose'>> {
  defaultOpen?: boolean;
}

export function useAgentChatModal(options: UseAgentChatModalOptions = {}) {
  const [isOpen, setIsOpen] = useState<boolean>(options.defaultOpen || false);
  const [dynamicOptions, setDynamicOptions] = useState<Partial<AgentChatModalProps>>({});

  // 唤起对话助手弹窗（支持临时动态传入定制选项，如 initialPrompt 或指定标题）
  const openChat = useCallback((extraProps?: Partial<AgentChatModalProps>) => {
    if (extraProps) {
      setDynamicOptions(extraProps);
    }
    setIsOpen(true);
  }, []);

  // 关闭对话助手弹窗
  const closeChat = useCallback(() => {
    setIsOpen(false);
  }, []);

  // 切换弹窗状态
  const toggleChat = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  // 合并属性
  const mergedProps = useMemo(() => {
    return {
      ...options,
      ...dynamicOptions,
      isOpen,
      onClose: closeChat,
    } as AgentChatModalProps;
  }, [options, dynamicOptions, isOpen, closeChat]);

  // 预渲染的 Modal 组件
  const AgentChatModalComponent = useMemo(() => {
    if (!isOpen) return null;
    return <AgentChatToolModal {...mergedProps} />;
  }, [isOpen, mergedProps]);

  return {
    isOpen,
    openChat,
    closeChat,
    toggleChat,
    AgentChatModalComponent,
  };
}
