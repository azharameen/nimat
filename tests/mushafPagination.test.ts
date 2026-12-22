import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_PAGE_WINDOW,
  MAX_MUSHAF_PAGE,
  PAGE_WINDOW_STEP,
  clampMushafPage,
  computeAdaptiveMushafMaxWidth,
  computeWindowForTarget,
  expandWindowForIndex,
  resolveCommittedSwipePage,
  resolveSwipeHint,
  stepWindowBack,
  stepWindowForward,
} from '../src/utils/mushafPagination';

const makePages = (start: number, count: number) =>
  Array.from({ length: count }, (_, idx) => ({ pageNumber: start + idx }));

test('computeWindowForTarget handles empty, default, middle, and missing pages', () => {
  assert.deepEqual(computeWindowForTarget(1, []), { start: 0, end: 0 });

  const pages = makePages(10, 12);
  assert.deepEqual(computeWindowForTarget(null, pages), { start: 0, end: INITIAL_PAGE_WINDOW });
  assert.deepEqual(computeWindowForTarget(15, pages), {
    start: 4,
    end: 4 + INITIAL_PAGE_WINDOW,
  });
  assert.deepEqual(computeWindowForTarget(999, pages), { start: 0, end: INITIAL_PAGE_WINDOW });
  assert.deepEqual(computeWindowForTarget(21, pages), { start: 10, end: 12 });
});

test('window expansion and stepping preserve bounds and return same reference on no-op', () => {
  const initial = { start: 2, end: 7 };
  assert.equal(expandWindowForIndex(initial, 4, 12), initial);
  assert.deepEqual(expandWindowForIndex(initial, 9, 12), { start: 2, end: 12 });
  assert.deepEqual(expandWindowForIndex(initial, 0, 12), { start: 0, end: 7 });

  assert.deepEqual(stepWindowBack({ start: 5, end: 10 }), {
    start: 5 - PAGE_WINDOW_STEP,
    end: 10,
  });
  const atStart = { start: 0, end: 5 };
  assert.equal(stepWindowBack(atStart), atStart);

  assert.deepEqual(stepWindowForward({ start: 0, end: 5 }, 12), {
    start: 0,
    end: 5 + PAGE_WINDOW_STEP,
  });
  const atEnd = { start: 7, end: 12 };
  assert.equal(stepWindowForward(atEnd, 12), atEnd);
});

test('clampMushafPage and adaptive max width match Madani Mushaf invariants', () => {
  assert.equal(clampMushafPage(0), 1);
  assert.equal(clampMushafPage(-5), 1);
  assert.equal(clampMushafPage(605), MAX_MUSHAF_PAGE);
  assert.equal(clampMushafPage(Number.NaN), 1);
  assert.equal(clampMushafPage(42.4), 42);

  assert.equal(computeAdaptiveMushafMaxWidth(24), 620);
  assert.equal(computeAdaptiveMushafMaxWidth(46), 940);
});

test('RTL Mushaf swipe turns forward on right swipe and respects bounds & flick velocity', () => {
  assert.equal(resolveSwipeHint(10, 0), null);
  assert.deepEqual(resolveSwipeHint(10, 70), { direction: 'next', targetPage: 11, ready: true });
  assert.deepEqual(resolveSwipeHint(10, -40), { direction: 'prev', targetPage: 9, ready: false });
  assert.equal(resolveSwipeHint(MAX_MUSHAF_PAGE, 90), null);
  assert.equal(resolveSwipeHint(1, -90), null);

  assert.equal(resolveCommittedSwipePage(10, 30, 150), null);
  assert.equal(resolveCommittedSwipePage(10, 45, 200), 11);
  assert.equal(resolveCommittedSwipePage(10, -45, 400), null);
  assert.equal(resolveCommittedSwipePage(10, -80, 500), 9);
});
