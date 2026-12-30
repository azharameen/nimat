import React from 'react';
import { User as UserIcon } from '@phosphor-icons/react';

/* ============================================================================
   Pure, Zero-Domain-Dependency Design System Display & Shell Primitives
   ============================================================================ */

export interface KbdProps extends React.HTMLAttributes<HTMLElement> {
  size?: 'xs' | 'sm' | 'md';
  tone?: 'surface' | 'subtle' | 'sidebar' | 'accent' | 'inverse' | 'plain';
  active?: boolean;
}

const KBD_SIZE: Record<NonNullable<KbdProps['size']>, string> = {
  xs: 'h-[18px] min-w-[18px] px-1 type-micro leading-none rounded-[5px]',
  sm: 'h-[22px] min-w-[22px] px-1.5 type-micro leading-none rounded-[6px]',
  md: 'h-[26px] min-w-[26px] px-2 text-xs leading-none rounded-[7px]',
};

const KBD_TONE: Record<NonNullable<KbdProps['tone']>, string> = {
  surface:
    'border border-hairline-strong bg-surface text-ink font-semibold shadow-2xs',
  subtle:
    'border border-hairline bg-subtle/80 text-ink-muted font-medium shadow-2xs',
  sidebar:
    'border border-hairline bg-subtle/70 text-ink-muted font-medium',
  accent:
    'border border-accent-ink/25 bg-accent-ink/20 text-accent-ink font-semibold shadow-2xs',
  inverse:
    'border border-canvas/25 bg-canvas/20 text-canvas font-medium shadow-2xs',
  plain:
    'text-ink-muted font-medium opacity-80 border-0 bg-transparent',
};

export const Kbd: React.FC<KbdProps> = ({
  size = 'sm',
  tone = 'subtle',
  active = false,
  className = '',
  children,
  ...rest
}) => {
  const resolvedTone = active ? 'accent' : tone;
  return (
    <kbd
      className={`inline-flex items-center justify-center font-sans tracking-tight shrink-0 select-none ${KBD_SIZE[size]} ${KBD_TONE[resolvedTone]} ${className}`}
      {...rest}
    >
      {children}
    </kbd>
  );
};

export {
  KeyboardShortcut,
  type KeyboardShortcutProps,
} from './KeyboardShortcut';

export interface AvatarProps {
  src?: string | null;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  ring?: 'none' | 'gold';
  fallbackTone?: 'accent' | 'gold';
  className?: string;
}

const AVATAR_SIZE: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
};

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  size = 'md',
  ring = 'none',
  fallbackTone = 'accent',
  className = '',
}) => {
  const initial = (name || '').trim().slice(0, 1).toUpperCase();
  const isGoldRing = ring === 'gold';

  return (
    <span
      className={`${AVATAR_SIZE[size]} rounded-full flex items-center justify-center shrink-0 transition-shadow ${
        isGoldRing
          ? 'p-[2px] bg-gradient-to-br from-gold via-gold/45 to-gold shadow-[var(--ds-shadow-gold-ring)] hover:shadow-[var(--ds-shadow-gold-ring-hover)]'
          : 'border border-hairline bg-surface'
      } ${className}`}
    >
      <span
        className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
          isGoldRing
            ? 'bg-surface ring-1 ring-canvas'
            : !src && initial
              ? 'bg-accent/15 text-accent font-semibold'
              : ''
        }`}
      >
        {src ? (
          <img
            src={src}
            alt={name || 'Profile'}
            referrerPolicy="no-referrer"
            className="w-full h-full rounded-full object-cover"
          />
        ) : initial ? (
          <span aria-hidden="true">{initial}</span>
        ) : (
          <UserIcon
            className={`w-4 h-4 ${fallbackTone === 'gold' || isGoldRing ? 'text-gold' : 'text-accent'}`}
            weight="duotone"
            aria-hidden="true"
          />
        )}
      </span>
    </span>
  );
};

export interface AudioDockShellProps {
  ariaLabel: string;
  chromeHidden?: boolean;
  sidebarCollapsed?: boolean;
  focusMode?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const AudioDockShell: React.FC<AudioDockShellProps> = ({
  ariaLabel,
  chromeHidden = false,
  sidebarCollapsed = false,
  focusMode = false,
  children,
  className = '',
}) => (
  <div
    role="region"
    aria-label={ariaLabel}
    className={`fixed left-[var(--ds-gutter-x)] right-[var(--ds-gutter-x)] z-[var(--ds-z-dock)] rounded-[var(--ds-radius-card)] bg-ink text-canvas shadow-2xl overflow-hidden transition-all duration-200 ${
      focusMode
        ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+10px)] md:max-w-3xl md:mx-auto'
        : `${
            chromeHidden
              ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+10px)]'
              : 'bottom-[calc(var(--mobile-nav-h)+env(safe-area-inset-bottom,0px)+8px)]'
          } md:bottom-4 ${
            sidebarCollapsed
              ? 'md:left-[calc(var(--ds-sidebar-collapsed-w)+var(--ds-gutter-x))]'
              : 'md:left-[calc(var(--ds-sidebar-collapsed-w)+var(--ds-gutter-x))] lg:left-[calc(var(--ds-sidebar-w)+var(--ds-gutter-x))]'
          }`
    } ${className}`}
  >
    {children}
  </div>
);

export interface SkeletonLinesProps {
  lines?: number;
  className?: string;
}

const DEFAULT_SKELETON_WIDTHS = ['w-5/6', 'w-full', 'w-4/5', 'w-3/4'] as const;

export const SkeletonLines: React.FC<SkeletonLinesProps> = ({
  lines = 3,
  className = '',
}) => (
  <div className={`space-y-2.5 py-2 ${className}`} aria-hidden="true">
    {Array.from({ length: lines }).map((_, idx) => (
      <div
        key={idx}
        className={`h-4 rounded-[var(--ds-radius-inset)] bg-subtle ds-shimmer ${
          DEFAULT_SKELETON_WIDTHS[idx % DEFAULT_SKELETON_WIDTHS.length]
        }`}
      />
    ))}
  </div>
);

export interface StatTileProps {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  valueTone?: 'ink' | 'accent' | 'gold';
  align?: 'left' | 'center';
  className?: string;
}

const STAT_VALUE_TONE: Record<NonNullable<StatTileProps['valueTone']>, string> = {
  ink: 'text-ink',
  accent: 'text-accent',
  gold: 'text-gold',
};

export const StatTile: React.FC<StatTileProps> = ({
  label,
  value,
  subtext,
  valueTone = 'ink',
  align = 'left',
  className = '',
}) => (
  <div className={`min-w-0 ${align === 'center' ? 'text-center' : 'text-left'} ${className}`}>
    <p className="type-micro font-medium">{label}</p>
    <p
      className={`mt-1 font-display text-xl sm:text-2xl font-semibold tabular-nums leading-tight ${STAT_VALUE_TONE[valueTone]}`}
    >
      {value}
    </p>
    {subtext && <p className="mt-0.5 type-micro">{subtext}</p>}
  </div>
);

export interface DividerProps {
  label?: string;
  className?: string;
}

export const Divider: React.FC<DividerProps> = ({ label, className = '' }) =>
  label ? (
    <div className={`flex items-center gap-3 ${className}`} role="separator">
      <span className="flex-1 h-px bg-hairline" aria-hidden="true" />
      <span className="type-micro font-medium whitespace-nowrap">{label}</span>
      <span className="flex-1 h-px bg-hairline" aria-hidden="true" />
    </div>
  ) : (
    <hr className={`border-0 border-t border-hairline ${className}`} />
  );
