import type { PrayerScheduleItem } from '../services/prayerService';
import type { SalahPrayerKey } from '../types/app';

export interface HeroAtmosphere {
  periodName: string;
  veilGradient: string;
  accentTint: string;
}

export function getHeroAtmosphere(currentPrayerLabel: string): HeroAtmosphere {
  switch (currentPrayerLabel) {
    case 'Fajr':
      return {
        periodName: 'Fajr Dawn',
        veilGradient: 'var(--ds-hero-veil-fajr)',
        accentTint: 'var(--ds-hero-tint-fajr)',
      };
    case 'Sunrise':
    case 'Dhuhr':
      return {
        periodName: 'Dhuhr Daylight',
        veilGradient: 'var(--ds-hero-veil-day)',
        accentTint: 'var(--ds-hero-tint-day)',
      };
    case 'Asr':
      return {
        periodName: 'Asr Golden Hour',
        veilGradient: 'var(--ds-hero-veil-asr)',
        accentTint: 'var(--ds-hero-tint-asr)',
      };
    case 'Maghrib':
      return {
        periodName: 'Maghrib Dusk',
        veilGradient: 'var(--ds-hero-veil-maghrib)',
        accentTint: 'var(--ds-hero-tint-maghrib)',
      };
    default:
      return {
        periodName: 'Isha & Tahajjud Night',
        veilGradient: 'var(--ds-hero-veil-night)',
        accentTint: 'var(--ds-hero-tint-night)',
      };
  }
}

export type TimelineSlotStatus = 'elapsed' | 'current' | 'next' | 'upcoming';

export interface DailyTimelineSlot {
  key: PrayerScheduleItem['key'];
  salahKey: SalahPrayerKey | null;
  label: string;
  formattedTime: string;
  timeMs: number;
  status: TimelineSlotStatus;
  isFard: boolean;
  isCompleted: boolean;
  canToggle: boolean;
}

const FARD_KEY_SET: ReadonlySet<string> = new Set<SalahPrayerKey>([
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
]);

/**
 * Transforms daily prayer items into chronological timeline slots with status and
 * Salah check-in affordances (only elapsed/current Fard prayers allow inline logging).
 */
export function buildDailyTimelineSlots(
  items: ReadonlyArray<PrayerScheduleItem>,
  currentPrayerLabel: string,
  nextPrayerLabel: string,
  prayersLogged: Record<SalahPrayerKey, boolean>,
  nowMs: number,
): DailyTimelineSlot[] {
  return items.map((item) => {
    const isFard = FARD_KEY_SET.has(item.key);
    const salahKey = isFard ? (item.key as SalahPrayerKey) : null;
    const timeMs = item.time.getTime();
    const isCompleted = salahKey ? Boolean(prayersLogged[salahKey]) : false;
    const hasStarted = nowMs >= timeMs;

    let status: TimelineSlotStatus;
    if (item.label === nextPrayerLabel) {
      status = 'next';
    } else if (item.label === currentPrayerLabel && hasStarted) {
      status = 'current';
    } else if (hasStarted) {
      status = 'elapsed';
    } else {
      status = 'upcoming';
    }

    return {
      key: item.key,
      salahKey,
      label: item.label,
      formattedTime: item.formattedTime,
      timeMs,
      status,
      isFard,
      isCompleted,
      canToggle: isFard && (hasStarted || isCompleted),
    };
  });
}

export type CompanionSuggestionAction =
  | { kind: 'surah'; surahNumber: number; ayahNumber: number }
  | { kind: 'hifz' }
  | { kind: 'worship'; section: 'tasbeeh' | 'adhkar' | 'fasting' | 'prayer' }
  | { kind: 'scholar' };

export interface CompanionSuggestion {
  id: string;
  kicker: string;
  title: string;
  description: string;
  actionLabel: string;
  arabicHint?: string;
  action: CompanionSuggestionAction;
}

export interface CompanionSuggestionInput {
  currentPrayerLabel: string;
  isFriday: boolean;
  isRamadan: boolean;
  dueHifzCount: number;
  unloggedElapsedCount: number;
  adhkarCompletedCount: number;
}

/**
 * Selects a single deterministic, time-aware companion suggestion for the Home panel.
 */
export function selectCompanionSuggestion(input: CompanionSuggestionInput): CompanionSuggestion {
  if (input.isFriday && (input.currentPrayerLabel === 'Fajr' || input.currentPrayerLabel === 'Dhuhr' || input.currentPrayerLabel === 'Asr' || input.currentPrayerLabel === 'Sunrise')) {
    return {
      id: 'friday-kahf',
      kicker: 'Jumu’ah Sunnah',
      title: 'Surah Al-Kahf',
      arabicHint: 'سُورَةُ الْكَهْفِ',
      description: 'Read or listen before Maghrib for light between the two Fridays.',
      actionLabel: 'Read Al-Kahf',
      action: { kind: 'surah', surahNumber: 18, ayahNumber: 1 },
    };
  }

  if (input.dueHifzCount > 0) {
    return {
      id: 'due-hifz',
      kicker: 'Daily Review',
      title: `${input.dueHifzCount} Hifz ${input.dueHifzCount === 1 ? 'card' : 'cards'} due`,
      description: 'A calm active-recall pass keeps memorized verses and Hadith steady.',
      actionLabel: 'Review Hifz',
      action: { kind: 'hifz' },
    };
  }

  if (input.currentPrayerLabel === 'Isha') {
    return {
      id: 'night-mulk',
      kicker: 'Night Protection',
      title: 'Surah Al-Mulk',
      arabicHint: 'سُورَةُ الْمُلْكِ',
      description: 'Gentle closing recitation before sleep from the prophetic Sunnah.',
      actionLabel: 'Read Al-Mulk',
      action: { kind: 'surah', surahNumber: 67, ayahNumber: 1 },
    };
  }

  if (input.currentPrayerLabel === 'Fajr' || input.currentPrayerLabel === 'Sunrise') {
    return {
      id: 'morning-adhkar',
      kicker: 'Morning Rhythm',
      title: input.adhkarCompletedCount > 0 ? 'Continue Morning Adhkar' : 'Morning Adhkar',
      description: 'Begin the day anchored in remembrance and authentic prophetic protection.',
      actionLabel: 'Open Adhkar',
      action: { kind: 'worship', section: 'adhkar' },
    };
  }

  if (input.currentPrayerLabel === 'Asr' || input.currentPrayerLabel === 'Maghrib') {
    return {
      id: 'evening-adhkar',
      kicker: 'Evening Rhythm',
      title: 'Evening Adhkar',
      description: 'Wind down the afternoon with gratitude and authentic Masnoon invocations.',
      actionLabel: 'Open Adhkar',
      action: { kind: 'worship', section: 'adhkar' },
    };
  }

  if (input.isRamadan) {
    return {
      id: 'ramadan-fasting',
      kicker: 'Ramadan Sanctuary',
      title: 'Daily Fast & Reflection',
      description: 'Track your fasts, Suhoor/Iftar window, and gentle Khatam rhythm.',
      actionLabel: 'Open Fasting',
      action: { kind: 'worship', section: 'fasting' },
    };
  }

  return {
    id: 'surah-yasin',
    kicker: 'Daily Recitation',
    title: 'Surah Ya-Sin',
    arabicHint: 'سُورَةُ يس',
    description: 'Spend a few serene minutes reflecting on creation, mercy, and renewal.',
    actionLabel: 'Read Ya-Sin',
    action: { kind: 'surah', surahNumber: 36, ayahNumber: 1 },
  };
}

export const SALAH_FARD_KEYS: ReadonlyArray<SalahPrayerKey> = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];
