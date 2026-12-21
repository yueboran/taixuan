import React from 'react';

/** 对齐小红书 Discovery3DIllustration 规范：Reddit 3D 极客科技文档与水晶雷达矢量插画 */
export function RedditDiscoveryIllustration() {
  return (
    <div className="hidden md:block absolute right-2 lg:right-6 top-1/2 -translate-y-1/2 w-48 lg:w-56 h-36 pointer-events-none select-none opacity-90 z-0">
      <svg viewBox="0 0 220 150" className="w-full h-full drop-shadow-sm" fill="none">
        <defs>
          <linearGradient id="rdDocGrad1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#E8EFFF" stopOpacity="0.75" />
          </linearGradient>
          <linearGradient id="rdDocGrad2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#E8EFFF" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="rdGlassGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#080F35" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0131CD" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id="rdLensRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C9C5FF" />
            <stop offset="100%" stopColor="#080F35" />
          </linearGradient>
        </defs>

        {/* 柔和橙红微光晕 */}
        <circle cx="115" cy="75" r="50" fill="#080F35" fillOpacity="0.1" filter="blur(16px)" />

        {/* 漂浮的底层社区文档 */}
        <g transform="rotate(-10 100 70)">
          <rect x="60" y="30" width="75" height="92" rx="14" fill="url(#rdDocGrad1)" stroke="#ffffff" strokeWidth="2.5" />
          <line x1="74" y1="48" x2="110" y2="48" stroke="#C9C5FF" strokeWidth="3" strokeLinecap="round" />
          <line x1="74" y1="60" x2="120" y2="60" stroke="#C9C5FF" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="74" y1="72" x2="105" y2="72" stroke="#C9C5FF" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* 漂浮的上层主情报卡片 */}
        <g transform="rotate(5 120 75)">
          <rect x="80" y="32" width="80" height="96" rx="16" fill="url(#rdDocGrad2)" stroke="#ffffff" strokeWidth="2.5" />
          <circle cx="102" cy="52" r="8" fill="#080F35" fillOpacity="0.2" />
          <line x1="116" y1="52" x2="145" y2="52" stroke="#080F35" strokeWidth="3" strokeLinecap="round" />
          <line x1="94" y1="70" x2="148" y2="70" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.7" />
          <line x1="94" y1="82" x2="138" y2="82" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.7" />
          <line x1="94" y1="94" x2="125" y2="94" stroke="rgba(8, 15, 53, 0.45)" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.7" />
        </g>

        {/* 3D 水晶科技放大镜与 Reddit Snoo 标志性天线 */}
        <g transform="translate(18, -4)">
          <circle cx="125" cy="74" r="28" fill="url(#rdGlassGrad)" stroke="url(#rdLensRing)" strokeWidth="4.5" />
          <path d="M108,61 A21,21 0 0,1 136,53" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.9" />
          <rect x="144" y="93" width="9" height="34" rx="4.5" transform="rotate(-45 144 93)" fill="#080F35" stroke="#080F35" strokeWidth="1.5" />
          <rect x="145" y="94" width="3" height="30" rx="1.5" transform="rotate(-45 144 93)" fill="#C9C5FF" fillOpacity="0.85" />
        </g>

        {/* 灵感悬浮粒子与微光芒 */}
        <circle cx="48" cy="45" r="3.5" fill="#080F35" fillOpacity="0.7" />
        <circle cx="40" cy="80" r="2.5" fill="#C9C5FF" fillOpacity="0.6" />
        <circle cx="180" cy="58" r="3" fill="#080F35" fillOpacity="0.8" />
        <path d="M185 36 L187 42 L193 44 L187 46 L185 52 L183 46 L177 44 L183 42 Z" fill="#0131CD" fillOpacity="0.8" />
      </svg>
    </div>
  );
}
