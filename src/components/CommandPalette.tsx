import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Books,
  Brain,
  CalendarBlank,
  Compass,
  GraduationCap,
  Heart,
  KeyReturn,
  Keyboard,
  MagnifyingGlass,
  Palette,
  Sparkle,
  Sun,
  X,
} from '@phosphor-icons/react';
import { useApp } from '../context/AppContext';
import { HADITH_BOOKS } from '../data/hadithBooks';
import { CANONICAL_ISLAMIC_EVENTS } from '../data/islamicEvents';
import {
  ASMA_UL_HUSNA,
  DAILY_ADHKAR,
  DAILY_LEARNING_LESSONS,
  LIFE_GUIDANCE_TOPICS,
} from '../data/islamicKnowledge';
import { MASNOON_DUAS, STEP_BY_STEP_GUIDES } from '../data/worshipAndGuides';
import { JUZ_METADATA, SURAHS } from '../data/surahs';
import { searchQuranVerses } from '../services/quranApi';
import { parseSearchHighlights } from '../services/quranTextParser';
import { THEME_DEFINITIONS } from '../data/themes';
import { setPendingGuideTarget } from '../utils/islamicContentHelpers';
import { setPendingHubTab, setPendingWorshipTarget } from '../utils/navigationRoutes';
import { searchUnifiedLocalContent } from '../utils/unifiedSearchIndex';
import type { QuranSearchHit } from '../types/app';
import { BottomSheet } from './ui';

