'use client';

import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface GlideSelectOption {
  value: string;
  label: ReactNode;
  tag?: string;
}

export interface GlideSelectProps {
  options?: (string | GlideSelectOption)[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, option: GlideSelectOption) => void;
  placeholder?: string;
  showTags?: boolean;
  accentColor?: string;
  surfaceColor?: string;
  highlightColor?: string;
  textColor?: string;
  size?: 'sm' | 'md' | 'lg';
  radius?: number;
  menuWidth?: number | string;
  placement?: 'top' | 'bottom';
  align?: 'left' | 'right';
  popDuration?: number;
  glideDuration?: number;
  rememberPosition?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

type Phase = 'closed' | 'open' | 'closing';

const SIZES: Record<string, { chip: number; row: number; font: number }> = {
  sm: { chip: 28, row: 26, font: 12 },
  md: { chip: 32, row: 30, font: 13 },
  lg: { chip: 44, row: 40, font: 14 },
};

const PAD = 4;
const GAP = 1;
const MENU_GAP = 6;
const DEFAULT_OPTIONS: (string | GlideSelectOption)[] = ['One', 'Two', 'Three'];

const norm = (o: string | GlideSelectOption): GlideSelectOption =>
  typeof o === 'string' ? { value: o, label: o } : o;

const textOf = (it: GlideSelectOption) =>
  typeof it.label === 'string' ? it.label : it.value;

const typeaheadIndex = (items: GlideSelectOption[], from: number, ch: string) => {
  const c = ch.toLowerCase();
  const n = items.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (textOf(items[i]).toLowerCase().startsWith(c)) return i;
  }
  return from;
};

