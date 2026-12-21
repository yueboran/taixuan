/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 通用多方向与右下角缩放控制器包装器 (ResizableBlockBox)
 * 专门服务于图片、表格等大文档流块级节点：
 * 1. 左右方向拖动（左边、右边中点手柄）调整宽度；
 * 2. 上下方向拖动（顶边、底边中点手柄）调整高度；
 * 3. 右下角（以及四角）手柄自由/等比拖动调整大小；
 * 4. 拖动过程中实时展示尺寸指示药丸（如 640 × 380 px）；
 * 5. 双击右下角手柄可快速恢复 100% 默认尺寸。
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';

export type ResizeHandleType = 'se' | 'e' | 's' | 'w' | 'n' | 'nw' | 'ne' | 'sw';

interface ResizableBlockBoxProps {
  id?: string;
  width?: string | number;
  height?: string | number;
  align?: 'left' | 'center' | 'right';
  lockRatio?: boolean;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  onResizeEnd: (finalWidth: string, finalHeight: string) => void;
  children: (props: {
    containerRef: React.RefObject<HTMLDivElement | null>;
    style: React.CSSProperties;
    isResizing: boolean;
    isSelected: boolean;
  }) => React.ReactNode;
  isEditing?: boolean;
  onToggleEdit?: (editing: boolean) => void;
  topToolbar?: React.ReactNode;
  bottomCaption?: React.ReactNode;
  autoHeight?: boolean; // 是否开启自适应高度模式（禁止内部纵向滚动裁切）
  scale?: number; // 整体视觉缩放比例 (0.45 ~ 1.5)，与 onScaleEnd 搭配使用
  onScaleEnd?: (finalWidth: string, finalScale: number) => void; // 支持无滚动条的整体等比/纵向缩放回调
  className?: string;
}

