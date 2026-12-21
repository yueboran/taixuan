import React, { forwardRef, InputHTMLAttributes } from 'react';
import { X } from 'lucide-react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  onClear?: () => void;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ leftIcon, rightElement, onClear, error, value, className = '', ...props }, ref) => {
    return (
      <div className="w-full flex flex-col gap-1">
        <div className="relative flex items-center w-full">
          {leftIcon && (
            <span className="absolute left-3 text-[#080F35]/45 flex items-center justify-center pointer-events-none">
              {leftIcon}
            </span>
          )}

          <input
            ref={ref}
            value={value}
            className={`w-full bg-white border border-[#C9C5FF] rounded-lg text-sm text-[#080F35] placeholder-[#080F35] transition-all duration-150 focus:outline-none focus:border-[#0131CD] focus:ring-3 focus:ring-[#0131CD]/10 disabled:bg-[#E8EFFF] disabled:cursor-not-allowed ${
              leftIcon ? 'pl-9' : 'pl-3.5'
            } ${rightElement || onClear ? 'pr-9' : 'pr-3.5'} py-2 h-9 ${
              error ? 'border-[#080F35] focus:border-[#080F35] focus:ring-[#080F35]/10' : ''
            } ${className}`}
            {...props}
          />

          {onClear && value && (
            <button
              type="button"
              onClick={onClear}
              className="absolute right-3 text-[#080F35]/45 hover:text-[#080F35]/72 p-0.5 rounded cursor-pointer transition-colors"
            >
              <X size={14} />
            </button>
          )}

          {!onClear && rightElement && (
            <div className="absolute right-3 text-[#080F35]/45 flex items-center">{rightElement}</div>
          )}
        </div>

        {error && <span className="text-xs text-[#080F35] font-medium">{error}</span>}
      </div>
    );
  }
);

Input.displayName = 'Input';
