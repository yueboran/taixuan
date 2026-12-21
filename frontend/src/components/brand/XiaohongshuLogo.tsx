import React from 'react';

/** 小红书六色极简矢量识别 Logo */
export function XiaohongshuLogo({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center bg-[#0131CD] text-white shadow-xs select-none ${className}`}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.22) }}
      title="小红书"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[78%] h-[78%]" fill="none">
        <rect x="4.5" y="4.5" width="15" height="15" rx="3.2" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M8.5 9.5H15.5M8.5 13H13.5" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="15.5" cy="14.5" r="1.6" fill="#B9FC01" />
      </svg>
    </div>
  );
}
