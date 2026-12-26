import React, { useRef } from 'react';
import { CaretRight, MoonStars, Palette, X } from '@phosphor-icons/react';
import { getNextTheme } from '../../data/themes';
import type { ThemeMode } from '../../types/app';
import { AtmosphereThemePicker, Button, IconButton, KeyboardShortcut, PopoverSurface, Switch } from '../ui';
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
  const fallbackRef = useRef<HTMLElement | null>(null);
  const anchorRef = triggerRef ?? fallbackRef;

  return (
    <PopoverSurface
      open={open}
      onClose={onClose}
      anchorRef={anchorRef}
      title="Reading Atmosphere & Themes"
      subtitle="8 glare-free color palettes"
      placement={placement === 'right-bottom' ? 'right-bottom' : 'auto'}
      minWidth={316}
      maxWidthClass="w-[316px] sm:w-[332px] max-w-[calc(100vw-24px)]"
      maxHeightCap={560}
      className="!overflow-y-auto !rounded-[var(--ds-radius-card)] !bg-surface !shadow-2xl p-3.5 space-y-3 text-ink"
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
            <p className="type-micro">8 glare-free color palettes</p>
          </div>
        </div>
        <IconButton
          aria-label="Close theme popover"
          onClick={onClose}
          className="shrink-0 !w-7 !h-7 !min-w-[28px] !min-h-[28px]"
        >
          <X className="w-4 h-4" />
        </IconButton>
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
            <p className="type-micro truncate">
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
        <div className="pt-2 border-t border-hairline flex items-center justify-between type-micro">
          <span className="flex items-center gap-1.5">
            <span>Cycle:</span>
            <KeyboardShortcut shortcut="t" size="xs" tone="subtle" />
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleTheme}
            className="text-accent hover:underline font-semibold !px-2 !min-h-[32px]"
          >
            <span>Next ({THEME_SHORT_LABEL[getNextTheme(currentTheme).id]})</span>
            <CaretRight className="w-3 h-3" weight="bold" />
          </Button>
        </div>
      )}
    </PopoverSurface>
  );
};
