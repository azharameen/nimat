import { BUNDLED_HADITHS, HADITH_BOOKS } from '../data/hadithBooks';
import type { HadithItem } from '../types/app';
import { traceAsync } from './firebaseTelemetry';
import { fetchWithTimeout } from './http';
import { getCachedItem, setCachedItem } from './offlineCache';

export interface HadithSectionMeta {
  sectionNumber: number;
  title: string;
}

const CDN_BASE = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';

const DEFAULT_SECTIONS: Record<string, HadithSectionMeta[]> = {
  bukhari: [
    { sectionNumber: 1, title: 'Revelation' },
    { sectionNumber: 2, title: 'Belief (Iman)' },
    { sectionNumber: 3, title: 'Knowledge (Ilm)' },
    { sectionNumber: 4, title: 'Ablutions (Wudu)' },
    { sectionNumber: 8, title: 'Prayers (Salat)' },
    { sectionNumber: 24, title: 'Obligatory Charity (Zakat)' },
    { sectionNumber: 30, title: 'Fasting (Sawm)' },
    { sectionNumber: 66, title: 'Virtues of the Quran' },
    { sectionNumber: 78, title: 'Good Manners (Al-Adab)' },
    { sectionNumber: 80, title: 'Invocations (Dua)' },
    { sectionNumber: 81, title: 'Softening the Heart (Ar-Riqaq)' },
  ],
  muslim: [
    { sectionNumber: 1, title: 'The Book of Faith' },
    { sectionNumber: 2, title: 'The Book of Purification' },
    { sectionNumber: 4, title: 'The Book of Prayers' },
    { sectionNumber: 6, title: 'Travelers Prayer & Quran Virtues' },
    { sectionNumber: 12, title: 'The Book of Zakat' },
    { sectionNumber: 13, title: 'The Book of Fasting' },
    { sectionNumber: 45, title: 'Virtue, Enjoining Good & Manners' },
    { sectionNumber: 48, title: 'Remembrance, Supplication & Repentance' },
    { sectionNumber: 55, title: 'Zuhd & Softening of Hearts' },
  ],
  nasai: [
    { sectionNumber: 1, title: 'Book of Purification' },
    { sectionNumber: 5, title: 'Book of Salah' },
    { sectionNumber: 11, title: 'Commencement of the Prayer' },
    { sectionNumber: 22, title: 'Book of Fasting' },
    { sectionNumber: 23, title: 'Book of Zakat' },
    { sectionNumber: 47, title: 'Faith and its Signs' },
  ],
  abudawud: [
    { sectionNumber: 1, title: 'Purification (Kitab Al-Taharah)' },
    { sectionNumber: 2, title: 'Prayer (Kitab Al-Salat)' },
    { sectionNumber: 8, title: 'Detailed Injunctions about Witr & Quran' },
    { sectionNumber: 9, title: 'Zakat' },
    { sectionNumber: 14, title: 'Fasting' },
    { sectionNumber: 43, title: 'General Behavior (Kitab Al-Adab)' },
  ],
  tirmidhi: [
    { sectionNumber: 1, title: 'Book on Purification' },
    { sectionNumber: 2, title: 'Book on Salat' },
    { sectionNumber: 8, title: 'Book on Fasting' },
    { sectionNumber: 27, title: 'Righteousness & Maintaining Relations' },
    { sectionNumber: 45, title: 'Virtues of the Quran' },
    { sectionNumber: 48, title: 'Book on Supplication' },
  ],
  ibnmajah: [
    { sectionNumber: 1, title: 'The Book of the Sunnah' },
    { sectionNumber: 2, title: 'Purification and its Sunnah' },
    { sectionNumber: 5, title: 'Establishing the Prayer' },
    { sectionNumber: 7, title: 'Fasting' },
    { sectionNumber: 33, title: 'Etiquette (Al-Adab)' },
    { sectionNumber: 34, title: 'Supplication (Dua)' },
  ],
  malik: [
    { sectionNumber: 1, title: 'Times of Prayer' },
    { sectionNumber: 2, title: 'Purity' },
    { sectionNumber: 15, title: 'The Quran' },
    { sectionNumber: 18, title: 'Fasting' },
    { sectionNumber: 47, title: 'Good Character' },
  ],
  nawawi: [{ sectionNumber: 1, title: 'Complete Forty Hadith of Imam an-Nawawi' }],
  qudsi: [{ sectionNumber: 1, title: 'Complete Forty Hadith Qudsi' }],
  riyad: [{ sectionNumber: 1, title: 'Curated Authentic Anthology (Offline Ready)' }],
};

