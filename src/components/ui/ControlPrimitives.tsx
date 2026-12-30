import React, { useId, useRef } from 'react';
import { ArrowSquareOut, type IconWeight } from '@phosphor-icons/react';
import { m } from 'motion/react';
import { SERENE_SPRING } from './motionTokens';
import { ScrollArea } from './ScrollArea';
import { Tooltip } from './Tooltip';

/* ============================================================================
   SegmentedTabs — Accessible Switcher with Roving Keyboard Arrows,
   Strict Nested Radius (12px outer track - 4px padding = 8px inner tab)
   ============================================================================ */
export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  icon?: React.FC<{ className?: string; weight?: IconWeight }>;
  count?: number;
}

export interface SegmentedTabsProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  fullWidth = false,
  className = '',
}: SegmentedTabsProps<T>) {
  const layoutGroupId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % options.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + options.length) % options.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = options.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const target = options[nextIndex];
      onChange(target.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <ScrollArea
      orientation="horizontal"
      hideScrollbar
      fadeSize={16}
      className={`rounded-[var(--ds-radius-control)] bg-subtle p-[var(--ds-space-1)] max-w-full ${
        fullWidth ? 'w-full' : 'inline-flex'
      } ${className}`}
    >
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex items-center gap-[var(--ds-space-1)] ${fullWidth ? 'w-full' : ''}`}
      >
        {options.map((opt, idx) => {
          const active = opt.id === value;
          const Icon = opt.icon;
          return (
            <button
              key={opt.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(opt.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`relative min-h-[var(--ds-control-h)] px-2.5 sm:px-3.5 py-1 rounded-[var(--ds-radius-inset)] text-xs font-medium transition-colors whitespace-nowrap shrink-0 active:scale-[0.98] inline-flex items-center justify-center gap-1.5 ${
                fullWidth ? 'flex-1 text-center' : ''
              } ${active ? 'text-accent' : 'text-ink-muted hover:text-ink'}`}
            >
              {active && (
                <m.span
                  layoutId={`seg-active-${layoutGroupId}`}
                  transition={SERENE_SPRING}
                  className="absolute inset-0 rounded-[var(--ds-radius-inset)] bg-surface shadow-xs"
                  aria-hidden="true"
                />
              )}
              {Icon && (
                <Icon
                  className="relative z-[var(--ds-z-sticky)] w-3.5 h-3.5 shrink-0"
                  weight={active ? 'duotone' : 'regular'}
                />
              )}
              <span className="relative z-[var(--ds-z-sticky)]">{opt.label}</span>
              {typeof opt.count === 'number' && (
                <span
                  className={`relative z-[var(--ds-z-sticky)] type-micro ${
                    active ? 'text-accent/85' : 'text-ink-muted/85'
                  }`}
                >
                  {opt.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </ScrollArea>
  );
}

/* ============================================================================
   Button, IconButton & LinkButton — Adaptive Touch Mobile / Crisp Desktop
   ============================================================================ */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'accent-subtle'
  | 'warning-subtle'
  | 'danger'
  | 'danger-subtle';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg' | 'tile';
  fullWidth?: boolean;
}

const BTN_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-ink hover:opacity-92',
  secondary: 'bg-surface border border-hairline-strong text-ink hover:bg-subtle',
  ghost: 'text-ink-muted hover:text-ink hover:bg-subtle',
  'accent-subtle': 'bg-accent/10 border border-accent/25 text-accent hover:bg-accent/18',
  'warning-subtle': 'bg-warning/10 border border-warning/35 text-warning hover:bg-warning/18',
  danger: 'bg-danger text-danger-ink hover:opacity-92',
  'danger-subtle': 'bg-danger/10 border border-danger/30 text-danger hover:bg-danger/16',
};

const BTN_SIZES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'min-h-[var(--ds-control-h-sm)] px-3 py-1 text-xs whitespace-nowrap',
  md: 'min-h-[var(--ds-control-h)] px-3.5 sm:px-4 py-1.5 text-sm sm:text-xs whitespace-nowrap',
  lg: 'min-h-[var(--ds-control-h-lg)] px-5 py-2 text-sm whitespace-nowrap',
  tile: 'min-h-[48px] px-2.5 py-2 text-xs flex-col gap-0.5',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    className={`inline-flex items-center justify-center rounded-[var(--ds-radius-control)] font-medium transition-all duration-150 shrink-0 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none ${
      size === 'tile' ? '' : 'gap-2'
    } ${BTN_VARIANTS[variant]} ${BTN_SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
    {...rest}
  />
);

export interface LinkButtonProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string;
  variant?: ButtonVariant | 'inline';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  external?: boolean;
  showExternalIcon?: boolean;
}

function sanitizeSafeHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  if ((trimmed.startsWith('/') && !trimmed.startsWith('//')) || trimmed.startsWith('#')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
  } catch {
    return '#';
  }
  return '#';
}

