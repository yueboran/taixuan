/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 全局/局部画布悬浮快捷呼出挂件 (CanvasQuickLauncher)
 * 浮动在界面侧边，支持一键唤起独立画板弹窗，支持自定义标题与本地持久化
 */

import React, { useState, useEffect } from 'react';
import { PenTool, Layers, Sparkles } from 'lucide-react';
import { CanvasToolModal } from './CanvasToolModal';
import type { CanvasState } from '../../types/canvas';

export interface CanvasQuickLauncherProps {
  /** 悬浮按钮提示文案 */
  tooltip?: string;
  /** 弹窗标题 */
  modalTitle?: string;
  /** 画布持久化 Key */
  storageKey?: string;
  /** 保存回调 */
  onSave?: (state: CanvasState) => void;
  /** 悬浮按钮自定义样式 */
  className?: string;
  /** 是否监听全局快捷键 (默认 Alt + C) */
  enableHotkey?: boolean;
}

export const CanvasQuickLauncher: React.FC<CanvasQuickLauncherProps> = ({
  tooltip = '打开随手白板草稿 (Alt+C)',
  modalTitle = '随手白板 · 灵感草图工具',
  storageKey = 'hk_quick_scratch_canvas_v1',
  onSave,
  className = '',
  enableHotkey = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  // 快捷键监听
  useEffect(() => {
    if (!enableHotkey) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableHotkey]);

  return (
    <>
      {/* 悬浮唤起小按钮 */}
      <div className={`fixed bottom-6 right-6 z-40 ${className}`}>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="group relative flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#0131CD] via-[#0131CD] to-[#0131CD] text-white shadow-xl shadow-[#0131CD]/25 hover:shadow-[#0131CD]/40 hover:scale-105 active:scale-95 transition-all cursor-pointer"
          title={tooltip}
        >
          <PenTool size={20} className="group-hover:rotate-12 transition-transform" />
          <span className="sr-only">{tooltip}</span>

          {/* 悬浮小光点指示 */}
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0131CD] opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-[#0131CD] border-2 border-white" />
          </span>
        </button>
      </div>

      {/* 呼出的白板弹窗 */}
      <CanvasToolModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={modalTitle}
        storageKey={storageKey}
        onSave={onSave}
      />
    </>
  );
};

CanvasQuickLauncher.displayName = 'CanvasQuickLauncher';
