/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄大殿 · 4:3 紧凑型精品能力卡片 (Premium Capability Card)
 * 严格按照最新设计指令：
 * 1. 黄金纵横比：默认 4:3 (420 × 315px) 紧凑版，可选 6:5 (420 × 350px) 扩展版；
 * 2. 封面高度压缩至 90px，悬浮 Logo 缩小至 48 × 48px，下跨 23px；
 * 3. 紧凑排版：标题 18px，描述 12.5-13px (最多 2 行)，统计与开发者 11.5-12px，标签 10.5-11px；
 * 4. 底部按钮替换为图 2 高级质感双按钮：
 *    - 左侧：银白色玻璃质感按钮 (.tx-btn--secondary)
 *    - 右侧：深蓝高级质感按钮 (.tx-btn--primary，含局部蓝色反光与等高线波纹)
 * 5. 保留 Agent 与手动调用双模式下拉。
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  ArrowUpRight,
  BarChart2,
  User,
  Bot,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';
import '../../styles/capability-card.css';

export interface CapabilityCardData {
  id: string;
  name: string;
  description: string;
  coverImage?: string | null;
  logoImage?: string | null;
  category?: string;
  agentCallable?: boolean;
  executionStatus?: 'ready' | 'running' | 'idle' | 'maintenance' | string;
  callCount?: number | null;
  developer?: string;
  tags?: string[];
  manualEntry?: string | null;
  toolId?: string | null;
  inputSchema?: Record<string, unknown> | null;
  iconName?: string;
}

export interface PremiumCapabilityCardProps {
  data: CapabilityCardData;
  aspectRatio?: '4:3' | '6:5';
  onExecuteManual?: (data: CapabilityCardData) => void;
  onExecuteAgent?: (data: CapabilityCardData) => void;
  onViewDetails?: (data: CapabilityCardData) => void;
  className?: string;
  renderCustomIcon?: (iconName: string, size?: number) => React.ReactNode;
}

