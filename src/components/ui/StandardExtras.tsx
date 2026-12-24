import React, { useCallback } from 'react';
import { ArrowClockwise, CaretRight, Check, CircleNotch, Copy, WarningCircle } from '@phosphor-icons/react';
import { useClipboard } from '../../hooks/useReusableLogic';
import { Kbd, type KbdProps } from './DisplayPrimitives';
import { Tooltip } from './Tooltip';

/* ============================================================================
   KbdGroup — Clean Keyboard Shortcut Combination Layout
   ============================================================================ */
export interface KbdGroupProps {
  keys: ReadonlyArray<string>;
  separator?: string;
  size?: KbdProps['size'];
  tone?: KbdProps['tone'];
  className?: string;
}

export const KbdGroup: React.FC<KbdGroupProps> = ({
  keys,
  separator = '+',
  size = 'xs',
  tone = 'subtle',
  className = '',
}) => (
  <span className={`inline-flex items-center gap-1 shrink-0 ${className}`}>
    {keys.map((key, idx) => (
      <React.Fragment key={`${key}-${idx}`}>
        {idx > 0 && separator && (
          <span aria-hidden="true" className="type-micro text-ink-muted/70 select-none">
            {separator}
          </span>
        )}
        <Kbd size={size} tone={tone}>
          {key}
        </Kbd>
      </React.Fragment>
    ))}
  </span>
);

/* ============================================================================
   CopyButton — Standardized Clipboard Action with Timed Confirmation State
   ============================================================================ */
