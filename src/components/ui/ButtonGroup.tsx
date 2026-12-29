import React from 'react';

/* ============================================================================
   ButtonGroup — Connected or Hairline-Separated Action Cluster
   Adaptive touch height on mobile (>= 44px), compact fine-pointer desktop.
   ============================================================================ */
export interface ButtonGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: 'horizontal' | 'vertical';
  attached?: boolean;
  ariaLabel?: string;
}

export const ButtonGroup: React.FC<ButtonGroupProps> = ({
  orientation = 'horizontal',
  attached = true,
  ariaLabel,
  className = '',
  children,
  ...rest
}) => {
  const layoutClass =
    orientation === 'vertical'
      ? attached
        ? 'inline-flex flex-col items-stretch divide-y divide-hairline rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface overflow-hidden'
        : 'inline-flex flex-col items-stretch gap-1.5'
      : attached
        ? 'inline-flex flex-row items-stretch divide-x divide-hairline rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface overflow-hidden max-w-full'
        : 'inline-flex flex-row flex-wrap items-center gap-1.5';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`${layoutClass} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

export interface ButtonGroupItemProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: 'sm' | 'md';
  tone?: 'default' | 'accent' | 'danger';
}

export const ButtonGroupItem: React.FC<ButtonGroupItemProps> = ({
  active = false,
  size = 'md',
  tone = 'default',
  type = 'button',
  className = '',
  ...rest
}) => {
  const sizeClass =
    size === 'sm'
      ? 'min-h-[var(--ds-control-h-sm)] px-2.5 py-1 text-xs'
      : 'min-h-[var(--ds-control-h)] px-3 py-1.5 text-xs';

  const toneClass = active
    ? tone === 'danger'
      ? 'bg-danger/12 text-danger font-semibold'
      : 'bg-accent/12 text-accent font-semibold'
    : tone === 'danger'
      ? 'bg-transparent text-ink-muted hover:text-danger hover:bg-danger/8 font-medium'
      : 'bg-transparent text-ink-body hover:text-ink hover:bg-subtle font-medium';

  return (
    <button
      type={type}
      aria-pressed={active || undefined}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent disabled:opacity-45 disabled:pointer-events-none active:scale-[0.98] ${sizeClass} ${toneClass} ${className}`}
      {...rest}
    />
  );
};
