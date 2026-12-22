import React, { useId, useState } from 'react';
import { CaretDown } from '@phosphor-icons/react';

/* ============================================================================
   SurfaceCard — Single-Elevation Semantic Container
   Tokenized padding (>= inner gap) and consistent 16px corner radius.
   ============================================================================ */
export interface SurfaceCardProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: 'div' | 'section' | 'article' | 'aside';
  tone?: 'default' | 'subtle' | 'accent' | 'custom';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const TONE_CLASSES: Record<NonNullable<SurfaceCardProps['tone']>, string> = {
  default: 'bg-surface border border-hairline',
  subtle: 'bg-subtle border border-hairline',
  accent: 'bg-accent text-accent-ink border border-transparent',
  custom: '',
};

const PAD_CLASSES: Record<NonNullable<SurfaceCardProps['padding']>, string> = {
  none: '',
  sm: 'p-[var(--ds-card-pad-sm)]',
  md: 'p-[var(--ds-card-pad-md)]',
  lg: 'p-[var(--ds-card-pad-lg)]',
};

export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  as: Tag = 'div',
  tone = 'default',
  padding = 'md',
  className = '',
  children,
  ...rest
}) => (
  <Tag
    className={`rounded-[var(--ds-radius-card)] ${TONE_CLASSES[tone]} ${PAD_CLASSES[padding]} ${className}`}
    {...rest}
  >
    {children}
  </Tag>
);

/* ============================================================================
   Stack & Cluster — Consistent Spatial Rhythm Without Arbitrary Spacing
   ============================================================================ */
export interface StackProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'ul';
  gap?: 'xs' | 'sm' | 'md' | 'lg';
}

const STACK_GAP: Record<NonNullable<StackProps['gap']>, string> = {
  xs: 'space-y-[var(--ds-space-1)]',
  sm: 'space-y-[var(--ds-space-2)]',
  md: 'space-y-[var(--ds-space-3)]',
  lg: 'space-y-[var(--ds-space-4)]',
};

export const Stack: React.FC<StackProps> = ({
  as: Tag = 'div',
  gap = 'md',
  className = '',
  children,
  ...rest
}) => (
  <Tag className={`min-w-0 ${STACK_GAP[gap]} ${className}`} {...rest}>
    {children}
  </Tag>
);

export interface ClusterProps extends React.HTMLAttributes<HTMLDivElement> {
  gap?: 'xs' | 'sm' | 'md' | 'lg';
  align?: 'start' | 'center' | 'end' | 'baseline';
  justify?: 'start' | 'between' | 'end' | 'center';
  wrap?: boolean;
}

const CLUSTER_GAP: Record<NonNullable<ClusterProps['gap']>, string> = {
  xs: 'gap-[var(--ds-space-1)]',
  sm: 'gap-[var(--ds-space-2)]',
  md: 'gap-[var(--ds-space-3)]',
  lg: 'gap-[var(--ds-space-4)]',
};

const CLUSTER_ALIGN: Record<NonNullable<ClusterProps['align']>, string> = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  baseline: 'items-baseline',
};

const CLUSTER_JUSTIFY: Record<NonNullable<ClusterProps['justify']>, string> = {
  start: 'justify-start',
  between: 'justify-between',
  end: 'justify-end',
  center: 'justify-center',
};

export const Cluster: React.FC<ClusterProps> = ({
  gap = 'sm',
  align = 'center',
  justify = 'start',
  wrap = true,
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`flex min-w-0 ${wrap ? 'flex-wrap' : ''} ${CLUSTER_GAP[gap]} ${CLUSTER_ALIGN[align]} ${CLUSTER_JUSTIFY[justify]} ${className}`}
    {...rest}
  >
    {children}
  </div>
);

/* ============================================================================
   SectionHeading & SectionContainer — Unified Editorial Section Headings
   ============================================================================ */
