/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 全局任意位置极致顺滑可拖拽扇形快捷工具坞 (High-Performance Draggable FanSpeedDial)
 * 极致流畅度优化：
 * 1. 采用 requestAnimationFrame (rAF) 帧同步与直接 DOM 赋值，彻底消除拖拽过程中的 React 频繁重渲与重排；
 * 2. 拖拽期间全局禁用 transition 过渡动画，实现 120fps/144fps 零延迟绝对跟手；
 * 3. 硬件级 setPointerCapture 指针捕获，防止甩鼠丢帧；
 * 4. 智能方位识别：根据停驻屏幕象限自动调整扇形展开角度（向屏幕内侧展开，绝不出界）；
 * 5. 智能区分轻击与拖动：单击直达系统设置，长按/拖动即平滑挪动，双击快捷重置回右下角。
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Settings,
  Bot,
  PenTool,
  NotebookPen,
  Search,
} from 'lucide-react';
import { CanvasToolModal } from '../canvas/CanvasToolModal';
import { AgentChatToolModal } from '../chat/AgentChatToolModal';
import { KnowledgeDraftModal } from '../knowledgeDraft/KnowledgeDraftModal';
import { XuanmenWendaoLogo } from '../brand/XuanmenWendaoLogo';
import { TaixuanYanzhenLogo } from '../brand/TaixuanYanzhenLogo';
import { TaixuanShoujiLogo } from '../brand/CangzhiLogo';

export interface FanSpeedDialProps {
  /** 当前激活视图 */
  activeTab?: string;
  /** 路由切换回调 */
  onNavigate?: (tabName: string) => void;
  /** 打开全局快捷检索指令面板 */
  onOpenSearch?: () => void;
  /** 藏知草稿箱成功归档回调 */
  onSavedToKnowledgeBase?: (docId: string, kbId: string) => void;
  /** 全局 Toast 提示通知 */
  onToast?: (msg: string) => void;
  /** 自定义外层样式 */
  className?: string;
}

interface DialItem {
  id: string;
  title: string;
  hotkey: string;
  icon: React.ReactNode;
  gradientClass: string;
  shadowClass: string;
  badgePingColor: string;
  badgeDotColor: string;
  angle: number; // 极坐标角度（度数，0°到90°基准）
  radius: number; // 距离主按钮中心的半径（px）
  onClick: () => void;
  /** 是否跟母图标一样纯透明悬浮、无方块背景 */
  isTransparentFloating?: boolean;
  /** 动态极光呼吸晕染背光样式 */
  glowClass?: string;
}

const STORAGE_KEY = 'taixuan_speed_dial_position_v2';
const BUTTON_SIZE = 54;
const PADDING_EDGE = 16;

