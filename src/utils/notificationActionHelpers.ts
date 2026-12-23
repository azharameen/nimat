import type { SalahPrayerKey } from '../types/app';

const SALAH_PRAYER_SET: ReadonlySet<string> = new Set<SalahPrayerKey>([
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
]);

const SAFE_TABS: ReadonlySet<string> = new Set([
  'home',
  'read',
  'quran',
  'hadith',
  'hifz',
  'recitation',
  'worship',
  'learn',
  'scholar',
  'hub',
  'settings',
]);

const SAFE_SECTIONS: ReadonlySet<string> = new Set([
  'prayer',
  'qibla',
  'tasbeeh',
  'dhikr',
  'adhkar',
  'duas',
  'names',
  'fasting',
  'fasting_zakat',
  'qada',
  'zakat',
  'calendar',
  'events',
  'hifz',
  'tutor',
  'recitation',
  'guides',
  'lessons',
  'topics',
  'scholar',
  'reminders',
  'alerts',
  'devices',
  'saved',
  'goals',
  'stats',
]);

/**
 * Strictly validates an untrusted prayer identifier from URL params or push notification payloads.
 */
export function parseSalahPrayerKey(raw: unknown): SalahPrayerKey | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  return SALAH_PRAYER_SET.has(normalized) ? (normalized as SalahPrayerKey) : null;
}

export interface NotificationNavigationTarget {
  tab: string;
  section?: string;
}

/**
 * Normalizes tab + sub-section payloads from Web Push SW, Capacitor LocalNotifications,
 * or remote FCM push notifications so every alert navigates accurately.
 */
export function resolveNotificationNavigationTarget(payload?: {
  tab?: unknown;
  section?: unknown;
  worshipSection?: unknown;
}): NotificationNavigationTarget {
  const rawTab = typeof payload?.tab === 'string' ? payload.tab.trim().toLowerCase() : '';
  const rawSectionCandidate =
    typeof payload?.section === 'string'
      ? payload.section.trim().toLowerCase()
      : typeof payload?.worshipSection === 'string'
        ? payload.worshipSection.trim().toLowerCase()
        : '';

  const safeSection = SAFE_SECTIONS.has(rawSectionCandidate) ? rawSectionCandidate : undefined;
  const tab = SAFE_TABS.has(rawTab) ? rawTab : 'worship';

  if (tab === 'worship' && !safeSection) {
    return { tab: 'worship', section: 'prayer' };
  }
  return safeSection ? { tab, section: safeSection } : { tab };
}

export const DEFAULT_APP_TITLE = 'Nimat - Live with Islam';

/**
 * Formats a calm browser tab countdown title on Web/PWA without adding visual noise.
 */
export function formatTabCountdownTitle(
  nextPrayerLabel: string | null | undefined,
  countdownText: string | null | undefined,
  options?: { isMasjidQuiet?: boolean; enabled?: boolean },
): string {
  if (!options?.enabled) return DEFAULT_APP_TITLE;
  const label = typeof nextPrayerLabel === 'string' ? nextPrayerLabel.trim() : '';
  const countdown = typeof countdownText === 'string' ? countdownText.trim() : '';
  if (!label || !countdown) return DEFAULT_APP_TITLE;
  const quiet = options.isMasjidQuiet ? ' · Quiet' : '';
  return `${label} in ${countdown}${quiet} · Nimat`;
}