export interface SectionHeadingProps {
  as?: 'h2' | 'h3' | 'h4';
  size?: 'heading' | 'title';
  kicker?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  divider?: boolean;
  className?: string;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({
  as: HeadingTag = 'h3',
  size = 'title',
  kicker,
  title,
  subtitle,
  action,
  divider = false,
  className = '',
}) => (
  <div
    className={`flex flex-wrap items-start justify-between gap-[var(--ds-row-gap)] min-w-0 ${
      divider ? 'pb-2.5 border-b border-hairline' : ''
    } ${className}`}
  >
    <div className="min-w-0 flex-1 space-y-0.5">
      {kicker && <div className="type-micro font-medium text-accent">{kicker}</div>}
      <HeadingTag className={`${size === 'heading' ? 'type-heading font-semibold text-ink' : 'type-title'}`}>
        {title}
      </HeadingTag>
      {subtitle && <p className="type-meta leading-relaxed">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
  </div>
);

export interface SectionContainerProps {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export const SectionContainer: React.FC<SectionContainerProps> = ({
  title,
  subtitle,
  action,
  className = '',
  children,
}) => (
  <section className={`min-w-0 space-y-[var(--ds-space-3)] sm:space-y-[var(--ds-space-4)] ${className}`}>
    {(title || action) && (
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-[var(--ds-space-3)] min-w-0">
        <div className="min-w-0">
          {title && <h2 className="type-heading font-semibold text-ink">{title}</h2>}
          {subtitle && <p className="mt-0.5 type-meta">{subtitle}</p>}
        </div>
        {action && <div className="min-w-0 max-w-full xl:shrink-0">{action}</div>}
      </div>
    )}
    {children}
  </section>
);

/* ============================================================================
   RowList, SettingRow, KeyValueRow & MetaLine — Compact Single-Elevation Rows
   Replaces nested bordered sub-cards and repetitive flex justify-between blocks.
   ============================================================================ */
export interface RowListProps extends React.HTMLAttributes<HTMLDivElement> {
  framed?: boolean;
}

export const RowList: React.FC<RowListProps> = ({
  framed = false,
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`divide-y divide-hairline min-w-0 ${
      framed ? 'rounded-[var(--ds-radius-control)] border border-hairline bg-surface overflow-hidden' : ''
    } ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export interface SettingRowProps {
  leading?: React.ReactNode;
  label: React.ReactNode;
  description?: React.ReactNode;
  control: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export const SettingRow: React.FC<SettingRowProps> = ({
  leading,
  label,
  description,
  control,
  compact = false,
  className = '',
}) => (
  <div
    className={`min-w-0 flex items-center justify-between gap-[var(--ds-row-gap)] ${
      compact ? 'min-h-[var(--ds-control-h)] py-1.5' : 'min-h-[var(--ds-row-h)] py-[var(--ds-row-py)]'
    } ${className}`}
  >
    <div className="flex items-start gap-2.5 min-w-0 flex-1">
      {leading && <span className="shrink-0 mt-0.5 text-ink-muted">{leading}</span>}
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink truncate">{label}</p>
        {description && (
          <p className="type-micro leading-snug mt-0.5">{description}</p>
        )}
      </div>
    </div>
    <div className="shrink-0 flex items-center gap-2">{control}</div>
  </div>
);

export interface KeyValueRowProps {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  emphasis?: boolean;
  className?: string;
}

export const KeyValueRow: React.FC<KeyValueRowProps> = ({
  label,
  value,
  hint,
  emphasis = false,
  className = '',
}) => (
  <div
    className={`min-w-0 flex items-baseline justify-between gap-3 py-[var(--ds-row-py)] ${className}`}
  >
    <div className="min-w-0">
      <span className={emphasis ? 'text-xs font-semibold text-ink' : 'type-meta'}>{label}</span>
      {hint && <p className="type-micro mt-0.5">{hint}</p>}
    </div>
    <span
      className={`shrink-0 tabular-nums ${
        emphasis ? 'text-sm font-semibold text-accent' : 'text-xs font-medium text-ink'
      }`}
    >
      {value}
    </span>
  </div>
);

export interface MetaLineProps {
  items: ReadonlyArray<React.ReactNode>;
  size?: 'meta' | 'micro';
  className?: string;
}

export const MetaLine: React.FC<MetaLineProps> = ({
  items,
  size = 'meta',
  className = '',
}) => {
  const visible = items.filter((item) => item !== null && item !== undefined && item !== false && item !== '');
  if (visible.length === 0) return null;
  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0 ${
        size === 'micro' ? 'type-micro' : 'type-meta'
      } ${className}`}
    >
      {visible.map((item, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && (
            <span aria-hidden="true" className="opacity-50 select-none">
              ·
            </span>
          )}
          <span className="min-w-0">{item}</span>
        </React.Fragment>
      ))}
    </div>
  );
};

/* ============================================================================
   Disclosure — Accessible Collapsible Section / Accordion Without Boilerplate
   ============================================================================ */
export interface DisclosureProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  summary?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
  framed?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const Disclosure: React.FC<DisclosureProps> = ({
  title,
  subtitle,
  summary,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  framed = true,
  className = '',
  children,
}) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
  const contentId = useId();

