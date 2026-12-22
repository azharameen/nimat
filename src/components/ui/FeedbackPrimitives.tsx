import React, { useEffect, useRef } from 'react';
import { ArrowUp, Check } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useOptionalChrome } from '../../context/ChromeContext';
import { THEME_DEFINITIONS, THEME_MAP } from '../../data/themes';
import { useScrollThreshold } from '../../hooks/useReusableLogic';
import type { ThemeMode } from '../../types/app';
import { SurfaceCard } from './LayoutPrimitives';
import { GENTLE_EASE } from './motionTokens';
import { Tooltip } from './Tooltip';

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
      className={`fixed right-0 z-[var(--ds-z-chrome)] h-[3px] pointer-events-none bg-accent/15 ${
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
        {kicker && <div className="type-meta">{kicker}</div>}
        <h1 className="mt-0.5 font-semibold text-ink type-display">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs sm:text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap max-w-full shrink-0">{actions}</div>}
    </header>
  </>
);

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
              className={`group relative rounded-[var(--ds-radius-control)] p-2 text-left transition-all border active:scale-[0.98] min-h-[var(--ds-control-h)] ${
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
                <p className="type-micro truncate">{swatch.caption}</p>
              )}
            </button>
          );
        })}
      </div>
      {statusNote && (
        <p className="type-micro font-medium text-accent leading-snug">{statusNote}</p>
      )}
    </div>
  );
};

/* ============================================================================
   SplitStatStrip — Single-Elevation Hairline-Divided Metric Band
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
      <div key={item.label} className="px-3 py-2 sm:py-2.5 min-w-0">
        <p className="type-micro font-medium truncate">{item.label}</p>
        <p
          className={`mt-0.5 font-display text-base sm:text-lg font-semibold tabular-nums truncate ${
            item.accent ? 'text-accent' : 'text-ink'
          }`}
        >
          {item.value}
        </p>
        {item.caption && (
          <p className="type-micro truncate">{item.caption}</p>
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
          className={`fixed right-[var(--ds-gutter-x)] left-auto z-[var(--ds-z-bar)] ${bottomOffsetClass}`}
        >
          <Tooltip content="Back to top" side="left">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Scroll back to top"
              className="min-w-[var(--ds-control-h)] min-h-[var(--ds-control-h)] rounded-full bg-surface/95 backdrop-blur-md shadow-lg text-ink hover:text-accent flex items-center justify-center transition-colors active:scale-[0.94]"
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
   ProgressTrack, EmptyState, SkeletonCard & AlertBanner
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
  compact?: boolean;
}> = ({ title, description, action, compact = false }) => (
  <SurfaceCard
    padding={compact ? 'sm' : 'lg'}
    className={`text-center ${compact ? 'space-y-1.5' : 'space-y-[var(--ds-space-2)]'}`}
  >
    <h2 className={`${compact ? 'type-title' : 'type-heading font-semibold text-ink'}`}>
      {title}
    </h2>
    <p className={`${compact ? 'type-meta' : 'text-sm text-ink-muted'} max-w-md mx-auto leading-relaxed`}>
      {description}
    </p>
    {action && <div className="pt-1.5 flex justify-center">{action}</div>}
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
    className={`rounded-[var(--ds-radius-control)] border px-3 py-2 text-xs leading-relaxed ${ALERT_TONES[tone]} ${className}`}
    {...rest}
  >
    {children}
  </div>
);