export interface CopyButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onCopy'> {
  value: string;
  label?: string;
  copiedLabel?: string;
  size?: 'xs' | 'sm' | 'md';
  variant?: 'ghost' | 'subtle';
  tooltip?: string;
  resetMs?: number;
  onCopied?: () => void;
  onCopyError?: () => void;
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  value,
  label,
  copiedLabel = 'Copied',
  size = 'sm',
  variant = 'ghost',
  tooltip,
  resetMs = 1800,
  onCopied,
  onCopyError,
  className = '',
  onClick,
  ...rest
}) => {
  const { copied, copy } = useClipboard({
    resetMs,
    onCopied,
    onError: onCopyError,
  });

  const handleCopy = useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(e);
      if (e.defaultPrevented) return;
      await copy(value);
    },
    [copy, onClick, value],
  );

  const sizeClass =
    label
      ? size === 'xs'
        ? 'min-h-[var(--ds-control-h-sm)] px-2 py-1 text-xs'
        : 'min-h-[var(--ds-control-h)] px-2.5 py-1.5 text-xs'
      : size === 'xs'
        ? 'min-w-[32px] min-h-[32px]'
        : size === 'md'
          ? 'min-w-[var(--ds-control-h)] min-h-[var(--ds-control-h)]'
          : 'min-w-[var(--ds-control-h-sm)] min-h-[var(--ds-control-h-sm)]';

  const variantClass =
    variant === 'subtle'
      ? copied
        ? 'bg-accent/12 text-accent border border-accent/25'
        : 'bg-subtle text-ink-muted hover:text-ink border border-hairline'
      : copied
        ? 'text-accent bg-accent/10'
        : 'text-ink-muted hover:text-ink hover:bg-subtle';

  const button = (
    <button
      type="button"
      onClick={(e) => {
        void handleCopy(e);
      }}
      aria-label={rest['aria-label'] ?? (copied ? copiedLabel : label ?? 'Copy to clipboard')}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--ds-radius-inset)] font-medium transition-colors duration-150 shrink-0 active:scale-[0.96] disabled:opacity-45 disabled:pointer-events-none ${sizeClass} ${variantClass} ${className}`}
      {...rest}
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 shrink-0" weight="bold" aria-hidden="true" />
      ) : (
        <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      {label && <span>{copied ? copiedLabel : label}</span>}
    </button>
  );

  if (tooltip || (!label && !rest.title)) {
    return (
      <Tooltip content={copied ? copiedLabel : tooltip ?? 'Copy'}>
        {button}
      </Tooltip>
    );
  }

  return button;
};

/* ============================================================================
   Item — Composable Flexible Row (Media, Title, Description, Meta, Actions)
   ============================================================================ */
export interface ItemProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  media?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  compact?: boolean;
  interactive?: boolean;
}

export const Item: React.FC<ItemProps> = ({
  media,
  title,
  description,
  meta,
  actions,
  compact = false,
  interactive = false,
  className = '',
  ...rest
}) => (
  <div
    className={`min-w-0 flex items-start gap-2.5 sm:gap-3 ${
      compact ? 'py-2 px-2.5' : 'py-2.5 px-3'
    } ${
      interactive
        ? 'rounded-[var(--ds-radius-control)] hover:bg-subtle/60 transition-colors'
        : ''
    } ${className}`}
    {...rest}
  >
    {media && <div className="shrink-0 mt-0.5">{media}</div>}
    <div className="min-w-0 flex-1">
      <div className="text-xs font-semibold text-ink leading-snug">{title}</div>
      {description && (
        <div className="mt-0.5 type-micro text-ink-muted leading-snug">{description}</div>
      )}
      {meta && <div className="mt-1 type-micro text-ink-muted">{meta}</div>}
    </div>
    {actions && <div className="shrink-0 flex items-center gap-1">{actions}</div>}
  </div>
);

/* ============================================================================
   Spinner & StatusDot — Clean Compositor-Friendly Feedback Indicators
   ============================================================================ */
export interface SpinnerProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}

const SPINNER_SIZE: Record<NonNullable<SpinnerProps['size']>, string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

export const Spinner: React.FC<SpinnerProps> = ({
  size = 'sm',
  label = 'Loading',
  className = '',
}) => (
  <span role="status" aria-label={label} className={`inline-flex items-center justify-center shrink-0 ${className}`}>
    <CircleNotch className={`${SPINNER_SIZE[size]} animate-spin text-current`} weight="bold" aria-hidden="true" />
  </span>
);

export interface StatusDotProps {
  tone?: 'accent' | 'success' | 'warning' | 'danger' | 'gold' | 'muted';
  size?: 'xs' | 'sm' | 'md';
  live?: boolean;
  label?: string;
  className?: string;
}

const DOT_TONE: Record<NonNullable<StatusDotProps['tone']>, string> = {
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  gold: 'bg-gold',
  muted: 'bg-ink-muted/60',
};

const DOT_SIZE: Record<NonNullable<StatusDotProps['size']>, string> = {
  xs: 'w-1.5 h-1.5',
  sm: 'w-2 h-2',
  md: 'w-2.5 h-2.5',
};

export const StatusDot: React.FC<StatusDotProps> = ({
  tone = 'accent',
  size = 'xs',
  live = false,
  label,
  className = '',
}) => (
  <span
    aria-label={label}
    aria-hidden={label ? undefined : true}
    className={`inline-block rounded-full shrink-0 ${DOT_SIZE[size]} ${DOT_TONE[tone]} ${
      live ? 'animate-pulse' : ''
    } ${className}`}
  />
);

/* ============================================================================
   Shimmer & ShimmerText — GPU-Composited Sheen Loading Primitives
   ============================================================================ */
export interface ShimmerProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: 'inset' | 'control' | 'card' | 'full';
}

const SHIMMER_RADIUS: Record<NonNullable<ShimmerProps['rounded']>, string> = {
  inset: 'rounded-[var(--ds-radius-inset)]',
  control: 'rounded-[var(--ds-radius-control)]',
  card: 'rounded-[var(--ds-radius-card)]',
  full: 'rounded-full',
};

export const Shimmer: React.FC<ShimmerProps> = ({
  rounded = 'inset',
  className = '',
  ...rest
}) => (
  <div
    aria-hidden="true"
    className={`bg-subtle ds-shimmer ${SHIMMER_RADIUS[rounded]} ${className}`}
    {...rest}
  />
);

export interface ShimmerTextProps extends React.HTMLAttributes<HTMLSpanElement> {
  active?: boolean;
}

export const ShimmerText: React.FC<ShimmerTextProps> = ({
  active = true,
  className = '',
  children,
  ...rest
}) => (
  <span
    className={`${active ? 'ds-shimmer-text' : 'text-ink-muted'} ${className}`}
    {...rest}
  >
    {children}
  </span>
);

/* ============================================================================
   Breadcrumb — Compact Accessible Navigation Trail
   ============================================================================ */
export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export interface BreadcrumbProps {
  items: ReadonlyArray<BreadcrumbItem>;
  ariaLabel?: string;
  className?: string;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({
  items,
  ariaLabel = 'Breadcrumb',
  className = '',
}) => (
  <nav aria-label={ariaLabel} className={`min-w-0 ${className}`}>
    <ol className="flex flex-wrap items-center gap-1 type-micro">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-1 min-w-0">
            {idx > 0 && (
              <CaretRight className="w-3 h-3 text-ink-muted/60 shrink-0" aria-hidden="true" />
            )}
            {isLast || !item.onClick ? (
              <span
                aria-current={isLast ? 'page' : undefined}
                className={`truncate ${isLast ? 'font-semibold text-ink' : 'text-ink-muted'}`}
              >
                {item.label}
              </span>
            ) : (
              <button
                type="button"
                onClick={item.onClick}
                className="truncate text-ink-muted hover:text-accent transition-colors rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {item.label}
              </button>
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);

/* ============================================================================
   Stepper — Lightweight Multi-Step Progress Header
   ============================================================================ */
export interface StepperStep {
  id: string;
  label: string;
  description?: string;
}

export interface StepperProps {
  steps: ReadonlyArray<StepperStep>;
  currentIndex: number;
  className?: string;
}

export const Stepper: React.FC<StepperProps> = ({
  steps,
  currentIndex,
  className = '',
}) => (
  <ol aria-label="Progress steps" className={`flex items-center gap-2 min-w-0 ${className}`}>
    {steps.map((step, idx) => {
      const done = idx < currentIndex;
      const active = idx === currentIndex;
      return (
        <li key={step.id} className="flex items-center gap-2 flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-6 h-6 rounded-full type-micro font-semibold flex items-center justify-center shrink-0 tabular-nums transition-colors ${
                done
                  ? 'bg-accent text-accent-ink'
                  : active
                    ? 'bg-accent/15 text-accent ring-1 ring-accent'
                    : 'bg-subtle text-ink-muted border border-hairline'
              }`}
              aria-hidden="true"
            >
              {done ? <Check className="w-3.5 h-3.5" weight="bold" /> : idx + 1}
            </span>
            <span className="min-w-0">
              <span
                className={`block type-micro truncate ${
                  active ? 'font-semibold text-ink' : done ? 'font-medium text-accent' : 'text-ink-muted'
                }`}
              >
                {step.label}
              </span>
              {step.description && (
                <span className="hidden sm:block type-micro truncate text-ink-muted">
                  {step.description}
                </span>
              )}
            </span>
          </div>
          {idx < steps.length - 1 && (
            <span
              aria-hidden="true"
              className={`flex-1 h-px min-w-[12px] ${done ? 'bg-accent/50' : 'bg-hairline'}`}
            />
          )}
        </li>
      );
    })}
  </ol>
);

