import React, { useRef } from 'react';
import { MagnifyingGlass, X } from '@phosphor-icons/react';

export interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  /** Optional shortcut hint shown on desktop when empty (e.g. "/") */
  shortcutHint?: string;
  /** Marks this SearchBar as the target for the global "/" focus shortcut */
  primaryShortcutTarget?: boolean;
  /** Optional live match counter (e.g., 14 of 114) */
  resultCount?: number;
  totalCount?: number;
  size?: 'sm' | 'md';
  surface?: 'canvas' | 'surface';
  className?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

/**
 * Reusable accessible SearchBar with leading icon, "/" focus hint,
 * tabular match counter, one-tap clear action, and Escape-to-clear.
 */
export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel,
  shortcutHint,
  primaryShortcutTarget = false,
  resultCount,
  totalCount,
  size = 'md',
  surface = 'surface',
  className = '',
  inputRef,
}) => {
  const internalRef = useRef<HTMLInputElement | null>(null);
  const resolvedRef = inputRef ?? internalRef;
  const hasValue = value.trim().length > 0;
  const showCounts =
    hasValue && typeof resultCount === 'number' && typeof totalCount === 'number';

  return (
    <div
      className={`relative flex items-center rounded-[var(--ds-radius-control)] border border-hairline-strong transition-colors focus-within:border-accent ${
        surface === 'canvas' ? 'bg-canvas' : 'bg-surface'
      } ${size === 'sm' ? 'min-h-[40px]' : 'min-h-[44px]'} ${className}`}
    >
      <MagnifyingGlass
        className="w-4 h-4 text-ink-muted ml-3.5 shrink-0 pointer-events-none"
        aria-hidden="true"
      />
      <input
        ref={resolvedRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.stopPropagation();
            onChange('');
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        data-primary-search={primaryShortcutTarget ? 'true' : undefined}
        className={`flex-1 min-w-0 bg-transparent px-2.5 text-ink placeholder:text-ink-muted/70 focus:outline-none ${
          size === 'sm' ? 'py-2 text-xs' : 'py-2.5 text-sm'
        }`}
      />

      <div className="flex items-center gap-1 pr-2 shrink-0">
        {showCounts && (
          <span className="text-[11px] text-ink-muted tabular-nums pr-1">
            {resultCount}/{totalCount}
          </span>
        )}

        {hasValue ? (
          <button
            type="button"
            onClick={() => {
              onChange('');
              resolvedRef.current?.focus();
            }}
            aria-label="Clear search"
            className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-[var(--ds-radius-inset)] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : shortcutHint ? (
          <kbd
            aria-hidden="true"
            className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 rounded-[var(--ds-radius-inset)] bg-subtle text-ink-muted font-mono text-[10px]"
          >
            {shortcutHint}
          </kbd>
        ) : null}
      </div>
    </div>
  );
};
