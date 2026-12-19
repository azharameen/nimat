import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CaretRight, MoonStars, Palette, X } from '@phosphor-icons/react';
import { getNextTheme } from '../../data/themes';
import type { ThemeMode } from '../../types/app';
import { AtmosphereThemePicker, Switch } from '../ui';
import { GENTLE_EASE } from '../ui/motionTokens';
import { THEME_SHORT_LABEL } from './navConfig';

export interface ThemePickerPopoverProps {
  open: boolean;
  onClose: () => void;
  currentTheme: ThemeMode;
  onSelectTheme: (theme: ThemeMode) => void;
  onToggleTheme?: () => void;
  autoNightMode?: boolean;
  onToggleAutoNight?: () => void;
  isAutoNightActive?: boolean;
  autoNightUntilLabel?: string | null;
  /** Positioning mode */
  placement?: 'top-start' | 'right-bottom';
  /** Trigger button element ref for positioning and outside click exclusion */
  triggerRef?: React.RefObject<HTMLElement | null>;
}

export const ThemePickerPopover: React.FC<ThemePickerPopoverProps> = ({
  open,
  onClose,
  currentTheme,
  onSelectTheme,
  onToggleTheme,
  autoNightMode,
  onToggleAutoNight,
  isAutoNightActive,
  autoNightUntilLabel,
  placement = 'top-start',
  triggerRef,
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{ left: number; bottom: number }>({ left: 16, bottom: 64 });

  const updateCoords = useCallback(() => {
    if (!triggerRef?.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const gap = 10;
    const popoverWidth = 332;

    let left = rect.left;
    let bottom = Math.max(12, window.innerHeight - rect.top + gap);

    if (placement === 'right-bottom') {
      left = rect.right + gap;
      bottom = Math.max(12, window.innerHeight - rect.bottom);
    } else {
      left = Math.max(12, Math.min(window.innerWidth - popoverWidth - 12, rect.left));
      bottom = Math.max(12, window.innerHeight - rect.top + gap);
    }

    // Keep fully clamped horizontally inside the viewport
    left = Math.max(12, Math.min(window.innerWidth - popoverWidth - 12, left));

    setCoords({ left, bottom });
  }, [placement, triggerRef]);

  useEffect(() => {
    if (!open) return;
    updateCoords();

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        triggerRef?.current &&
        !triggerRef.current.contains(target)
      ) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        triggerRef?.current?.focus();
      }
    };

    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, true);
    document.addEventListener('mousedown', handleOutsideClick, true);
    document.addEventListener('touchstart', handleOutsideClick, true);
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
      document.removeEventListener('mousedown', handleOutsideClick, true);
      document.removeEventListener('touchstart', handleOutsideClick, true);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onClose, triggerRef, updateCoords]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={popoverRef}
          role="dialog"
          aria-label="Reading Atmosphere & Themes"
          aria-modal="false"
          initial={{
            opacity: 0,
            scale: 0.96,
            y: placement === 'top-start' ? 6 : 0,
            x: placement === 'right-bottom' ? -6 : 0,
          }}
          animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.15, ease: GENTLE_EASE }}
          style={{
            position: 'fixed',
            left: coords.left,
            bottom: coords.bottom,
            zIndex: 60,
          }}
          className="w-[316px] sm:w-[332px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-28px)] overflow-y-auto rounded-[var(--ds-radius-card)] bg-surface border border-hairline-strong shadow-2xl p-3.5 space-y-3 text-ink"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-full bg-accent/12 text-accent flex items-center justify-center shrink-0">
                <Palette className="w-4 h-4" weight="duotone" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-sm font-semibold text-ink leading-tight">
                  Reading Atmosphere
                </h3>
                <p className="text-[11px] text-ink-muted">8 glare-free color palettes</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close theme popover"
              className="w-7 h-7 rounded-full text-ink-muted hover:text-ink hover:bg-subtle flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 8 Theme Swatches in 2 Columns */}
          <AtmosphereThemePicker
            value={currentTheme}
            onChange={(theme) => onSelectTheme(theme)}
            compact
            columns={2}
          />

          {/* Auto-Night Mode Toggle */}
          {onToggleAutoNight && (
            <div className="pt-2.5 border-t border-hairline flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink flex items-center gap-1.5">
                  <MoonStars className="w-3.5 h-3.5 text-accent shrink-0" weight="duotone" />
                  <span>Auto-Night at Maghrib</span>
                </p>
                <p className="text-[11px] text-ink-muted truncate">
                  {isAutoNightActive && autoNightUntilLabel
                    ? `Active until Fajr (${autoNightUntilLabel})`
                    : autoNightMode && autoNightUntilLabel
                      ? `Daylight theme until Maghrib (${autoNightUntilLabel})`
                      : 'Switches to Night Sanctuary after sunset'}
                </p>
              </div>
              <Switch
                checked={Boolean(autoNightMode)}
                onChange={onToggleAutoNight}
                ariaLabel="Toggle Auto-Night Mode"
              />
            </div>
          )}

          {/* Quick Cycle Button with Shortcut Hint */}
          {onToggleTheme && (
            <div className="pt-2 border-t border-hairline flex items-center justify-between text-[11px] text-ink-muted">
              <span>
                Cycle: <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-subtle text-ink font-semibold border border-hairline">t</kbd>
              </span>
              <button
                type="button"
                onClick={onToggleTheme}
                className="text-accent hover:underline font-semibold inline-flex items-center gap-1"
              >
                <span>Next ({THEME_SHORT_LABEL[getNextTheme(currentTheme).id]})</span>
                <CaretRight className="w-3 h-3" weight="bold" />
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