export const PremiumCapabilityCard: React.FC<PremiumCapabilityCardProps> = ({
  data,
  aspectRatio = '4:3',
  onExecuteManual,
  onExecuteAgent,
  onViewDetails,
  className = '',
  renderCustomIcon,
}) => {
  const [isInvokeMenuOpen, setIsInvokeMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // 监听点击外部关闭调用下拉
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsInvokeMenuOpen(false);
      }
    };
    if (isInvokeMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isInvokeMenuOpen]);

  // 处理主按钮调用点击
  const handlePrimaryActionClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (data.agentCallable && onExecuteAgent) {
      setIsInvokeMenuOpen((prev) => !prev);
    } else {
      onExecuteManual?.(data);
    }
  };

  const isFourThree = aspectRatio === '4:3';

  return (
    <article
      data-ratio={aspectRatio}
      className={`tx-capability-card group relative flex flex-col justify-between bg-white border border-[#E8EFFF] rounded-[18px] sm:rounded-[20px] overflow-hidden select-none w-full min-w-[320px] max-w-[460px] ${
        isFourThree ? 'h-[318px]' : 'h-[352px]'
      } ${className}`}
    >
      {/* =========================================================================
          1. 顶部场景插画区 (Cover: 压缩至 90px 高度)
          ========================================================================= */}
      <div className="relative w-full h-[90px] overflow-hidden rounded-t-[18px] sm:rounded-t-[20px] bg-slate-900 shrink-0">
        {data.coverImage ? (
          <img
            src={data.coverImage}
            alt={data.name}
            className="w-full h-full object-cover transition-transform duration-[350ms] ease-out group-hover:scale-[1.025]"
            loading="lazy"
          />
        ) : (
          /* 缺省场景图：东方科技水墨雾蓝几何微渐变 */
          <div className="w-full h-full bg-gradient-to-br from-[#080F35] via-[#080F35] to-[#0131CD] relative overflow-hidden">
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                backgroundImage: 'radial-gradient(#C9C5FF 1px, transparent 1px)',
                backgroundSize: '14px 14px',
              }}
            />
            <div className="absolute -right-6 -bottom-6 w-32 h-32 rounded-full bg-[#0131CD]/10 blur-lg pointer-events-none" />
          </div>
        )}

        {/* 下边缘柔和过渡渐变遮罩 */}
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white via-white/50 to-transparent pointer-events-none" />

        {/* 左上角分类标签：高度 24px，圆角 12px，深色胶囊 + 三节点连线图标 */}
        <div className="absolute left-[14px] top-[10px] z-10 flex items-center gap-1.5 h-[24px] px-2.5 rounded-[12px] bg-[#080F35]/95 text-white text-[11px] font-semibold shadow-2xs backdrop-blur-xs">
          <svg
            className="w-3 h-3 text-[#0131CD] shrink-0 stroke-[2.2]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
          </svg>
          <span className="tracking-tight">{data.category || '联合智能体'}</span>
        </div>

        {/* 右上角状态标签：高度 24px，圆角 12px，毛玻璃 + 6px 绿色呼吸状态点 */}
        <div className="absolute right-[14px] top-[10px] z-10 flex items-center gap-[6px] h-[24px] px-2.5 rounded-[12px] bg-white/92 text-[#080F35] text-[11px] font-medium shadow-2xs backdrop-blur-md border border-white/60">
          <span
            className={`w-[6px] h-[6px] rounded-full shrink-0 ${
              data.agentCallable ? 'bg-[#0131CD] shadow-[0_0_5px_rgba(1, 49, 205, 0.6)]' : 'bg-slate-400'
            }`}
          />
          <span className="tracking-tight">
            {data.agentCallable ? '可自动编排' : '单点功能'}
          </span>
        </div>
      </div>

      {/* =========================================================================
          2. 悬浮 Logo 组件（48 × 48px，下跨 23px，左边距 18px）
          ========================================================================= */}
      <div className="relative px-[18px] z-20">
        <div className="absolute -top-[23px] left-[18px] transition-transform duration-200 group-hover:-translate-y-[2px]">
          {/* 外层容器：48x48px，圆角 14px，半透明冷白底板，浮雕阴影 */}
          <div className="w-[48px] h-[48px] rounded-[14px] bg-white/90 backdrop-blur-md border border-white/95 shadow-[0_4px_14px_rgba(8, 15, 53, 0.12)] flex items-center justify-center p-1.5">
            {/* 内层容器：32x32px，圆角 9px，柔和冷蓝背景 */}
            <div className="w-[32px] h-[32px] rounded-[9px] bg-[#E8EFFF] flex items-center justify-center text-[#080F35] overflow-hidden shadow-2xs">
              {data.logoImage ? (
                <img
                  src={data.logoImage}
                  alt="Logo"
                  className="w-full h-full object-contain p-0.5"
                />
              ) : renderCustomIcon && data.iconName ? (
                renderCustomIcon(data.iconName, 17)
              ) : (
                <Bot size={17} className="text-[#0131CD]" />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. 中部紧凑内容区域 (Content)
          ========================================================================= */}
      <div className="flex-1 flex flex-col justify-between px-[18px] pt-[30px] pb-3.5">
        <div>
          {/* 标题：字号 18px，字重 650，行高 24px，颜色 #080F35 */}
          <h3
            className="text-[17.5px] sm:text-[18px] font-[650] leading-[24px] tracking-[-0.25px] text-[#080F35] truncate"
            title={data.name}
          >
            {data.name}
          </h3>

          {/* 描述文字：字号 12.5-13px，行高 19px，最多 2 行，颜色 rgba(8, 15, 53, 0.58) */}
          <p
            className={`text-[12.5px] font-normal leading-[19px] text-[#080F35] mt-[6px] ${
              isFourThree ? 'line-clamp-2' : 'line-clamp-3'
            }`}
            title={data.description}
          >
            {data.description}
          </p>
        </div>

        <div>
          {/* =========================================================================
              4. 调用数据与开发者信息 (Metadata: 11.5-12px)
              ========================================================================= */}
          <div className="pt-2 pb-2 border-t border-[#E8EFFF] mt-2 flex items-center justify-between text-[11.5px] text-[#080F35]">
            {/* 调用次数 */}
            <div className="flex items-center gap-[6px] shrink-0" title="调用统计">
              <BarChart2 size={13.5} className="text-[#0131CD] shrink-0" />
              <span className="font-semibold text-[#080F35]">
                {data.callCount !== null && data.callCount !== undefined
                  ? data.callCount.toLocaleString('en-US')
                  : '暂无'}
              </span>
              <span className="font-normal text-[#080F35]">
                {data.callCount !== null && data.callCount !== undefined ? '次调用' : '数据'}
              </span>
            </div>

            {/* 开发者信息 */}
            <div
              className="flex items-center gap-1.5 truncate max-w-[170px]"
              title={`开发者：${data.developer || '星图智策'}`}
            >
              <User size={13} className="text-[#0131CD] shrink-0" />
              <span className="text-[#080F35]">开发者:</span>
              <span className="font-medium text-[#0131CD] truncate">
                {data.developer || '星图智策'}
              </span>
            </div>
          </div>

          {/* =========================================================================
              5. 功能标签组件 (Feature Tags: 10.5-11px, 高度 22px)
              ========================================================================= */}
          {data.tags && data.tags.length > 0 && (
            <div className="flex items-center gap-[6px] flex-wrap pb-3">
              {data.tags.slice(0, 3).map((tag, idx) => (
                <span
                  key={idx}
                  className="h-[22px] px-[8px] rounded-[6px] bg-[#E8EFFF] text-[#0131CD] text-[10.5px] font-medium flex items-center justify-center select-none"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* =========================================================================
              6. 底部双操作按钮 (图 2 高级质感双按钮体系，高度 40px，圆角 12px)
              ========================================================================= */}
          <div className="relative flex items-center gap-[10px]" ref={menuRef}>
            {/* 左侧：银白色玻璃质感按钮【查看详情】 */}
            <button
              type="button"
              onClick={() => onViewDetails?.(data)}
              className="tx-btn tx-btn--secondary"
              title="查看能力详情与参数定义"
            >
              <FileText size={14} className="shrink-0 text-[#0131CD]" />
              <span>查看详情</span>
            </button>

            {/* 右侧：深蓝高级质感按钮【立即调用】(含高光、深蓝反光与等高线波纹) */}
            <button
              type="button"
              onClick={handlePrimaryActionClick}
              className="tx-btn tx-btn--primary"
              title={data.agentCallable ? '选择执行或加入 Agent 工作流' : '立即启动'}
            >
              <ArrowUpRight size={14} className="shrink-0 text-white" />
              <span>立即调用</span>
              {data.agentCallable && (
                <ChevronDown
                  size={12}
                  className={`text-[#E8EFFF] transition-transform duration-150 ${
                    isInvokeMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              )}
            </button>

            {/* 调用模式选择浮层 */}
            {isInvokeMenuOpen && (
              <div className="absolute right-0 bottom-full mb-2 z-50 w-52 rounded-[14px] bg-white border border-[#E8EFFF] shadow-[0_12px_32px_rgba(8, 15, 53, 0.16)] p-1.5 animate-in fade-in zoom-in-95 duration-150 select-none">
                <div className="px-2.5 py-1 text-[10px] font-semibold text-[#080F35] uppercase tracking-wider">
                  选择调用方式
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsInvokeMenuOpen(false);
                    onExecuteManual?.(data);
                  }}
                  className="w-full px-2.5 py-2 rounded-[9px] hover:bg-[#E8EFFF] text-left text-xs font-medium text-[#080F35] flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-md bg-[#E8EFFF] text-[#0131CD] flex items-center justify-center shrink-0">
                    <SlidersHorizontal size={13} />
                  </div>
                  <div>
                    <div className="font-semibold text-[#080F35]">手动直接使用</div>
                    <div className="text-[10px] text-[#080F35]">填写参数并直接执行</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsInvokeMenuOpen(false);
                    onExecuteAgent?.(data);
                  }}
                  className="w-full px-2.5 py-2 rounded-[9px] hover:bg-[#E8EFFF] text-left text-xs font-medium text-[#0131CD] flex items-center gap-2 transition-colors cursor-pointer mt-0.5"
                >
                  <div className="w-6 h-6 rounded-md bg-[#080F35] text-white flex items-center justify-center shrink-0">
                    <Bot size={13} />
                  </div>
                  <div>
                    <div className="font-semibold text-[#080F35]">交给 Agent 编排</div>
                    <div className="text-[10px] text-[#0131CD]">加入当前工作流编排</div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
