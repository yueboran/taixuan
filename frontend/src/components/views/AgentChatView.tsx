/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 对话智能体主页面视图 (AgentChatView)
 * 基于底层 ReusableAgentChat 模块呈现全屏工作流与智能体对话
 */

import React from 'react';
import type { UserProfile } from '../../hooks/useAuth';
import { ReusableAgentChat } from '../chat/ReusableAgentChat';

export interface AgentChatViewProps {
  currentUser?: UserProfile | null;
  onNavigate?: (tabName: string) => void;
}

export const AgentChatView: React.FC<AgentChatViewProps> = ({ currentUser, onNavigate }) => {
  return (
    <div className="w-full h-full flex flex-col bg-[#E8EFFF] overflow-hidden p-3.5 sm:p-4">
      <ReusableAgentChat mode="fullscreen" currentUser={currentUser} onNavigate={onNavigate} />
    </div>
  );
};

AgentChatView.displayName = 'AgentChatView';
