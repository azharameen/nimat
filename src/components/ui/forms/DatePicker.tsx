import React, { useMemo, useRef, useState } from 'react';
import { CalendarBlank, CaretLeft, CaretRight, X } from '@phosphor-icons/react';
import {
  buildCalendarMonthGrid,
  formatIsoDate,
  isIsoDateInRange,
  parseIsoDate,
} from '../../../utils/formControls';
import { PopoverSurface } from './PopoverSurface';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export interface DatePickerProps {
  id?: string;
  value: string; // ISO YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  /** Optional secondary label shown under the month title (e.g., Hijri month/year) */
  getMonthSubtitle?: (year: number, monthIndex: number) => string | null;
  /** Optional secondary micro-label shown beneath each day number (e.g., Hijri day) */
  getDaySubtitle?: (year: number, monthIndex: number, day: number) => string | number | null;
  /** Optional custom formatter for the selected date displayed in the trigger button */
  formatSelectedDate?: (date: Date, defaultFormatted: string) => string;
  clearable?: boolean;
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

/**
 * Custom themed Gregorian calendar DatePicker (desktop popover / mobile BottomSheet)
 * with optional offline Hijri date subtitles powered by Nimat's Hijri calendar engine.
 */
export const DatePicker: React.FC<DatePickerProps> = ({
  id,
  value,
  onChange,
  min,
  max,
  placeholder = 'Select date…',
  getMonthSubtitle,
  getDaySubtitle,
  formatSelectedDate,
  clearable = true,
  surface = 'surface',
  size = 'md',
  invalid = false,
  disabled = false,
  sheetTitle = 'Choose Date',
  align = 'start',
  className = '',
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}) => {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);

  const selectedDate = useMemo(() => parseIsoDate(value), [value]);
  const todayIso = useMemo(() => formatIsoDate(new Date()), []);
  const initialCursor = selectedDate ?? new Date();
  const [viewYear, setViewYear] = useState(initialCursor.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialCursor.getMonth());

  const openPicker = () => {
    if (disabled) return;
    const base = parseIsoDate(value) ?? new Date();
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0, 0);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const cells = useMemo(
    () => buildCalendarMonthGrid(viewYear, viewMonth, todayIso),
    [viewYear, viewMonth, todayIso],
  );

  const monthSubtitle = useMemo(() => {
    if (!getMonthSubtitle) return null;
    return getMonthSubtitle(viewYear, viewMonth);
  }, [getMonthSubtitle, viewYear, viewMonth]);

  const formattedSelected = useMemo(() => {
    if (!selectedDate) return '';
    const greg = selectedDate.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    return formatSelectedDate ? formatSelectedDate(selectedDate, greg) : greg;
  }, [selectedDate, formatSelectedDate]);

  const heightClass =
    size === 'sm'
      ? 'min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 text-xs'
      : 'min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-sm sm:text-xs';

  const canSelectToday = isIsoDateInRange(todayIso, min, max);

  return (
    <>
      <div className={`relative flex items-center min-w-0 ${className}`}>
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
          onClick={openPicker}
          className={`w-full ${heightClass} flex items-center justify-between gap-2 rounded-[var(--ds-radius-control)] border text-left transition-colors focus:outline-none focus-visible:border-accent disabled:opacity-50 disabled:cursor-not-allowed ${
            surface === 'canvas' ? 'bg-canvas' : 'bg-surface'
          } ${
            invalid
              ? 'border-danger'
              : open
                ? 'border-accent'
                : 'border-hairline-strong hover:border-accent/55'
          } ${clearable && value ? 'pr-9' : ''}`}
        >
          <span className="flex items-center gap-2 min-w-0 flex-1">
            <CalendarBlank
              className={`w-4 h-4 shrink-0 ${value ? 'text-accent' : 'text-ink-muted'}`}
              weight="duotone"
              aria-hidden="true"
            />
            <span
              className={`truncate tabular-nums ${
                value ? 'text-ink font-medium' : 'text-ink-muted/80'
              }`}
            >
              {formattedSelected || placeholder}
            </span>
          </span>
        </button>

        {clearable && value && !disabled && (
          <button
            type="button"
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="absolute right-1.5 min-w-[32px] min-h-[32px] rounded-[var(--ds-radius-inset)] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <PopoverSurface
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={triggerRef}
        title={sheetTitle}
        subtitle={monthSubtitle ?? undefined}
        align={align}
        minWidth={304}
        maxWidthClass="max-w-[344px]"
        maxHeightCap={420}
      >
        <div className="p-3 space-y-2.5">
          {/* Month / Year Navigation */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="min-w-[40px] min-h-[40px] sm:min-w-[32px] sm:min-h-[32px] rounded-[var(--ds-radius-inset)] border border-hairline bg-surface hover:bg-subtle flex items-center justify-center text-ink transition-colors"
            >
              <CaretLeft className="w-4 h-4" weight="bold" aria-hidden="true" />
            </button>
            <div className="text-center min-w-0">
              <p className="text-sm font-semibold text-ink tabular-nums truncate">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </p>
              {monthSubtitle && (
                <p className="type-micro text-gold truncate">{monthSubtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="min-w-[40px] min-h-[40px] sm:min-w-[32px] sm:min-h-[32px] rounded-[var(--ds-radius-inset)] border border-hairline bg-surface hover:bg-subtle flex items-center justify-center text-ink transition-colors"
            >
              <CaretRight className="w-4 h-4" weight="bold" aria-hidden="true" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {WEEKDAY_LABELS.map((day) => (
              <span
                key={day}
                className="py-1 type-micro font-medium"
              >
                {day}
              </span>
            ))}
          </div>

          {/* 42-Cell Month Grid */}
          <div className="grid grid-cols-7 gap-0.5">
            {cells.map((cell) => {
              const allowed = isIsoDateInRange(cell.iso, min, max);
              const isSelected = value === cell.iso;
              const hijriDay = getDaySubtitle
                ? getDaySubtitle(cell.year, cell.month, cell.day)
                : null;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={!allowed}
                  aria-label={`${cell.iso}${isSelected ? ' (selected)' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`min-h-[42px] sm:min-h-[36px] rounded-[var(--ds-radius-inset)] flex flex-col items-center justify-center transition-colors tabular-nums ${
                    isSelected
                      ? 'bg-accent text-accent-ink font-semibold'
                      : cell.isToday
                        ? 'border border-accent/60 bg-accent/8 text-accent font-semibold hover:bg-accent/15'
                        : cell.inCurrentMonth
                          ? 'text-ink hover:bg-subtle'
                          : 'text-ink-muted/45 hover:bg-subtle/60'
                  } disabled:opacity-30 disabled:cursor-not-allowed`}
                >
                  <span className="text-xs leading-none">{cell.day}</span>
                  {hijriDay !== null && (
                    <span
                      className={`mt-0.5 text-[9px] leading-none ${
                        isSelected ? 'text-accent-ink/80' : 'text-gold/85'
                      }`}
                    >
                      {hijriDay}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Footer Quick Actions */}
          <div className="pt-2 border-t border-hairline flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={!canSelectToday}
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
                triggerRef.current?.focus();
              }}
              className="min-h-[38px] sm:min-h-[30px] px-2.5 rounded-[var(--ds-radius-inset)] text-xs font-medium text-accent hover:bg-accent/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Today
            </button>
            {clearable && value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className="min-h-[38px] sm:min-h-[30px] px-2.5 rounded-[var(--ds-radius-inset)] text-xs font-medium text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </PopoverSurface>
    </>
  );
};
