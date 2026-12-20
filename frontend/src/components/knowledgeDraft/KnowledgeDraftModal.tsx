/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 藏知随手草稿箱弹窗组件 (KnowledgeDraftModal)
 * 允许在任何业务页面中一键呼出高保真藏知草稿编辑器，进行即时速记、灵感暂存与知识归档
 */

import React, { useEffect } from 'react';
import { ReusableKnowledgeDraft } from './ReusableKnowledgeDraft';
import type { KnowledgeDraftModalProps } from '../../types/knowledgeDraft';

export const KnowledgeDraftModal: React.FC<KnowledgeDraftModalProps> = ({
  isOpen,
  onClose,
  title = '藏知速记 · 随手草稿箱',
  width = '92vw',
  height = '88vh',
  storageKey,
  initialDraft,
  defaultKbId,
  onSavedToKnowledgeBase,
  onNavigate,
  className = '',
  style,
  extraActions,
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
        <ReusableKnowledgeDraft
          mode="modal"
          title={title}
          showClose={true}
          onClose={onClose}
          storageKey={storageKey}
          initialDraft={initialDraft}
          defaultKbId={defaultKbId}
          onSavedToKnowledgeBase={onSavedToKnowledgeBase}
          onNavigate={onNavigate}
          extraActions={extraActions}
          className="w-full h-full"
        />
      </div>
    </div>
  );
};

KnowledgeDraftModal.displayName = 'KnowledgeDraftModal';