export const LinkButton: React.FC<LinkButtonProps> = ({
  href,
  variant = 'primary',
  size = 'sm',
  fullWidth = false,
  external = true,
  showExternalIcon = false,
  className = '',
  children,
  rel,
  target,
  ...rest
}) => {
  const safeHref = sanitizeSafeHref(href);
  const externalProps = external
    ? {
        target: target ?? '_blank',
        rel: rel ?? 'noopener noreferrer',
      }
    : { target, rel };

  if (variant === 'inline') {
    return (
      <a
        href={safeHref}
        {...externalProps}
        className={`inline-flex items-center gap-1 text-accent hover:underline font-medium whitespace-nowrap shrink-0 ${className}`}
        {...rest}
      >
        {children}
        {showExternalIcon && <ArrowSquareOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      </a>
    );
  }

  return (
    <a
      href={safeHref}
      {...externalProps}
      className={`inline-flex items-center justify-center gap-2 rounded-[var(--ds-radius-control)] font-medium transition-all duration-150 whitespace-nowrap shrink-0 active:scale-[0.98] ${
        BTN_VARIANTS[variant]
      } ${BTN_SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {children}
      {showExternalIcon && <ArrowSquareOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
    </a>
  );
};

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: 'sm' | 'md';
  tone?: 'default' | 'gold' | 'accent' | 'danger';
  tooltip?: string;
  tooltipShortcut?: string;
  tooltipSide?: 'top' | 'bottom' | 'left' | 'right';
}

export const IconButton: React.FC<IconButtonProps> = ({
  active = false,
  size = 'md',
  tone = 'default',
  tooltip,
  tooltipShortcut,
  tooltipSide = 'top',
  className = '',
  type = 'button',
  title,
  ...rest
}) => {
  const toneStyle = active
    ? tone === 'gold'
      ? 'text-gold bg-gold/12'
      : 'bg-accent text-accent-ink'
    : tone === 'danger'
      ? 'text-ink-muted hover:text-danger hover:bg-danger/10'
      : 'text-ink-muted hover:text-ink hover:bg-subtle';

  const sizeStyle =
    size === 'sm'
      ? 'min-w-[var(--ds-control-h-sm)] min-h-[var(--ds-control-h-sm)]'
      : 'min-w-[var(--ds-control-h)] min-h-[var(--ds-control-h)]';

  const resolvedTooltip = tooltip ?? title;

  const buttonEl = (
    <button
      type={type}
      className={`${sizeStyle} inline-flex items-center justify-center rounded-[var(--ds-radius-control)] transition-colors duration-150 active:scale-[0.95] shrink-0 ${toneStyle} ${className}`}
      {...rest}
    />
  );

  if (resolvedTooltip) {
    return (
      <Tooltip content={resolvedTooltip} shortcut={tooltipShortcut} side={tooltipSide}>
        {buttonEl}
      </Tooltip>
    );
  }

  return buttonEl;
};

/* ============================================================================
   Switch & SettingToggleRow — Unified Accessible Toggle Controls (No Negative Margins)
   ============================================================================ */
export interface SwitchProps {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={onChange}
    className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center disabled:opacity-45 ${
      checked ? 'bg-accent justify-end' : 'bg-subtle border border-hairline-strong justify-start'
    }`}
  >
    <span className="w-5 h-5 rounded-full bg-surface shadow-xs" />
  </button>
);

export interface SettingToggleRowProps {
  label: React.ReactNode;
  description?: React.ReactNode;
  leading?: React.ReactNode;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
  className?: string;
  variant?: 'card' | 'flush';
}

export const SettingToggleRow: React.FC<SettingToggleRowProps> = ({
  label,
  description,
  leading,
  checked,
  disabled = false,
  onToggle,
  className = '',
  variant = 'flush',
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={onToggle}
    className={`w-full min-h-[var(--ds-row-h)] flex items-center justify-between gap-3 text-left transition-colors disabled:opacity-45 ${
      variant === 'card'
        ? 'px-3.5 sm:px-4 py-[var(--ds-row-py)] rounded-[var(--ds-radius-control)] border border-hairline bg-surface hover:bg-subtle/60 hover:border-hairline-strong active:scale-[0.99]'
        : 'px-3.5 sm:px-4 py-[var(--ds-row-py)] bg-transparent hover:bg-subtle/55 active:opacity-85'
    } ${className}`}
  >
    <div className="flex items-start gap-2.5 min-w-0 flex-1">
      {leading && <div className="shrink-0 mt-0.5">{leading}</div>}
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink">{label}</p>
        {description && (
          <p className="type-micro leading-snug mt-0.5">{description}</p>
        )}
      </div>
    </div>
    <span
      aria-hidden="true"
      className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
        checked ? 'bg-accent justify-end' : 'bg-subtle border border-hairline-strong justify-start'
      }`}
    >
      <span className="w-5 h-5 rounded-full bg-surface shadow-xs" />
    </span>
  </button>
);

/* ============================================================================
   Input, Select & Textarea — Unified Accessible Form Primitives
   ============================================================================ */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  surface?: 'surface' | 'canvas';
  fieldSize?: 'sm' | 'md';
  invalid?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ surface = 'surface', fieldSize = 'md', invalid = false, className = '', ...rest }, ref) => (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`w-full rounded-[var(--ds-radius-control)] border text-ink placeholder:text-ink-muted/75 focus:outline-none focus:border-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
        fieldSize === 'sm'
          ? 'min-h-[var(--ds-control-h-sm)] px-2.5 py-1 text-xs'
          : 'min-h-[var(--ds-control-h)] px-3 py-1.5 text-sm sm:text-xs'
      } ${surface === 'canvas' ? 'bg-canvas' : 'bg-surface'} ${
        invalid ? 'border-danger' : 'border-hairline-strong hover:border-accent/55'
      } ${className}`}
      {...rest}
    />
  ),
);
Input.displayName = 'Input';

export { Select, type SelectOptionItem, type SelectProps } from './forms/Select';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  surface?: 'surface' | 'canvas';
  invalid?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ surface = 'surface', invalid = false, className = '', ...rest }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`w-full rounded-[var(--ds-radius-control)] border px-3 py-2 text-sm sm:text-xs text-ink placeholder:text-ink-muted/75 focus:outline-none focus:border-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
        surface === 'canvas' ? 'bg-canvas' : 'bg-surface'
      } ${
        invalid ? 'border-danger' : 'border-hairline-strong hover:border-accent/55'
      } ${className}`}
      {...rest}
    />
  ),
);
Textarea.displayName = 'Textarea';
