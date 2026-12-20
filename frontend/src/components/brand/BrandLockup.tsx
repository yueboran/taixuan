import React from 'react';

interface BrandLockupProps {
  /** 高度（像素），默认 40px */
  height?: number;
  /** 外观模式：浅色 (light) | 深色 (dark)，默认 light */
  theme?: 'light' | 'dark';
  /** 显示形态：single-line (纯粹单行大字极简版，默认) | transparent (双行版) | card (卡片版) */
  variant?: 'single-line' | 'transparent' | 'card';
  /** 额外样式类名 */
  className?: string;
  /** 提示文案 */
  title?: string;
}

/**
 * 太玄品牌标准横版组合标 (Lockup: 莫比乌斯流体拓扑 Logo + 矢量字标)
 * 默认使用纯粹单行大字极简版 (taixuan-nav-single-line.svg)
 */
export const BrandLockup: React.FC<BrandLockupProps> = ({
  height = 40,
  theme = 'light',
  variant = 'single-line',
  className = '',
  title = '太玄 TAIXUAN',
}) => {
  let lockupSrc = '/logos/taixuan-nav-single-line.svg';

  if (theme === 'dark') {
    lockupSrc = '/logos/taixuan-combo-refined-dark.svg';
  } else if (variant === 'card') {
    lockupSrc = '/logos/taixuan-combo-refined-light.svg';
  } else if (variant === 'transparent') {
    lockupSrc = '/logos/taixuan-lockup-light.svg';
  } else {
    lockupSrc = '/logos/taixuan-nav-single-line.svg';
  }

  return (
    <img
      src={lockupSrc}
      alt={title}
      title={title}
      style={{ height: `${height}px` }}
      className={`w-auto max-w-[205px] object-contain select-none transition-transform duration-200 hover:scale-[1.02] ${className}`}
    />
  );
};
