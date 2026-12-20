/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 太玄秘境 (TAIXUAN MIJING) 专属品牌矢量图标组件
 * 秘境群山、主峰流光、天青水脉与秘境灵光星芒
 */

import React from 'react';

export interface TaixuanMijingLogoProps {
  /** 尺寸（像素），默认 22px */
  size?: number;
  /** 外部额外 CSS 类名 */
  className?: string;
  /** 提示文案 */
  title?: string;
}

export const TaixuanMijingLogo: React.FC<TaixuanMijingLogoProps> = ({
  size = 22,
  className = '',
  title = '太玄秘境',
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
      {/* 秘境群山主峰 */}
      <path d="M3 16L8.5 7.5L13 14L16.5 9.5L21 16" />
      {/* 山下天青水脉波纹 */}
      <path d="M3.5 19.5C6 18.4 9 18.4 12 19.5C15 20.6 18 20.6 20.5 19.5" />
      {/* 秘境灵星 */}
      <circle cx="17" cy="5.5" r="1.5" />
    </svg>
  );
};

export default TaixuanMijingLogo;
