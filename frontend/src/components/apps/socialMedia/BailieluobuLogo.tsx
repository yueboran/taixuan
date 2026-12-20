/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄 - 万象归枢 (WANXIANG GUISHU) 专属品牌矢量图标组件
 * 三向莫比乌斯流体拓扑与核心神枢之眼徽标 (Omni-Nexus)
 */

import React from 'react';

export function BailieluobuLogo({
  size = 22,
  className = '',
  title = '万象归枢',
}: {
  size?: number;
  className?: string;
  title?: string;
}) {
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
      {/* 中心神枢节点 */}
      <circle cx="12" cy="12" r="2.2" />
      {/* 三向卫星节点 */}
      <circle cx="12" cy="4.5" r="1.8" />
      <circle cx="5.5" cy="16" r="1.8" />
      <circle cx="18.5" cy="16" r="1.8" />
      {/* 汇聚连线 */}
      <path d="M12 6.3V9.8" />
      <path d="M7.1 15L10.1 13.2" />
      <path d="M16.9 15L13.9 13.2" />
      {/* 外围莫比乌斯环绕弧线 */}
      <path d="M7.2 7.2A7.5 7.5 0 0 1 16.8 7.2" />
      <path d="M19.2 11.4A7.5 7.5 0 0 1 14.5 19.1" />
      <path d="M9.5 19.1A7.5 7.5 0 0 1 4.8 11.4" />
    </svg>
  );
}

export const WanxiangguishuLogo = BailieluobuLogo;
export default BailieluobuLogo;