interface PaletteResult {
  id: string;
  group:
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
  title: string;
  subtitle: string;
  highlightedHtml?: string;
  arabic?: string;
  icon:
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
    | 'shortcuts';
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setShortcutsModalOpen,
    openSurahAtAyah,
    openQuranJuz,
    openQuranPage,
    openHadithBook,
    openWorshipSection,
    openLearnSection,
    setActiveTab,
    setTheme,
    state,
    showToast,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [verseHits, setVerseHits] = useState<QuranSearchHit[]>([]);
  const [searchingVerses, setSearchingVerses] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsModalOpen(false);
        setCommandPaletteOpen(!commandPaletteOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen, setShortcutsModalOpen]);

  // Focus input & reset transient state when toggled
  useEffect(() => {
    if (!commandPaletteOpen) {
      setQuery('');
      setSelectedIndex(0);
      setVerseHits([]);
      setSearchingVerses(false);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      window.clearTimeout(timer);
    };
  }, [commandPaletteOpen]);

  // Debounced, abortable full-text search across all 6,236 Quran verses
  useEffect(() => {
    if (!commandPaletteOpen) return;
    const trimmed = query.trim();
    if (
      trimmed.length < 3 ||
      /^\d{1,3}\s*[:.\-\s]\s*\d{1,3}$/.test(trimmed) ||
      /^(juz|page|p)\s+\d{1,3}$/i.test(trimmed)
    ) {
      setVerseHits([]);
      setSearchingVerses(false);
      return;
    }

    const controller = new AbortController();
    setSearchingVerses(true);
    const timer = window.setTimeout(() => {
      searchQuranVerses(trimmed, controller.signal)
        .then((hits) => {
          if (controller.signal.aborted) return;
          setVerseHits(hits);
          setSearchingVerses(false);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setVerseHits([]);
          setSearchingVerses(false);
        });
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [commandPaletteOpen, query]);

  const closeAnd = (fn: () => void) => {
    setCommandPaletteOpen(false);
    fn();
  };

  const results = useMemo<PaletteResult[]>(() => {
    const raw = query.trim();
    const q = raw.toLowerCase();
    const items: PaletteResult[] = [];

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
          run: () => closeAnd(() => openSurahAtAyah(sNum, aNum)),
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
          subtitle: meta ? `Starts at ${meta.startRef} · Page ${meta.startPage}` : `Jump to Juz ${jNum}`,
          arabic: meta?.arabicName,
          icon: 'quran',
          run: () => closeAnd(() => openQuranJuz(jNum)),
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
          run: () => closeAnd(() => openQuranPage(pNum)),
        });
      }
    }

    // Default curated suggestions when query is empty
    if (!q) {
      const quickSurahs = [1, 2, 18, 36, 55, 67];
      for (const num of quickSurahs) {
        const s = SURAHS.find((x) => x.number === num);
        if (!s) continue;
        items.push({
          id: `surah-${s.number}`,
          group: 'Quran',
          title: `${s.number}. ${s.englishName}`,
          subtitle: `${s.translation} · ${s.ayahCount} Ayat`,
          arabic: s.arabicName,
          icon: 'quran',
          run: () => closeAnd(() => openSurahAtAyah(s.number, 1)),
        });
      }

      items.push(
        {
          id: 'act-hijri-jumuah',
          group: 'Quick Actions',
          title: 'Hijri Calendar, Events & Jumu’ah',
          subtitle: '21 verified events, moon-sighting offset & Friday Sunnahs',
          icon: 'event',
          run: () => closeAnd(() => openWorshipSection('calendar')),
        },
        {
          id: 'act-qibla',
          group: 'Quick Actions',
          title: 'Open Qibla Compass',
          subtitle: 'Live bearing to the Sacred Kaaba',
          icon: 'worship',
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({ tab: 'prayer', prayerMode: 'qibla' });
              openWorshipSection('qibla');
            }),
        },
        {
          id: 'act-tasbeeh',
          group: 'Quick Actions',
          title: 'Duas, Adhkar, Tasbeeh & 99 Names',
          subtitle: '42 Masnoon Duas, Daily Adhkar, Dhikr counter & 99 Names',
          icon: 'dua',
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({ tab: 'dhikr', dhikrMode: 'tasbeeh' });
              openWorshipSection('tasbeeh');
            }),
        },
        {
          id: 'act-fasting',
          group: 'Quick Actions',
          title: 'Fasting, Qada & Zakat',
          subtitle: 'Sunnah fasts, forbidden-day warnings, Nisab & charity vault',
          icon: 'worship',
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({ tab: 'fasting_zakat', fastingZakatMode: 'fasting' });
              openWorshipSection('fasting');
            }),
        },
        {
          id: 'act-zakat',
          group: 'Quick Actions',
          title: 'Offline Zakat Calculator (Local Only)',
          subtitle: '2.5% Gold/Silver Nisab calculator & private charity vault',
          icon: 'worship',
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({ tab: 'fasting_zakat', fastingZakatMode: 'zakat' });
              openWorshipSection('zakat');
            }),
        },
        {
          id: 'act-hub-overview',
          group: 'Quick Actions',
          title: 'Hub Overview',
          subtitle: 'Study, Practice, Library & Alerts in one place',
          icon: 'hifz',
          run: () =>
            closeAnd(() => {
              setPendingHubTab('overview');
              setActiveTab('hub');
            }),
        },
        {
          id: 'act-guides',
          group: 'Quick Actions',
          title: 'Hub · Study · Practice & Fiqh Guides (9)',
          subtitle: 'Wudu, Ghusl, Salah, Janazah (M/F/Child), Fasting & Umrah',
          icon: 'guide',
          run: () => closeAnd(() => openLearnSection('guides')),
        },
        {
          id: 'act-hub-stats',
          group: 'Quick Actions',
          title: 'Hub · Library · Goals, Saved & Stats',
          subtitle: 'Bookmarks, Khatam 30-Juz tracker & 30d insights',
          icon: 'hifz',
          run: () =>
            closeAnd(() => {
              setPendingHubTab('stats');
              setActiveTab('hub');
            }),
        },
        {
          id: 'act-hub-reminders',
          group: 'Quick Actions',
          title: 'Hub · Alerts · Reminders & Notifications',
          subtitle: 'Prayer alerts, Hifz reminder, Sunnah fasts, Jumu’ah & Adhkar',
          icon: 'event',
          run: () =>
            closeAnd(() => {
              setPendingHubTab('reminders');
              setActiveTab('hub');
            }),
        },
        {
          id: 'act-hifz',
          group: 'Quick Actions',
          title: 'Hub · Practice · Hifz Studio (Q+H)',
          subtitle: `${state.hifzCards.length} cards · SM-2 deck, 30-Juz Map & Verse Quiz`,
          icon: 'hifz',
          run: () => closeAnd(() => setActiveTab('hifz')),
        },
        {
          id: 'act-scholar',
          group: 'Quick Actions',
          title: 'Ask AI Scholar (Islamic Q&A)',
          subtitle: 'Full-screen source-cited Quran, Hadith & Tafsir chat',
          icon: 'scholar',
          run: () => closeAnd(() => setActiveTab('scholar')),
        },
        {
          id: 'act-shortcuts',
          group: 'Quick Actions',
          title: 'View Keyboard Shortcuts',
          subtitle: 'Single-key navigation & reading controls (?)',
          icon: 'shortcuts',
          run: () => closeAnd(() => setShortcutsModalOpen(true)),
        },
      );

      for (const def of THEME_DEFINITIONS) {
        if (def.id === state.preferences.theme) continue;
        items.push({
          id: `theme-${def.id}`,
          group: 'Quick Actions',
          title: `Switch to ${def.commandTitle}`,
          subtitle: def.commandDescription,
          icon: 'theme',
          run: () =>
            closeAnd(() => {
              setTheme(def.id);
              showToast(`Theme: ${def.label}`);
            }),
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
        run: () => closeAnd(() => openSurahAtAyah(s.number, 1)),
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
        run: () => closeAnd(() => openSurahAtAyah(hit.surahNumber, hit.ayahNumber)),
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
        run: () => closeAnd(() => openHadithBook(b.id)),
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
        run: () =>
          closeAnd(() => {
            setPendingWorshipTarget({ tab: 'dhikr', dhikrMode: 'names', query: n.transliteration });
            openWorshipSection('tasbeeh');
          }),
      });
    }

    // 4b. Unified Offline Content Search (Guides, Duas, Adhkar, Events, Topics, Lessons)
    const allEvents = [
      ...CANONICAL_ISLAMIC_EVENTS,
      ...(state.preferences.customIslamicEvents ?? []),
    ];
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
          run: () =>
            closeAnd(() => {
              setPendingGuideTarget(hit.targetId);
              openLearnSection('guides');
            }),
        });
      } else if (hit.kind === 'dua') {
        items.push({
          id: hit.id,
          group: 'Duas & Adhkar',
          title: hit.title,
          subtitle: hit.subtitle,
          arabic: hit.arabic,
          icon: 'dua',
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({
                tab: 'dhikr',
                dhikrMode: 'duas',
                query: hit.searchQuery,
              });
              openWorshipSection('tasbeeh');
            }),
        });
      } else if (hit.kind === 'adhkar') {
        items.push({
          id: hit.id,
          group: 'Duas & Adhkar',
          title: hit.title,
          subtitle: hit.subtitle,
          arabic: hit.arabic,
          icon: 'dua',
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({ tab: 'dhikr', dhikrMode: 'adhkar' });
              openWorshipSection('tasbeeh');
            }),
        });
      } else if (hit.kind === 'event') {
        items.push({
          id: hit.id,
          group: 'Calendar & Events',
          title: hit.title,
          subtitle: hit.subtitle,
          arabic: hit.arabic,
          icon: 'event',
          run: () => closeAnd(() => openWorshipSection('calendar')),
        });
      } else if (hit.kind === 'topic') {
        items.push({
          id: hit.id,
          group: 'Lessons & Topics',
          title: hit.title,
          subtitle: hit.subtitle,
          arabic: hit.arabic,
          icon: 'guide',
          run: () => closeAnd(() => openLearnSection('topics')),
        });
      } else {
        items.push({
          id: hit.id,
          group: 'Lessons & Topics',
          title: hit.title,
          subtitle: hit.subtitle,
          arabic: hit.arabic,
          icon: 'guide',
          run: () => closeAnd(() => openLearnSection('lessons')),
        });
      }
    }

    // 5. Quick Actions & Themes
    const actions: Array<{ keywords: string; item: PaletteResult }> = [
      {
        keywords: 'qibla compass kaaba direction mecca makkah',
        item: {
          id: 'act-qibla',
          group: 'Quick Actions',
          title: 'Open Qibla Compass',
          subtitle: 'Live compass & bearing to the Sacred Kaaba',
          icon: 'worship',
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({ tab: 'prayer', prayerMode: 'qibla' });
              openWorshipSection('qibla');
            }),
        },
      },
      {
        keywords: 'tasbeeh dhikr adhkar dua masnoon rabbana supplication morning evening travel 99 names asma',
        item: {
          id: 'act-tasbeeh',
          group: 'Quick Actions',
          title: 'Duas, Adhkar, Tasbeeh & 99 Names',
          subtitle: 'Tactile dhikr counter, 42 Masnoon Duas & 99 Names mastery',
          icon: 'dua',
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({ tab: 'dhikr', dhikrMode: 'tasbeeh' });
              openWorshipSection('tasbeeh');
            }),
        },
      },
      {
        keywords: 'prayer salah fajr dhuhr asr maghrib isha timetable hijri calendar jumuah friday',
        item: {
          id: 'act-prayer',
          group: 'Quick Actions',
          title: 'Prayer Times & Salah Check-In',
          subtitle: `${state.preferences.location.name} timetable, Asr madhhab & Qibla`,
          icon: 'worship',
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({ tab: 'prayer', prayerMode: 'times' });
              openWorshipSection('prayer');
            }),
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
          run: () => closeAnd(() => openWorshipSection('calendar')),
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
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({ tab: 'fasting_zakat', fastingZakatMode: 'fasting' });
              openWorshipSection('fasting');
            }),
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
          run: () =>
            closeAnd(() => {
              setPendingWorshipTarget({ tab: 'fasting_zakat', fastingZakatMode: 'zakat' });
              openWorshipSection('zakat');
            }),
        },
      },
      {
        keywords: 'wudu ghusl tayammum janazah kafan salah guide prayer steps umrah tawaf sai ihram hanafi study hub',
        item: {
          id: 'act-guides',
          group: 'Quick Actions',
          title: 'Hub · Study · Practice & Fiqh Guides (9)',
          subtitle: 'Wudu, Ghusl, Salah, Janazah (M/F/Child), Fasting & Umrah',
          icon: 'guide',
          run: () => closeAnd(() => openLearnSection('guides')),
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
          run: () =>
            closeAnd(() => {
              setPendingHubTab('stats');
              setActiveTab('hub');
            }),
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
          run: () =>
            closeAnd(() => {
              setPendingHubTab('saved');
              setActiveTab('hub');
            }),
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
          run: () =>
            closeAnd(() => {
              setPendingHubTab('reminders');
              setActiveTab('hub');
            }),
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
          run: () =>
            closeAnd(() => {
              setPendingHubTab('devices');
              setActiveTab('hub');
            }),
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
          run: () =>
            closeAnd(() => {
              setPendingHubTab('overview');
              setActiveTab('hub');
            }),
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
          run: () => closeAnd(() => openSurahAtAyah(2, 255)),
        },
      },
      {
        keywords: 'hifz memorize memorization review flashcard sm2 juz heatmap verse quiz hadith practice hub',
        item: {
          id: 'act-hifz',
          group: 'Quick Actions',
          title: 'Hub · Practice · Hifz Studio (Q+H)',
          subtitle: `${state.hifzCards.length} cards · SM-2 deck, 30-Juz Map & Verse Quiz`,
          icon: 'hifz',
          run: () => closeAnd(() => setActiveTab('hifz')),
        },
      },
      {
        keywords: 'khatam juz tracker planner goal completion library hub',
        item: {
          id: 'act-khatam',
          group: 'Quick Actions',
          title: 'Hub · Library · Khatam Planner (30 Juz)',
          subtitle: `${state.progress.completedJuz.length}/30 Juz completed`,
          icon: 'quran',
          run: () =>
            closeAnd(() => {
              setPendingHubTab('goals');
              setActiveTab('hub');
            }),
        },
      },
      {
        keywords: 'scholar ai ask question tafsir research study chat q&a',
        item: {
          id: 'act-scholar',
          group: 'Quick Actions',
          title: 'AI Scholar (Islamic Q&A)',
          subtitle: 'Open full-screen chat with source citations',
          icon: 'scholar',
          run: () => closeAnd(() => setActiveTab('scholar')),
        },
      },
      {
        keywords: 'keyboard shortcuts hotkeys keys help ?',
        item: {
          id: 'act-shortcuts',
          group: 'Quick Actions' as const,
          title: 'View Keyboard Shortcuts (?)',
          subtitle: 'Quick reference for navigation, search & reading keys',
          icon: 'shortcuts' as const,
          run: () => closeAnd(() => setShortcutsModalOpen(true)),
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
          run: () =>
            closeAnd(() => {
              setTheme(def.id);
              showToast(`Theme: ${def.label}`);
            }),
        },
      })),
    ];

    for (const a of actions) {
      if (a.keywords.includes(q) || a.item.title.toLowerCase().includes(q)) {
        items.push(a.item);
      }
    }

    return items;
  }, [
    query,
    verseHits,
    state.hifzCards.length,
    state.preferences.customIslamicEvents,
    state.preferences.location.name,
    state.preferences.theme,
    state.progress.completedJuz.length,
    openSurahAtAyah,
    openQuranJuz,
    openQuranPage,
    openHadithBook,
    openWorshipSection,
    openLearnSection,
    setActiveTab,
    setShortcutsModalOpen,
    setTheme,
    showToast,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keep active keyboard row scrolled into view
  useEffect(() => {
    const container = listRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(`[data-idx="${selectedIndex}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0,
      );
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      results[selectedIndex].run();
    }
  };

  const renderIcon = (icon: PaletteResult['icon']) => {
    switch (icon) {
      case 'quran':
        return <BookOpen className="w-4 h-4 text-accent" weight="duotone" />;
      case 'hadith':
        return <Books className="w-4 h-4 text-gold" weight="duotone" />;
      case 'names':
        return <Sun className="w-4 h-4 text-gold" weight="duotone" />;
      case 'worship':
        return <Compass className="w-4 h-4 text-accent" weight="duotone" />;
      case 'hifz':
        return <Brain className="w-4 h-4 text-accent" weight="duotone" />;
      case 'scholar':
        return <Sparkle className="w-4 h-4 text-accent" weight="duotone" />;
      case 'guide':
        return <GraduationCap className="w-4 h-4 text-accent" weight="duotone" />;
      case 'dua':
        return <Heart className="w-4 h-4 text-gold" weight="duotone" />;
      case 'event':
        return <CalendarBlank className="w-4 h-4 text-accent" weight="duotone" />;
      case 'theme':
        return <Palette className="w-4 h-4 text-ink-muted" weight="duotone" />;
      case 'shortcuts':
        return <Keyboard className="w-4 h-4 text-accent" weight="duotone" />;
    }
  };

  return (
    <BottomSheet
      open={commandPaletteOpen}
      onClose={() => setCommandPaletteOpen(false)}
      desktopVariant="command"
      maxWidthClass="md:max-w-xl"
      maxHeightClass="max-h-[84dvh] md:max-h-[70vh]"
      title="Search & Quick Jump"
      bodyRef={listRef}
      bodyClassName="py-2.5 space-y-1"
      headerContent={
        <div className="flex items-center gap-[var(--ds-space-3)]">
          <MagnifyingGlass className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            onPointerDown={(e) => e.stopPropagation()}
            placeholder="Search Quran, 2:255, Hadith, Duas, Janazah, Guides, or Events…"
            aria-label="Search Quran, Hadith, Duas, Guides, Events, 99 Names, or Quick Jump"
            className="flex-1 min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none min-h-[40px]"
          />
          {query && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-[var(--ds-radius-inset)] text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setCommandPaletteOpen(false)}
            aria-label="Close Quick-Jump"
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[36px] -mr-1.5 md:mr-0 flex items-center justify-center rounded-[var(--ds-radius-control)] text-xs text-ink-muted hover:text-ink hover:bg-subtle md:border md:border-hairline md:px-2.5 transition-colors shrink-0"
          >
            <span className="hidden md:inline font-mono">Esc</span>
            <X className="w-5 h-5 md:hidden" />
          </button>
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
          <span className="truncate">
            Jump via <span className="font-mono text-ink">2:255</span>,{' '}
            <span className="font-mono text-ink">Juz 30</span>,{' '}
            <span className="font-mono text-ink">Page 604</span>, or keywords
          </span>
          <span className="hidden md:inline tabular-nums shrink-0">
            ↑↓ navigate · ↵ open · Esc close
          </span>
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="md:hidden min-h-[44px] px-3.5 rounded-[var(--ds-radius-inset)] bg-surface border border-hairline-strong text-xs font-semibold text-ink shrink-0"
          >
            Close
          </button>
        </div>
      }
    >
      {searchingVerses && (
        <p className="px-2 py-1.5 text-xs text-ink-muted">
          Searching across all 6,236 Quran verses…
        </p>
      )}
      {results.length === 0 && !searchingVerses ? (
        <div className="py-10 px-4 text-center">
          <p className="text-sm font-medium text-ink">No matching scripture or action</p>
          <p className="mt-1 text-xs text-ink-muted">
            Try <span className="font-mono text-ink">2:255</span>,{' '}
            <span className="font-mono text-ink">Juz 30</span>,{' '}
            <span className="font-mono text-ink">Page 604</span>, or any keyword like mercy or patience.
          </p>
        </div>
      ) : (
        results.map((item, idx) => {
          const prevGroup = idx > 0 ? results[idx - 1].group : null;
          const showGroup = item.group !== prevGroup;
          const active = idx === selectedIndex;
          const highlightParts = item.highlightedHtml
            ? parseSearchHighlights(item.highlightedHtml)
            : null;

          return (
            <React.Fragment key={item.id}>
              {showGroup && (
                <p className="px-2.5 pt-2.5 pb-1 text-xs font-semibold text-ink-muted">
                  {item.group}
                </p>
              )}
              <button
                type="button"
                data-idx={idx}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={item.run}
                className={`w-full min-h-[50px] px-3 py-2.5 rounded-[var(--ds-radius-control)] flex items-center justify-between gap-3 text-left transition-colors ${
                  active ? 'bg-accent/12 text-ink' : 'hover:bg-subtle text-ink'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-[var(--ds-radius-inset)] flex items-center justify-center shrink-0 ${
                      active ? 'bg-surface border border-accent/25' : 'bg-subtle'
                    }`}
                  >
                    {renderIcon(item.icon)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{item.title}</p>
                    {highlightParts && highlightParts.length > 0 ? (
                      <p className="text-xs text-ink-muted line-clamp-2 leading-snug mt-0.5">
                        {highlightParts.map((seg, sIdx) =>
                          seg.highlighted ? (
                            <mark
                              key={sIdx}
                              className="bg-accent/18 text-ink rounded px-0.5 font-medium"
                            >
                              {seg.text}
                            </mark>
                          ) : (
                            <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                          ),
                        )}
                      </p>
                    ) : (
                      <p className="text-xs text-ink-muted truncate">{item.subtitle}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {item.arabic && (
                    <span
                      dir="rtl"
                      className="font-uthmani text-base text-ink-muted max-w-[130px] truncate"
                    >
                      {item.arabic}
                    </span>
                  )}
                  {active && (
                    <KeyReturn className="hidden md:block w-3.5 h-3.5 text-accent" />
                  )}
                </div>
              </button>
            </React.Fragment>
          );
        })
      )}
    </BottomSheet>
  );
};
