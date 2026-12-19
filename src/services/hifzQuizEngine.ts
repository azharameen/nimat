import { JUZ_METADATA, SURAHS, getJuzForMushafPage, getSurahStartPage } from '../data/surahs';
import type { AyahData, HifzCard } from '../types/app';

export interface JuzMasterySummary {
  juzNumber: number;
  arabicName: string;
  startRef: string;
  startSurah: number;
  startAyah: number;
  startPage: number;
  cardCount: number;
  masteredCount: number;
  dueCount: number;
  avgMastery: number; // 0..100
  isJuzCompleted: boolean;
}

export interface VerseQuizOption {
  id: string;
  arabicTail: string;
  sourceRef: string;
  isCorrect: boolean;
}

export interface VerseQuizQuestion {
  cardId: string;
  referenceKey: string;
  title: string;
  arabicStem: string;
  translationHint: string;
  options: VerseQuizOption[];
  correctOptionId: string;
}

function getSurahJuzStart(surahNumber?: number): number {
  if (!surahNumber) return 30;
  const meta = SURAHS.find((s) => s.number === surahNumber);
  if (meta) return meta.juzStart;
  return getJuzForMushafPage(getSurahStartPage(surahNumber));
}

export function resolveCardJuz(card: HifzCard): number {
  if (card.surahNumber && card.ayahNumber) {
    // Check if any Juz starts mid-surah at or before this ayah
    let bestJuz = getSurahJuzStart(card.surahNumber);
    for (const juz of JUZ_METADATA) {
      if (
        juz.startSurah < card.surahNumber ||
        (juz.startSurah === card.surahNumber && juz.startAyah <= card.ayahNumber)
      ) {
        bestJuz = juz.number;
      }
    }
    return bestJuz;
  }
  return getSurahJuzStart(card.surahNumber);
}

export function computeJuzMasteryMap(
  hifzCards: HifzCard[],
  completedJuz: number[],
  nowMs = Date.now(),
): JuzMasterySummary[] {
  const completedSet = new Set(completedJuz);
  const buckets = new Map<number, HifzCard[]>();
  for (let j = 1; j <= 30; j++) {
    buckets.set(j, []);
  }

  for (const card of hifzCards) {
    if (card.type !== 'quran') continue;
    const j = resolveCardJuz(card);
    buckets.get(j)?.push(card);
  }

  return JUZ_METADATA.map((meta) => {
    const cards = buckets.get(meta.number) ?? [];
    const cardCount = cards.length;
    const masteredCount = cards.filter((c) => c.masteryPercent >= 80).length;
    const dueCount = cards.filter((c) => c.nextReviewAt <= nowMs).length;
    const avgMastery =
      cardCount > 0
        ? Math.round(cards.reduce((sum, c) => sum + c.masteryPercent, 0) / cardCount)
        : completedSet.has(meta.number)
          ? 100
          : 0;

    return {
      juzNumber: meta.number,
      arabicName: meta.arabicName,
      startRef: meta.startRef,
      startSurah: meta.startSurah,
      startAyah: meta.startAyah,
      startPage: meta.startPage,
      cardCount,
      masteredCount,
      dueCount,
      avgMastery,
      isJuzCompleted: completedSet.has(meta.number),
    };
  });
}

function splitArabicWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = (seed + 1) * 2654435761;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function buildVerseQuizQuestion(
  card: HifzCard,
  allCards: HifzCard[],
  bundledSurahs: Record<number, AyahData[]>,
  seedIndex = 0,
): VerseQuizQuestion | null {
  if (card.type !== 'quran') return null;
  const words = splitArabicWords(card.arabic);
  if (words.length < 4) return null;

  const splitPoint = Math.max(2, Math.min(words.length - 2, Math.ceil(words.length * 0.45)));
  const arabicStem = words.slice(0, splitPoint).join(' ');
  const correctTail = words.slice(splitPoint).join(' ');

  const candidatePool: Array<{ arabicTail: string; sourceRef: string }> = [];
  const seenTails = new Set<string>([correctTail]);

  const tryAddCandidate = (rawArabic: string, sourceRef: string) => {
    const w = splitArabicWords(rawArabic);
    if (w.length < 4) return;
    const tailCount = Math.min(Math.max(2, words.length - splitPoint), w.length - 1);
    const tail = w.slice(w.length - tailCount).join(' ');
    if (!tail || seenTails.has(tail)) return;
    seenTails.add(tail);
    candidatePool.push({ arabicTail: tail, sourceRef });
  };

  for (const other of allCards) {
    if (other.id === card.id || other.type !== 'quran') continue;
    tryAddCandidate(other.arabic, other.referenceKey);
  }

  for (const [surahStr, ayahs] of Object.entries(bundledSurahs)) {
    for (const ayah of ayahs) {
      if (ayah.verseKey === card.referenceKey) continue;
      tryAddCandidate(ayah.textUthmani, `${surahStr}:${ayah.numberInSurah}`);
    }
  }

  if (candidatePool.length < 3) return null;

  const chosenDistractors = deterministicShuffle(candidatePool, seedIndex + card.id.length).slice(0, 3);
  const correctOptionId = `opt-correct-${card.id}`;

  const rawOptions: VerseQuizOption[] = [
    {
      id: correctOptionId,
      arabicTail: correctTail,
      sourceRef: card.referenceKey,
      isCorrect: true,
    },
    ...chosenDistractors.map((d, idx) => ({
      id: `opt-dist-${idx}-${card.id}`,
      arabicTail: d.arabicTail,
      sourceRef: d.sourceRef,
      isCorrect: false,
    })),
  ];

  return {
    cardId: card.id,
    referenceKey: card.referenceKey,
    title: card.title,
    arabicStem,
    translationHint: card.translation,
    options: deterministicShuffle(rawOptions, seedIndex * 31 + words.length),
    correctOptionId,
  };
}
