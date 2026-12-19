import React, { useEffect, useId, useRef } from 'react';
import { ArrowUp, Check, type IconWeight } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useOptionalChrome } from '../../context/ChromeContext';
import { useScrollThreshold } from '../../hooks/useReusableLogic';
import { THEME_DEFINITIONS, THEME_MAP } from '../../data/themes';
import type { ThemeMode } from '../../types/app';
import { GENTLE_EASE, SERENE_SPRING } from './motionTokens';
import { ScrollArea } from './ScrollArea';
import { Tooltip } from './Tooltip';

/* ============================================================================
   SurfaceCard — Single-Elevation Semantic Container
   Tokenized padding (>= inner gap) and consistent 16px corner radius.
   ============================================================================ */
export interface SurfaceCardProps extends React.HTMLAttributes<HTMLDivElement> {
  as?: 'div' | 'section' | 'article' | 'aside';
  tone?: 'default' | 'subtle' | 'accent';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const TONE_CLASSES: Record<NonNullable<SurfaceCardProps['tone']>, string> = {
  default: 'bg-surface border border-hairline',
  subtle: 'bg-subtle border border-hairline',
  accent: 'bg-accent text-accent-ink border border-transparent',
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
   SectionContainer — Consistent Section Heading + Content Rhythm
   ============================================================================ */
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
          {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
        </div>
        {action && <div className="min-w-0 max-w-full xl:shrink-0">{action}</div>}
      </div>
    )}
    {children}
  </section>
);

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

/* ============================================================================
   ReadingProgressHairline — Zero-Rerender Direct-Transform Scroll Bar
   ============================================================================ */
export const ReadingProgressHairline: React.FC = () => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const { chromeHidden, focusMode, sidebarCollapsed } = useOptionalChrome();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let frameId: number | null = null;

    const update = () => {
      frameId = null;
      const bar = barRef.current;
      if (!bar) return;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const progress = docHeight > 24 ? Math.max(0, Math.min(1, window.scrollY / docHeight)) : 0;
      bar.style.transform = `scaleX(${progress})`;
    };

    const schedule = () => {
      if (frameId === null) {
        frameId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`fixed right-0 z-[28] h-[3px] pointer-events-none bg-accent/15 ${
        focusMode
          ? 'top-0 left-0'
          : `${
              chromeHidden
                ? 'top-[env(safe-area-inset-top,0px)]'
                : 'top-[calc(var(--app-header-h)+env(safe-area-inset-top,0px))]'
            } md:top-[var(--app-header-h)] left-0 ${
              sidebarCollapsed
                ? 'md:left-[var(--ds-sidebar-collapsed-w)]'
                : 'md:left-[var(--ds-sidebar-collapsed-w)] lg:left-[var(--ds-sidebar-w)]'
            }`
      }`}
    >
      <div
        ref={barRef}
        className="h-full bg-gradient-to-r from-accent via-accent to-gold will-change-transform"
        style={{
          transform: 'scaleX(0)',
          transformOrigin: 'left center',
        }}
      />
    </div>
  );
};

/* ============================================================================
   PageHeader — Static Editorial Header + Optional Reading Progress Hairline
   Non-sticky & non-condensing so page scroll never triggers height bounce.
   ============================================================================ */
