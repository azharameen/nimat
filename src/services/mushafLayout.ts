import { getJuzForMushafPage, SURAHS } from '../data/surahs';
import type { AyahData, SurahMeta, WordData } from '../types/app';
import { splitTajweedTokensByWord, type TajweedToken } from './quranTextParser';

export type MushafLineSegment =
  | {
      kind: 'word';
      ayah: AyahData;
      word: WordData;
      tajweedTokens?: TajweedToken[];
    }
  | {
      kind: 'ayahEnd';
      ayah: AyahData;
    };

export type MushafPageBlock =
  | {
      kind: 'surahBanner';
      surah: SurahMeta;
      showBismillah: boolean;
    }
  | {
      kind: 'line';
      lineNumber: number;
      centered: boolean;
      segments: MushafLineSegment[];
    }
  | {
      kind: 'fallbackFlow';
      surah: SurahMeta;
      centered: boolean;
      ayahs: AyahData[];
    };

export interface MushafPageMeta {
  pageNumber: number;
  juzNumber: number;
  hizbNumber?: number;
  surahNames: string[];
  primarySurah: SurahMeta;
  isOpeningPage: boolean;
}

export function buildMushafPageMeta(pageNumber: number, ayahs: AyahData[]): MushafPageMeta {
  const firstAyah = ayahs[0];
  const seenSurahs = new Set<number>();
  const surahNames: string[] = [];

  for (const ayah of ayahs) {
    const sNum = ayah.surahNumber ?? 1;
    if (!seenSurahs.has(sNum)) {
      seenSurahs.add(sNum);
      const meta = SURAHS.find((s) => s.number === sNum);
      if (meta) surahNames.push(meta.englishName);
    }
  }

  const firstSurahNum = firstAyah?.surahNumber ?? 1;
  const primarySurah = SURAHS.find((s) => s.number === firstSurahNum) ?? SURAHS[0];

  return {
    pageNumber,
    juzNumber: firstAyah?.juz ?? getJuzForMushafPage(pageNumber),
    hizbNumber: firstAyah?.hizbNumber,
    surahNames: surahNames.length > 0 ? surahNames : [primarySurah.englishName],
    primarySurah,
    isOpeningPage: pageNumber === 1 || pageNumber === 2,
  };
}

/**
 * Partitions a single Madani Mushaf page (1–604) into ordered Surah banners
 * and 15-line justified word rows matching printed Mushaf & Quran.com alignment.
 * Falls back cleanly to flowing Arabic verses if offline sources lack line_number metadata.
 */
export function buildMushafPageBlocks(pageNumber: number, ayahs: AyahData[]): MushafPageBlock[] {
  if (ayahs.length === 0) return [];

  // 1. Group contiguous ayahs on the page by Surah
  const sections: Array<{ surah: SurahMeta; ayahs: AyahData[] }> = [];
  for (const ayah of ayahs) {
    const sNum = ayah.surahNumber ?? 1;
    const surahMeta = SURAHS.find((s) => s.number === sNum) ?? SURAHS[0];
    const last = sections[sections.length - 1];
    if (last && last.surah.number === surahMeta.number) {
      last.ayahs.push(ayah);
    } else {
      sections.push({ surah: surahMeta, ayahs: [ayah] });
    }
  }

  const blocks: MushafPageBlock[] = [];

  for (const section of sections) {
    const startsHere = section.ayahs[0]?.numberInSurah === 1;
    if (startsHere) {
      blocks.push({
        kind: 'surahBanner',
        surah: section.surah,
        showBismillah: section.surah.number !== 1 && section.surah.number !== 9,
      });
    }

    const hasLineMetadata = section.ayahs.every(
      (a) =>
        Array.isArray(a.words) &&
        a.words.length > 0 &&
        a.words.some((w) => typeof w.lineNumber === 'number' && w.lineNumber > 0),
    );

    if (!hasLineMetadata) {
      blocks.push({
        kind: 'fallbackFlow',
        surah: section.surah,
        centered: pageNumber <= 2 || section.surah.number >= 112,
        ayahs: section.ayahs,
      });
      continue;
    }

    const lineMap = new Map<number, MushafLineSegment[]>();
    let lastKnownLine = 1;

    for (const ayah of section.ayahs) {
      const words = ayah.words ?? [];
      const tajweedWords = ayah.textTajweed ? splitTajweedTokensByWord(ayah.textTajweed) : [];
      const canAlignTajweed = tajweedWords.length === words.length;

      for (let i = 0; i < words.length; i++) {
        const word = words[i];
        const ln =
          typeof word.lineNumber === 'number' && word.lineNumber > 0
            ? word.lineNumber
            : lastKnownLine;
        lastKnownLine = ln;
        const bucket = lineMap.get(ln) ?? [];
        bucket.push({
          kind: 'word',
          ayah,
          word,
          tajweedTokens: canAlignTajweed ? tajweedWords[i] : undefined,
        });
        lineMap.set(ln, bucket);
      }

      const endLn =
        typeof ayah.endLineNumber === 'number' && ayah.endLineNumber > 0
          ? ayah.endLineNumber
          : lastKnownLine;
      lastKnownLine = endLn;
      const endBucket = lineMap.get(endLn) ?? [];
      endBucket.push({ kind: 'ayahEnd', ayah });
      lineMap.set(endLn, endBucket);
    }

    const sortedLineNumbers = Array.from(lineMap.keys()).sort((a, b) => a - b);
    const lastLineNum = sortedLineNumbers[sortedLineNumbers.length - 1];

    for (const lineNumber of sortedLineNumbers) {
      const segments = lineMap.get(lineNumber) ?? [];
      if (segments.length === 0) continue;

      const wordCount = segments.filter((s) => s.kind === 'word').length;
      const endsSurahHere = segments.some(
        (s) => s.kind === 'ayahEnd' && s.ayah.numberInSurah === section.surah.ayahCount,
      );

      // Pages 1–2 (Al-Fatihah & Al-Baqarah opening), short Surah endings,
      // and ultra-short lines (<= 3 words) center naturally like a printed Madani Mushaf.
      const centered =
        pageNumber <= 2 ||
        (lineNumber === lastLineNum && endsSurahHere && wordCount <= 7) ||
        wordCount <= 3;

      blocks.push({
        kind: 'line',
        lineNumber,
        centered,
        segments,
      });
    }
  }

  return blocks;
}
