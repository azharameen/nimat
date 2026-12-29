import React, { useRef, useState } from 'react';
import { CaretDown, CaretUp, Clock } from '@phosphor-icons/react';
import {
  formatTime24,
  formatTimeDisplay,
  from12HourParts,
  parseTime24,
  to12HourParts,
} from '../../../utils/formControls';
import { PopoverSurface } from './PopoverSurface';

export interface TimePickerProps {
  id?: string;
  value: string; // HH:mm 24-hour format
  onChange: (time24: string) => void;
  format?: '12h' | '24h';
  minuteStep?: number;
  placeholder?: string;
  surface?: 'surface' | 'canvas';
  size?: 'sm' | 'md';
  invalid?: boolean;
  disabled?: boolean;
  sheetTitle?: string;
  align?: 'start' | 'end';
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

const MINUTE_PRESETS = [0, 15, 30, 45] as const;

/**
 * Custom editorial TimePicker replacing native OS clock wheels:
 * Tactile hour/minute steppers, AM/PM segmented switch (in 12h mode),
 * and quick 15-minute preset chips. Stores standard `HH:mm` 24-hour strings.
 */
export const TimePicker: React.FC<TimePickerProps> = ({
  id,
  value,
  onChange,
  format = '12h',
  minuteStep = 1,
  placeholder = 'Select time…',
  surface = 'surface',
  size = 'md',
  invalid = false,
  disabled = false,
  sheetTitle = 'Choose Time',
  align = 'start',
  className = '',
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}) => {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);

  const parsed = parseTime24(value);
  const parts12 = to12HourParts(parsed.hour);

  const updateTime = (nextHour: number, nextMinute: number) => {
    onChange(formatTime24(nextHour, nextMinute));
  };

  const adjustHour = (delta: number) => {
    updateTime(parsed.hour + delta, parsed.minute);
  };

  const adjustMinute = (delta: number) => {
    const step = Math.max(1, minuteStep);
    const total = (parsed.minute + delta * step + 60) % 60;
    updateTime(parsed.hour, total);
  };

  const togglePeriod = (nextPeriod: 'AM' | 'PM') => {
    if (parts12.period === nextPeriod) return;
    const h24 = from12HourParts(parts12.hour12, nextPeriod);
    updateTime(h24, parsed.minute);
  };

  const heightClass =
    size === 'sm'
      ? 'min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 text-xs'
      : 'min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-sm sm:text-xs';

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid || undefined}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`w-full ${heightClass} flex items-center justify-between gap-2 rounded-[var(--ds-radius-control)] border text-left transition-colors focus:outline-none focus-visible:border-accent disabled:opacity-50 disabled:cursor-not-allowed ${
          surface === 'canvas' ? 'bg-canvas' : 'bg-surface'
        } ${
          invalid
            ? 'border-danger'
            : open
              ? 'border-accent'
              : 'border-hairline-strong hover:border-accent/55'
        } ${className}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          <Clock
            className={`w-4 h-4 shrink-0 ${value ? 'text-accent' : 'text-ink-muted'}`}
            weight="duotone"
            aria-hidden="true"
          />
          <span
            className={`truncate tabular-nums ${
              value ? 'text-ink font-medium' : 'text-ink-muted/80'
            }`}
          >
            {value ? formatTimeDisplay(value, format) : placeholder}
          </span>
        </span>
      </button>

      <PopoverSurface
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={triggerRef}
        title={sheetTitle}
        align={align}
        minWidth={248}
        maxWidthClass="max-w-[280px]"
        maxHeightCap={300}
      >
        <div className="p-3.5 space-y-3">
          <div className="flex items-center justify-center gap-3">
            {/* Hour Column */}
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                aria-label="Increase hour"
                onClick={() => adjustHour(1)}
                className="min-w-[44px] min-h-[36px] rounded-[var(--ds-radius-inset)] border border-hairline bg-surface hover:bg-subtle flex items-center justify-center text-ink transition-colors"
              >
                <CaretUp className="w-4 h-4" weight="bold" aria-hidden="true" />
              </button>
              <span className="w-12 py-1 text-center font-display text-2xl font-semibold tabular-nums text-ink">
                {String(format === '24h' ? parsed.hour : parts12.hour12).padStart(2, '0')}
              </span>
              <button
                type="button"
                aria-label="Decrease hour"
                onClick={() => adjustHour(-1)}
                className="min-w-[44px] min-h-[36px] rounded-[var(--ds-radius-inset)] border border-hairline bg-surface hover:bg-subtle flex items-center justify-center text-ink transition-colors"
              >
                <CaretDown className="w-4 h-4" weight="bold" aria-hidden="true" />
              </button>
            </div>

            <span className="font-display text-2xl font-semibold text-ink-muted pb-0.5">:</span>

            {/* Minute Column */}
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                aria-label="Increase minute"
                onClick={() => adjustMinute(1)}
                className="min-w-[44px] min-h-[36px] rounded-[var(--ds-radius-inset)] border border-hairline bg-surface hover:bg-subtle flex items-center justify-center text-ink transition-colors"
              >
                <CaretUp className="w-4 h-4" weight="bold" aria-hidden="true" />
              </button>
              <span className="w-12 py-1 text-center font-display text-2xl font-semibold tabular-nums text-ink">
                {String(parsed.minute).padStart(2, '0')}
              </span>
              <button
                type="button"
                aria-label="Decrease minute"
                onClick={() => adjustMinute(-1)}
                className="min-w-[44px] min-h-[36px] rounded-[var(--ds-radius-inset)] border border-hairline bg-surface hover:bg-subtle flex items-center justify-center text-ink transition-colors"
              >
                <CaretDown className="w-4 h-4" weight="bold" aria-hidden="true" />
              </button>
            </div>

            {/* AM / PM Switch (12h mode) */}
            {format === '12h' && (
              <div className="flex flex-col gap-1 p-1 rounded-[var(--ds-radius-control)] bg-subtle">
                {(['AM', 'PM'] as const).map((period) => {
                  const active = parts12.period === period;
                  return (
                    <button
                      key={period}
                      type="button"
                      aria-pressed={active}
                      onClick={() => togglePeriod(period)}
                      className={`min-w-[44px] min-h-[38px] rounded-[var(--ds-radius-inset)] text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-accent text-accent-ink'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {period}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Minute Presets */}
          <div className="pt-2.5 border-t border-hairline grid grid-cols-4 gap-1.5">
            {MINUTE_PRESETS.map((preset) => {
              const active = parsed.minute === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateTime(parsed.hour, preset)}
                  className={`min-h-[34px] rounded-[var(--ds-radius-inset)] border text-xs font-medium tabular-nums transition-colors ${
                    active
                      ? 'border-accent bg-accent/12 text-accent'
                      : 'border-hairline bg-canvas text-ink-muted hover:text-ink hover:border-hairline-strong'
                  }`}
                >
                  :{String(preset).padStart(2, '0')}
                </button>
              );
            })}
          </div>
        </div>
      </PopoverSurface>
    </>
  );
};
