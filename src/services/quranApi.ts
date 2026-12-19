import { BUNDLED_SURAHS, REVELATION_ORDER, SURAHS, TRANSLATION_EDITIONS } from '../data/surahs';
import type {
  AyahData,
  QuranSearchHit,
  ReciterId,
  SurahContent,
  SurahInfoData,
  VerseTranslation,
  WordData,
} from '../types/app';
import { traceAsync } from './firebaseTelemetry';
import { fetchWithTimeout } from './http';
import { getCachedItem, listCachedKeys, setCachedItem } from './offlineCache';
import { parseHtmlToParagraphs, stripHtmlToPlainText } from './quranTextParser';

const SURAH_CACHE_PREFIX = 'surah_v4_';
const JUZ_CACHE_PREFIX = 'juz_v2_';
const PAGE_CACHE_PREFIX = 'page_v2_';
const SURAH_INFO_CACHE_PREFIX = 'surah_info_v1_';
const TAFSIR_CACHE_PREFIX = 'tafsir_v2_';
const FOOTNOTE_CACHE_PREFIX = 'footnote_v1_';
const WORD_AUDIO_CDN = 'https://audio.qurancdn.com/';
const VERSE_KEY_REGEX = /^\d{1,3}:\d{1,3}$/;

// Cumulative ayah count before each Surah (1-indexed) to map Surah:Ayah -> global ayah number (1..6236)
const SURAH_START_OFFSET: number[] = [];
{
  let sum = 0;
  for (const s of SURAHS) {
    SURAH_START_OFFSET[s.number] = sum;
    sum += s.ayahCount;
  }
}

export function getGlobalAyahNumber(surahNumber: number, ayahInSurah: number): number {
  const offset = SURAH_START_OFFSET[surahNumber] ?? 0;
  return offset + ayahInSurah;
}

export function getAyahAudioUrl(
  surahNumber: number,
  ayahInSurah: number,
  reciter: ReciterId,
): string {
  const globalNumber = getGlobalAyahNumber(surahNumber, ayahInSurah);
  return `https://cdn.islamic.network/quran/audio/128/${reciter}/${globalNumber}.mp3`;
}

function normalizeWordAudioUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  if (raw.startsWith('https://')) return raw;
  const cleaned = raw.replace(/^\/+/, '');
  return cleaned ? `${WORD_AUDIO_CDN}${cleaned}` : undefined;
}

function normalizeTranslationIds(ids?: number[]): number[] {
  if (!Array.isArray(ids) || ids.length === 0) return [20];
  const unique = Array.from(new Set(ids.filter((n) => Number.isInteger(n) && n > 0))).slice(0, 3);
  return unique.length > 0 ? unique : [20];
}

interface QuranComWord {
  position: number;
  char_type_name?: string;
  line_number?: number;
  text_uthmani?: string;
  text_indopak?: string;
  audio_url?: string | null;
  transliteration?: { text?: string };
  translation?: { text?: string };
}

interface QuranComTranslation {
  resource_id?: number;
  resource_name?: string;
  language_name?: string;
  text?: string;
}

interface QuranComVerse {
  verse_number: number;
  verse_key: string;
  juz_number?: number;
  hizb_number?: number;
  page_number?: number;
  text_uthmani?: string;
  text_indopak?: string;
  text_uthmani_tajweed?: string;
  translations?: QuranComTranslation[];
  words?: QuranComWord[];
}

interface QuranComVersesResponse {
  verses?: QuranComVerse[];
  pagination?: {
    total_pages?: number;
    current_page?: number;
  };
}

