/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 项目内开箱即用画布弹窗工具组件 (CanvasToolModal)
 * 允许在任何业务页面中一键呼出高保真无界思维白板，进行方案草绘、脑图梳理与推演
 */

import React, { useRef } from 'react';
import { ReusableCanvas } from './ReusableCanvas';
import type { CanvasModalProps, CanvasHandle, CanvasState } from '../../types/canvas';

export const CanvasToolModal: React.FC<CanvasModalProps> = ({
  isOpen,
  onClose,
  title = '灵感白板草图工具',
  width = '92vw',
  height = '88vh',
  initialState,
  value,
  onChange,
  onSave,
  canvasId,
  storageKey,
  readOnly = false,
  showToolbar = true,
  showZoomControls = true,
  enabledTools,
  extraToolbarActions,
  journalEntries = [],
  onOpenAddJournal,
}) => {
  const canvasRef = useRef<CanvasHandle>(null);

  if (!isOpen) return null;

  const handleSaveModal = (state: CanvasState) => {
    onSave?.(state);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080F35]/40 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-[#C9C5FF]/90 overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        style={{
          width: typeof width === 'number' ? `${width}px` : width,
          height: typeof height === 'number' ? `${height}px` : height,
          maxWidth: '96vw',
          maxHeight: '94vh',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <ReusableCanvas
          ref={canvasRef}
          mode="modal"
          title={title}
          onClose={onClose}
          initialState={initialState}
          value={value}
          onChange={onChange}
          onSave={handleSaveModal}
          canvasId={canvasId}
          storageKey={storageKey}
          readOnly={readOnly}
          showToolbar={showToolbar}
          showZoomControls={showZoomControls}
          enabledTools={enabledTools}
          extraToolbarActions={extraToolbarActions}
          journalEntries={journalEntries}
          onOpenAddJournal={onOpenAddJournal}
          className="w-full h-full"
        />
      </div>
    </div>
  );
};

CanvasToolModal.displayName = 'CanvasToolModal';