export function getBookSections(bookId: string): HadithSectionMeta[] {
  return DEFAULT_SECTIONS[bookId] ?? [{ sectionNumber: 1, title: 'Opening Chapter' }];
}

interface RawCdnHadith {
  hadithnumber?: number | string;
  arabicnumber?: number | string;
  text?: string;
  grades?: Array<{ name?: string; grade?: string }>;
}

interface RawCdnSectionResponse {
  metadata?: {
    name?: string;
    section?: Record<string, string>;
  };
  hadiths?: RawCdnHadith[];
}

export async function fetchHadithSection(
  bookId: string,
  sectionNumber: number,
): Promise<{ items: HadithItem[]; source: 'cdn' | 'cache' | 'bundled' }> {
  const book = HADITH_BOOKS.find((b) => b.id === bookId);
  if (!book) return { items: [], source: 'bundled' };

  if (bookId === 'riyad') {
    return { items: BUNDLED_HADITHS.riyad ?? [], source: 'bundled' };
  }

  if (!Number.isInteger(sectionNumber) || sectionNumber < 1 || sectionNumber > 200) {
    return { items: BUNDLED_HADITHS[bookId] ?? [], source: 'bundled' };
  }

  const cacheKey = `hadith_v1_${bookId}_s${sectionNumber}`;
  const cached = await getCachedItem<HadithItem[]>(cacheKey);
  if (cached && cached.length > 0) {
    return { items: cached, source: 'cache' };
  }

  try {
    const isSingleCollection = bookId === 'nawawi' || bookId === 'qudsi';
    const engUrl = isSingleCollection
      ? `${CDN_BASE}/${book.englishEdition}.min.json`
      : `${CDN_BASE}/${book.englishEdition}/sections/${sectionNumber}.min.json`;
    const araUrl = isSingleCollection
      ? `${CDN_BASE}/${book.arabicEdition}.min.json`
      : `${CDN_BASE}/${book.arabicEdition}/sections/${sectionNumber}.min.json`;

    const [engRes, araRes] = await traceAsync(
      'hadith_fetch_section',
      () =>
        Promise.all([
          fetchWithTimeout(engUrl, 8000),
          fetchWithTimeout(araUrl, 8000).catch(() => null),
        ]),
      { book: bookId },
    );

    if (engRes.ok) {
      const engData = (await engRes.json()) as RawCdnSectionResponse;
      const araData = araRes && araRes.ok ? ((await araRes.json()) as RawCdnSectionResponse) : null;

      const arabicByNum = new Map<string, string>();
      for (const h of araData?.hadiths ?? []) {
        const key = String(h.hadithnumber ?? '');
        if (key && h.text) arabicByNum.set(key, h.text.trim());
      }

      const sectionTitle =
        engData.metadata?.section?.[String(sectionNumber)] ||
        getBookSections(bookId).find((s) => s.sectionNumber === sectionNumber)?.title ||
        `Book ${sectionNumber}`;

      const items: HadithItem[] = (engData.hadiths ?? [])
        .filter((h) => h.text && h.text.trim().length > 12)
        .slice(0, 60)
        .map((h, idx) => {
          const numStr = String(h.hadithnumber ?? idx + 1);
          const gradeText =
            book.tier === 'Sahihayn'
              ? 'Sahih'
              : h.grades?.[0]?.grade || (bookId === 'malik' || bookId === 'nawawi' || bookId === 'qudsi' ? 'Authentic' : 'Graded');

          return {
            id: `${bookId}:${numStr}`,
            bookId,
            bookName: book.name,
            sectionNumber,
            sectionTitle,
            hadithNumber: numStr,
            arabic: arabicByNum.get(numStr) ?? '',
            english: (h.text ?? '').trim(),
            grade: gradeText,
          };
        });

      if (items.length > 0) {
        await setCachedItem(cacheKey, items);
        return { items, source: 'cdn' };
      }
    }
  } catch {
    // Fallback to bundled curated anthology
  }

  return {
    items: BUNDLED_HADITHS[bookId] ?? [],
    source: 'bundled',
  };
}