export interface PageHeaderProps {
  kicker?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  /** Retained for backwards compatibility; page headers remain static beneath the sticky app bar */
  sticky?: boolean;
  showReadingProgress?: boolean;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  kicker,
  title,
  subtitle,
  actions,
  showReadingProgress = false,
}) => (
  <>
    {showReadingProgress && <ReadingProgressHairline />}

    <header className="relative border-b border-hairline flex flex-col md:flex-row md:items-end justify-between gap-[var(--ds-space-3)] pb-3 sm:pb-3.5 md:pt-0.5">
      <div className="min-w-0">
        {kicker && <div className="text-xs text-ink-muted">{kicker}</div>}
        <h1 className="mt-0.5 font-semibold text-ink type-display">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs sm:text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
    </header>
  </>
);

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
              className={`relative min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-[var(--ds-radius-inset)] text-xs font-medium transition-colors whitespace-nowrap shrink-0 active:scale-[0.98] inline-flex items-center justify-center gap-1.5 ${
                fullWidth ? 'flex-1 text-center' : ''
              } ${active ? 'text-accent' : 'text-ink-muted hover:text-ink'}`}
            >
              {active && (
                <motion.span
                  layoutId={`seg-active-${layoutGroupId}`}
                  transition={SERENE_SPRING}
                  className="absolute inset-0 rounded-[var(--ds-radius-inset)] bg-surface shadow-xs"
                  aria-hidden="true"
                />
              )}
              {Icon && (
                <Icon
                  className="relative z-10 w-3.5 h-3.5 shrink-0"
                  weight={active ? 'duotone' : 'regular'}
                />
              )}
              <span className="relative z-10">{opt.label}</span>
              {typeof opt.count === 'number' && (
                <span
                  className={`relative z-10 text-[11px] tabular-nums ${
                    active ? 'text-accent/80' : 'text-ink-muted/80'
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
   AtmosphereThemePicker — Generic Reusable Multi-Generational Theme Selector
   ============================================================================ */
export interface AtmosphereSwatch {
  id: ThemeMode;
  label: string;
  caption: string;
  audienceTag: string;
  canvas: string;
  surface: string;
  accent: string;
  accentInk: string;
  ink: string;
}

export const ATMOSPHERE_SWATCHES: ReadonlyArray<AtmosphereSwatch> = THEME_DEFINITIONS.map((def) => ({
  id: def.id,
  label: def.label,
  caption: def.caption,
  audienceTag: def.audienceTag,
  canvas: def.palette.canvas,
  surface: def.palette.surface,
  accent: def.palette.accent,
  accentInk: def.palette.accentInk,
  ink: def.palette.ink,
}));

export interface AtmosphereThemePickerProps {
  value: ThemeMode;
  onChange: (theme: ThemeMode) => void;
  themes?: ReadonlyArray<ThemeMode>;
  compact?: boolean;
  columns?: 2 | 4;
  ariaLabel?: string;
  statusNote?: string | null;
}

export const AtmosphereThemePicker: React.FC<AtmosphereThemePickerProps> = ({
  value,
  onChange,
  themes,
  compact = false,
  columns,
  ariaLabel = 'Reading theme',
  statusNote,
}) => {
  const swatches = themes
    ? themes
        .map((id) => THEME_MAP[id])
        .filter(Boolean)
        .map((def) => ({
          id: def.id,
          label: def.label,
          caption: def.caption,
          audienceTag: def.audienceTag,
          canvas: def.palette.canvas,
          surface: def.palette.surface,
          accent: def.palette.accent,
          accentInk: def.palette.accentInk,
          ink: def.palette.ink,
        }))
    : ATMOSPHERE_SWATCHES;

  const gridClass =
    columns === 2
      ? 'grid-cols-2'
      : columns === 4
        ? 'grid-cols-4'
        : compact
          ? 'grid-cols-2 sm:grid-cols-4'
          : 'grid-cols-2 sm:grid-cols-4';

  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label={ariaLabel} className={`grid gap-[var(--ds-space-2)] ${gridClass}`}>
        {swatches.map((swatch) => {
          const selected = value === swatch.id;
          return (
            <button
              key={swatch.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(swatch.id)}
              className={`group relative rounded-[var(--ds-radius-control)] p-2 text-left transition-all border active:scale-[0.98] min-h-[44px] ${
                selected
                  ? 'border-accent ring-1 ring-accent/35 bg-accent/6'
                  : 'border-hairline hover:border-hairline-strong bg-surface'
              }`}
            >
              <div
                className="h-8 sm:h-9 rounded-[var(--ds-radius-inset)] border border-black/12 p-1.5 flex flex-col justify-between relative overflow-hidden"
                style={{ backgroundColor: swatch.canvas }}
                aria-hidden="true"
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="w-5 h-1.5 rounded-full"
                    style={{ backgroundColor: swatch.accent }}
                  />
                  {selected && (
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: swatch.accent, color: swatch.accentInk }}
                    >
                      <Check className="w-2.5 h-2.5" weight="bold" />
                    </span>
                  )}
                </div>
                <div
                  className="w-full h-3 rounded-sm px-1 flex items-center"
                  style={{ backgroundColor: swatch.surface }}
                >
                  <span
                    className="w-2/3 h-1 rounded-full opacity-60"
                    style={{ backgroundColor: swatch.ink }}
                  />
                </div>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-1">
                <p className="text-xs font-semibold text-ink truncate">{swatch.label}</p>
              </div>
              {!compact && (
                <p className="text-[11px] text-ink-muted truncate">{swatch.caption}</p>
              )}
            </button>
          );
        })}
      </div>
      {statusNote && (
        <p className="text-[11px] font-medium text-accent leading-snug">{statusNote}</p>
      )}
    </div>
  );
};

/* ============================================================================
   Button & IconButton — Strict >=44px Mobile Touch Ergonomics & Optional Tooltip
   ============================================================================ */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'accent-subtle';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

const BTN_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-ink hover:opacity-92',
  secondary: 'bg-surface border border-hairline-strong text-ink hover:bg-subtle',
  ghost: 'text-ink-muted hover:text-ink hover:bg-subtle',
  'accent-subtle': 'bg-accent/10 border border-accent/25 text-accent hover:bg-accent/18',
};

const BTN_SIZES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 py-1.5 text-xs',
  md: 'min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm',
  lg: 'min-h-[48px] sm:min-h-[44px] px-5 py-2.5 text-sm',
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
    className={`inline-flex items-center justify-center gap-2 rounded-[var(--ds-radius-control)] font-medium transition-all duration-150 whitespace-nowrap shrink-0 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none ${
      BTN_VARIANTS[variant]
    } ${BTN_SIZES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
    {...rest}
  />
);

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  tone?: 'default' | 'gold' | 'accent' | 'danger';
  tooltip?: string;
  tooltipShortcut?: string;
  tooltipSide?: 'top' | 'bottom' | 'left' | 'right';
}

export const IconButton: React.FC<IconButtonProps> = ({
  active = false,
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

  const resolvedTooltip = tooltip ?? title;

  const buttonEl = (
    <button
      type={type}
      className={`min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] inline-flex items-center justify-center rounded-[var(--ds-radius-control)] transition-colors duration-150 active:scale-[0.95] shrink-0 ${toneStyle} ${className}`}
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
}

export const SettingToggleRow: React.FC<SettingToggleRowProps> = ({
  label,
  description,
  leading,
  checked,
  disabled = false,
  onToggle,
  className = '',
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={onToggle}
    className={`w-full min-h-[48px] px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors disabled:opacity-45 hover:bg-subtle/55 rounded-[var(--ds-radius-control)] ${className}`}
  >
    <div className="flex items-start gap-2.5 min-w-0 flex-1">
      {leading && <div className="shrink-0 mt-0.5">{leading}</div>}
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink">{label}</p>
        {description && (
          <p className="text-[11px] text-ink-muted leading-snug mt-0.5">{description}</p>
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
   SplitStatStrip — Single-Elevation Hairline-Divided Metric Band
   Clean sentence/title labels (no all-caps shouting).
   ============================================================================ */
export interface SplitStatItem {
  label: string;
  value: React.ReactNode;
  caption?: React.ReactNode;
  accent?: boolean;
}

export const SplitStatStrip: React.FC<{
  items: ReadonlyArray<SplitStatItem>;
  columnsClass?: string;
  className?: string;
}> = ({ items, columnsClass = 'grid-cols-3', className = '' }) => (
  <div
    className={`grid ${columnsClass} divide-x divide-hairline rounded-[var(--ds-radius-control)] bg-subtle/45 border border-hairline overflow-hidden ${className}`}
  >
    {items.map((item) => (
      <div key={item.label} className="px-3 py-2.5 min-w-0">
        <p className="text-[11px] font-medium text-ink-muted truncate">{item.label}</p>
        <p
          className={`mt-0.5 font-display text-base sm:text-lg font-semibold tabular-nums truncate ${
            item.accent ? 'text-accent' : 'text-ink'
          }`}
        >
          {item.value}
        </p>
        {item.caption && (
          <p className="text-[11px] text-ink-muted truncate tabular-nums">{item.caption}</p>
        )}
      </div>
    ))}
  </div>
);

/* ============================================================================
   ScrollToTopButton — Floating Return-to-Top Affordance on Long Pages
   ============================================================================ */
export const ScrollToTopButton: React.FC<{
  bottomOffsetClass?: string;
}> = ({ bottomOffsetClass = 'bottom-20 md:bottom-6' }) => {
  const showBackToTop = useScrollThreshold(560);

  return (
    <AnimatePresence>
      {showBackToTop && (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.92 }}
          transition={{ duration: 0.16, ease: GENTLE_EASE }}
          className={`fixed right-[var(--ds-gutter-x)] left-auto z-20 ${bottomOffsetClass}`}
        >
          <Tooltip content="Back to top" side="left">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Scroll back to top"
              className="min-w-[44px] min-h-[44px] rounded-full bg-surface/95 backdrop-blur-md shadow-lg text-ink hover:text-accent flex items-center justify-center transition-colors active:scale-[0.94]"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </Tooltip>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* ============================================================================
   ProgressTrack, EmptyState & SkeletonCard
   ============================================================================ */
export const ProgressTrack: React.FC<{ value: number; className?: string }> = ({
  value,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-2 rounded-full bg-subtle overflow-hidden ${className}`}>
      <div
        className="h-full bg-accent transition-all duration-300"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <SurfaceCard padding="lg" className="text-center space-y-[var(--ds-space-2)]">
    <h2 className="type-heading font-semibold text-ink">{title}</h2>
    <p className="text-sm text-ink-muted max-w-md mx-auto leading-relaxed">{description}</p>
    {action && <div className="pt-2 flex justify-center">{action}</div>}
  </SurfaceCard>
);

export const SkeletonCard: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <SurfaceCard padding="md" className="animate-pulse space-y-[var(--ds-space-3)]">
    <div className="h-6 w-3/4 ml-auto rounded-[var(--ds-radius-inset)] bg-subtle" />
    {Array.from({ length: lines }).map((_, idx) => (
      <div
        key={idx}
        className={`h-3.5 rounded-[var(--ds-radius-inset)] bg-subtle ${idx === lines - 1 ? 'w-1/2' : 'w-5/6'}`}
      />
    ))}
  </SurfaceCard>
);

/* ============================================================================
   Input, Select, Textarea & AlertBanner — Unified Accessible Form & Status Primitives
   ============================================================================ */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  surface?: 'surface' | 'canvas';
  invalid?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ surface = 'surface', invalid = false, className = '', ...rest }, ref) => (
    <input
      ref={ref}
      className={`w-full min-h-[44px] sm:min-h-[40px] rounded-[var(--ds-radius-control)] border px-3.5 py-2 text-sm sm:text-xs text-ink placeholder:text-ink-muted/75 focus:outline-none focus:border-accent transition-colors disabled:opacity-50 ${
        surface === 'canvas' ? 'bg-canvas' : 'bg-surface'
      } ${invalid ? 'border-danger' : 'border-hairline-strong'} ${className}`}
      {...rest}
    />
  ),
);
Input.displayName = 'Input';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  surface?: 'surface' | 'canvas';
  invalid?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ surface = 'surface', invalid = false, className = '', children, ...rest }, ref) => (
    <select
      ref={ref}
      className={`w-full min-h-[44px] sm:min-h-[40px] rounded-[var(--ds-radius-control)] border px-3.5 py-2 text-sm sm:text-xs text-ink focus:outline-none focus:border-accent transition-colors disabled:opacity-50 ${
        surface === 'canvas' ? 'bg-canvas' : 'bg-surface'
      } ${invalid ? 'border-danger' : 'border-hairline-strong'} ${className}`}
      {...rest}
    >
      {children}
    </select>
  ),
);
Select.displayName = 'Select';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  surface?: 'surface' | 'canvas';
  invalid?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ surface = 'surface', invalid = false, className = '', ...rest }, ref) => (
    <textarea
      ref={ref}
      className={`w-full rounded-[var(--ds-radius-control)] border px-3.5 py-2.5 text-sm sm:text-xs text-ink placeholder:text-ink-muted/75 focus:outline-none focus:border-accent transition-colors disabled:opacity-50 ${
        surface === 'canvas' ? 'bg-canvas' : 'bg-surface'
      } ${invalid ? 'border-danger' : 'border-hairline-strong'} ${className}`}
      {...rest}
    />
  ),
);
Textarea.displayName = 'Textarea';

export interface AlertBannerProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'info' | 'warning' | 'danger' | 'success';
}

const ALERT_TONES: Record<NonNullable<AlertBannerProps['tone']>, string> = {
  info: 'bg-subtle/60 border-hairline text-ink-body',
  warning: 'bg-warning/10 border-warning/30 text-warning',
  danger: 'bg-danger/10 border-danger/30 text-danger',
  success: 'bg-accent/10 border-accent/30 text-accent',
};

export const AlertBanner: React.FC<AlertBannerProps> = ({
  tone = 'info',
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`rounded-[var(--ds-radius-control)] border px-3.5 py-2.5 text-xs leading-relaxed ${ALERT_TONES[tone]} ${className}`}
    {...rest}
  >
    {children}
  </div>
);