function mapQuranComVerse(v: QuranComVerse, reciter: ReciterId, requestedTransIds: number[]): AyahData {
  const [surahStr, ayahStr] = v.verse_key.split(':');
  const surahNumber = Number(surahStr) || 1;
  const numberInSurah = Number(ayahStr) || v.verse_number;

  const rawWords = v.words ?? [];
  const endToken = rawWords.find((w) => w.char_type_name === 'end');

  const words: WordData[] = rawWords
    .filter((w) => w.char_type_name !== 'end')
    .map((w) => ({
      position: w.position,
      arabicUthmani: w.text_uthmani ?? '',
      arabicIndopak: w.text_indopak ?? w.text_uthmani ?? '',
      transliteration: w.transliteration?.text ?? '',
      translation: w.translation?.text ?? '',
      audioUrl: normalizeWordAudioUrl(w.audio_url),
      lineNumber: typeof w.line_number === 'number' && w.line_number > 0 ? w.line_number : undefined,
    }));

  const uthmani = v.text_uthmani || words.map((w) => w.arabicUthmani).join(' ').trim();
  const indopak = v.text_indopak || words.map((w) => w.arabicIndopak || w.arabicUthmani).join(' ').trim();

  const rawTranslations = v.translations ?? [];
  const mappedTranslations: VerseTranslation[] = rawTranslations.map((t, idx) => {
    const resourceId = t.resource_id ?? requestedTransIds[idx] ?? 20;
    const editionMeta = TRANSLATION_EDITIONS.find((e) => e.id === resourceId);
    const language = editionMeta?.language ?? (t.language_name || 'English');
    const isRtl =
      editionMeta?.direction === 'rtl' ||
      language.toLowerCase().includes('urdu') ||
      language.toLowerCase().includes('arabic') ||
      language.toLowerCase().includes('persian');
    const rawText = t.text ?? '';
    return {
      resourceId,
      name: editionMeta?.name ?? t.resource_name ?? 'Translation',
      language,
      direction: isRtl ? 'rtl' : 'ltr',
      rawText,
      plainText: stripHtmlToPlainText(rawText),
    };
  });

  // Preserve the user's selected translation order
  const orderedTranslations =
    mappedTranslations.length > 1
      ? requestedTransIds
          .map((id) => mappedTranslations.find((t) => t.resourceId === id))
          .filter((t): t is VerseTranslation => Boolean(t))
      : mappedTranslations;

  const finalTranslations = orderedTranslations.length > 0 ? orderedTranslations : mappedTranslations;
  const primaryTranslation = finalTranslations[0]?.plainText ?? '';

  return {
    numberInSurah,
    surahNumber,
    globalNumber: getGlobalAyahNumber(surahNumber, numberInSurah),
    verseKey: v.verse_key,
    textUthmani: uthmani,
    textIndopak: indopak || uthmani,
    textTajweed: v.text_uthmani_tajweed || undefined,
    translation: primaryTranslation,
    translations: finalTranslations,
    transliteration: words.map((w) => w.transliteration).filter(Boolean).join(' '),
    words,
    endLineNumber:
      typeof endToken?.line_number === 'number' && endToken.line_number > 0
        ? endToken.line_number
        : words[words.length - 1]?.lineNumber,
    juz: v.juz_number,
    hizbNumber: v.hizb_number,
    page: v.page_number,
    audioUrl: getAyahAudioUrl(surahNumber, numberInSurah, reciter),
  };
}

async function fetchVersesEndpoint(
  endpointPath: string,
  translationIds: number[],
  reciter: ReciterId,
): Promise<AyahData[] | null> {
  const transCsv = translationIds.join(',');
  const buildUrl = (page: number) =>
    `https://api.quran.com/api/v4/verses/${endpointPath}` +
    `?language=en&words=true&translations=${transCsv}` +
    `&fields=text_uthmani,text_indopak,text_uthmani_tajweed,hizb_number` +
    `&word_fields=text_uthmani,text_indopak,audio_url,line_number` +
    `&translation_fields=resource_name,language_name&per_page=300&page=${page}`;

  const firstRes = await traceAsync(
    'quran_fetch_verses',
    () => fetchWithTimeout(buildUrl(1), 9000),
    { endpoint: endpointPath.split('/')[0] || 'verses' },
  );
  if (!firstRes.ok) return null;
  const firstJson = (await firstRes.json()) as QuranComVersesResponse;
  if (!Array.isArray(firstJson.verses) || firstJson.verses.length === 0) return null;

  const allVerses = [...firstJson.verses];
  const totalPages = Math.min(4, firstJson.pagination?.total_pages ?? 1);

  if (totalPages > 1) {
    const restPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) => i + 2).map(async (p) => {
        const res = await fetchWithTimeout(buildUrl(p), 9000);
        if (!res.ok) return [];
        const json = (await res.json()) as QuranComVersesResponse;
        return Array.isArray(json.verses) ? json.verses : [];
      }),
    );
    for (const chunk of restPages) {
      allVerses.push(...chunk);
    }
  }

  return allVerses.map((v) => mapQuranComVerse(v, reciter, translationIds));
}

interface AlQuranCloudEdition {
  ayahs: Array<{
    number: number;
    numberInSurah: number;
    text: string;
    juz: number;
    page: number;
  }>;
}

