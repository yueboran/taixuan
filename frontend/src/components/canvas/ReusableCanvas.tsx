/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 项目内高阶可复用自由画布组件 (Reusable Edgeless Canvas)
 * 特性：
 * 1. 支持 fullscreen (全屏工作台), embedded (局部嵌入), card (卡片化模式), modal (弹窗白板) 四种布局形态
 * 2. 支持受控/非受控双模式，自动支持本地独立持久化 (storageKey / canvasId)
 * 3. 完整支持 CanvasHandle 命令式 Ref（动态插入图元、删除、清空、复位、导出 PNG 图片、缩放等）
 * 4. 支持 readOnly 只读模式、按需过滤工具条按钮 (enabledTools)、自定义额外操作按钮插槽
 */

import React, { forwardRef, useRef, useImperativeHandle, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Save,
  Download,
  RotateCcw,
  Trash2,
  X,
  Layers,
  Sparkles,
} from 'lucide-react';
import { FreeformCanvas } from './FreeformCanvas';
import type {
  CanvasHandle,
  ReusableCanvasProps,
  CanvasState,
} from '../../types/canvas';

export const ReusableCanvas = forwardRef<CanvasHandle, ReusableCanvasProps>(function ReusableCanvas(
  {
    mode = 'embedded',
    className = '',
    style = {},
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
    title,
    onClose,
    journalEntries = [],
    onOpenAddJournal,
  },
  ref
) {
  // 内部画布句柄引用
  const innerCanvasRef = useRef<CanvasHandle>(null);
  // 是否在当前容器内切换全屏展开
  const [isInternalFullscreen, setIsInternalFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // 转发给外部 ref
  useImperativeHandle(
    ref,
    () => ({
      getState: () => {
        if (innerCanvasRef.current) {
          return innerCanvasRef.current.getState();
        }
        return value || initialState || {
          items: [],
          connectors: [],
          zoom: 1,
          panX: 0,
          panY: 0,
          snapToGrid: true,
          gridSize: 16,
          updatedAt: Date.now(),
        };
      },
      setState: (st: CanvasState) => {
        innerCanvasRef.current?.setState(st);
      },
      addItem: (it) => {
        return innerCanvasRef.current?.addItem(it) || '';
      },
      deleteItem: (id) => {
        innerCanvasRef.current?.deleteItem(id);
      },
      clearCanvas: () => {
        innerCanvasRef.current?.clearCanvas();
      },
      resetView: () => {
        innerCanvasRef.current?.resetView();
      },
      exportAsPng: async () => {
        return (await innerCanvasRef.current?.exportAsPng()) || '';
      },
      zoomIn: () => {
        innerCanvasRef.current?.zoomIn();
      },
      zoomOut: () => {
        innerCanvasRef.current?.zoomOut();
      },
    }),
    [value, initialState]
  );

  // 手动保存处理
  const handleSaveClick = () => {
    if (innerCanvasRef.current) {
      const currentState = innerCanvasRef.current.getState();
      onSave?.(currentState);
    }
  };

  // 一键导出图片处理
  const handleExportPngClick = async () => {
    if (innerCanvasRef.current) {
      await innerCanvasRef.current.exportAsPng();
    }
  };

  // 一键重置视口
  const handleResetViewClick = () => {
    innerCanvasRef.current?.resetView();
  };

  // 一键清空画布
  const handleClearClick = () => {
    if (window.confirm('确定要清空当前画布上的全部内容吗？此操作不可撤销。')) {
      innerCanvasRef.current?.clearCanvas();
    }
  };

  // 根据不同 mode 确定容器样式
  const getContainerStyles = (): string => {
    if (isInternalFullscreen) {
      return 'fixed inset-0 z-50 bg-white flex flex-col shadow-2xl';
    }

    switch (mode) {
      case 'fullscreen':
        return 'w-full h-full flex flex-col relative overflow-hidden bg-[#E8EFFF]/50';
      case 'card':
        return 'w-full h-[520px] rounded-2xl border border-[#C9C5FF]/80 bg-white/80 backdrop-blur-md shadow-xs flex flex-col relative overflow-hidden transition-all';
      case 'modal':
        return 'w-full h-full flex flex-col relative overflow-hidden rounded-2xl bg-white';
      case 'embedded':
      default:
        return 'w-full h-[600px] min-h-[400px] rounded-2xl border border-[#C9C5FF]/90 bg-white shadow-xs flex flex-col relative overflow-hidden';
    }
  };

  const showHeader = title || mode === 'card' || mode === 'modal' || isInternalFullscreen;

  return (
    <div
      ref={containerRef}
      className={`${getContainerStyles()} ${className}`}
      style={style}
    >
      {/* 顶部操作与标题栏 (根据模式或全屏状态可选呈现) */}
      {showHeader && (
        <div className="h-12 px-4 border-b border-[#C9C5FF] bg-white flex items-center justify-between shrink-0 z-30 select-none">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#E8EFFF] border border-[#C9C5FF] flex items-center justify-center text-[#0131CD]">
              <Layers size={15} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#080F35] leading-tight">
                {title || '白板画布'}
              </h3>
              {readOnly && (
                <span className="text-[10px] text-[#080F35] bg-[#C9C5FF] px-1.5 py-0.2 rounded font-medium ml-1.5">
                  只读预览
                </span>
              )}
            </div>
          </div>

          {/* 顶部动作快捷按钮 */}
          <div className="flex items-center gap-1.5">
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={handleClearClick}
                  className="px-2.5 py-1 rounded-lg text-[#080F35]/58 hover:text-[#080F35] hover:bg-[#E8EFFF] text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer"
                  title="清空画布"
                >
                  <Trash2 size={13} />
                  <span className="hidden sm:inline">清空</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetViewClick}
                  className="px-2.5 py-1 rounded-lg text-[#080F35]/58 hover:text-[#080F35] hover:bg-[#E8EFFF] text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer"
                  title="复位视口 (100%)"
                >
                  <RotateCcw size={13} />
                  <span className="hidden sm:inline">复位</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleExportPngClick}
              className="px-2.5 py-1 rounded-lg text-[#080F35]/58 hover:text-[#080F35] hover:bg-[#E8EFFF] text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer"
              title="导出 PNG 图片"
            >
              <Download size={13} />
              <span className="hidden sm:inline">导出图片</span>
            </button>

            {!readOnly && onSave && (
              <button
                type="button"
                onClick={handleSaveClick}
                className="px-3.5 py-1 rounded-full bg-[#080F35] hover:bg-[#080F35] active:bg-[#080F35] text-white text-xs font-semibold shadow-xs transition-all flex items-center gap-1 cursor-pointer"
                title="保存排版"
              >
                <Save size={13} />
                <span>保存</span>
              </button>
            )}

            {/* 嵌入模式下的容器级全屏切换 */}
            {mode !== 'fullscreen' && mode !== 'modal' && (
              <button
                type="button"
                onClick={() => setIsInternalFullscreen((prev) => !prev)}
                className="p-1.5 rounded-lg text-[#080F35]/58 hover:text-[#080F35] hover:bg-[#E8EFFF] transition-colors ml-1 cursor-pointer"
                title={isInternalFullscreen ? '退出全屏' : '全屏展示'}
              >
                {isInternalFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
            )}

            {/* 关闭按钮 (在 Modal 或配置了 onClose 时有效) */}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#080F35]/45 hover:text-[#080F35]/72 hover:bg-[#E8EFFF] transition-colors ml-1 cursor-pointer"
                title="关闭"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 核心画布画板呈现 */}
      <div className="flex-1 w-full h-full relative overflow-hidden">
        <FreeformCanvas
          ref={innerCanvasRef}
          canvasId={canvasId}
          storageKey={storageKey}
          initialState={value || initialState}
          onSaveCanvasState={(id, st) => onSave?.(st)}
          onStateChange={onChange}
          isFullScreenMode={mode === 'fullscreen' || isInternalFullscreen}
          readOnly={readOnly}
          showToolbar={showToolbar}
          showZoomControls={showZoomControls}
          enabledTools={enabledTools}
          extraToolbarActions={extraToolbarActions}
          journalEntries={journalEntries}
          onOpenAddJournal={onOpenAddJournal}
        />
      </div>
    </div>
  );
});

ReusableCanvas.displayName = 'ReusableCanvas';
