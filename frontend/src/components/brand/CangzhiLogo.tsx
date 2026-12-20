/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 太玄手记 (TAIXUAN SHOUJI) 专属品牌矢量图标组件
 * 纯粹东方书卷、天青书签脊线与顿悟灵星晶芒
 */

import React from 'react';

export interface TaixuanShoujiLogoProps {
  /** 尺寸（像素），默认 25px */
  size?: number;
  /** 外部额外 CSS 类名 */
  className?: string;
  /** 提示文案 */
  title?: string;
}

export const TaixuanShoujiLogo: React.FC<TaixuanShoujiLogoProps> = ({
  size = 25,
  className = '',
  title = '太玄手记',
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
      {/* 展开的东方书卷双页 */}
      <path d="M2.5 6.5C2.5 6.5 6.5 4.5 12 7.5C17.5 4.5 21.5 6.5 21.5 6.5V18.5C21.5 18.5 17.5 16.5 12 19.5C6.5 16.5 2.5 18.5 2.5 18.5V6.5Z" />
      {/* 书卷中脊装订线 */}
      <path d="M12 7.5V19.5" />
      {/* 左页手札横线 */}
      <path d="M5.5 10.5H9" />
      <path d="M5.5 13.5H9" />
      {/* 右页手札横线 */}
      <path d="M15 10.5H18.5" />
      <path d="M15 13.5H17.5" />
    </svg>
  );
};

// 保持历史兼容别名 CangzhiLogo
export const CangzhiLogo = TaixuanShoujiLogo;
export default TaixuanShoujiLogo;