export const ResizableBlockBox: React.FC<ResizableBlockBoxProps> = ({
  id,
  width = '100%',
  height = 'auto',
  align = 'center',
  lockRatio = false,
  minWidth = 100,
  minHeight = 40,
  maxWidth = 1600,
  onResizeEnd,
  children,
  isEditing = false,
  onToggleEdit,
  topToolbar,
  bottomCaption,
  autoHeight = false,
  scale = 1,
  onScaleEnd,
  className = '',
}) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [isSelected, setIsSelected] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isResizing, setIsResizing] = useState<boolean>(false);
  const [displaySize, setDisplaySize] = useState<{ w: number; h: number; scale?: number } | null>(null);
  const [liveScale, setLiveScale] = useState<number>(scale);
  const liveScaleRef = useRef<number>(scale);

  useEffect(() => {
    setLiveScale(scale);
    liveScaleRef.current = scale;
  }, [scale]);

  // 点击空白区域取消选中
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setIsSelected(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // 对齐类名 (采用 w-full flex 布局彻底解决 inline-block 元素无法居中的问题)
  const alignConfig = {
    left: { outer: 'justify-start text-left', inner: 'items-start text-left' },
    center: { outer: 'justify-center text-center', inner: 'items-center text-center' },
    right: { outer: 'justify-end text-right', inner: 'items-end text-right' },
  }[align] || { outer: 'justify-center text-center', inner: 'items-center text-center' };

  // 核心多方向拖拽处理
  const handleStartResize = (handle: ResizeHandleType, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const boxEl = boxRef.current;
    if (!boxEl) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const rect = boxEl.getBoundingClientRect();
    const startW = rect.width;
    const startH = rect.height;
    const aspectRatio = startW / (startH || 1);

    const startScale = liveScaleRef.current || 1;
    setIsResizing(true);
    setIsSelected(true);
    setDisplaySize({ w: Math.round(startW), h: Math.round(startH), scale: startScale });

    const handleMouseMove = (moveEvent: MouseEvent) => {
      moveEvent.preventDefault();
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;

      let newW = startW;
      let newH = startH;

      // 1. 水平方向控制 (e / w / 四角)
      if (handle === 'e' || handle === 'se' || handle === 'ne') {
        newW = Math.max(minWidth, Math.min(maxWidth, Math.round(startW + deltaX)));
      } else if (handle === 'w' || handle === 'sw' || handle === 'nw') {
        newW = Math.max(minWidth, Math.min(maxWidth, Math.round(startW - deltaX)));
      }

      // 2. 垂直方向控制 (s / n / 四角)
      if (handle === 's' || handle === 'se' || handle === 'sw') {
        newH = Math.max(minHeight, Math.round(startH + deltaY));
      } else if (handle === 'n' || handle === 'ne' || handle === 'nw') {
        newH = Math.max(minHeight, Math.round(startH - deltaY));
      }

      // 3. 等比缩放联动 (若锁定长宽比且是四个角拖拽)
      if (lockRatio && (handle === 'se' || handle === 'sw' || handle === 'ne' || handle === 'nw')) {
        newH = Math.max(minHeight, Math.round(newW / aspectRatio));
      }

      // 4. 若处于无滚动条整体缩放模式 (onScaleEnd)，纵向或四角拖拽直接等比缩放内容比例 (zoom)
      if (onScaleEnd) {
        if (handle !== 'n' && handle !== 's') {
          boxEl.style.width = `${newW}px`;
        }
        let nextScale = startScale;
        if (handle !== 'e' && handle !== 'w') {
          const ratio = newH / (startH || 1);
          nextScale = Math.min(1.5, Math.max(0.45, Number((startScale * ratio).toFixed(2))));
          liveScaleRef.current = nextScale;
          setLiveScale(nextScale);
        }
        setDisplaySize({
          w: Math.round(handle === 'n' || handle === 's' ? startW : newW),
          h: Math.round(boxEl.getBoundingClientRect().height),
          scale: nextScale,
        });
        return;
      }

      // 实时驱动 DOM
      if (handle !== 'n' && handle !== 's') {
        boxEl.style.width = `${newW}px`;
      }
      if (!autoHeight && handle !== 'e' && handle !== 'w') {
        boxEl.style.height = `${newH}px`;
      }
      setDisplaySize({
        w: Math.round(newW),
        h: autoHeight ? Math.round(boxEl.getBoundingClientRect().height) : Math.round(newH),
      });
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      setIsResizing(false);
      setDisplaySize(null);

      const finalRect = boxEl.getBoundingClientRect();
      const originalWidth = typeof width === 'number' ? `${width}px` : width || '100%';
      const finalWStr = handle === 'n' || handle === 's'
        ? originalWidth
        : `${Math.round(finalRect.width)}px`;

      if (onScaleEnd) {
        onScaleEnd(finalWStr, liveScaleRef.current);
        return;
      }

      const finalHStr = autoHeight ? 'auto' : `${Math.round(finalRect.height)}px`;
      onResizeEnd(finalWStr, finalHStr);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // 双击右下角手柄恢复 100% 默认大小
  const handleDoubleClickReset = (e: React.MouseEvent) => {
    e.stopPropagation();
    const boxEl = boxRef.current;
    if (boxEl) {
      boxEl.style.width = '100%';
      boxEl.style.height = 'auto';
    }
    if (onScaleEnd) {
      liveScaleRef.current = 1;
      setLiveScale(1);
      onScaleEnd('100%', 1);
      return;
    }
    onResizeEnd('100%', 'auto');
  };

  const showHandles = isSelected || isHovered || isResizing || isEditing;

  return (
    <div className={`w-full flex ${alignConfig.outer} my-2 clear-both`}>
      <div
        className={`relative inline-flex flex-col ${alignConfig.inner} transition-all select-none group/resize-box ${className}`}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={() => {
          setIsSelected(true);
          if (onToggleEdit && !isEditing) onToggleEdit(true);
        }}
      >
        {/* 顶部工具栏槽位 (若有) */}
        {topToolbar}

        {/* 核心缩放容器包装 */}
        <div
          ref={boxRef}
          style={{
            width: width || '100%',
            height: !autoHeight && height && height !== 'auto' ? height : 'auto',
            maxWidth: '100%',
          }}
          className={`relative inline-block transition-shadow ${
            showHandles
              ? 'ring-2 ring-[#0131CD]/80 ring-offset-2 rounded-lg'
              : 'hover:ring-1 hover:ring-[#C9C5FF]/60 rounded-lg'
          }`}
        >
        {/* 尺寸指示器悬浮胶囊 (拖动缩放时实时浮现) */}
        {isResizing && displaySize && (
          <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-50 px-2.5 py-0.5 rounded-full bg-slate-900/95 text-white font-mono text-[11px] font-semibold shadow-lg backdrop-blur-xs flex items-center gap-1.5 pointer-events-none animate-in fade-in duration-100 whitespace-nowrap">
            <span>{displaySize.w}</span>
            <span className="text-slate-400">×</span>
            <span>{displaySize.h} px</span>
            {displaySize.scale !== undefined && displaySize.scale !== 1 && (
              <span className="text-[#E8EFFF] ml-0.5">({Math.round(displaySize.scale * 100)}%)</span>
            )}
          </div>
        )}

        {/* 内部元素渲染 */}
        {children({
          containerRef: boxRef,
          style: {
            width: '100%',
            height: !autoHeight && !onScaleEnd && height && height !== 'auto' ? '100%' : 'auto',
            zoom: onScaleEnd && liveScale !== 1 ? liveScale : undefined,
          } as React.CSSProperties,
          isResizing,
          isSelected: showHandles,
        })}

        {/* 8 个多方向缩放交互控制手柄 (hover 或选中时浮现) */}
        {showHandles && (
          <>
            {/* 1. 右下角主控手柄 (自由/等比双向缩放，用户核心诉求强化版) */}
            <div
              onMouseDown={(e) => handleStartResize('se', e)}
              onDoubleClick={handleDoubleClickReset}
              className="absolute -right-2 -bottom-2 w-4 h-4 rounded-sm bg-white border-2 border-[#0131CD] shadow-md cursor-nwse-resize hover:bg-[#E8EFFF] hover:scale-125 transition-transform z-30 flex items-center justify-center"
              title="按住拖动调整大小；双击恢复 100% 默认"
            >
              <div className="w-1.5 h-1.5 bg-[#0131CD] rounded-2xs" />
            </div>

            {/* 2. 右边中点手柄 (水平向右/向左调整宽度) */}
            <div
              onMouseDown={(e) => handleStartResize('e', e)}
              className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-6 rounded-full bg-white border-2 border-[#0131CD] shadow-sm cursor-ew-resize hover:bg-[#E8EFFF] hover:scale-125 transition-transform z-30"
              title="左右拖动调整宽度"
            />

            {/* 3. 底边中点手柄 (垂直向下/向上调整高度或整体比例) */}
            {(!autoHeight || !!onScaleEnd) && (
              <div
                onMouseDown={(e) => handleStartResize('s', e)}
                className="absolute left-1/2 -translate-x-1/2 -bottom-1.5 w-6 h-2.5 rounded-full bg-white border-2 border-[#0131CD] shadow-sm cursor-ns-resize hover:bg-[#E8EFFF] hover:scale-125 transition-transform z-30"
                title={onScaleEnd ? '上下拖动整体等比缩放（无滚动条）' : '上下拖动调整高度'}
              />
            )}

            {/* 4. 左边中点手柄 (水平向左/向右调整宽度) */}
            <div
              onMouseDown={(e) => handleStartResize('w', e)}
              className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-6 rounded-full bg-white border-2 border-[#0131CD] shadow-sm cursor-ew-resize hover:bg-[#E8EFFF] hover:scale-125 transition-transform z-30"
              title="左右拖动调整宽度"
            />

            {/* 5. 顶边中点手柄 (垂直向上/向下调整高度或整体比例) */}
            {(!autoHeight || !!onScaleEnd) && (
              <div
                onMouseDown={(e) => handleStartResize('n', e)}
                className="absolute left-1/2 -translate-x-1/2 -top-1.5 w-6 h-2.5 rounded-full bg-white border-2 border-[#0131CD] shadow-sm cursor-ns-resize hover:bg-[#E8EFFF] hover:scale-125 transition-transform z-30"
                title={onScaleEnd ? '上下拖动整体等比缩放（无滚动条）' : '上下拖动调整高度'}
              />
            )}

            {/* 6. 左下角手柄 */}
            <div
              onMouseDown={(e) => handleStartResize('sw', e)}
              className="absolute -left-1.5 -bottom-1.5 w-3 h-3 rounded-2xs bg-white border-2 border-[#0131CD] shadow-sm cursor-nesw-resize hover:scale-125 transition-transform z-30"
              title="拖动调整大小"
            />

            {/* 7. 右上角手柄 */}
            <div
              onMouseDown={(e) => handleStartResize('ne', e)}
              className="absolute -right-1.5 -top-1.5 w-3 h-3 rounded-2xs bg-white border-2 border-[#0131CD] shadow-sm cursor-nesw-resize hover:scale-125 transition-transform z-30"
              title="拖动调整大小"
            />

            {/* 8. 左上角手柄 */}
            <div
              onMouseDown={(e) => handleStartResize('nw', e)}
              className="absolute -left-1.5 -top-1.5 w-3 h-3 rounded-2xs bg-white border-2 border-[#0131CD] shadow-sm cursor-nwse-resize hover:scale-125 transition-transform z-30"
              title="拖动调整大小"
            />
          </>
        )}
      </div>

      {/* 底部题注与说明槽位 (若有) */}
      {bottomCaption}
      </div>
    </div>
  );
};
