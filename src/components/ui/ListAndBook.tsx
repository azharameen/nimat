import React from 'react';
import { CaretRight } from '@phosphor-icons/react';

/* ============================================================================
   ListContainer & ListItem — Unified Accessible Interactive Rows
   ============================================================================ */
export interface ListContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'divided' | 'spaced';
  children: React.ReactNode;
}

export const ListContainer: React.FC<ListContainerProps> = ({
  variant = 'spaced',
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`${
      variant === 'divided' ? 'divide-y divide-hairline' : 'space-y-2'
    } ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export interface ListItemProps {
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  arabicTrailing?: string;
  active?: boolean;
  showChevron?: boolean;
  compact?: boolean;
  variant?: 'card' | 'flat';
  onClick?: () => void;
  secondaryAction?: React.ReactNode;
  className?: string;
}

export const ListItem: React.FC<ListItemProps> = ({
  leading,
  title,
  subtitle,
  trailing,
  arabicTrailing,
  active = false,
  showChevron = false,
  compact = false,
  variant = 'card',
  onClick,
  secondaryAction,
  className = '',
}) => {
  const rowContent = (
    <>
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        {leading && <div className="shrink-0">{leading}</div>}
        <div className="min-w-0 flex-1">
          <div
            className={`font-semibold truncate ${
              compact ? 'text-xs' : 'text-sm'
            } ${active ? 'text-accent' : 'text-ink'}`}
          >
            {title}
          </div>
          {subtitle && (
            <div className="mt-0.5 text-[11px] text-ink-muted truncate tabular-nums">
              {subtitle}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {arabicTrailing && (
          <span
            dir="rtl"
            className={`font-uthmani text-lg leading-none ${
              active ? 'text-accent' : 'text-ink'
            }`}
          >
            {arabicTrailing}
          </span>
        )}
        {trailing}
        {showChevron && <CaretRight className="w-4 h-4 text-ink-muted shrink-0" />}
      </div>
    </>
  );

  const surfaceClass =
    variant === 'flat'
      ? active
        ? 'bg-accent/8 rounded-none'
        : 'bg-transparent hover:bg-subtle/60 rounded-none'
      : active
        ? 'rounded-[var(--ds-radius-control)] border bg-accent/10 border-accent/35'
        : 'rounded-[var(--ds-radius-control)] border bg-surface border-hairline hover:bg-subtle/80 hover:border-hairline-strong';

  const padClass =
    variant === 'flat'
      ? compact
        ? 'min-h-[44px] py-2 px-1'
        : 'min-h-[48px] py-2.5 px-1'
      : compact
        ? 'min-h-[44px] px-3 py-2'
        : 'min-h-[52px] px-3.5 py-2.5';

  if (secondaryAction) {
    return (
      <div
        className={`transition-colors flex items-center gap-2 ${
          variant === 'flat' ? 'py-1.5 px-1' : compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
        } ${surfaceClass} ${className}`}
      >
        {onClick ? (
          <button
            type="button"
            onClick={onClick}
            className={`flex-1 min-w-0 flex items-center justify-between gap-3 text-left ${
              compact ? 'min-h-[44px] sm:min-h-[38px]' : 'min-h-[44px]'
            } active:scale-[0.99] transition-transform`}
          >
            {rowContent}
          </button>
        ) : (
          <div className="flex-1 min-w-0 flex items-center justify-between gap-3">{rowContent}</div>
        )}
        <div className="shrink-0">{secondaryAction}</div>
      </div>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full transition-colors flex items-center justify-between gap-3 text-left active:scale-[0.99] ${padClass} ${surfaceClass} ${className}`}
      >
        {rowContent}
      </button>
    );
  }

  return (
    <div
      className={`w-full flex items-center justify-between gap-3 ${padClass} ${surfaceClass} ${className}`}
    >
      {rowContent}
    </div>
  );
};

/* ============================================================================
   BookCard — Architectural Manuscript Volume Card for Surahs & Hadith Books
   Zero pill badges, crisp spine accent, calligraphic title, tabular counts.
   ============================================================================ */
export interface BookCardProps {
  indexLabel?: string | number;
  title: string;
  arabicTitle: string;
  meta: string;
  active?: boolean;
  offlineSaved?: boolean;
  onClick: () => void;
  className?: string;
}

export const BookCard: React.FC<BookCardProps> = ({
  indexLabel,
  title,
  arabicTitle,
  meta,
  active = false,
  offlineSaved = false,
  onClick,
  className = '',
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`group relative w-full min-h-[54px] px-3 py-2 rounded-[var(--ds-radius-control)] border text-left transition-all active:scale-[0.99] flex items-center justify-between gap-2.5 overflow-hidden ${
      active
        ? 'bg-accent text-accent-ink border-transparent shadow-xs'
        : 'bg-canvas border-hairline hover:bg-subtle hover:border-hairline-strong text-ink'
    } ${className}`}
  >
    {/* Subtle vertical manuscript bookmark binding tick */}
    <span
      aria-hidden="true"
      className={`w-1 self-stretch rounded-full shrink-0 transition-colors ${
        active ? 'bg-gold' : 'bg-gold/30 group-hover:bg-gold/65'
      }`}
    />

    <div className="flex items-center gap-2.5 min-w-0 flex-1">
      {indexLabel !== undefined && (
        <span
          className={`w-7 h-7 rounded-[var(--ds-radius-inset)] text-[11px] font-semibold tabular-nums flex items-center justify-center shrink-0 ${
            active
              ? 'bg-accent-ink/15 text-accent-ink'
              : 'bg-surface border border-hairline text-accent'
          }`}
        >
          {indexLabel}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold truncate">{title}</p>
        <p
          className={`mt-0.5 text-[11px] tabular-nums truncate ${
            active ? 'text-accent-ink/82' : 'text-ink-muted'
          }`}
        >
          {meta}
          {offlineSaved ? ' · Offline' : ''}
        </p>
      </div>
    </div>

    <span
      dir="rtl"
      className={`font-uthmani text-base leading-none shrink-0 ${
        active ? 'text-accent-ink' : 'text-accent'
      }`}
    >
      {arabicTitle}
    </span>
  </button>
);
