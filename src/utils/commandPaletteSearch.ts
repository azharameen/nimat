import { HADITH_BOOKS } from '../data/hadithBooks';
import { CANONICAL_ISLAMIC_EVENTS, type IslamicEventItem } from '../data/islamicEvents';
import {
  ASMA_UL_HUSNA,
  DAILY_ADHKAR,
  DAILY_LEARNING_LESSONS,
  LIFE_GUIDANCE_TOPICS,
} from '../data/islamicKnowledge';
import { JUZ_METADATA, SURAHS } from '../data/surahs';
import { THEME_DEFINITIONS } from '../data/themes';
import { MASNOON_DUAS, STEP_BY_STEP_GUIDES } from '../data/worshipAndGuides';
import type { AppTab, QuranSearchHit, ThemeMode } from '../types/app';
import type {
  HubSubTab,
  LegacyLearnSection,
  LegacyWorshipSection,
  PendingWorshipTarget,
} from './navigationRoutes';
import { searchUnifiedLocalContent } from './unifiedSearchIndex';

export type PaletteResultGroup =
  | 'Direct Jump'
  | 'Quran Verses'
  | 'Quran'
  | 'Hadith'
  | 'Practice Guides'
  | 'Duas & Adhkar'
  | 'Calendar & Events'
  | 'Lessons & Topics'
  | '99 Names'
  | 'Quick Actions';

export type PaletteIconKind =
  | 'quran'
  | 'hadith'
  | 'names'
  | 'worship'
  | 'hifz'
  | 'scholar'
  | 'guide'
  | 'dua'
  | 'event'
  | 'theme'
  | 'settings'
  | 'shortcuts';

export type PaletteCommandTarget =
  | { kind: 'surah_ayah'; surahNumber: number; ayahNumber: number }
  | { kind: 'juz'; juzNumber: number }
  | { kind: 'page'; pageNumber: number }
  | { kind: 'hadith_book'; bookId: string }
  | { kind: 'tab'; tab: AppTab; pendingHubTab?: HubSubTab }
  | {
      kind: 'worship';
      legacySection: LegacyWorshipSection;
      pendingTarget?: PendingWorshipTarget;
    }
  | { kind: 'learn'; section: LegacyLearnSection; pendingGuideTarget?: string }
  | { kind: 'theme'; themeId: ThemeMode; label: string }
  | { kind: 'shortcuts' };

export interface PaletteResultItem {
  id: string;
  group: PaletteResultGroup;
  title: string;
  subtitle: string;
  highlightedHtml?: string;
  arabic?: string;
  icon: PaletteIconKind;
  target: PaletteCommandTarget;
}

export interface BuildPaletteParams {
  query: string;
  verseHits?: ReadonlyArray<QuranSearchHit>;
  hifzCount: number;
  completedJuzCount: number;
  locationName: string;
  currentTheme: ThemeMode;
  customIslamicEvents?: ReadonlyArray<IslamicEventItem>;
}

const DEFAULT_QUICK_SURAH_NUMBERS = [1, 2, 18, 36, 55, 67] as const;

export function isDirectJumpQuery(query: string): boolean {
  const trimmed = query.trim();
  return (
    /^\d{1,3}\s*[:.\-\s]\s*\d{1,3}$/.test(trimmed) ||
    /^(?:juz|page|p)\s+\d{1,3}$/i.test(trimmed)
  );
}

/**
 * Pure, zero-DOM command palette indexer & matcher supporting direct jumps
 * (`2:255`, `Juz 30`, `Page 604`), bundled offline scripture/knowledge collections,
 * live verse search hits, and navigation/theme commands.
 */
