import type { MembershipTier } from './entitlements';

export type RecitationVoiceName = 'Kore' | 'Charon' | 'Zephyr' | 'Puck' | 'Fenrir';

export type RecitationFeedbackLanguage = 'english' | 'arabic' | 'bilingual';

export type RecitationPace = 'tahqiq' | 'tadwir' | 'hadr';

export type RecitationTargetKind = 'quran' | 'hadith';

export interface RecitationMistakeEntry {
  id: string;
  referenceKey: string;
  referenceLabel: string;
  kind: RecitationTargetKind;
  word: string;
  category: string;
  tip: string;
  createdAt: number;
}

export interface RecitationPracticeTarget {
  kind: RecitationTargetKind;
  referenceKey: string;
  referenceLabel: string;
  arabic: string;
  translation?: string;
  transliteration?: string;
  audioUrl?: string;
  subtitle?: string;
}

export interface RecitationCorrection {
  word: string;
  category: string;
  issue: string;
  tip: string;
}

export interface RecitationFeedbackResult {
  heardTranscript: string;
  overallScore: number;
  tajweedScore: number;
  makharijScore: number;
  fluencyScore: number;
  verdict: string;
  encouragement: string;
  spokenFeedbackScript: string;
  corrections: RecitationCorrection[];
  nextPracticeDrill: string;
}

export interface RecitationHistoryEntry {
  id: string;
  kind: RecitationTargetKind;
  referenceKey: string;
  referenceLabel: string;
  overallScore: number;
  tajweedScore: number;
  makharijScore: number;
  fluencyScore: number;
  verdict: string;
  createdAt: number;
}

export interface RecitationQuotaStatus {
  usedToday: number;
  dailyLimit: number;
  remaining: number;
  isUnlimited: boolean;
  canRecite: boolean;
  tier: MembershipTier;
}

export type ReadingScript = 'uthmani' | 'tajweed' | 'indopak';

export type ReadingLayout = 'verseByVerse' | 'wordByWord' | 'mushaf';

export type DailyGoalUnit = 'verses' | 'pages' | 'minutes';

export type QuranBrowseMode =
  | { kind: 'surah'; surahNumber: number }
  | { kind: 'juz'; juzNumber: number }
  | { kind: 'page'; pageNumber: number };

export interface AudioRangeConfig {
  enabled: boolean;
  fromAyah: number;
  toAyah: number;
  repeatPerVerse: number; // 1, 2, 3, 5, 10, -1 (infinite)
  repeatRange: number; // 1, 3, 5, -1 (infinite)
  delaySeconds: number; // 0, 2, 5
}

export interface BookmarkFolder {
  id: string;
  name: string;
  bookmarkIds: string[];
}

export interface PinnedVerse {
  verseKey: string;
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  arabic: string;
  translation: string;
  pinnedAt: number;
}

export interface TranslationEdition {
  id: number;
  name: string;
  author: string;
  language: string;
  direction: 'ltr' | 'rtl';
}

export interface TafsirEdition {
  id: number;
  name: string;
  author: string;
  language: string;
  direction: 'ltr' | 'rtl';
}

export interface VerseTranslation {
  resourceId: number;
  name: string;
  language: string;
  direction: 'ltr' | 'rtl';
  rawText: string;
  plainText: string;
}

export interface SurahInfoData {
  surahNumber: number;
  shortText: string;
  paragraphs: string[];
  source: string;
  revelationOrder: number;
}

export interface QuranSearchHit {
  verseKey: string;
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  arabicText: string;
  highlightedHtml: string;
  translationName: string;
}

export interface ShareableScripture {
  kind: 'quran' | 'hadith';
  arabic: string;
  translation: string;
  citation: string;
  subtitle?: string;
}

export type ReciterId =
  | 'ar.alafasy'
  | 'ar.abdulbasitmurattal'
  | 'ar.husary'
  | 'ar.abdurrahmaansudais';

export interface SurahMeta {
  number: number;
  arabicName: string;
  englishName: string;
  translation: string;
  ayahCount: number;
  revelationType: 'Meccan' | 'Medinan';
  juzStart: number;
}

export interface WordData {
  position: number;
  arabicUthmani: string;
  arabicIndopak?: string;
  transliteration: string;
  translation: string;
  audioUrl?: string;
  lineNumber?: number;
}

export interface AyahData {
  numberInSurah: number;
  surahNumber?: number;
  globalNumber?: number;
  verseKey: string; // e.g. "1:1"
  textUthmani: string;
  textIndopak: string;
  textTajweed?: string;
  translation: string;
  translations?: VerseTranslation[];
  transliteration?: string;
  tafsir?: string;
  words?: WordData[];
  endLineNumber?: number;
  audioUrl?: string;
  juz?: number;
  hizbNumber?: number;
  page?: number;
}

export interface SurahContent {
  surahNumber: number;
  browseMode?: QuranBrowseMode;
  ayahs: AyahData[];
  source: 'quran.com' | 'alquran.cloud' | 'bundled';
  cachedAt: number;
}

export interface HadithBookMeta {
  id: string;
  name: string;
  arabicName: string;
  author: string;
  era: string;
  englishEdition: string;
  arabicEdition: string;
  totalHadithsApprox: number;
  tier: 'Sahihayn' | 'Sunan' | 'Classical';
  description: string;
}

export interface HadithItem {
  id: string;
  bookId: string;
  bookName: string;
  sectionNumber: number;
  sectionTitle: string;
  hadithNumber: string;
  arabic: string;
  english: string;
  narrator?: string;
  grade: string;
}

export interface BookmarkItem {
  id: string;
  type: 'quran' | 'hadith';
  referenceKey: string; // e.g. "2:255" or "bukhari:1"
  title: string;
  arabicSnippet: string;
  englishSnippet: string;
  surahNumber?: number;
  ayahNumber?: number;
  bookId?: string;
  createdAt: number;
}

export interface HifzCard {
  id: string;
  type: 'quran' | 'hadith';
  referenceKey: string;
  title: string;
  arabic: string;
  textTajweed?: string;
  translation: string;
  audioUrl?: string;
  surahNumber?: number;
  ayahNumber?: number;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number; // epoch ms
  lastReviewedAt?: number;
  masteryPercent: number; // 0..100
  createdAt: number;
}

export interface ReflectionNote {
  id: string;
  referenceKey: string;
  title: string;
  content: string;
  updatedAt: number;
  createdAt: number;
}