  const toggle = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  return (
    <div
      className={`min-w-0 ${
        framed
          ? 'rounded-[var(--ds-radius-control)] border border-hairline bg-surface'
          : 'border-t border-hairline'
      } ${className}`}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={toggle}
        className={`w-full min-h-[var(--ds-row-h)] flex items-center justify-between gap-3 text-left transition-colors ${
          framed ? 'px-3 py-[var(--ds-row-py)] hover:bg-subtle/40 rounded-[var(--ds-radius-control)]' : 'py-[var(--ds-row-py)] hover:text-accent'
        }`}
      >
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-ink truncate">{title}</p>
          {subtitle && <p className="type-micro truncate mt-0.5">{subtitle}</p>}
        </div>
        <div className="shrink-0 flex items-center gap-2">
          {summary && <span className="type-micro font-medium text-accent">{summary}</span>}
          <CaretDown
            className={`w-4 h-4 text-ink-muted transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-accent' : ''
            }`}
            aria-hidden="true"
          />
        </div>
      </button>
      {isOpen && (
        <div
          id={contentId}
          className={framed ? 'px-3 pb-3 pt-1 border-t border-hairline' : 'pb-3'}
        >
          {children}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   MasterDetailLayout — Reusable Adaptive Dual-Pane Container
   Symmetrical sticky offset and tokenized 16px card shell.
   ============================================================================ */
export interface MasterDetailLayoutProps {
  aside: React.ReactNode;
  asideLabel: string;
  asideVisible?: boolean;
  asidePosition?: 'left' | 'right';
  asideWidthClass?: string;
  asideClassName?: string;
  stickyOffsetClass?: string;
  children: React.ReactNode;
}

export const MasterDetailLayout: React.FC<MasterDetailLayoutProps> = ({
  aside,
  asideLabel,
  asideVisible = true,
  asidePosition = 'left',
  asideWidthClass = 'md:w-64 lg:w-72 xl:w-[296px]',
  asideClassName = '',
  stickyOffsetClass = 'top-[var(--ds-sticky-top)] max-h-[calc(100dvh-var(--app-header-h)-2rem)]',
  children,
}) => {
  const pane = asideVisible ? (
    <aside
      aria-label={asideLabel}
      className={`hidden md:flex md:flex-col shrink-0 sticky rounded-[var(--ds-radius-card)] bg-surface border border-hairline p-[var(--ds-card-pad-sm)] overflow-hidden ${stickyOffsetClass} ${asideWidthClass} ${asideClassName}`}
    >
      {aside}
    </aside>
  ) : null;

  return (
    <div className="flex gap-[var(--ds-space-4)] lg:gap-[var(--ds-space-5)] xl:gap-[var(--ds-space-6)] items-start">
      {asidePosition === 'left' && pane}
      <div className="flex-1 min-w-0">{children}</div>
      {asidePosition === 'right' && pane}
    </div>
  );
};