export function buildCommandPaletteResults(params: BuildPaletteParams): PaletteResultItem[] {
  const {
    query,
    verseHits = [],
    hifzCount,
    completedJuzCount,
    locationName,
    currentTheme,
    customIslamicEvents = [],
  } = params;

  const raw = query.trim();
  const q = raw.toLowerCase();
  const items: PaletteResultItem[] = [];

  // 1. Direct Surah:Ayah parser (e.g. "2:255", "18 10", "36:1")
  const refMatch = raw.match(/^(\d{1,3})\s*[:.\-\s]\s*(\d{1,3})$/);
  if (refMatch) {
    const sNum = Number(refMatch[1]);
    const aNum = Number(refMatch[2]);
    const surah = SURAHS.find((s) => s.number === sNum);
    if (surah && aNum >= 1 && aNum <= surah.ayahCount) {
      items.push({
        id: `jump-${sNum}-${aNum}`,
        group: 'Direct Jump',
        title: `Surah ${surah.englishName} · ${sNum}:${aNum}`,
        subtitle: `${surah.translation} — Jump directly to Ayah ${aNum} of ${surah.ayahCount}`,
        arabic: surah.arabicName,
        icon: 'quran',
        target: { kind: 'surah_ayah', surahNumber: sNum, ayahNumber: aNum },
      });
    }
  }

  // 1b. Direct Juz jump parser (e.g. "juz 30", "juz 1")
  const juzMatch = raw.match(/^juz\s*(\d{1,2})$/i);
  if (juzMatch) {
    const jNum = Number(juzMatch[1]);
    if (jNum >= 1 && jNum <= 30) {
      const meta = JUZ_METADATA[jNum - 1];
      items.push({
        id: `jump-juz-${jNum}`,
        group: 'Direct Jump',
        title: `Open Juz ${jNum} of 30`,
        subtitle: meta
          ? `Starts at ${meta.startRef} · Page ${meta.startPage}`
          : `Jump to Juz ${jNum}`,
        arabic: meta?.arabicName,
        icon: 'quran',
        target: { kind: 'juz', juzNumber: jNum },
      });
    }
  }

  // 1c. Direct Madani Mushaf Page jump parser (e.g. "page 604", "p 255")
  const pageMatch = raw.match(/^(?:page|p)\s*(\d{1,3})$/i);
  if (pageMatch) {
    const pNum = Number(pageMatch[1]);
    if (pNum >= 1 && pNum <= 604) {
      items.push({
        id: `jump-page-${pNum}`,
        group: 'Direct Jump',
        title: `Open Mushaf Page ${pNum}`,
        subtitle: 'Madani Mushaf page (1–604)',
        icon: 'quran',
        target: { kind: 'page', pageNumber: pNum },
      });
    }
  }

  // Default curated suggestions when query is empty
  if (!q) {
    for (const num of DEFAULT_QUICK_SURAH_NUMBERS) {
      const s = SURAHS.find((x) => x.number === num);
      if (!s) continue;
      items.push({
        id: `surah-${s.number}`,
        group: 'Quran',
        title: `${s.number}. ${s.englishName}`,
        subtitle: `${s.translation} · ${s.ayahCount} Ayat`,
        arabic: s.arabicName,
        icon: 'quran',
        target: { kind: 'surah_ayah', surahNumber: s.number, ayahNumber: 1 },
      });
    }

    items.push(
      {
        id: 'act-hijri-jumuah',
        group: 'Quick Actions',
        title: 'Hijri Calendar, Events & Jumu’ah',
        subtitle: '21 verified events, moon-sighting offset & Friday Sunnahs',
        icon: 'event',
        target: { kind: 'worship', legacySection: 'calendar' },
      },
      {
        id: 'act-qibla',
        group: 'Quick Actions',
        title: 'Open Qibla Compass',
        subtitle: 'Live bearing to the Sacred Kaaba',
        icon: 'worship',
        target: {
          kind: 'worship',
          legacySection: 'qibla',
          pendingTarget: { tab: 'prayer', prayerMode: 'qibla' },
        },
      },
      {
        id: 'act-tasbeeh',
        group: 'Quick Actions',
        title: 'Duas, Adhkar, Tasbeeh & 99 Names',
        subtitle: '42 Masnoon Duas, Daily Adhkar, Dhikr counter & 99 Names',
        icon: 'dua',
        target: {
          kind: 'worship',
          legacySection: 'tasbeeh',
          pendingTarget: { tab: 'dhikr', dhikrMode: 'tasbeeh' },
        },
      },
      {
        id: 'act-fasting',
        group: 'Quick Actions',
        title: 'Fasting, Qada & Zakat',
        subtitle: 'Sunnah fasts, forbidden-day warnings, Nisab & charity vault',
        icon: 'worship',
        target: {
          kind: 'worship',
          legacySection: 'fasting',
          pendingTarget: { tab: 'fasting_zakat', fastingZakatMode: 'fasting' },
        },
      },
      {
        id: 'act-zakat',
        group: 'Quick Actions',
        title: 'Offline Zakat Calculator (Local Only)',
        subtitle: '2.5% Gold/Silver Nisab calculator & private charity vault',
        icon: 'worship',
        target: {
          kind: 'worship',
          legacySection: 'zakat',
          pendingTarget: { tab: 'fasting_zakat', fastingZakatMode: 'zakat' },
        },
      },
      {
        id: 'act-hub-overview',
        group: 'Quick Actions',
        title: 'Hub Overview',
        subtitle: 'Study, Practice, Library & Alerts in one place',
        icon: 'hifz',
        target: { kind: 'tab', tab: 'hub', pendingHubTab: 'overview' },
      },
      {
        id: 'act-guides',
        group: 'Quick Actions',
        title: 'Hub · Study · Practice & Fiqh Guides (9)',
        subtitle: 'Wudu, Ghusl, Salah, Janazah (M/F/Child), Fasting & Umrah',
        icon: 'guide',
        target: { kind: 'learn', section: 'guides' },
      },
      {
        id: 'act-hub-stats',
        group: 'Quick Actions',
        title: 'Hub · Library · Goals, Saved & Stats',
        subtitle: 'Bookmarks, Khatam 30-Juz tracker & 30d insights',
        icon: 'hifz',
        target: { kind: 'tab', tab: 'hub', pendingHubTab: 'stats' },
      },
      {
        id: 'act-hub-reminders',
        group: 'Quick Actions',
        title: 'Hub · Alerts · Reminders & Notifications',
        subtitle: 'Prayer alerts, Hifz reminder, Sunnah fasts, Jumu’ah & Adhkar',
        icon: 'event',
        target: { kind: 'tab', tab: 'hub', pendingHubTab: 'reminders' },
      },
      {
        id: 'act-hifz',
        group: 'Quick Actions',
        title: 'Hub · Practice · Hifz Studio (Q+H)',
        subtitle: `${hifzCount} cards · SM-2 deck, 30-Juz Map & Verse Quiz`,
        icon: 'hifz',
        target: { kind: 'tab', tab: 'hifz' },
      },
      {
        id: 'act-scholar',
        group: 'Quick Actions',
        title: 'Ask AI Scholar (Islamic Q&A)',
        subtitle: 'Source-cited Quran, Hadith & Tafsir chat inside main workspace',
        icon: 'scholar',
        target: { kind: 'tab', tab: 'scholar' },
      },
      {
        id: 'act-settings',
        group: 'Quick Actions',
        title: 'Account & Settings',
        subtitle: 'Cloud sync, reading themes, eye comfort, alerts & plans',
        icon: 'settings',
        target: { kind: 'tab', tab: 'settings' },
      },
      {
        id: 'act-shortcuts',
        group: 'Quick Actions',
        title: 'View Keyboard Shortcuts',
        subtitle: 'Single-key navigation & reading controls (?)',
        icon: 'shortcuts',
        target: { kind: 'shortcuts' },
      },
    );

    for (const def of THEME_DEFINITIONS) {
      if (def.id === currentTheme) continue;
      items.push({
        id: `theme-${def.id}`,
        group: 'Quick Actions',
        title: `Switch to ${def.commandTitle}`,
        subtitle: def.commandDescription,
        icon: 'theme',
        target: { kind: 'theme', themeId: def.id, label: def.label },
      });
    }

    return items;
  }

  // 2. Search Surahs (up to 6)
  const matchedSurahs = SURAHS.filter(
    (s) =>
      s.englishName.toLowerCase().includes(q) ||
      s.translation.toLowerCase().includes(q) ||
      s.arabicName.includes(raw) ||
      String(s.number) === q,
  ).slice(0, 6);

  for (const s of matchedSurahs) {
    items.push({
      id: `surah-${s.number}`,
      group: 'Quran',
      title: `${s.number}. ${s.englishName}`,
      subtitle: `${s.translation} · ${s.revelationType} · ${s.ayahCount} Ayat`,
      arabic: s.arabicName,
      icon: 'quran',
      target: { kind: 'surah_ayah', surahNumber: s.number, ayahNumber: 1 },
    });
  }

  // 2b. Full-Text Quran Verses (live API matches across all 6,236 verses)
  for (const hit of verseHits.slice(0, 6)) {
    items.push({
      id: `verse-hit-${hit.verseKey}`,
      group: 'Quran Verses',
      title: `${hit.surahName} · ${hit.verseKey}`,
      subtitle: hit.translationName,
      highlightedHtml: hit.highlightedHtml,
      arabic: hit.arabicText.slice(0, 38),
      icon: 'quran',
      target: {
        kind: 'surah_ayah',
        surahNumber: hit.surahNumber,
        ayahNumber: hit.ayahNumber,
      },
    });
  }

  // 3. Search Hadith Collections (up to 4)
  const matchedHadith = HADITH_BOOKS.filter(
    (b) =>
      b.name.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.arabicName.includes(raw) ||
      b.tier.toLowerCase().includes(q),
  ).slice(0, 4);

  for (const b of matchedHadith) {
    items.push({
      id: `hadith-${b.id}`,
      group: 'Hadith',
      title: b.name,
      subtitle: `${b.author} · ${b.tier}`,
      arabic: b.arabicName,
      icon: 'hadith',
      target: { kind: 'hadith_book', bookId: b.id },
    });
  }

  // 4. Search 99 Names of Allah (up to 5)
  const matchedNames = ASMA_UL_HUSNA.filter(
    (n) =>
      n.transliteration.toLowerCase().includes(q) ||
      n.meaning.toLowerCase().includes(q) ||
      n.arabic.includes(raw) ||
      String(n.number) === q,
  ).slice(0, 5);

  for (const n of matchedNames) {
    items.push({
      id: `asma-${n.number}`,
      group: '99 Names',
      title: `${n.number}. ${n.transliteration} — ${n.meaning}`,
      subtitle: n.reference,
      arabic: n.arabic,
      icon: 'names',
      target: {
        kind: 'worship',
        legacySection: 'tasbeeh',
        pendingTarget: { tab: 'dhikr', dhikrMode: 'names', query: n.transliteration },
      },
    });
  }

  // 4b. Unified Offline Content Search (Guides, Duas, Adhkar, Events, Topics, Lessons)
  const allEvents = [...CANONICAL_ISLAMIC_EVENTS, ...customIslamicEvents];
  const localHits = searchUnifiedLocalContent(
    raw,
    {
      guides: STEP_BY_STEP_GUIDES,
      duas: MASNOON_DUAS,
      adhkar: DAILY_ADHKAR,
      topics: LIFE_GUIDANCE_TOPICS,
      lessons: DAILY_LEARNING_LESSONS,
      events: allEvents,
    },
    4,
  );

  for (const hit of localHits) {
    if (hit.kind === 'guide') {
      items.push({
        id: hit.id,
        group: 'Practice Guides',
        title: hit.title,
        subtitle: hit.subtitle,
        arabic: hit.arabic,
        icon: 'guide',
        target: { kind: 'learn', section: 'guides', pendingGuideTarget: hit.targetId },
      });
    } else if (hit.kind === 'dua') {
      items.push({
        id: hit.id,
        group: 'Duas & Adhkar',
        title: hit.title,
        subtitle: hit.subtitle,
        arabic: hit.arabic,
        icon: 'dua',
        target: {
          kind: 'worship',
          legacySection: 'tasbeeh',
          pendingTarget: { tab: 'dhikr', dhikrMode: 'duas', query: hit.searchQuery },
        },
      });
    } else if (hit.kind === 'adhkar') {
      items.push({
        id: hit.id,
        group: 'Duas & Adhkar',
        title: hit.title,
        subtitle: hit.subtitle,
        arabic: hit.arabic,
        icon: 'dua',
        target: {
          kind: 'worship',
          legacySection: 'tasbeeh',
          pendingTarget: { tab: 'dhikr', dhikrMode: 'adhkar' },
        },
      });
    } else if (hit.kind === 'event') {
      items.push({
        id: hit.id,
        group: 'Calendar & Events',
        title: hit.title,
        subtitle: hit.subtitle,
        arabic: hit.arabic,
        icon: 'event',
        target: { kind: 'worship', legacySection: 'calendar' },
      });
    } else if (hit.kind === 'topic') {
      items.push({
        id: hit.id,
        group: 'Lessons & Topics',
        title: hit.title,
        subtitle: hit.subtitle,
        arabic: hit.arabic,
        icon: 'guide',
        target: { kind: 'learn', section: 'topics' },
      });
    } else {
      items.push({
        id: hit.id,
        group: 'Lessons & Topics',
        title: hit.title,
        subtitle: hit.subtitle,
        arabic: hit.arabic,
        icon: 'guide',
        target: { kind: 'learn', section: 'lessons' },
      });
    }
  }

  // 5. Searchable Quick Actions & Themes
  const searchableActions: Array<{ keywords: string; item: PaletteResultItem }> = [
    {
      keywords: 'qibla compass kaaba direction mecca makkah',
      item: {
        id: 'act-qibla',
        group: 'Quick Actions',
        title: 'Open Qibla Compass',
        subtitle: 'Live compass & bearing to the Sacred Kaaba',
        icon: 'worship',
        target: {
          kind: 'worship',
          legacySection: 'qibla',
          pendingTarget: { tab: 'prayer', prayerMode: 'qibla' },
        },
      },
    },
    {
      keywords:
        'tasbeeh dhikr adhkar dua masnoon rabbana supplication morning evening travel 99 names asma',
      item: {
        id: 'act-tasbeeh',
        group: 'Quick Actions',
        title: 'Duas, Adhkar, Tasbeeh & 99 Names',
        subtitle: 'Tactile dhikr counter, 42 Masnoon Duas & 99 Names mastery',
        icon: 'dua',
        target: {
          kind: 'worship',
          legacySection: 'tasbeeh',
          pendingTarget: { tab: 'dhikr', dhikrMode: 'tasbeeh' },
        },
      },
    },
    {
      keywords: 'prayer salah fajr dhuhr asr maghrib isha timetable hijri calendar jumuah friday',
      item: {
        id: 'act-prayer',
        group: 'Quick Actions',
        title: 'Prayer Times & Salah Check-In',
        subtitle: `${locationName} timetable, Asr madhhab & Qibla`,
        icon: 'worship',
        target: {
          kind: 'worship',
          legacySection: 'prayer',
          pendingTarget: { tab: 'prayer', prayerMode: 'times' },
        },
      },
    },
    {
      keywords: 'calendar hijri events shuhada sahaba seerah jumuah checklist eid',
      item: {
        id: 'act-calendar',
        group: 'Quick Actions',
        title: 'Hijri Calendar, Events & Jumu’ah',
        subtitle: '21 verified events, scholarly notes & custom tasks',
        icon: 'event',
        target: { kind: 'worship', legacySection: 'calendar' },
      },
    },
    {
      keywords: 'fasting fast ramadan monday thursday white days qada missed prayer forbidden',
      item: {
        id: 'act-fasting',
        group: 'Quick Actions',
        title: 'Fasting & Qada Ledger',
        subtitle: 'Log Sunnah/Ramadan fasts, forbidden-day warnings & Qada',
        icon: 'worship',
        target: {
          kind: 'worship',
          legacySection: 'fasting',
          pendingTarget: { tab: 'fasting_zakat', fastingZakatMode: 'fasting' },
        },
      },
    },
    {
      keywords: 'zakat nisab gold silver charity sadaqah calculator wealth offline',
      item: {
        id: 'act-zakat',
        group: 'Quick Actions',
        title: 'Offline Zakat Calculator (Local Only)',
        subtitle: '2.5% Nisab calculation & private charity ledger on this device',
        icon: 'worship',
        target: {
          kind: 'worship',
          legacySection: 'zakat',
          pendingTarget: { tab: 'fasting_zakat', fastingZakatMode: 'zakat' },
        },
      },
    },
    {
      keywords:
        'wudu ghusl tayammum janazah kafan salah guide prayer steps umrah tawaf sai ihram hanafi study hub',
      item: {
        id: 'act-guides',
        group: 'Quick Actions',
        title: 'Hub · Study · Practice & Fiqh Guides (9)',
        subtitle: 'Wudu, Ghusl, Salah, Janazah (M/F/Child), Fasting & Umrah',
        icon: 'guide',
        target: { kind: 'learn', section: 'guides' },
      },
    },
    {
      keywords: 'insights weekly monthly stats ibadah streak consistency analytics library hub',
      item: {
        id: 'act-insights',
        group: 'Quick Actions',
        title: 'Hub · Library · Ibadah Stats & Insights',
        subtitle: 'Salah completion, fasting count, Dhikr & Hifz retention',
        icon: 'hifz',
        target: { kind: 'tab', tab: 'hub', pendingHubTab: 'stats' },
      },
    },
    {
      keywords: 'saved bookmarks folders reflection notes library hub',
      item: {
        id: 'act-saved',
        group: 'Quick Actions',
        title: 'Hub · Library · Saved Bookmarks & Notes',
        subtitle: 'Organize Quran/Hadith folders & reflection notes',
        icon: 'quran',
        target: { kind: 'tab', tab: 'hub', pendingHubTab: 'saved' },
      },
    },
    {
      keywords: 'reminders notifications push alerts sunnah fasts jumuah adhkar hub',
      item: {
        id: 'act-reminders',
        group: 'Quick Actions',
        title: 'Hub · Alerts · Unified Reminders',
        subtitle: 'Prayer lead time, Hifz, White Days, Jumu’ah & Adhkar',
        icon: 'event',
        target: { kind: 'tab', tab: 'hub', pendingHubTab: 'reminders' },
      },
    },
    {
      keywords: 'devices sync watch wear tv pair masjid household linked',
      item: {
        id: 'act-devices',
        group: 'Quick Actions',
        title: 'Hub · Linked Devices & TV Pairing',
        subtitle: 'Manage cloud devices, Watch sync & standalone TV displays',
        icon: 'worship',
        target: { kind: 'tab', tab: 'hub', pendingHubTab: 'devices' },
      },
    },
    {
      keywords: 'hub overview study practice library alerts tools',
      item: {
        id: 'act-hub-overview',
        group: 'Quick Actions',
        title: 'Hub Overview',
        subtitle: 'Study, Practice, Library & Alerts in one place',
        icon: 'hifz',
        target: { kind: 'tab', tab: 'hub', pendingHubTab: 'overview' },
      },
    },
    {
      keywords: 'ayat kursi 2:255 throne verse shield',
      item: {
        id: 'quick-kursi',
        group: 'Quick Actions',
        title: 'Ayat al-Kursi (2:255)',
        subtitle: 'Jump straight to the Verse of the Throne',
        icon: 'quran',
        target: { kind: 'surah_ayah', surahNumber: 2, ayahNumber: 255 },
      },
    },
    {
      keywords: 'hifz memorize memorization review flashcard sm2 juz heatmap verse quiz hadith practice hub',
      item: {
        id: 'act-hifz',
        group: 'Quick Actions',
        title: 'Hub · Practice · Hifz Studio (Q+H)',
        subtitle: `${hifzCount} cards · SM-2 deck, 30-Juz Map & Verse Quiz`,
        icon: 'hifz',
        target: { kind: 'tab', tab: 'hifz' },
      },
    },
    {
      keywords: 'khatam juz tracker planner goal completion library hub',
      item: {
        id: 'act-khatam',
        group: 'Quick Actions',
        title: 'Hub · Library · Khatam Planner (30 Juz)',
        subtitle: `${completedJuzCount}/30 Juz completed`,
        icon: 'quran',
        target: { kind: 'tab', tab: 'hub', pendingHubTab: 'goals' },
      },
    },
    {
      keywords: 'scholar ai ask question tafsir research study chat q&a',
      item: {
        id: 'act-scholar',
        group: 'Quick Actions',
        title: 'AI Scholar (Islamic Q&A)',
        subtitle: 'Open chat with source citations',
        icon: 'scholar',
        target: { kind: 'tab', tab: 'scholar' },
      },
    },
    {
      keywords: 'account settings profile sync theme elder night diagnostics plans google sign in',
      item: {
        id: 'act-settings',
        group: 'Quick Actions',
        title: 'Account & Settings',
        subtitle: 'Manage cloud sync, reading themes, eye comfort & plans',
        icon: 'settings',
        target: { kind: 'tab', tab: 'settings' },
      },
    },
    {
      keywords: 'keyboard shortcuts hotkeys keys help ?',
      item: {
        id: 'act-shortcuts',
        group: 'Quick Actions',
        title: 'View Keyboard Shortcuts (?)',
        subtitle: 'Quick reference for navigation, search & reading keys',
        icon: 'shortcuts',
        target: { kind: 'shortcuts' },
      },
    },
    ...THEME_DEFINITIONS.map((def) => ({
      keywords: `theme mode atmosphere ${def.id} ${def.keywords}`,
      item: {
        id: `theme-${def.id}`,
        group: 'Quick Actions' as const,
        title: def.commandTitle,
        subtitle: def.commandDescription,
        icon: 'theme' as const,
        target: { kind: 'theme' as const, themeId: def.id, label: def.label },
      },
    })),
  ];

  for (const a of searchableActions) {
    if (a.keywords.includes(q) || a.item.title.toLowerCase().includes(q)) {
      items.push(a.item);
    }
  }

  return items;
}
