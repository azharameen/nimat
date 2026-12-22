import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildCommandPaletteResults,
  isDirectJumpQuery,
} from '../src/utils/commandPaletteSearch';

test('isDirectJumpQuery detects Surah:Ayah, Juz, and Mushaf Page patterns', () => {
  assert.equal(isDirectJumpQuery('2:255'), true);
  assert.equal(isDirectJumpQuery('18 10'), true);
  assert.equal(isDirectJumpQuery('juz 30'), true);
  assert.equal(isDirectJumpQuery('Page 604'), true);
  assert.equal(isDirectJumpQuery('p 12'), true);

  assert.equal(isDirectJumpQuery('Ayat al-Kursi'), false);
  assert.equal(isDirectJumpQuery('wudu'), false);
  assert.equal(isDirectJumpQuery(''), false);
});

test('empty query returns curated Surahs, quick actions, and excludes current theme', () => {
  const results = buildCommandPaletteResults({
    query: '',
    hifzCount: 12,
    completedJuzCount: 5,
    locationName: 'Makkah',
    currentTheme: 'mushaf',
  });

  assert.ok(results.some((r) => r.id === 'surah-1' && r.group === 'Quran'));
  assert.ok(results.some((r) => r.id === 'act-qibla' && r.group === 'Quick Actions'));
  assert.ok(results.some((r) => r.id === 'act-hifz' && r.subtitle.includes('12 cards')));
  assert.equal(
    results.some((r) => r.id === 'theme-mushaf'),
    false,
    'Active theme must not appear in default theme switch suggestions',
  );
  assert.ok(results.some((r) => r.id === 'theme-dark'));
});

test('direct jump parses Surah:Ayah, Juz, and Page within bounds', () => {
  const ayahJump = buildCommandPaletteResults({
    query: '2:255',
    hifzCount: 0,
    completedJuzCount: 0,
    locationName: 'Madinah',
    currentTheme: 'light',
  });
  const direct = ayahJump.find((r) => r.id === 'jump-2-255');
  assert.ok(direct);
  assert.equal(direct.group, 'Direct Jump');
  assert.deepEqual(direct.target, { kind: 'surah_ayah', surahNumber: 2, ayahNumber: 255 });

  // Out-of-bounds Ayah (Surah 1 only has 7 Ayat)
  const invalidAyah = buildCommandPaletteResults({
    query: '1:99',
    hifzCount: 0,
    completedJuzCount: 0,
    locationName: 'Madinah',
    currentTheme: 'light',
  });
  assert.equal(invalidAyah.some((r) => r.group === 'Direct Jump'), false);

  const juzJump = buildCommandPaletteResults({
    query: 'juz 30',
    hifzCount: 0,
    completedJuzCount: 0,
    locationName: 'Madinah',
    currentTheme: 'light',
  });
  assert.deepEqual(juzJump.find((r) => r.id === 'jump-juz-30')?.target, {
    kind: 'juz',
    juzNumber: 30,
  });

  const pageJump = buildCommandPaletteResults({
    query: 'page 604',
    hifzCount: 0,
    completedJuzCount: 0,
    locationName: 'Madinah',
    currentTheme: 'light',
  });
  assert.deepEqual(pageJump.find((r) => r.id === 'jump-page-604')?.target, {
    kind: 'page',
    pageNumber: 604,
  });
});

test('search matches Surahs, Hadith books, 99 Names, guides, events, and live verse hits', () => {
  const surahHits = buildCommandPaletteResults({
    query: 'Kahf',
    hifzCount: 0,
    completedJuzCount: 0,
    locationName: 'Cairo',
    currentTheme: 'sepia',
  });
  assert.ok(surahHits.some((r) => r.id === 'surah-18'));

  const nameHits = buildCommandPaletteResults({
    query: 'Rahman',
    hifzCount: 0,
    completedJuzCount: 0,
    locationName: 'Cairo',
    currentTheme: 'sepia',
  });
  assert.ok(nameHits.some((r) => r.id === 'asma-1' && r.group === '99 Names'));

  const guideHits = buildCommandPaletteResults({
    query: 'wudu',
    hifzCount: 0,
    completedJuzCount: 0,
    locationName: 'Cairo',
    currentTheme: 'sepia',
  });
  assert.ok(guideHits.some((r) => r.group === 'Practice Guides'));

  const verseSearch = buildCommandPaletteResults({
    query: 'mercy',
    verseHits: [
      {
        verseKey: '21:107',
        surahNumber: 21,
        ayahNumber: 107,
        surahName: 'Al-Anbya',
        arabicText: 'وَمَا أَرْسَلْنَاكَ إِلَّا رَحْمَةً لِلْعَالَمِينَ',
        highlightedHtml: 'except as a <em>mercy</em> to the worlds.',
        translationName: 'Sahih International',
      },
    ],
    hifzCount: 0,
    completedJuzCount: 0,
    locationName: 'Cairo',
    currentTheme: 'sepia',
  });
  const verseItem = verseSearch.find((r) => r.id === 'verse-hit-21:107');
  assert.ok(verseItem);
  assert.equal(verseItem.group, 'Quran Verses');
  assert.deepEqual(verseItem.target, { kind: 'surah_ayah', surahNumber: 21, ayahNumber: 107 });
});