export const GlideSelect: React.FC<GlideSelectProps> = ({
  options = DEFAULT_OPTIONS,
  value,
  defaultValue,
  onChange,
  placeholder = 'Select…',
  showTags = true,
  accentColor = '#0131CD',
  surfaceColor = '#ffffff',
  highlightColor = '#E8EFFF',
  textColor = '#080F35',
  size = 'md',
  radius = 12,
  menuWidth,
  placement = 'top',
  align = 'right',
  popDuration = 180,
  glideDuration = 220,
  rememberPosition = true,
  disabled = false,
  ariaLabel = 'Select',
  className = '',
}) => {
  const items = options.map(norm);
  const [inner, setInner] = useState(defaultValue ?? '');
  const current = value ?? inner;
  const selected = items.findIndex((it) => it.value === current);
  const [phase, setPhase] = useState<Phase>('closed');
  const [active, setActive] = useState<number | null>(null);
  const [side, setSide] = useState<'top' | 'bottom'>(placement);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const instant = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scrub = useRef<{ id: number; top: number } | null>(null);
  const id = useId();
  const S = SIZES[size] ?? SIZES.md;
  const step = S.row + GAP;
  const popOut = Math.round((popDuration * 2) / 3);

  useLayoutEffect(() => {
    if (phase !== 'open') return;
    const el = menuRef.current;
    const root = rootRef.current;
    if (!el || !root) return;
    const r = root.getBoundingClientRect();
    const need = el.offsetHeight + MENU_GAP;
    setSide(
      placement === 'bottom' && r.bottom + need > window.innerHeight
        ? 'top'
        : placement === 'top' && r.top - need < 0
        ? 'bottom'
        : placement
    );
    el.style.transitionDuration = instant.current ? '0ms' : '';
    el.dataset.state = 'closed';
    void el.offsetHeight;
    el.dataset.state = 'open';
    const p = pillRef.current;
    if (p) {
      p.style.transition = 'none';
      p.style.transform = `translateY(${Math.max(0, selected) * step}px)`;
      p.style.opacity = '0';
      void p.offsetHeight;
      p.style.transition = '';
    }
    // 自动将选中项滚动到视野中间
    if (selected >= 0 && listRef.current) {
      const rowTop = selected * step;
      listRef.current.scrollTop = Math.max(0, rowTop - 120);
    }
  }, [phase]);

  useLayoutEffect(() => {
    const p = pillRef.current;
    if (!p || phase !== 'open') return;
    if (active === null) {
      p.style.opacity = '0';
      return;
    }
    const jump = instant.current || p.style.opacity !== '1';
    p.style.transitionDuration = jump ? '0ms, 150ms' : '';
    p.style.transform = `translateY(${active * step}px)`;
    p.style.opacity = '1';
    instant.current = false;
  }, [active, phase, step]);

  const open = (viaKey: boolean) => {
    if (disabled) return;
    clearTimeout(closeTimer.current);
    instant.current = true;
    setActive(selected >= 0 ? selected : viaKey ? 0 : null);
    setPhase('open');
  };

  const close = (how: 'pop' | 'immediate') => {
    if (phase === 'closed') return;
    if (how === 'immediate') {
      setPhase('closed');
      return;
    }
    setPhase('closing');
    const el = menuRef.current;
    if (el) el.dataset.state = 'closed';
    closeTimer.current = setTimeout(() => {
      setPhase('closed');
    }, popOut);
  };

  const commit = (index: number) => {
    const it = items[index];
    if (!it) return;
    setInner(it.value);
    onChange?.(it.value, it);
    close('pop');
    triggerRef.current?.focus();
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        close('pop');
      }
    };
    if (phase !== 'closed') {
      window.addEventListener('mousedown', onDocClick);
    }
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [phase]);

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (phase === 'open') {
        if (active !== null) commit(active);
      } else {
        open(true);
      }
    } else if (e.key === 'Escape') {
      close('pop');
    }
  };

  const onListOver = (e: React.PointerEvent) => {
    const row = (e.target as HTMLElement).closest('[data-index]');
    if (!row) return;
    const idx = Number(row.getAttribute('data-index'));
    if (!Number.isNaN(idx)) setActive(idx);
  };

  const cssVars = {
    '--gs-accent': accentColor,
    '--gs-surface': surfaceColor,
    '--gs-highlight': highlightColor,
    '--gs-text': textColor,
    '--gs-radius': `${radius}px`,
    '--gs-inner-radius': `${Math.max(4, radius - 2)}px`,
    '--gs-chip': `${S.chip}px`,
    '--gs-row': `${S.row}px`,
    '--gs-font': `${S.font}px`,
    '--gs-pop': `${popDuration}ms`,
    '--gs-pop-out': `${popOut}ms`,
    '--gs-glide': `${glideDuration}ms`,
    '--gs-menu-w': typeof menuWidth === 'number' ? `${menuWidth}px` : menuWidth || 'max-content',
    '--gs-origin': `${side === 'top' ? 'bottom' : 'top'} ${align}`,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      className={`glide-select-root relative inline-block text-left select-none ${className}`}
      style={cssVars}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={phase === 'open'}
        aria-label={ariaLabel}
        className="group/trigger flex items-center justify-between gap-2 px-3.5 py-1.5 rounded-full border border-slate-200/90 bg-[#E8EFFF] text-slate-700 shadow-2xs hover:border-[#C9C5FF] hover:bg-white transition-all cursor-pointer font-medium text-xs disabled:opacity-50 disabled:cursor-not-allowed max-w-[260px] sm:max-w-[340px]"
        onClick={() => {
          if (phase === 'open') close('pop');
          else open(false);
        }}
        onKeyDown={onTriggerKey}
      >
        <span className="truncate flex-1 text-left font-medium">
          {selected >= 0 ? items[selected].label : placeholder}
        </span>
        <ChevronDown
          size={13}
          className={`shrink-0 text-slate-400 transition-transform duration-200 ${
            phase === 'open' ? 'rotate-180 text-[#0131CD]' : ''
          }`}
        />
      </button>

      {phase !== 'closed' && (
        <div
          ref={menuRef}
          data-state={phase === 'open' ? 'open' : 'closed'}
          data-side={side}
          data-align={align}
          className="absolute z-50 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-xl min-w-[240px] max-w-[420px] max-h-[340px] overflow-hidden flex flex-col transition-all duration-200 data-[state=closed]:opacity-0 data-[state=closed]:scale-95 data-[state=open]:opacity-100 data-[state=open]:scale-100"
          style={{
            [side === 'top' ? 'bottom' : 'top']: 'calc(100% + 6px)',
            [align === 'right' ? 'right' : 'left']: 0,
            transformOrigin: `var(--gs-origin)`,
          }}
        >
          <div
            ref={listRef}
            id={`${id}-list`}
            role="listbox"
            aria-label={ariaLabel}
            className="group/list relative overflow-y-auto max-h-[320px] scrollbar-thin scrollbar-thumb-slate-200 hover:scrollbar-thumb-slate-300 pr-0.5 space-y-0.5"
            onPointerOver={onListOver}
            onPointerLeave={() => {
              if (!rememberPosition) setActive(null);
            }}
          >
            {/* 滑动高亮浮层 (Glide Highlight Pill) */}
            <span
              ref={pillRef}
              className="pointer-events-none absolute top-0 right-0 left-0 opacity-0 h-[30px] rounded-xl bg-slate-100/90 transition-transform duration-200 ease-out"
              aria-hidden="true"
            />

            {items.map((it, i) => {
              const isSelected = i === selected;

              return (
                <div
                  key={it.value}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  data-index={i}
                  onClick={() => commit(i)}
                  className={`relative z-[1] flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-xl text-xs sm:text-[13px] cursor-pointer transition-colors ${
                    isSelected
                      ? 'text-[#0131CD] font-bold bg-[#E8EFFF]/70'
                      : 'text-slate-700 hover:text-slate-950 font-medium'
                  }`}
                >
                  <span className="truncate flex-1">{it.label}</span>
                  {showTags && it.tag && (
                    <span className="text-[11px] text-slate-400 shrink-0 font-mono">
                      {it.tag}
                    </span>
                  )}
                  {isSelected && (
                    <Check
                      size={14}
                      className="shrink-0 text-[#0131CD] stroke-[2.5]"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default GlideSelect;
