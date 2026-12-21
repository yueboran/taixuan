/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 玄门问道 (XUANMEN WENDAO) 核心品牌图标组件
 * 玄门飞檐天顶、交互双柱气泡、顿悟四芒星灵光
 */

import React from 'react';

export interface XuanmenWendaoLogoProps {
  /** 尺寸（像素），默认 24px */
  size?: number;
  /** 外部额外 CSS 类名 */
  className?: string;
  /** 提示文案 */
  title?: string;
}

export const XuanmenWendaoLogo: React.FC<XuanmenWendaoLogoProps> = ({
  size = 24,
  className = '',
  title = '玄门问道',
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
      {/* 玄门飞檐对话外框 */}
      <path d="M4 9.5C4 7.3 7.2 5.2 12 4C16.8 5.2 20 7.3 20 9.5V15.5C20 17.2 18.7 18.5 17 18.5H9.5L5.5 21V18.5C4.5 18 4 16.9 4 15.5V9.5Z" />
      {/* 内部问道四芒星灵光 */}
      <path d="M12 8.5L13 11.2L15.5 12L13 12.8L12 15.5L11 12.8L8.5 12L11 11.2Z" />
    </svg>
  );
};

export default XuanmenWendaoLogo;