async function fetchFromAlQuranCloud(
  surahNumber: number,
  reciter: ReciterId,
): Promise<SurahContent | null> {
  const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.sahih`;
  const response = await fetchWithTimeout(url, 8000);
  if (!response.ok) return null;
  const json = (await response.json()) as { data?: AlQuranCloudEdition[] };
  if (!Array.isArray(json.data) || json.data.length < 2) return null;

  const [arabicEd, englishEd] = json.data;
  const ayahs: AyahData[] = arabicEd.ayahs.map((a, idx) => {
    const transText = englishEd.ayahs[idx]?.text ?? '';
    return {
      numberInSurah: a.numberInSurah,
      surahNumber,
      globalNumber: a.number,
      verseKey: `${surahNumber}:${a.numberInSurah}`,
      textUthmani: a.text,
      textIndopak: a.text,
      translation: transText,
      translations: [
        {
          resourceId: 20,
          name: 'Saheeh International',
          language: 'English',
          direction: 'ltr',
          rawText: transText,
          plainText: transText,
        },
      ],
      juz: a.juz,
      page: a.page,
      audioUrl: getAyahAudioUrl(surahNumber, a.numberInSurah, reciter),
    };
  });

  return {
    surahNumber,
    browseMode: { kind: 'surah', surahNumber },
    ayahs,
    source: 'alquran.cloud',
    cachedAt: Date.now(),
  };
}

function hydrateReciterAudio(content: SurahContent, reciter: ReciterId): SurahContent {
  return {
    ...content,
    ayahs: content.ayahs.map((a) => {
      const sNum = a.surahNumber ?? (Number(a.verseKey.split(':')[0]) || content.surahNumber);
      return {
        ...a,
        surahNumber: sNum,
        audioUrl: getAyahAudioUrl(sNum, a.numberInSurah, reciter),
      };
    }),
  };
}

export async function fetchSurahContent(
  surahNumber: number,
  reciter: ReciterId,
  forceRefresh = false,
  translationIds: number[] = [20],
): Promise<SurahContent> {
  const safeSurah =
    Number.isInteger(surahNumber) && surahNumber >= 1 && surahNumber <= 114 ? surahNumber : 1;
  const normTrans = normalizeTranslationIds(translationIds);
  const cacheKey = `${SURAH_CACHE_PREFIX}${safeSurah}_t${normTrans.join('_')}`;

  if (!forceRefresh) {
    const cached = await getCachedItem<SurahContent>(cacheKey);
    if (cached && cached.ayahs.length > 0) {
      return hydrateReciterAudio(cached, reciter);
    }
  }

  try {
    const ayahs = await fetchVersesEndpoint(`by_chapter/${safeSurah}`, normTrans, reciter);
    if (ayahs && ayahs.length > 0) {
      const content: SurahContent = {
        surahNumber: safeSurah,
        browseMode: { kind: 'surah', surahNumber: safeSurah },
        ayahs,
        source: 'quran.com',
        cachedAt: Date.now(),
      };
      await setCachedItem(cacheKey, content);
      return content;
    }
  } catch {
    // Fall through to AlQuran.cloud
  }

  try {
    const fromAlQuran = await fetchFromAlQuranCloud(safeSurah, reciter);
    if (fromAlQuran) {
      await setCachedItem(cacheKey, fromAlQuran);
      return fromAlQuran;
    }
  } catch {
    // Fall through to bundled core
  }

  const bundled = BUNDLED_SURAHS[safeSurah];
  if (bundled) {
    return {
      surahNumber: safeSurah,
      browseMode: { kind: 'surah', surahNumber: safeSurah },
      ayahs: bundled.map((a) => ({
        ...a,
        surahNumber: safeSurah,
        translations: [
          {
            resourceId: 20,
            name: 'Saheeh International',
            language: 'English',
            direction: 'ltr',
            rawText: a.translation,
            plainText: a.translation,
          },
        ],
        audioUrl: getAyahAudioUrl(safeSurah, a.numberInSurah, reciter),
      })),
      source: 'bundled',
      cachedAt: Date.now(),
    };
  }

  throw new Error(
    'Unable to load this Surah while offline. Connect briefly to download and cache it for offline reading.',
  );
}

export async function fetchJuzContent(
  juzNumber: number,
  reciter: ReciterId,
  translationIds: number[] = [20],
  forceRefresh = false,
): Promise<SurahContent> {
  const safeJuz = Number.isInteger(juzNumber) && juzNumber >= 1 && juzNumber <= 30 ? juzNumber : 1;
  const normTrans = normalizeTranslationIds(translationIds);
  const cacheKey = `${JUZ_CACHE_PREFIX}${safeJuz}_t${normTrans.join('_')}`;

  if (!forceRefresh) {
    const cached = await getCachedItem<SurahContent>(cacheKey);
    if (cached && cached.ayahs.length > 0) {
      return hydrateReciterAudio(cached, reciter);
    }
  }

  const ayahs = await fetchVersesEndpoint(`by_juz/${safeJuz}`, normTrans, reciter);
  if (ayahs && ayahs.length > 0) {
    const content: SurahContent = {
      surahNumber: ayahs[0].surahNumber ?? 1,
      browseMode: { kind: 'juz', juzNumber: safeJuz },
      ayahs,
      source: 'quran.com',
      cachedAt: Date.now(),
    };
    await setCachedItem(cacheKey, content);
    return content;
  }

  throw new Error(
    `Unable to load Juz ${safeJuz} while offline. Connect briefly to cache it for offline study.`,
  );
}

export async function fetchPageContent(
  pageNumber: number,
  reciter: ReciterId,
  translationIds: number[] = [20],
  forceRefresh = false,
): Promise<SurahContent> {
  const safePage =
    Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 604 ? pageNumber : 1;
  const normTrans = normalizeTranslationIds(translationIds);
  const cacheKey = `${PAGE_CACHE_PREFIX}${safePage}_t${normTrans.join('_')}`;

  if (!forceRefresh) {
    const cached = await getCachedItem<SurahContent>(cacheKey);
    if (cached && cached.ayahs.length > 0) {
      return hydrateReciterAudio(cached, reciter);
    }
  }

  const ayahs = await fetchVersesEndpoint(`by_page/${safePage}`, normTrans, reciter);
  if (ayahs && ayahs.length > 0) {
    const content: SurahContent = {
      surahNumber: ayahs[0].surahNumber ?? 1,
      browseMode: { kind: 'page', pageNumber: safePage },
      ayahs,
      source: 'quran.com',
      cachedAt: Date.now(),
    };
    await setCachedItem(cacheKey, content);
    return content;
  }

  throw new Error(
    `Unable to load Mushaf Page ${safePage} while offline. Connect briefly to cache it.`,
  );
}

/**
 * Quietly warms the IndexedDB cache for an adjacent Mushaf page so RTL page turns feel instant.
 */
export function prefetchPageContent(
  pageNumber: number,
  reciter: ReciterId,
  translationIds: number[] = [20],
): void {
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  void fetchPageContent(pageNumber, reciter, translationIds, false).catch(() => {
    // Silent background prefetch
  });
}

export async function fetchSurahInfo(surahNumber: number): Promise<SurahInfoData> {
  const safeSurah =
    Number.isInteger(surahNumber) && surahNumber >= 1 && surahNumber <= 114 ? surahNumber : 1;
  const cacheKey = `${SURAH_INFO_CACHE_PREFIX}${safeSurah}`;
  const cached = await getCachedItem<SurahInfoData>(cacheKey);
  if (cached) return cached;

  const revOrder = REVELATION_ORDER[safeSurah] ?? safeSurah;
  const meta = SURAHS.find((s) => s.number === safeSurah) ?? SURAHS[0];

  try {
    const res = await fetchWithTimeout(
      `https://api.quran.com/api/v4/chapters/${safeSurah}/info?language=en`,
      8000,
    );
    if (res.ok) {
      const json = (await res.json()) as {
        chapter_info?: { short_text?: string; text?: string; source?: string };
      };
      const ci = json.chapter_info;
      if (ci) {
        const info: SurahInfoData = {
          surahNumber: safeSurah,
          shortText: stripHtmlToPlainText(ci.short_text ?? ''),
          paragraphs: parseHtmlToParagraphs(ci.text ?? '').slice(0, 14),
          source: stripHtmlToPlainText(ci.source ?? 'Quran.com Scholarly Introduction'),
          revelationOrder: revOrder,
        };
        await setCachedItem(cacheKey, info);
        return info;
      }
    }
  } catch {
    // Fall through to clean local summary
  }

  return {
    surahNumber: safeSurah,
    shortText: `Surah ${meta.englishName} (${meta.translation}) is a ${meta.revelationType} chapter of ${meta.ayahCount} verses, revealed as chapter #${revOrder} in chronological order.`,
    paragraphs: [
      'Connect briefly to load the extended scholarly introduction and historical context for this Surah.',
    ],
    source: 'Nimat Offline Summary',
    revelationOrder: revOrder,
  };
}

