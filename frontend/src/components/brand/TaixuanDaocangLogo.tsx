/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 太玄道藏 (TAIXUAN DAOCANG) 专属品牌矢量图标组件
 * 壶中道藏·乾坤宝葫、天丹灵珠与四芒星道藏灵晶
 */

import React from 'react';

export interface TaixuanDaocangLogoProps {
  /** 尺寸（像素），默认 25px */
  size?: number;
  /** 外部额外 CSS 类名 */
  className?: string;
  /** 提示文案 */
  title?: string;
}

export const TaixuanDaocangLogo: React.FC<TaixuanDaocangLogoProps> = ({
  size = 25,
  className = '',
  title = '太玄道藏',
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
      {/* 乾坤宝葫外廓 */}
      <path d="M10 3.5H14" />
      <path d="M10.5 3.5C9.2 5.2 8.8 7.6 10.4 9.5C7.2 11 6.2 14.3 7.1 17.3C7.9 19.7 9.8 20.8 12 20.8C14.2 20.8 16.1 19.7 16.9 17.3C17.8 14.3 16.8 11 13.6 9.5C15.2 7.6 14.8 5.2 13.5 3.5" />
      {/* 壶中道藏灵晶 */}
      <path d="M12 13L13.8 15.2L12 17.4L10.2 15.2Z" />
    </svg>
  );
};

export default TaixuanDaocangLogo;
