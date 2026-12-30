import React from 'react';
import { CaretRight, WarningCircle } from '@phosphor-icons/react';
import { BottomSheet } from './BottomSheet';
import { Button } from './Primitives';

/* ============================================================================
   Badge — Quiet Semantic Status Indicator (Use for status/rulings, NOT static tags)
   ============================================================================ */
export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'info'
  | 'gold'
  | 'warning'
  | 'danger';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
}

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-subtle text-ink-muted border-hairline',
  accent: 'bg-accent/12 text-accent border-accent/25',
  success: 'bg-success/12 text-success border-success/28',
  info: 'bg-info/12 text-info border-info/28',
  gold: 'bg-gold/12 text-gold border-gold/28',
  warning: 'bg-warning/12 text-warning border-warning/28',
  danger: 'bg-danger/12 text-danger border-danger/28',
};

export const Badge: React.FC<BadgeProps> = ({
  tone = 'neutral',
  icon,
  size = 'sm',
  className = '',
  children,
  ...rest
}) => (
  <span
    className={`inline-flex items-center gap-1 rounded-[var(--ds-radius-inset)] border font-semibold whitespace-nowrap shrink-0 tabular-nums ${
      size === 'sm' ? 'px-2 py-0.5 type-micro' : 'px-2.5 py-1 text-xs'
    } ${BADGE_TONES[tone]} ${className}`}
    {...rest}
  >
    {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
    <span>{children}</span>
  </span>
);

/* ============================================================================
   FilterChip — Interactive Single-Line Toggle Button (>=44px Mobile Target)
   ============================================================================ */
export interface FilterChipProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  active?: boolean;
  icon?: React.ReactNode;
  count?: number;
  size?: 'sm' | 'md';
  children: React.ReactNode;
}

export const FilterChip: React.FC<FilterChipProps> = ({
  active = false,
  icon,
  count,
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}) => (
  <button
    type={type}
    aria-pressed={active}
    className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--ds-radius-control)] border font-medium whitespace-nowrap shrink-0 transition-colors duration-150 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none ${
      size === 'sm'
        ? 'min-h-[var(--ds-control-h-sm)] px-2.5 py-1 type-micro'
        : 'min-h-[var(--ds-control-h)] px-3 py-1 text-xs'
    } ${
      active
        ? 'bg-accent text-accent-ink border-transparent'
        : 'bg-canvas border-hairline text-ink-muted hover:text-ink hover:border-hairline-strong'
    } ${className}`}
    {...rest}
  >
    {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
    <span>{children}</span>
    {typeof count === 'number' && (
      <span
        className={`type-micro ${
          active ? 'opacity-85 text-accent-ink' : 'text-ink-muted/85'
        }`}
      >
        {count}
      </span>
    )}
  </button>
);

/* ============================================================================
   ConfirmSheet — Adaptive Destructive / High-Impact Action Confirmation
   Replaces duplicated inline two-click `confirmReset` state flags across views.
   ============================================================================ */
export interface ConfirmSheetProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  consequence?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
}

export const ConfirmSheet: React.FC<ConfirmSheetProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  consequence,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
}) => (
  <BottomSheet
    open={open}
    onClose={() => {
      if (!busy) onClose();
    }}
    desktopVariant="dialog"
    title={title}
    footer={
      <div className="flex items-center justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button
          variant={tone === 'danger' ? 'danger' : 'primary'}
          size="sm"
          disabled={busy}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    }
  >
    <div className="space-y-3 text-sm text-ink-body leading-relaxed">
      <p>{description}</p>
      {consequence && (
        <div
          className={`flex items-start gap-2 rounded-[var(--ds-radius-inset)] border px-3 py-2.5 text-xs ${
            tone === 'danger'
              ? 'border-danger/30 bg-danger/8 text-ink-body'
              : 'border-hairline bg-subtle/60 text-ink-muted'
          }`}
        >
          {tone === 'danger' && (
            <WarningCircle className="w-4 h-4 text-danger shrink-0 mt-0.5" weight="fill" />
          )}
          <span>{consequence}</span>
        </div>
      )}
    </div>
  </BottomSheet>
);

/* ============================================================================
   CardHeader — Unified Editorial Section / Card Header Row
   ============================================================================ */
export interface CardHeaderProps {
  kicker?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  divider?: boolean;
  className?: string;
}

export const CardHeader: React.FC<CardHeaderProps> = ({
  kicker,
  title,
  subtitle,
  action,
  divider = false,
  className = '',
}) => (
  <div
    className={`flex flex-wrap items-start justify-between gap-3 ${
      divider ? 'pb-3 border-b border-hairline' : ''
    } ${className}`}
  >
    <div className="min-w-0 space-y-0.5">
      {kicker && (
        <div className="text-xs font-medium text-accent flex items-center gap-1.5">
          {kicker}
        </div>
      )}
      <h2 className="type-heading font-semibold text-ink">{title}</h2>
      {subtitle && <p className="text-xs text-ink-muted leading-relaxed">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
  </div>
);

/* ============================================================================
   InteractiveRow — Consistent Accessible Tappable Row / Link Pattern
   ============================================================================ */
function sanitizeRowHref(raw: string): string {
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

export interface InteractiveRowProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  variant?: 'card' | 'flush';
  /** When provided, renders an accessible anchor element with safe href validation */
  href?: string;
  external?: boolean;
  target?: string;
  rel?: string;
}

export const InteractiveRow: React.FC<InteractiveRowProps> = ({
  leading,
  title,
  subtitle,
  trailing,
  showChevron = false,
  variant = 'card',
  href,
  external = true,
  target,
  rel,
  className = '',
  type = 'button',
  ...rest
}) => {
  const rowClassName = `w-full min-w-0 min-h-[var(--ds-row-h)] flex items-center gap-3 text-left transition-all duration-150 disabled:opacity-45 disabled:pointer-events-none group ${
    variant === 'flush'
      ? 'px-3.5 sm:px-4 py-[var(--ds-row-py)] bg-transparent hover:bg-subtle/55 active:opacity-85'
      : 'px-3.5 sm:px-4 py-[var(--ds-row-py)] rounded-[var(--ds-radius-control)] border border-hairline bg-surface hover:bg-subtle/60 hover:border-hairline-strong active:scale-[0.99]'
  } ${className}`;

  const content = (
    <>
      {leading && <span className="shrink-0 flex items-center justify-center">{leading}</span>}
      <span className="flex-1 min-w-0">
        <span className="block text-sm sm:text-xs font-medium text-ink group-hover:text-accent transition-colors truncate">
          {title}
        </span>
        {subtitle && (
          <span className="block type-micro truncate mt-0.5">
            {subtitle}
          </span>
        )}
      </span>
      {trailing && <span className="shrink-0 text-xs text-ink-muted tabular-nums">{trailing}</span>}
      {showChevron && (
        <CaretRight
          className="w-4 h-4 text-ink-muted shrink-0 group-hover:text-accent transition-colors"
          aria-hidden="true"
        />
      )}
    </>
  );

  if (href) {
    const safeHref = sanitizeRowHref(href);
    const externalProps = external
      ? {
          target: target ?? '_blank',
          rel: rel ?? 'noopener noreferrer',
        }
      : { target, rel };
    return (
      <a href={safeHref} {...externalProps} className={rowClassName}>
        {content}
      </a>
    );
  }

  return (
    <button type={type} className={rowClassName} {...rest}>
      {content}
    </button>
  );
};
