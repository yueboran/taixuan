import React from 'react';

/**
 * 商业MVP实验室高保真品牌与模块彩色图标集合
 * 严格对齐百猎罗捕 PlatformLogos 统一设计语言：21px 圆角微标、渐变微投影、精致矢量图形
 */

// 1. 商业项目彩色图标（蓝青科技微标：公文包与商业矩阵）
export function BusinessProjectIcon({ size = 21, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-gradient-to-tr from-[#0131CD] to-[#0131CD] shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="商业项目"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[82%] h-[82%]" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      </svg>
    </div>
  );
}

// 2. 商业想法库彩色图标（琥珀暖金微标：灵感电灯泡）
export function BusinessIdeaIcon({ size = 21, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-gradient-to-tr from-[#C9C5FF] to-[#C9C5FF] shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="商业想法库"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[82%] h-[82%]" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
      </svg>
    </div>
  );
}

// 3. 商业模式库彩色图标（翠绿翡翠微标：模式飞轮与价值货币）
export function BusinessModelIcon({ size = 21, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-gradient-to-tr from-[#B9FC01] to-[#B9FC01] shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="商业模式库"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[82%] h-[82%]" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="8" cy="8" r="6" />
        <path d="M18.09 10.37A6 6 0 1 1 10.34 18" />
        <path d="M7 6h2v4H7z" fill="#ffffff" />
      </svg>
    </div>
  );
}

// 4. 产品库彩色图标（紫罗兰晶微标：产品立方体包裹）
export function BusinessProductIcon({ size = 21, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-gradient-to-tr from-[#C9C5FF] to-[#C9C5FF] shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="产品库"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[82%] h-[82%]" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7.5 4.27 9 5.15" />
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
      </svg>
    </div>
  );
}

// 5. 竞品研究彩色图标（极光天青微标：全球视野与对标分析）
export function BusinessCompetitorIcon({ size = 21, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-gradient-to-tr from-[#0131CD] to-[#0131CD] shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="竞品研究"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[82%] h-[82%]" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
        <path d="M2 12h20" />
      </svg>
    </div>
  );
}

// 6. 现实阻碍彩色图标（珊瑚赤红微标：风险排查与防御盾牌）
export function BusinessRiskIcon({ size = 21, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-gradient-to-tr from-[#080F35] to-[#080F35] shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="现实阻碍"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[82%] h-[82%]" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </svg>
    </div>
  );
}

// 7. 信息来源彩色图标（深海湛蓝微标：权威数据库与研报图表雷达）
export function BusinessIntelIcon({ size = 21, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-gradient-to-tr from-[#0131CD] via-[#0131CD] to-[#0131CD] shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="信息来源体系"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[74%] h-[74%]" fill="none" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3v18h18" />
        <path d="m19 9-5 5-4-4-3 3" />
        <circle cx="19" cy="9" r="1" fill="#ffffff" />
        <circle cx="14" cy="14" r="1" fill="#ffffff" />
        <circle cx="10" cy="10" r="1" fill="#ffffff" />
      </svg>
    </div>
  );
}

// 8. 股票研究彩色图标（金紫曜石微标：行情K线、龙头估值与量化投研）
export function BusinessStockIcon({ size = 21, className = '' }: { size?: number; className?: string }) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center rounded-[6px] bg-gradient-to-tr from-[#080F35] via-[#C9C5FF] to-[#C9C5FF] shadow-xs select-none ${className}`}
      style={{ width: size, height: size }}
      title="股票研究"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[78%] h-[78%]" fill="none" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3v18h18" />
        <path d="m19 7-6 6-4-4-5 5" />
        <path d="M14 7h5v5" />
      </svg>
    </div>
  );
}

