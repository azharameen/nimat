/**
 * Pure zero-dependency helpers for Nimat's Form & Native Control Design System.
 * All date/number/time/color/positioning math lives here so `npm test` can
 * cover it directly without DOM dependencies.
 */

export interface PopoverRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface PopoverSize {
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface PopoverPositionResult {
  top: number;
  left: number;
  minWidth: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

export function getDecimalPrecision(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  const str = String(step);
  if (str.includes('e-')) {
    const [, exp] = str.split('e-');
    const parsed = Number.parseInt(exp, 10);
    return Number.isFinite(parsed) ? Math.min(8, Math.max(0, parsed)) : 0;
  }
  const dotIdx = str.indexOf('.');
  return dotIdx === -1 ? 0 : Math.min(8, str.length - dotIdx - 1);
}

export function clampNumber(value: number, min?: number, max?: number): number {
  let result = value;
  if (typeof min === 'number' && Number.isFinite(min)) {
    result = Math.max(min, result);
  }
  if (typeof max === 'number' && Number.isFinite(max)) {
    result = Math.min(max, result);
  }
  return result;
}

export function stepNumber(
  current: number,
  deltaSteps: number,
  step = 1,
  min?: number,
  max?: number,
): number {
  const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
  const base = Number.isFinite(current) ? current : typeof min === 'number' ? min : 0;
  const precision = getDecimalPrecision(safeStep);
  const raw = base + deltaSteps * safeStep;
  const rounded =
    precision > 0 ? Number(raw.toFixed(precision)) : Math.round(raw);
  return clampNumber(rounded, min, max);
}

export function parseNumericInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/* ============================================================================
   ISO Date (YYYY-MM-DD) & Calendar Month Grid Math
   ============================================================================ */

export interface CalendarCell {
  iso: string;
  day: number;
  year: number;
  month: number; // 0-indexed (0 = Jan .. 11 = Dec)
  inCurrentMonth: boolean;
  isToday: boolean;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string | undefined | null): Date | null {
  if (!iso || typeof iso !== 'string') return null;
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10) - 1;
  const day = Number.parseInt(match[3], 10);
  const dt = new Date(year, month, day, 12, 0, 0, 0);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== year ||
    dt.getMonth() !== month ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function isIsoDateInRange(
  iso: string,
  minIso?: string,
  maxIso?: string,
): boolean {
  if (!ISO_DATE_RE.test(iso)) return false;
  if (minIso && ISO_DATE_RE.test(minIso) && iso < minIso) return false;
  if (maxIso && ISO_DATE_RE.test(maxIso) && iso > maxIso) return false;
  return true;
}

export function buildCalendarMonthGrid(
  year: number,
  month: number,
  todayIso: string = formatIsoDate(new Date()),
): CalendarCell[] {
  const firstOfMonth = new Date(year, month, 1, 12, 0, 0, 0);
  const startDayOfWeek = firstOfMonth.getDay(); // 0 = Sunday
  const cells: CalendarCell[] = [];

  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(year, month, 1 - startDayOfWeek + i, 12, 0, 0, 0);
    const iso = formatIsoDate(cellDate);
    cells.push({
      iso,
      day: cellDate.getDate(),
      year: cellDate.getFullYear(),
      month: cellDate.getMonth(),
      inCurrentMonth: cellDate.getMonth() === month && cellDate.getFullYear() === year,
      isToday: iso === todayIso,
    });
  }

  return cells;
}

/* ============================================================================
   Time (HH:mm) Formatting & Parsing Math
   ============================================================================ */

export interface Time24Parts {
  hour: number; // 0..23
  minute: number; // 0..59
}

const TIME_24_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function parseTime24(value: string | undefined | null): Time24Parts {
  if (!value || typeof value !== 'string') return { hour: 0, minute: 0 };
  const match = TIME_24_RE.exec(value.trim());
  if (!match) return { hour: 0, minute: 0 };
  return {
    hour: Number.parseInt(match[1], 10),
    minute: Number.parseInt(match[2], 10),
  };
}

export function formatTime24(hour: number, minute: number): string {
  const h = ((Math.round(hour) % 24) + 24) % 24;
  const m = ((Math.round(minute) % 60) + 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function to12HourParts(hour24: number): { hour12: number; period: 'AM' | 'PM' } {
  const normalized = ((Math.round(hour24) % 24) + 24) % 24;
  const period: 'AM' | 'PM' = normalized >= 12 ? 'PM' : 'AM';
  const raw12 = normalized % 12;
  return { hour12: raw12 === 0 ? 12 : raw12, period };
}

export function from12HourParts(hour12: number, period: 'AM' | 'PM'): number {
  const clamped = Math.max(1, Math.min(12, Math.round(hour12)));
  if (period === 'AM') return clamped === 12 ? 0 : clamped;
  return clamped === 12 ? 12 : clamped + 12;
}

export function formatTimeDisplay(
  value: string,
  format: '12h' | '24h' = '12h',
): string {
  const { hour, minute } = parseTime24(value);
  const mm = String(minute).padStart(2, '0');
  if (format === '24h') {
    return `${String(hour).padStart(2, '0')}:${mm}`;
  }
  const { hour12, period } = to12HourParts(hour);
  return `${hour12}:${mm} ${period}`;
}

/* ============================================================================
   Hex Color Validation & Contrast Calculation
   ============================================================================ */

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim());
}

export function normalizeHexColor(value: string): string | null {
  const raw = value.trim();
  const prefixed = raw.startsWith('#') ? raw : `#${raw}`;
  if (!HEX_COLOR_RE.test(prefixed)) return null;
  if (prefixed.length === 4) {
    const [, r, g, b] = prefixed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return prefixed.toUpperCase();
}

export function getContrastTextColor(hex: string): '#18221D' | '#FFFFFF' {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return '#FFFFFF';
  const num = Number.parseInt(normalized.slice(1), 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  // Relative luminance proxy (sRGB weighted)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#18221D' : '#FFFFFF';
}

/* ============================================================================
   Viewport-Clamped Floating Popover Positioning
   ============================================================================ */

export interface PopoverOptions {
  gap?: number;
  margin?: number;
  align?: 'start' | 'end';
  preferredPlacement?: 'bottom' | 'top';
  maxHeightCap?: number;
}

export function computePopoverPosition(
  anchor: PopoverRect,
  popover: PopoverSize,
  viewport: ViewportSize,
  options: PopoverOptions = {},
): PopoverPositionResult {
  const gap = options.gap ?? 6;
  const margin = options.margin ?? 12;
  const align = options.align ?? 'start';
  const maxHeightCap = options.maxHeightCap ?? 340;
  const preferred = options.preferredPlacement ?? 'bottom';

  const spaceBelow = Math.max(0, viewport.height - anchor.bottom - gap - margin);
  const spaceAbove = Math.max(0, anchor.top - gap - margin);

  let placement: 'bottom' | 'top' = preferred;
  if (preferred === 'bottom' && popover.height > spaceBelow && spaceAbove > spaceBelow) {
    placement = 'top';
  } else if (preferred === 'top' && popover.height > spaceAbove && spaceBelow > spaceAbove) {
    placement = 'bottom';
  }

  const availableVertical = placement === 'bottom' ? spaceBelow : spaceAbove;
  const maxHeight = Math.max(140, Math.min(maxHeightCap, availableVertical));
  const effectiveHeight = Math.min(popover.height > 0 ? popover.height : maxHeight, maxHeight);

  const rawTop =
    placement === 'bottom'
      ? anchor.bottom + gap
      : anchor.top - gap - effectiveHeight;

  const maxTop = Math.max(margin, viewport.height - margin - effectiveHeight);
  const top = Math.max(margin, Math.min(maxTop, rawTop));

  const effectiveWidth = Math.max(anchor.width, popover.width);
  const rawLeft = align === 'end' ? anchor.right - effectiveWidth : anchor.left;
  const maxLeft = Math.max(margin, viewport.width - margin - effectiveWidth);
  const left = Math.max(margin, Math.min(maxLeft, rawLeft));

  return {
    top,
    left,
    minWidth: anchor.width,
    maxHeight,
    placement,
  };
}
