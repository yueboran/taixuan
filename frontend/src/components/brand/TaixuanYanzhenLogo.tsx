/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 太玄演阵 (TAIXUAN FORMATION) 专属品牌矢量图标组件
 * 奇门八方战阵盘、八方结界符角与四方阵钥导轨
 */

import React from 'react';

export interface TaixuanYanzhenLogoProps {
  /** 尺寸（像素），默认 24px */
  size?: number;
  /** 外部额外 CSS 类名 */
  className?: string;
  /** 提示文案 */
  title?: string;
}

export const TaixuanYanzhenLogo: React.FC<TaixuanYanzhenLogoProps> = ({
  size = 24,
  className = '',
  title = '太玄演阵',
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
      {/* 外围阵盘圆环 */}
      <circle cx="12" cy="12" r="9" />
      {/* 四方阵钥导轨 */}
      <path d="M12 3V7" />
      <path d="M12 17V21" />
      <path d="M3 12H7" />
      <path d="M17 12H21" />
      {/* 中心菱形演阵星盘 */}
      <path d="M12 7.5L16.5 12L12 16.5L7.5 12Z" />
      <circle cx="12" cy="12" r="1.2" />
    </svg>
  );
};

export default TaixuanYanzhenLogo;
