/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 全局藏知速记草稿箱快捷悬浮挂件 (KnowledgeDraftQuickLauncher)
 * 停靠在界面右下侧，支持一键唤起独立草稿箱编辑器，支持本地实时暂存与一键归档至知识库
 */

import React, { useState, useEffect } from 'react';
import { NotebookPen, BookmarkPlus, Sparkles } from 'lucide-react';
import { KnowledgeDraftModal } from './KnowledgeDraftModal';
import type { KnowledgeDraftState } from '../../types/knowledgeDraft';

export interface KnowledgeDraftQuickLauncherProps {
  /** 悬浮按钮提示文案 */
  tooltip?: string;
  /** 弹窗标题 */
  modalTitle?: string;
  /** 本地暂存 StorageKey */
  storageKey?: string;
  /** 存入知识库成功回调 */
  onSavedToKnowledgeBase?: (docId: string, kbId: string) => void;
  /** 悬浮按钮自定义样式 */
  className?: string;
  /** 是否监听全局快捷键 (默认 Alt + D，同时兼容 Alt + N) */
  enableHotkey?: boolean;
  /** 路由跳转回调 */
  onNavigate?: (tabName: string) => void;
  /** 默认选中的目标知识库 ID */
  defaultKbId?: string;
}

export const KnowledgeDraftQuickLauncher: React.FC<KnowledgeDraftQuickLauncherProps> = ({
  tooltip = '打开藏知随手草稿箱 (Alt+D)',
  modalTitle = '藏知速记 · 随手草稿箱',
  storageKey = 'starmap_knowledge_draft_scratch_v1',
  onSavedToKnowledgeBase,
  className = '',
  enableHotkey = true,
  onNavigate,
  defaultKbId,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  // 全局快捷键监听 (Alt + D / Alt + N)
  useEffect(() => {
    if (!enableHotkey) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'd' || e.key === 'D' || e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableHotkey]);

  return (
    <>
      {/* 悬浮唤起草稿箱按钮 */}
      <div className={`fixed bottom-[136px] right-6 z-40 ${className}`}>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="group relative flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#0131CD] via-[#0131CD] to-[#0131CD] text-white shadow-xl shadow-[#080F35]/25 hover:shadow-[#080F35]/40 hover:scale-105 active:scale-95 transition-all cursor-pointer"
          title={tooltip}
          aria-label={tooltip}
        >
          <NotebookPen size={21} className="group-hover:scale-110 group-hover:-rotate-6 transition-transform" />
          <span className="sr-only">{tooltip}</span>

          {/* 悬浮微光呼吸指示点 */}
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#B9FC01] opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-[#B9FC01] border-2 border-white shadow-sm" />
          </span>

          {/* 右下角书签小标志 */}
          <BookmarkPlus
            size={10}
            className="absolute bottom-1 right-1 text-[#E8EFFF] opacity-0 group-hover:opacity-100 transition-opacity"
          />
        </button>
      </div>

      {/* 呼出的藏知草稿箱弹窗 */}
      <KnowledgeDraftModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={modalTitle}
        storageKey={storageKey}
        defaultKbId={defaultKbId}
        onSavedToKnowledgeBase={onSavedToKnowledgeBase}
        onNavigate={onNavigate}
      />
    </>
  );
};

KnowledgeDraftQuickLauncher.displayName = 'KnowledgeDraftQuickLauncher';
