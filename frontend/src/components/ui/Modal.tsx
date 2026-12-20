import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  footer?: React.ReactNode;
  maxWidth?:
    | 'sm'
    | 'md'
    | 'lg'
    | 'xl'
    | '2xl'
    | '3xl'
    | '4xl'
    | '5xl'
    | 'max-w-sm'
    | 'max-w-md'
    | 'max-w-lg'
    | 'max-w-xl'
    | 'max-w-2xl'
    | 'max-w-3xl'
    | 'max-w-4xl'
    | 'max-w-5xl'
    | string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'lg',
  className = '',
}) => {
  const mouseDownOnBackdropRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthStyles: Record<string, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
    '5xl': 'max-w-5xl',
  };

  const resolvedMaxWidth =
    maxWidthStyles[maxWidth] ||
    (maxWidth.startsWith('max-w-') ? maxWidth : 'max-w-lg');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080F35]/55 backdrop-blur-xs animate-in fade-in duration-150"
      onMouseDown={(e) => {
        mouseDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (mouseDownOnBackdropRef.current && e.target === e.currentTarget) {
          onClose();
        }
        mouseDownOnBackdropRef.current = false;
      }}
    >
      <div
        className={`w-full ${resolvedMaxWidth} bg-white rounded-2xl shadow-[0_24px_60px_rgba(8,15,53,0.24)] border border-[#C9C5FF]/65 overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150 ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal 头部 */}
        {(title || description) && (
          <div className="modal-header p-6 pb-4 border-b border-[#E8EFFF] bg-gradient-to-r from-[#E8EFFF]/45 to-white flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              {title && <h3 className="text-lg font-bold text-[#080F35]">{title}</h3>}
              {description && <p className="text-xs text-[#080F35]/70 leading-relaxed">{description}</p>}
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-[#080F35]/50 hover:text-[#0131CD] hover:bg-[#E8EFFF] rounded-lg transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {/* Modal 主体 */}
        <div className="modal-body p-6 overflow-y-auto flex-1">{children}</div>

        {/* Modal 底部 */}
        {footer && (
          <div className="p-4 px-6 border-t border-[#E8EFFF] bg-[#E8EFFF] flex items-center justify-end gap-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
