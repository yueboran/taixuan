/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 太玄大殿 (TAIXUAN PALACE) 核心品牌图标组件
 * 飞檐殿顶、天青流体、2×2应用晶核与引力十字光芒
 */

import React from 'react';

export interface TaixuanDadianLogoProps {
  /** 尺寸（像素），默认 24px */
  size?: number;
  /** 外部额外 CSS 类名 */
  className?: string;
  /** 提示文案 */
  title?: string;
}

export const TaixuanDadianLogo: React.FC<TaixuanDadianLogoProps> = ({
  size = 24,
  className = '',
  title = '太玄大殿',
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={title}
      className={`shrink-0 select-none transition-transform duration-200 hover:scale-105 ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        aspectRatio: '1 / 1',
        flexShrink: 0,
      }}
    >
      <title>{title}</title>
      {/* 飞檐殿顶 */}
      <path d="M3 9.5C6.5 8 9.5 6 12 4C14.5 6 17.5 8 21 9.5" />
      <path d="M5 9.5H19" />
      {/* 两侧殿柱与台基 */}
      <path d="M6.5 9.5V19.5" />
      <path d="M17.5 9.5V19.5" />
      <path d="M4 19.5H20" />
      {/* 中央 2×2 应用矩阵晶核 */}
      <rect x="9" y="11.5" width="2.2" height="2.2" rx="0.5" />
      <rect x="12.8" y="11.5" width="2.2" height="2.2" rx="0.5" />
      <rect x="9" y="15.3" width="2.2" height="2.2" rx="0.5" />
      <rect x="12.8" y="15.3" width="2.2" height="2.2" rx="0.5" />
    </svg>
  );
};

export default TaixuanDadianLogo;