/* ============================================================================
   VisuallyHidden — Screen-Reader-Only Utility Component
   ============================================================================ */
export interface VisuallyHiddenProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: React.ReactNode;
}

export const VisuallyHidden: React.FC<VisuallyHiddenProps> = ({
  className = '',
  children,
  ...rest
}) => (
  <span className={`sr-only ${className}`} {...rest}>
    {children}
  </span>
);

/* ============================================================================
   InlineRetry — Compact Accessible Error & Retry Notice
   ============================================================================ */
export interface InlineRetryProps {
  message: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export const InlineRetry: React.FC<InlineRetryProps> = ({
  message,
  onRetry,
  retryLabel = 'Try again',
  className = '',
}) => (
  <div
    role="alert"
    className={`rounded-[var(--ds-radius-control)] border border-danger/30 bg-danger/10 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-danger ${className}`}
  >
    <div className="flex items-start gap-2 min-w-0 flex-1">
      <WarningCircle className="w-4 h-4 shrink-0 mt-0.5" weight="duotone" aria-hidden="true" />
      <span className="min-w-0 leading-relaxed">{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[var(--ds-control-h-sm)] px-2.5 py-1 rounded-[var(--ds-radius-inset)] bg-surface border border-danger/35 text-danger hover:bg-danger/10 font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors active:scale-[0.97]"
      >
        <ArrowClockwise className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{retryLabel}</span>
      </button>
    )}
  </div>
);

/* ============================================================================
   ProgressRing — Compact Theme-Adaptive Circular Progress Indicator
   ============================================================================ */
export interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  showValue?: boolean;
  tone?: 'accent' | 'gold' | 'success';
  className?: string;
}

const RING_STROKE_CLASS: Record<NonNullable<ProgressRingProps['tone']>, string> = {
  accent: 'stroke-accent',
  gold: 'stroke-gold',
  success: 'stroke-success',
};

export const ProgressRing: React.FC<ProgressRingProps> = ({
  value,
  size = 44,
  strokeWidth = 3.5,
  label,
  showValue = false,
  tone = 'accent',
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? `${Math.round(clamped)}% complete`}
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-subtle"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className={`${RING_STROKE_CLASS[tone]} transition-[stroke-dashoffset] duration-300`}
        />
      </svg>
      {showValue && (
        <span className="absolute inset-0 flex items-center justify-center type-micro font-semibold text-ink tabular-nums">
          {Math.round(clamped)}%
        </span>
      )}
    </div>
  );
};

