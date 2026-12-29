export const INITIAL_PAGE_WINDOW = 5;
export const PAGE_WINDOW_STEP = 4;
export const MIN_MUSHAF_PAGE = 1;
export const MAX_MUSHAF_PAGE = 604;

export interface MushafWindowRange {
  start: number;
  end: number;
}

export interface MushafSwipeResult {
  direction: 'next' | 'prev';
  targetPage: number;
  ready: boolean;
}

export function clampMushafPage(page: number): number {
  if (!Number.isFinite(page)) return MIN_MUSHAF_PAGE;
  return Math.max(MIN_MUSHAF_PAGE, Math.min(MAX_MUSHAF_PAGE, Math.round(page)));
}

export function computeWindowForTarget(
  targetPage: number | null | undefined,
  pages: ReadonlyArray<{ pageNumber: number }>,
  initialWindow = INITIAL_PAGE_WINDOW,
): MushafWindowRange {
  if (pages.length === 0) return { start: 0, end: 0 };
  const idx = targetPage ? pages.findIndex((p) => p.pageNumber === targetPage) : 0;
  const anchor = idx >= 0 ? Math.max(0, idx - 1) : 0;
  return {
    start: anchor,
    end: Math.min(pages.length, anchor + initialWindow),
  };
}

export function expandWindowForIndex(
  prev: MushafWindowRange,
  idx: number,
  total: number,
): MushafWindowRange {
  if (total <= 0 || idx < 0 || (idx >= prev.start && idx < prev.end)) return prev;
  return {
    start: Math.min(prev.start, Math.max(0, idx - 1)),
    end: Math.max(prev.end, Math.min(total, idx + 3)),
  };
}

export function stepWindowBack(
  prev: MushafWindowRange,
  step = PAGE_WINDOW_STEP,
): MushafWindowRange {
  if (prev.start <= 0) return prev;
  return { ...prev, start: Math.max(0, prev.start - step) };
}

export function stepWindowForward(
  prev: MushafWindowRange,
  total: number,
  step = PAGE_WINDOW_STEP,
): MushafWindowRange {
  if (prev.end >= total) return prev;
  return { ...prev, end: Math.min(total, prev.end + step) };
}

export function computeAdaptiveMushafMaxWidth(arabicFontSize: number): number {
  return Math.round(620 + ((arabicFontSize - 24) / 22) * 320);
}

/**
 * Authentic RTL Mushaf swipe direction:
 * swipe right (dx > 0) turns forward (next page), swipe left turns back (previous page).
 */
export function resolveSwipeHint(
  currentPage: number,
  dx: number,
  commitThresholdPx = 64,
): MushafSwipeResult | null {
  if (dx === 0) return null;
  const direction: 'next' | 'prev' = dx > 0 ? 'next' : 'prev';
  const targetPage =
    direction === 'next'
      ? Math.min(MAX_MUSHAF_PAGE, currentPage + 1)
      : Math.max(MIN_MUSHAF_PAGE, currentPage - 1);
  if (targetPage === currentPage) return null;
  return { direction, targetPage, ready: Math.abs(dx) >= commitThresholdPx };
}

export function resolveCommittedSwipePage(
  currentPage: number,
  dx: number,
  elapsedMs: number,
  commitThresholdPx = 64,
  flickThresholdPx = 40,
  flickMaxMs = 260,
): number | null {
  const committed =
    Math.abs(dx) >= commitThresholdPx ||
    (Math.abs(dx) >= flickThresholdPx && elapsedMs <= flickMaxMs);
  if (!committed) return null;
  const hint = resolveSwipeHint(currentPage, dx, commitThresholdPx);
  return hint ? hint.targetPage : null;
}
