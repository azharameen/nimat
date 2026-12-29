import { getJuzForMushafPage, SURAHS } from '../data/surahs';
import type { AyahData, SurahMeta } from '../types/app';

export type MushafPageBlock =
  | {
      kind: 'surahBanner';
      surah: SurahMeta;
      showBismillah: boolean;
    }
  | {
      kind: 'flow';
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
 * and continuous, unbroken RTL verse-flow blocks matching responsive typography.
 */
export function buildMushafPageBlocks(pageNumber: number, ayahs: AyahData[]): MushafPageBlock[] {
  if (ayahs.length === 0) return [];

  // Group contiguous ayahs on the page by Surah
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

    const lastAyah = section.ayahs[section.ayahs.length - 1];
    const endsSurahHere = lastAyah?.numberInSurah === section.surah.ayahCount;
    const totalWords = section.ayahs.reduce(
      (sum, a) => sum + (a.words?.length || a.textUthmani.trim().split(/\s+/).length),
      0,
    );

    // Center opening Fatiha/Baqarah frames, final short Surahs, and brief closing fragments.
    const centered =
      pageNumber <= 2 ||
      section.surah.number >= 112 ||
      (endsSurahHere && totalWords <= 14);

    blocks.push({
      kind: 'flow',
      surah: section.surah,
      centered,
      ayahs: section.ayahs,
    });
  }

  return blocks;
}
