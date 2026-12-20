import React from 'react';

/** 太玄 - 拾卷 (SHIJUAN) 专属品牌矢量图标组件 */
export function ShijuanLogo({
  size = 24,
  className = '',
  title = '拾卷',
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
      {/* 精装典籍书卷外框 */}
      <path d="M5 4.5C5 3.67 5.67 3 6.5 3H18.5C19.05 3 19.5 3.45 19.5 4V17.5C19.5 18.05 19.05 18.5 18.5 18.5H6.5C5.67 18.5 5 19.17 5 20V4.5Z" />
      {/* 底部书页厚度 */}
      <path d="M5 20C5 20.55 5.45 21 6 21H19.5" />
      {/* 书脊竖线 */}
      <path d="M8.5 3V18.5" />
      {/* 书页文字线条 */}
      <path d="M12 7.5H16" />
      <path d="M12 11H15" />
    </svg>
  );
}