export async function fetchAyahTafsir(verseKey: string, tafsirId = 169): Promise<string[]> {
  if (!VERSE_KEY_REGEX.test(verseKey)) {
    return ['Invalid verse reference.'];
  }

  const safeId = Number.isInteger(tafsirId) && tafsirId > 0 ? tafsirId : 169;
  const cacheKey = `${TAFSIR_CACHE_PREFIX}${safeId}_${verseKey}`;
  const cached = await getCachedItem<string[]>(cacheKey);
  if (cached && cached.length > 0) return cached;

  const [surahStr, ayahStr] = verseKey.split(':');
  const bundledAyah = BUNDLED_SURAHS[Number(surahStr)]?.find(
    (a) => a.numberInSurah === Number(ayahStr),
  );

  try {
    const res = await fetchWithTimeout(
      `https://api.quran.com/api/v4/tafsirs/${safeId}/by_ayah/${verseKey}`,
      8500,
    );
    if (res.ok) {
      const data = (await res.json()) as { tafsir?: { text?: string } };
      const paragraphs = parseHtmlToParagraphs(data.tafsir?.text ?? '');
      if (paragraphs.length > 0) {
        const bounded = paragraphs.slice(0, 16);
        await setCachedItem(cacheKey, bounded);
        return bounded;
      }
    }
  } catch {
    // Fallback below
  }

  if (bundledAyah?.tafsir) {
    return [bundledAyah.tafsir];
  }

  return [
    'This commentary is available when connected online. You can still write a reflection note or ask AI Scholar about this verse.',
  ];
}

