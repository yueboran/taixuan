import React from 'react';

export type AppLogoVariant = 'light' | 'royal' | 'titanium' | 'aurora' | 'prism';

interface AppLogoProps {
  /** 尺寸大小（像素），默认 26px */
  size?: number;
  /** 配色款式：浅色高光 (light，默认深底专用) | 亮宝蓝高对比 (royal，浅底专用) | 曜岩流钛 (titanium) | 极光玄天 (aurora) | 超维光谱 (prism) */
  variant?: AppLogoVariant;
  /** 外部额外 CSS 类名 */
  className?: string;
  /** 提示文案 */
  title?: string;
}

/**
 * 太玄品牌核心 Logo (双色流体翼流设计，支持深浅底自适应配色)
 */
export const AppLogo: React.FC<AppLogoProps> = ({
  size = 26,
  variant = 'light',
  className = '',
  title = '太玄',
}) => {
  const logoFile =
    variant === 'royal'
      ? '/logos/taixuan-mark-royal.svg'
      : variant === 'titanium'
      ? '/logos/taixuan-titanium.svg'
      : variant === 'aurora'
      ? '/logos/taixuan-aurora.svg'
      : variant === 'prism'
      ? '/logos/taixuan-prism.svg'
      : '/logos/taixuan-mark-light.svg';

  return (
    <img
      src={logoFile}
      width={size}
      height={size}
      alt={title}
      title={title}
      className={`shrink-0 select-none transition-transform duration-200 hover:scale-105 ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        aspectRatio: '1 / 1',
      }}
    />
  );
};
