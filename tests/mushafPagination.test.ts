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

import { buildMushafPageBlocks } from '../src/services/mushafLayout';
import { alignTajweedTokensToWords } from '../src/services/quranTextParser';
import type { AyahData } from '../src/types/app';

function makeMinimalAyah(overrides: Partial<AyahData>): AyahData {
  return {
    numberInSurah: 1,
    surahNumber: 2,
    globalNumber: 8,
    verseKey: '2:1',
    textUthmani: 'الم ذَلِكَ الْكِتَابُ',
    textIndopak: 'الم ذٰلِكَ الْكِتَابُ',
    translation: 'Alif, Lam, Meem. This is the Book',
    ...overrides,
  };
}

test('buildMushafPageBlocks merges Surah ayahs into a single continuous flow block', () => {
  const ayahs: AyahData[] = [
    makeMinimalAyah({
      numberInSurah: 1,
      surahNumber: 2,
      verseKey: '2:1',
      words: [
        { position: 1, arabicUthmani: 'الم', transliteration: 'Alif-Lam-Meem', translation: 'Alif Lam Meem', lineNumber: 2 },
        { position: 2, arabicUthmani: 'ذَٰلِكَ', transliteration: 'Dhalika', translation: 'That', lineNumber: 3 },
      ],
    }),
    makeMinimalAyah({
      numberInSurah: 2,
      surahNumber: 2,
      verseKey: '2:2',
      words: [
        { position: 1, arabicUthmani: 'ٱلْكِتَـٰبُ', transliteration: 'al-kitabu', translation: 'the Book', lineNumber: 3 },
        { position: 2, arabicUthmani: 'لَا', transliteration: 'la', translation: 'no', lineNumber: 4 },
        { position: 3, arabicUthmani: 'رَيْبَ', transliteration: 'rayba', translation: 'doubt', lineNumber: 5 },
      ],
    }),
  ];

  const blocks = buildMushafPageBlocks(3, ayahs);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0]?.kind, 'surahBanner');
  assert.equal(blocks[1]?.kind, 'flow');
  if (blocks[1]?.kind === 'flow') {
    assert.equal(blocks[1].ayahs.length, 2);
    assert.equal(blocks[1].centered, false);
  }

  const openingBlocks = buildMushafPageBlocks(1, [
    makeMinimalAyah({ numberInSurah: 1, surahNumber: 1, verseKey: '1:1' }),
  ]);
  assert.equal(openingBlocks[1]?.kind, 'flow');
  if (openingBlocks[1]?.kind === 'flow') {
    assert.equal(openingBlocks[1].centered, true);
  }
});

test('alignTajweedTokensToWords preserves Tajweed tokens across whitespace and waqf/ornament splits', () => {
  const html =
    '<tajweed class=madda_necessary>الم</tajweed> <tajweed class=ghunnah>إِنَّ</tajweed> ۞ <tajweed class=qalqalah>قَدْ</tajweed><span class=end>٣</span>';
  const words = [
    { arabicUthmani: 'الم' },
    { arabicUthmani: 'إِنَّ' },
    { arabicUthmani: 'قَدْ' },
  ];

  const aligned = alignTajweedTokensToWords(html, words);
  assert.ok(aligned);
  assert.equal(aligned.length, 3);
  assert.equal(aligned[0]?.[0]?.category, 'madd');
  assert.equal(aligned[1]?.[0]?.category, 'ghunnah');
  assert.equal(aligned[2]?.[0]?.category, 'qalqalah');

  const attachedWaqfHtml =
    '<tajweed class=ghunnah>إِنَّ</tajweed>ۖ <tajweed class=qalqalah>قَدْ</tajweed>';
  const separatedWaqfWords = [
    { arabicUthmani: 'إِنَّ' },
    { arabicUthmani: 'ۖ' },
    { arabicUthmani: 'قَدْ' },
  ];
  const charAligned = alignTajweedTokensToWords(attachedWaqfHtml, separatedWaqfWords);
  assert.ok(charAligned);
  assert.equal(charAligned.length, 3);
  assert.equal(charAligned[0]?.[0]?.category, 'ghunnah');
  assert.equal(charAligned[1]?.[0]?.text, 'ۖ');
  assert.equal(charAligned[2]?.[0]?.category, 'qalqalah');

  assert.equal(alignTajweedTokensToWords(html, [{ arabicUthmani: 'مختلف' }]), null);
});