export const FanSpeedDial: React.FC<FanSpeedDialProps> = ({
  activeTab,
  onNavigate,
  onOpenSearch,
  onSavedToKnowledgeBase,
  onToast,
  className = '',
}) => {
  // 扇形开扇状态
  const [isOpen, setIsOpen] = useState(false);

  // 拖拽静止停驻坐标（null 表示默认使用 CSS fixed top-1.5 right-6 右上角停驻）
  const [position, setPosition] = useState<{ x: number; y: number } | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return { x: parsed.x, y: parsed.y };
        }
      }
    } catch {
      // 忽略存储读取异常
    }
    return null;
  });

  const [isDragging, setIsDragging] = useState(false);

  // 各独立工具模态窗开启状态
  const [isCanvasOpen, setIsCanvasOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isDraftOpen, setIsDraftOpen] = useState(false);

  // DOM 引用
  const asideRef = useRef<HTMLElement | null>(null);

  // 鼠标离开时的防抖定时器
  const closeTimerRef = useRef<number | null>(null);

  // 拖拽高性能控制引用（rAF与原生高频计算，完全绕过 React 状态更新循环）
  const dragInfoRef = useRef<{
    startX: number;
    startY: number;
    initialX: number;
    initialY: number;
    hasMoved: boolean;
  } | null>(null);

  const rafIdRef = useRef<number | null>(null);
  const nextPosRef = useRef<{ x: number; y: number } | null>(null);

  // 区分拖拽结束与单纯点击的锁
  const justDraggedRef = useRef<boolean>(false);

  // 清除防抖定时器
  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  // 鼠标移入扇区（主按钮或展开区）：非拖拽状态下立即开扇
  const handleMouseEnter = useCallback(() => {
    if (isDragging || dragInfoRef.current?.hasMoved) return;
    clearCloseTimer();
    setIsOpen(true);
  }, [clearCloseTimer, isDragging]);

  // 鼠标移出扇区：延迟 300ms 收拢
  const handleMouseLeave = useCallback(() => {
    if (isDragging || dragInfoRef.current?.hasMoved) return;
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, 300);
  }, [clearCloseTimer, isDragging]);

  // 母按钮点击事件：如果刚才发生了拖拽，则不响应点击；否则打开设置页面
  const handleMainButtonClick = useCallback(() => {
    if (justDraggedRef.current) {
      justDraggedRef.current = false;
      return;
    }
    setIsOpen(false);
    if (onNavigate) {
      onNavigate('settings');
    }
  }, [onNavigate]);

  // 双击母按钮快捷重置回右上角默认位置
  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    localStorage.removeItem(STORAGE_KEY);
    setPosition(null);
    setIsOpen(false);

    if (asideRef.current) {
      asideRef.current.style.left = '';
      asideRef.current.style.bottom = '';
      asideRef.current.style.top = '5px';
      asideRef.current.style.right = '24px';
    }

    if (onToast) {
      onToast('太玄中枢已重置回右上角');
    }
  }, [onToast]);

  // 窗口尺寸变化时，确保拖拽停驻点不超出可视屏幕
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => {
        if (!prev) return null;
        const maxX = Math.max(PADDING_EDGE, window.innerWidth - BUTTON_SIZE - PADDING_EDGE);
        const maxY = Math.max(PADDING_EDGE, window.innerHeight - BUTTON_SIZE - PADDING_EDGE);
        const clampedX = Math.min(Math.max(PADDING_EDGE, prev.x), maxX);
        const clampedY = Math.min(Math.max(PADDING_EDGE, prev.y), maxY);
        if (clampedX === prev.x && clampedY === prev.y) return prev;
        return { x: clampedX, y: clampedY };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 全局快捷键监听支持 (Alt+C, Alt+A, Alt+D/N)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'c') {
          e.preventDefault();
          setIsCanvasOpen((prev) => !prev);
        } else if (key === 'a') {
          e.preventDefault();
          setIsChatOpen((prev) => !prev);
        } else if (key === 'd' || key === 'n') {
          e.preventDefault();
          setIsDraftOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 组件卸载时清理定时器与动画帧
  useEffect(() => {
    return () => {
      clearCloseTimer();
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, [clearCloseTimer]);

  // 极致流畅的硬件加速拖拽实现
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return; // 仅响应鼠标左键或主触点

    const aside = asideRef.current;
    if (!aside) return;

    // 捕获指针，防止极速拖拽时脱手
    const targetElement = e.currentTarget as HTMLElement;
    try {
      targetElement.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const rect = aside.getBoundingClientRect();
    dragInfoRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialX: rect.left,
      initialY: rect.top,
      hasMoved: false,
    };

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (!dragInfoRef.current) return;
      const dx = moveEvent.clientX - dragInfoRef.current.startX;
      const dy = moveEvent.clientY - dragInfoRef.current.startY;

      // 移动超过 4px 判定为正式拖拽
      if (!dragInfoRef.current.hasMoved && Math.hypot(dx, dy) > 4) {
        dragInfoRef.current.hasMoved = true;
        justDraggedRef.current = true;
        setIsDragging(true);
        setIsOpen(false); // 拖拽时收拢扇形，视觉专注

        // 拖拽进行时切断过渡动画，启用硬件加速
        if (aside) {
          aside.style.transition = 'none';
          aside.style.willChange = 'left, top';
        }
      }

      if (dragInfoRef.current.hasMoved) {
        const minX = PADDING_EDGE;
        const maxX = window.innerWidth - BUTTON_SIZE - PADDING_EDGE;
        const minY = PADDING_EDGE;
        const maxY = window.innerHeight - BUTTON_SIZE - PADDING_EDGE;

        const nextX = Math.min(Math.max(minX, dragInfoRef.current.initialX + dx), maxX);
        const nextY = Math.min(Math.max(minY, dragInfoRef.current.initialY + dy), maxY);

        nextPosRef.current = { x: nextX, y: nextY };

        // 使用 requestAnimationFrame 同步屏幕刷新率，避免逐像素触发重绘
        if (rafIdRef.current === null) {
          rafIdRef.current = requestAnimationFrame(() => {
            if (aside && nextPosRef.current) {
              aside.style.left = `${nextPosRef.current.x}px`;
              aside.style.top = `${nextPosRef.current.y}px`;
              aside.style.bottom = 'auto';
              aside.style.right = 'auto';
            }
            rafIdRef.current = null;
          });
        }
      }
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      try {
        targetElement.releasePointerCapture(upEvent.pointerId);
      } catch {
        // ignore
      }

      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);

      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }

      if (aside) {
        aside.style.transition = '';
        aside.style.willChange = 'auto';
      }

      if (dragInfoRef.current?.hasMoved && nextPosRef.current) {
        const finalPos = nextPosRef.current;
        setPosition(finalPos);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(finalPos));
        } catch {
          // ignore
        }

        // 短暂阻止 click 事件，防止松手时误点进系统设置
        setTimeout(() => {
          justDraggedRef.current = false;
        }, 80);
      } else {
        justDraggedRef.current = false;
      }

      setIsDragging(false);
      dragInfoRef.current = null;
      nextPosRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  }, []);

  // 计算当前母按钮所在屏幕象限（靠左/靠右，靠上/靠下）
  // 用于智能确定扇形展开方向，保证永远朝向屏幕内侧展开，绝不出界
  const { isLeft, isTop } = useMemo(() => {
    if (typeof window === 'undefined') return { isLeft: false, isTop: true };
    // 默认右上角坐标判定：currentX 为屏幕右侧，currentY 为屏幕顶部 (y=32)
    const currentX = position ? position.x + BUTTON_SIZE / 2 : window.innerWidth - 51;
    const currentY = position ? position.y + BUTTON_SIZE / 2 : 32;
    return {
      isLeft: currentX < window.innerWidth / 2,
      isTop: currentY < window.innerHeight / 2,
    };
  }, [position]);

  const dirX = isLeft ? 1 : -1; // 靠左向右展开 (+1)，靠右向左展开 (-1)
  const dirY = isTop ? 1 : -1;  // 靠上向下展开 (+1)，靠下向上展开 (-1)

  // 扇形子项配置：圆弧半径 152px，展开角度从 84° 至 9°
  const dialItems: DialItem[] = useMemo(() => {
    const RADIUS = 152;
    return [
      {
        id: 'canvas',
        title: '随手白板',
        hotkey: 'Alt+C',
        isTransparentFloating: true,
        glowClass: 'bg-gradient-to-tr from-[#0131CD]/35 via-[#0131CD]/25 to-[#0131CD]/35',
        icon: (
          <div className="w-11 h-11 flex items-center justify-center transition-all duration-500 ease-out group-hover:rotate-45 group-hover:scale-110 filter drop-shadow-[0_4px_10px_rgba(1, 49, 205,0.35)] group-hover:drop-shadow-[0_0_18px_rgba(1, 49, 205,0.85)]">
            <TaixuanYanzhenLogo size={42} title="随手白板" />
          </div>
        ),
        gradientClass: '',
        shadowClass: '',
        badgePingColor: 'bg-[#C9C5FF]',
        badgeDotColor: 'bg-[#0131CD]',
        angle: 84, // 正偏垂直轴
        radius: RADIUS,
        onClick: () => {
          setIsCanvasOpen(true);
          setIsOpen(false);
        },
      },
      {
        id: 'chat',
        title: '玄门问道',
        hotkey: 'Alt+A',
        isTransparentFloating: true,
        glowClass: 'bg-gradient-to-tr from-[#0131CD]/35 via-[#C9C5FF]/25 to-[#0131CD]/35',
        icon: (
          <div className="w-11 h-11 flex items-center justify-center transition-all duration-500 ease-out group-hover:-translate-y-1 group-hover:scale-110 filter drop-shadow-[0_4px_10px_rgba(8, 15, 53,0.3)] group-hover:drop-shadow-[0_0_18px_rgba(1, 49, 205, 0.85)]">
            <XuanmenWendaoLogo size={42} title="玄门问道" />
          </div>
        ),
        gradientClass: '',
        shadowClass: '',
        badgePingColor: 'bg-[#C9C5FF]',
        badgeDotColor: 'bg-[#0131CD]',
        angle: 59, // 斜内侧高位
        radius: RADIUS,
        onClick: () => {
          setIsChatOpen(true);
          setIsOpen(false);
        },
      },
      {
        id: 'draft',
        title: '手记草稿',
        hotkey: 'Alt+D',
        isTransparentFloating: true,
        glowClass: 'bg-gradient-to-tr from-[#E8EFFF] via-[#E8EFFF] to-[#0131CD]/35',
        icon: (
          <div className="w-11 h-11 flex items-center justify-center transition-all duration-500 ease-out group-hover:rotate-6 group-hover:scale-110 filter drop-shadow-[0_4px_10px_rgba(8, 15, 53,0.3)] group-hover:drop-shadow-[0_0_18px_rgba(1, 49, 205, 0.85)]">
            <TaixuanShoujiLogo size={42} title="手记草稿" />
          </div>
        ),
        gradientClass: '',
        shadowClass: '',
        badgePingColor: 'bg-[#B9FC01]',
        badgeDotColor: 'bg-[#B9FC01]',
        angle: 34, // 斜内侧中低位
        radius: RADIUS,
        onClick: () => {
          setIsDraftOpen(true);
          setIsOpen(false);
        },
      },
      {
        id: 'search',
        title: '指令中心',
        hotkey: '⌘K / Ctrl+K',
        isTransparentFloating: false,
        icon: <Search size={22} className="transition-transform group-hover:scale-110" />,
        gradientClass: 'from-[#C9C5FF] via-[#C9C5FF] to-[#080F35]',
        shadowClass: 'shadow-[#080F35]/35 hover:shadow-[#080F35]/60',
        badgePingColor: 'bg-[#C9C5FF]',
        badgeDotColor: 'bg-[#C9C5FF]',
        angle: 9, // 偏水平轴
        radius: RADIUS,
        onClick: () => {
          if (onOpenSearch) onOpenSearch();
          setIsOpen(false);
        },
      },
    ];
  }, [onOpenSearch]);

  // 定位计算：若无自定义拖拽坐标则默认固定在 Header 右上角 (top: 5px, right: 24px)
  const containerStyle: React.CSSProperties = position
    ? {
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
        touchAction: 'none',
      }
    : {
        position: 'fixed',
        top: '5px',
        right: '24px',
        touchAction: 'none',
      };

  return (
    <>
      {/* 扇形控制台悬浮包裹容器 (可全局拖拽，默认停驻在右上角 Header 区域) */}
      <aside
        ref={asideRef}
        aria-label="快捷工具坞与系统设置"
        style={containerStyle}
        className={`z-50 select-none ${className} ${isDragging ? 'pointer-events-auto cursor-grabbing' : ''}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {/* 开扇背景装饰：极光光弧与虚线导轨 (根据停留象限自适应翻转) */}
        <div
          className={`absolute pointer-events-none transition-all duration-500 ease-out ${
            isOpen && !isDragging ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
          }`}
          style={{
            width: '220px',
            height: '220px',
            right: isLeft ? 'auto' : '27px',
            left: isLeft ? '27px' : 'auto',
            bottom: isTop ? 'auto' : '27px',
            top: isTop ? '27px' : 'auto',
            transformOrigin: `${isLeft ? 'left' : 'right'} ${isTop ? 'top' : 'bottom'}`,
            transform: `scale(${isLeft ? -1 : 1}, ${isTop ? -1 : 1})`,
          }}
        >
          {/* 扇面柔和极光渐变晕染 */}
          <div
            className="absolute inset-0 rounded-tl-full blur-2xl pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at bottom right, rgba(1, 49, 205, 0.22), rgba(1, 49, 205, 0.15), transparent 75%)',
            }}
          />

          {/* SVG 152px 大半径扇形外弧光线轨迹 */}
          <svg className="w-full h-full overflow-visible" viewBox="0 0 220 220">
            <defs>
              <linearGradient id="fanArcGradLg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#C9C5FF" stopOpacity="0.6" />
                <stop offset="50%" stopColor="#C9C5FF" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#0131CD" stopOpacity="0.4" />
              </linearGradient>
            </defs>
            <path
              d="M 68,220 A 152,152 0 0,0 220,68"
              fill="none"
              stroke="url(#fanArcGradLg)"
              strokeWidth="2"
              strokeDasharray="5 5"
              className="animate-pulse"
            />
          </svg>
        </div>

        {/* 鼠标移动安全感应热区 (跟随方向展开) */}
        {isOpen && !isDragging && (
          <div
            className="absolute w-60 h-60 pointer-events-auto"
            style={{
              zIndex: 1,
              right: isLeft ? 'auto' : 0,
              left: isLeft ? 0 : 'auto',
              bottom: isTop ? 'auto' : 0,
              top: isTop ? 0 : 'auto',
            }}
          />
        )}

        {/* 扇形散开的各个子功能按钮 */}
        <div className="relative" style={{ zIndex: 2 }}>
          {dialItems.map((item, index) => {
            // 极坐标换算为直角坐标偏移量 (原点在母按钮中心，智能判断方向)
            const rad = (item.angle * Math.PI) / 180;
            const x = Math.round(dirX * Math.cos(rad) * item.radius);
            const y = Math.round(dirY * Math.sin(rad) * item.radius);

            // 开扇状态下的动画延时
            const delay = isOpen ? `${index * 35}ms` : `${(dialItems.length - 1 - index) * 20}ms`;

            return (
              <div
                key={item.id}
                className="absolute flex items-center justify-center pointer-events-none"
                style={{
                  right: isLeft ? 'auto' : 0,
                  left: isLeft ? 0 : 'auto',
                  bottom: isTop ? 'auto' : 0,
                  top: isTop ? 0 : 'auto',
                  transform: isOpen && !isDragging
                    ? `translate(${x}px, ${y}px) scale(1) rotate(0deg)`
                    : 'translate(0px, 0px) scale(0.2) rotate(-60deg)',
                  opacity: isOpen && !isDragging ? 1 : 0,
                  transition: `transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s ease, box-shadow 0.2s ease`,
                  transitionDelay: delay,
                  pointerEvents: isOpen && !isDragging ? 'auto' : 'none',
                }}
              >
                {/* 悬浮子按钮：尺寸 48px × 48px */}
                <div className="relative group">
                  {item.isTransparentFloating ? (
                    /* 与母图标一致：纯透明悬浮立体徽标，无方块背景，动态极光呼吸晕染背光，微旋转悬浮动效 */
                    <button
                      type="button"
                      onClick={item.onClick}
                      className="group/sub relative flex items-center justify-center w-12 h-12 rounded-full bg-transparent p-0 border-0 outline-none select-none transition-all duration-300 cursor-pointer hover:scale-115 active:scale-95"
                      title={`${item.title} (${item.hotkey})`}
                      aria-label={item.title}
                    >
                      {/* 动态极光呼吸晕染光环（透明浮空背光，呼吸微光感） */}
                      <span
                        className={`absolute inset-0 rounded-full ${item.glowClass || 'bg-[#0131CD]/25'} blur-lg pointer-events-none transition-all duration-500 opacity-60 group-hover/sub:opacity-100 group-hover/sub:scale-125 animate-pulse`}
                      />

                      {/* 纯透明矢量 Logo 实体 */}
                      <div className="relative z-10 w-full h-full flex items-center justify-center">
                        {item.icon}
                      </div>

                      {/* 右上角精致小光点 */}
                      <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3 z-20">
                        <span
                          className={`relative inline-flex rounded-full h-3 w-3 ${item.badgeDotColor} border-2 border-white shadow-sm`}
                        />
                      </span>
                    </button>
                  ) : (
                    /* 指令中心：保留高辨识度亮橙色微渐变功能方块 */
                    <button
                      type="button"
                      onClick={item.onClick}
                      className={`relative flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr ${item.gradientClass} text-white shadow-xl ${item.shadowClass} hover:scale-110 active:scale-95 transition-all cursor-pointer`}
                      title={`${item.title} (${item.hotkey})`}
                      aria-label={item.title}
                    >
                      {item.icon}

                      {/* 右上角精致小光点 */}
                      <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span
                          className={`relative inline-flex rounded-full h-3 w-3 ${item.badgeDotColor} border-2 border-white shadow-sm`}
                        />
                      </span>
                    </button>
                  )}

                  {/* 悬浮气泡提示标签 (Tooltip 根据左右边界智能定位) */}
                  <div
                    className={`absolute top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl bg-slate-900/90 backdrop-blur-md text-white text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-200 z-50 flex items-center gap-2 shadow-2xl border border-white/10 ${
                      isLeft
                        ? 'left-full ml-3 translate-x-1 group-hover:translate-x-0'
                        : 'right-full mr-3 -translate-x-1 group-hover:translate-x-0'
                    }`}
                  >
                    <span className="text-[13px]">{item.title}</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-white/15 text-[11px] text-slate-200 font-mono">
                      {item.hotkey}
                    </span>
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 border-4 border-transparent ${
                        isLeft ? 'right-full border-r-slate-900/90' : 'left-full border-l-slate-900/90'
                      }`}
                    />
                  </div>
                </div>
              </div>
            );
          })}

          {/* 核心母按钮：54px × 54px 太玄 Logo 透明悬浮母星，主体完全占据方格空间，背景纯透明，支持丰富动效 */}
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onClick={handleMainButtonClick}
            onDoubleClick={handleDoubleClick}
            className={`group relative flex items-center justify-center rounded-full bg-transparent p-0 border-0 outline-none select-none ${
              isDragging
                ? '!transition-none cursor-grabbing scale-105 filter drop-shadow-[0_0_16px_rgba(1, 49, 205, 0.85)]'
                : 'transition-all duration-300 cursor-grab active:cursor-grabbing hover:scale-110 active:scale-95 filter drop-shadow-[0_4px_12px_rgba(8, 15, 53,0.22)] hover:drop-shadow-[0_6px_18px_rgba(1, 49, 205, 0.55)]'
            }`}
            style={{ width: `${BUTTON_SIZE}px`, height: `${BUTTON_SIZE}px`, touchAction: 'none' }}
            title="太玄中枢 · 单击打开设置 / 悬停展开工具 / 按住拖拽位置 / 双击重置"
            aria-label="快捷工具坞与系统设置"
            aria-expanded={isOpen}
          >
            {/* 动态极光呼吸晕染光环（透明浮空背光） */}
            <span
              className={`absolute inset-0 rounded-full bg-gradient-to-tr from-[#0131CD]/25 via-[#0131CD]/20 to-[#0131CD]/25 blur-lg pointer-events-none transition-opacity duration-500 ${
                isOpen || isDragging ? 'opacity-90 animate-pulse' : 'opacity-0 group-hover:opacity-75'
              }`}
            />

            {/* 太玄核心矢量 Logo 徽标 (主体完全占据方格空间，支持轨道自转、开扇旋转、晶核脉冲动效) */}
            <div
              className={`relative z-10 w-full h-full flex items-center justify-center transition-transform duration-500 ease-out ${
                isDragging ? 'scale-105' : isOpen ? 'rotate-90 scale-105' : 'group-hover:rotate-12'
              }`}
            >
              <svg viewBox="0 0 512 512" className="w-full h-full overflow-visible select-none pointer-events-none">
                <defs>
                  {/* 钛金曜岩深灰渐变 (表层翼流) */}
                  <linearGradient id="fsd-blade-gray" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#080F35" />
                    <stop offset="50%" stopColor="rgba(8, 15, 53, 0.86)" />
                    <stop offset="100%" stopColor="rgba(8, 15, 53, 0.58)" />
                  </linearGradient>

                  {/* 极光天青蔚蓝渐变 (下层翼流) */}
                  <linearGradient id="fsd-blade-blue" x1="100%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#0131CD" />
                    <stop offset="50%" stopColor="#0131CD" />
                    <stop offset="100%" stopColor="#C9C5FF" />
                  </linearGradient>

                  {/* 柔和空间投射阴影 */}
                  <filter id="fsd-depth-shadow" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#080F35" floodOpacity="0.22" />
                  </filter>

                  {/* 晶核微光泛光 */}
                  <filter id="fsd-core-glow" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                </defs>

                <g id="fsd-taixuan-mark" transform="translate(256, 256) scale(1.42)">
                  {/* 1. 外层天体测度轨道微刻度环 (鼠标悬停时自转 90°，开扇时同步公转 180°) */}
                  <g
                    className={`transition-transform duration-700 ease-out origin-center ${
                      isOpen ? 'rotate-180' : 'group-hover:rotate-90'
                    }`}
                    opacity="0.45"
                  >
                    <circle cx="0" cy="0" r="172" fill="none" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="1.2" strokeDasharray="3 8" />
                    <circle cx="0" cy="0" r="142" fill="none" stroke="#0131CD" strokeWidth="1.2" strokeDasharray="2 6" />
                    {/* 四向准星 */}
                    <circle cx="0" cy="-172" r="3" fill="#C9C5FF" />
                    <circle cx="0" cy="172" r="3" fill="#C9C5FF" />
                    <circle cx="-172" cy="0" r="3" fill="#C9C5FF" />
                    <circle cx="172" cy="0" r="3" fill="#C9C5FF" />
                  </g>

                  {/* 2. 下层翼流：极光天青蔚蓝拓扑翼 */}
                  <g filter="url(#fsd-depth-shadow)">
                    <path
                      d="M 0,168 C -75,168 -135,120 -148,50 C -154,18 -130,-12 -95,-12 C -65,-12 -42,8 -32,32 C -22,58 2,74 34,74 C 74,74 112,42 120,-4 C 124,38 92,108 36,146 C 22,156 10,168 0,168 Z"
                      fill="url(#fsd-blade-blue)"
                    />
                    <path
                      d="M 0,-168 C 75,-168 135,-120 148,-50 C 154,-18 130,12 95,12 C 65,12 42,-8 32,-32 C 22,-58 -2,-74 -34,-74 C -74,-74 -112,-42 -120,4 C -124,-38 -92,-108 -36,-146 C -22,-156 -10,-168 0,-168 Z"
                      fill="url(#fsd-blade-blue)"
                    />
                  </g>

                  {/* 3. 表层翼流：深灰钛金交错翼 */}
                  <g filter="url(#fsd-depth-shadow)">
                    <path
                      d="M 168,0 C 168,75 120,135 50,148 C 18,154 -12,130 -12,95 C -12,65 8,42 32,32 C 58,22 74,-2 74,-34 C 74,-74 42,-112 -4,-120 C 38,-124 108,-92 146,-36 C 156,-22 168,-10 168,0 Z"
                      fill="url(#fsd-blade-gray)"
                    />
                    <path
                      d="M -168,0 C -168,-75 -120,-135 -50,-148 C -18,-154 12,-130 12,-95 C 12,-65 -8,-42 -32,-32 C -58,-22 -74,2 -74,34 C -74,74 -42,112 4,120 C -38,124 -108,92 -146,36 C -156,22 -168,10 -168,0 Z"
                      fill="url(#fsd-blade-gray)"
                    />
                  </g>

                  {/* 4. 内部聚光腔室底座 */}
                  <circle cx="0" cy="0" r="32" fill="#FFFFFF" stroke="#C9C5FF" strokeWidth="2" />

                  {/* 5. 核心天青八芒星量子晶核 (持续呼吸脉冲) */}
                  <g filter="url(#fsd-core-glow)" className="animate-pulse">
                    <polygon points="0,-40 10,-10 40,0 10,10 0,40 -10,10 -40,0 -10,-10" fill="#0131CD" />
                    <polygon points="0,-24 7,-7 24,0 7,7 0,24 -7,7 -24,0 -7,-7" fill="#080F35" />
                    <circle cx="0" cy="0" r="5" fill="#FFFFFF" />
                    <circle cx="0" cy="0" r="2.5" fill="#0131CD" />
                  </g>
                </g>
              </svg>
            </div>
          </button>
        </div>
      </aside>

      {/* 呼出的独立白板弹窗 */}
      <CanvasToolModal
        isOpen={isCanvasOpen}
        onClose={() => setIsCanvasOpen(false)}
        title="随手白板 · 灵感草图工具"
        storageKey="hk_global_scratch_canvas_v1"
      />

      {/* 呼出的独立对话智能体弹窗 */}
      <AgentChatToolModal
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        title="星图智言 · 对话智能体"
        onNavigate={onNavigate}
      />

      {/* 呼出的独立藏知随手草稿箱弹窗 */}
      <KnowledgeDraftModal
        isOpen={isDraftOpen}
        onClose={() => setIsDraftOpen(false)}
        title="藏知速记 · 随手草稿箱"
        storageKey="starmap_knowledge_draft_scratch_v1"
        onSavedToKnowledgeBase={onSavedToKnowledgeBase}
        onNavigate={onNavigate}
      />
    </>
  );
};

FanSpeedDial.displayName = 'FanSpeedDial';
