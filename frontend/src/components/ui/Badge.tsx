import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'brand' | 'success' | 'warning' | 'danger' | 'purple' | 'neutral' | 'outline';
  size?: 'sm' | 'md';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  dot = false,
  className = '',
  ...props
}) => {
  const baseStyles = 'inline-flex items-center font-medium rounded-md whitespace-nowrap select-none';

  const variantStyles: Record<string, string> = {
    brand: 'bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]',
    success: 'bg-[#B9FC01] text-[#080F35] border border-[#080F35]/25',
    warning: 'bg-[#C9C5FF] text-[#080F35] border border-[#C9C5FF]',
    danger: 'bg-[#E8EFFF] text-[#080F35] border border-[#080F35]',
    purple: 'bg-[#C9C5FF] text-[#0131CD] border border-[#C9C5FF]',
    neutral: 'bg-[#E8EFFF] text-[#080F35]/72 border border-[#C9C5FF]',
    outline: 'bg-transparent text-[#080F35]/58 border border-[#C9C5FF]',
  };

  const dotColorStyles: Record<string, string> = {
    brand: 'bg-[#0131CD]',
    success: 'bg-[#B9FC01]',
    warning: 'bg-[#080F35]',
    danger: 'bg-[#080F35]',
    purple: 'bg-[#0131CD]',
    neutral: 'bg-[#080F35]',
    outline: 'bg-[#080F35]',
  };

  const sizeStyles: Record<string, string> = {
    sm: 'text-[11px] px-1.5 py-0.5 gap-1',
    md: 'text-xs px-2 py-0.5 gap-1.5',
  };

  return (
    <span className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`} {...props}>
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColorStyles[variant]}`} />}
      {children}
    </span>
  );
};