export async function fetchFootnote(footnoteId: string): Promise<string> {
  if (!/^\d{1,10}$/.test(footnoteId)) return 'Footnote unavailable.';
  const cacheKey = `${FOOTNOTE_CACHE_PREFIX}${footnoteId}`;
  const cached = await getCachedItem<string>(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetchWithTimeout(
      `https://api.quran.com/api/v4/foot_notes/${footnoteId}`,
      7000,
    );
    if (res.ok) {
      const data = (await res.json()) as { foot_note?: { text?: string } };
      const clean = stripHtmlToPlainText(data.foot_note?.text ?? '');
      if (clean) {
        await setCachedItem(cacheKey, clean);
        return clean;
      }
    }
  } catch {
    // Fallback below
  }

  return 'Footnote details require a brief internet connection to load.';
}

export async function searchQuranVerses(
  query: string,
  signal?: AbortSignal,
): Promise<QuranSearchHit[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  const url = `https://api.quran.com/api/v4/search?q=${encodeURIComponent(trimmed)}&size=10&page=1&language=en`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];

  const json = (await res.json()) as {
    search?: {
      results?: Array<{
        verse_key: string;
        text?: string;
        translations?: Array<{ text?: string; name?: string }>;
      }>;
    };
  };

  const results = json.search?.results ?? [];
  return results
    .map((r) => {
      const [sStr, aStr] = (r.verse_key ?? '').split(':');
      const surahNumber = Number(sStr);
      const ayahNumber = Number(aStr);
      if (!Number.isInteger(surahNumber) || !Number.isInteger(ayahNumber)) return null;
      const surahMeta = SURAHS.find((s) => s.number === surahNumber);
      const firstTrans = r.translations?.[0];
      return {
        verseKey: r.verse_key,
        surahNumber,
        ayahNumber,
        surahName: surahMeta?.englishName ?? `Surah ${surahNumber}`,
        arabicText: r.text ?? '',
        highlightedHtml: firstTrans?.text ?? '',
        translationName: firstTrans?.name ?? 'Translation',
      };
    })
    .filter((x): x is QuranSearchHit => Boolean(x));
}

export async function getOfflineCachedSurahNumbers(): Promise<number[]> {
  const [v4Keys, v3Keys, v2Keys] = await Promise.all([
    listCachedKeys(SURAH_CACHE_PREFIX),
    listCachedKeys('surah_v3_'),
    listCachedKeys('surah_v2_'),
  ]);
  const fromV4 = v4Keys
    .map((k) => Number(k.replace(SURAH_CACHE_PREFIX, '').split('_')[0]))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114);
  const fromV3 = v3Keys
    .map((k) => Number(k.replace('surah_v3_', '').split('_')[0]))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114);
  const fromV2 = v2Keys
    .map((k) => Number(k.replace('surah_v2_', '')))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114);
  const bundledNums = Object.keys(BUNDLED_SURAHS).map(Number);
  return Array.from(new Set([...bundledNums, ...fromV4, ...fromV3, ...fromV2])).sort((a, b) => a - b);
}
