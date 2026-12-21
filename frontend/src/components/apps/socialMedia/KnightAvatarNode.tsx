/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * AI 圆桌骑士透明交互按钮节点组件 (KnightButtonNode)
 * 1:1 对齐「万象归枢 · AI 代理矩阵」官方设计参考图规格：
 * 1. 紧凑高精立绘尺寸 (120~135px)，与中央大工作台形成完美主次构图；
 * 2. 选中态具有璀璨的深蓝流光光环、星芒扩散底座与高亮渐变紫蓝胶囊标签；
 * 3. 未选中态具有晶莹通透的白底磨砂微光胶囊标签；
 * 4. 严格遵循 metadata.json 黄金坐标覆盖 AI Logo。
 */

import React, { useState } from 'react';
import { Check, Zap, Loader2 } from 'lucide-react';

export interface KnightButtonNodeProps {
  id: string;
  name: string;
  shortTrait: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  isSelected?: boolean;
  isParallelSelected?: boolean;
  isExecuting?: boolean;
  executionStatus?: 'idle' | 'running' | 'completed';
  isOnline?: boolean;
  size?: number; // 骑士立绘尺寸，默认 152px (强化视觉冲击力)
  onClick?: () => void;
  className?: string;
}

export const KnightButtonNode: React.FC<KnightButtonNodeProps> = ({
  name,
  shortTrait,
  icon: Icon,
  isSelected = false,
  isParallelSelected = false,
  isExecuting = false,
  executionStatus = 'idle',
  isOnline = false,
  size = 152,
  onClick,
  className = '',
}) => {
  const [isHovered, setIsHovered] = useState(false);

  // 综合计算当前是否处于执行中或完成状态
  const isRunning = isExecuting || executionStatus === 'running';
  const isCompleted = executionStatus === 'completed';

  // 根据当前状态确定使用的动态/静态立绘素材
  let knightAsset = '/assets/round-table/animations/idle.webp';
  if (isRunning) {
    knightAsset = '/assets/round-table/animations/executing.webp';
  } else if (isSelected) {
    knightAsset = '/assets/round-table/animations/selected.webp';
  } else if (isHovered) {
    knightAsset = '/assets/round-table/states/hover.png';
  }

  // Logo 尺寸根据整体容器等比计算 (严格按照 16.9% 黄金比例)
  const logoPx = Math.max(22, Math.round(size * 0.169));

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`group relative flex flex-col items-center justify-center cursor-pointer select-none transition-all duration-300 outline-none p-3 rounded-3xl ${
        isSelected ? 'z-40 scale-105' : 'hover:scale-103'
      } ${className}`}
      style={{
        // 扩展整个骑士有效点击区域，彻底解决点不中的问题
        width: `${size + 28}px`,
        minHeight: `${size + 56}px`,
      }}
      title={`${name} 骑士（点击委任为主代理席位）`}
    >
      {/* 悬停与选中时的隐形热区背景高光扩散 */}
      <div
        className={`absolute inset-0 rounded-3xl transition-opacity duration-300 pointer-events-none ${
          isSelected
            ? 'bg-radial from-[#0131CD]/15 via-[#0131CD]/5 to-transparent opacity-100'
            : isHovered
            ? 'bg-radial from-[#E8EFFF]/25 to-transparent opacity-100'
            : 'opacity-0'
        }`}
      />

      {/* 骑士立绘外层光晕容器 */}
      <div className="relative flex items-center justify-center pointer-events-none">
        {/* 执行状态悬浮徽章 (位于立绘正上方，清晰醒目) */}
        {isRunning && (
          <div className="absolute -top-3.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#0131CD] to-[#0131CD] text-white text-[10px] font-black shadow-[0_4px_12px_rgba(1, 49, 205,0.5)] border border-[#C9C5FF]/80 flex items-center gap-1 z-50 animate-pulse">
            <Loader2 size={10} className="animate-spin text-white" />
            <span>执行中</span>
          </div>
        )}
        {isCompleted && !isRunning && (
          <div className="absolute -top-3.5 px-2.5 py-0.5 rounded-full bg-[#B9FC01] text-[#080F35] text-[10px] font-black shadow-[0_4px_12px_rgba(8, 15, 53, 0.4)] border border-[#080F35]/25/80 flex items-center gap-1 z-50">
            <Check size={10} strokeWidth={3} className="text-white" />
            <span>已完成</span>
          </div>
        )}

        {/* 选中态：双重璀璨深蓝流光光环 + 底座光斑扩散 */}
        {isSelected && (
          <>
            <div className="absolute inset-[-18px] rounded-full bg-gradient-to-tr from-[#0131CD]/50 via-[#0131CD]/40 to-transparent blur-lg animate-pulse" />
            <div className="absolute -bottom-3 w-[120%] h-[32px] rounded-full border border-[#0131CD]/70 bg-radial from-[#0131CD]/40 via-[#0131CD]/20 to-transparent blur-[3px]" />
          </>
        )}

        {/* 手动并行选中态：天蓝呼吸外环 */}
        {isParallelSelected && !isSelected && (
          <div className="absolute inset-[-12px] rounded-full border-2 border-[#0131CD]/80 bg-[#0131CD]/10 blur-[2px] animate-pulse" />
        )}

        {/* 悬停态：微光白雾与光圈 */}
        {isHovered && !isSelected && (
          <div className="absolute inset-[-10px] rounded-full bg-[#E8EFFF]/40 blur-md" />
        )}

        {/* 纯透明骑士立绘主体 */}
        <div
          className={`relative transition-all duration-300 ease-out transform ${
            isSelected
              ? 'scale-110 drop-shadow-[0_16px_32px_rgba(1, 49, 205,0.6)]'
              : isParallelSelected
              ? 'scale-106 drop-shadow-[0_12px_28px_rgba(1, 49, 205,0.5)]'
              : isHovered
              ? 'scale-106 drop-shadow-[0_10px_24px_rgba(1, 49, 205,0.4)]'
              : 'scale-100 drop-shadow-[0_6px_16px_rgba(8, 15, 53,0.2)] opacity-95 group-hover:opacity-100'
          }`}
          style={{ width: size, height: size }}
        >
          {/* 立绘图片 */}
          <img
            src={knightAsset}
            alt={`${name} 骑士`}
            className="w-full h-full object-contain pointer-events-none select-none transition-all duration-300"
            draggable={false}
            loading="eager"
          />

          {/* 黄金坐标覆盖在头盔面甲中心的 AI Logo 插槽 */}
          <div
            className="absolute rounded-full overflow-hidden flex items-center justify-center transition-transform duration-300 pointer-events-none"
            style={{
              left: '49.53%',
              top: '30.31%',
              width: '16.9%',
              height: '16.9%',
              transform: 'translate(-50%, -50%)',
              boxShadow: isSelected
                ? '0 0 16px rgba(1, 49, 205, 1), inset 0 0 4px rgba(255, 255, 255, 0.95)'
                : isParallelSelected
                ? '0 0 14px rgba(1, 49, 205, 0.9), inset 0 0 3px rgba(255, 255, 255, 0.9)'
                : isHovered
                ? '0 0 12px rgba(1, 49, 205, 0.85), inset 0 0 3px rgba(255, 255, 255, 0.9)'
                : '0 0 8px rgba(255, 255, 255, 0.8), inset 0 0 2px rgba(255, 255, 255, 0.85)',
            }}
          >
            <div className="w-full h-full flex items-center justify-center transform transition-transform duration-300 group-hover:scale-108">
              <Icon size={logoPx} className="!w-full !h-full !rounded-full" />
            </div>
          </div>
        </div>
      </div>

      {/* 底部胶囊标签：区分【自动选中主代理】与【手动多选并行代理】 */}
      <div
        className={`mt-2 flex items-center justify-center gap-1.5 transition-all duration-300 pointer-events-none ${
          isSelected
            ? 'px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#0131CD] via-[#0131CD] to-[#0131CD] text-white shadow-lg shadow-[#0131CD]/40 border border-[#C9C5FF]/50 scale-105'
            : isParallelSelected
            ? 'px-3 py-1 rounded-full bg-[#E8EFFF]/95 backdrop-blur-md border-2 border-[#0131CD] text-[#0131CD] shadow-sm'
            : 'px-3 py-1 rounded-full bg-white/95 backdrop-blur-md border border-[#C9C5FF]/90 shadow-2xs group-hover:bg-white group-hover:border-[#C9C5FF] group-hover:shadow-xs'
        }`}
      >
        {/* 状态指示小圆点：已授权显示绿色，未授权显示灰色 */}
        <span
          className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
            isOnline
              ? isSelected
                ? 'bg-[#B9FC01] ring-2 ring-[#C9C5FF]/80 animate-pulse shadow-[0_0_8px_rgba(185, 252, 1, 0.9)]'
                : 'bg-[#B9FC01] shadow-[0_0_6px_rgba(8, 15, 53, 0.7)]'
              : isSelected
              ? 'bg-[#080F35] ring-2 ring-white/60'
              : 'bg-[#080F35]'
          }`}
          title={isOnline ? '已授权登录' : '未授权登录'}
        />

        {/* 骑士名称 */}
        <span
          className={`text-[12.5px] font-black tracking-tight whitespace-nowrap ${
            isSelected
              ? 'text-white'
              : isParallelSelected
              ? 'text-[#0131CD]'
              : 'text-[#080F35] group-hover:text-[#0131CD]'
          }`}
        >
          {name}
        </span>

        {/* 标识微标：主选 vs 并行 */}
        {isSelected ? (
          <span className="px-1 py-0.2 rounded text-[9px] font-black bg-white/20 text-white ml-0.5">
            主
          </span>
        ) : isParallelSelected ? (
          <span className="px-1 py-0.2 rounded text-[9px] font-black bg-[#E8EFFF] text-[#0131CD] ml-0.5 flex items-center gap-0.5">
            <Check size={8} strokeWidth={3} />
            并行
          </span>
        ) : null}
      </div>
    </div>
  );
};
