/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 万宝阁 (WANBAOGE) 专属品牌矢量图标组件
 * 飞檐多宝阁、天青灵光、多宝格位资产矩阵
 */

import React from 'react';

export interface WanbaogeLogoProps {
  /** 尺寸（像素），默认 22px */
  size?: number;
  /** 外部额外 CSS 类名 */
  className?: string;
  /** 提示文案 */
  title?: string;
}

export const WanbaogeLogo: React.FC<WanbaogeLogoProps> = ({
  size = 22,
  className = '',
  title = '万宝阁',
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
      {/* 宝阁飞檐顶 */}
      <path d="M3.5 8.5L12 3.5L20.5 8.5" />
      {/* 多宝阁主体框 */}
      <rect x="5" y="8.5" width="14" height="11.5" rx="1.5" />
      {/* 多宝格位十字分隔 */}
      <path d="M12 8.5V20" />
      <path d="M5 14H19" />
      {/* 底座线 */}
      <path d="M3.5 20H20.5" />
    </svg>
  );
};

export default WanbaogeLogo;
