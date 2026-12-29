import type { IslamicEventCategory, IslamicEventItem } from '../data/islamicEvents';
import type { ReminderCategoryPrefs } from '../types/app';

const REMINDER_CATEGORY_PREFS_KEY = 'noor_al_huda_reminder_categories_v1';

export const DEFAULT_REMINDER_CATEGORY_PREFS: Required<ReminderCategoryPrefs> = {
  sunnahFasts: true,
  suhoorIftarVoluntary: true,
  jumuah: true,
  jumuahKahfAndHour: true,
  dailyAdhkar: false,
  tahajjud: false,
  bedtimeWindDown: true,
  allCalendarEvents: true,
  quranDailyGoal: false,
  historicalMilestones: false,
};

export interface ForbiddenFastingNotice {
  title: string;
  arabicTitle: string;
  reason: string;
  source: string;
}

export function getForbiddenFastingNotice(
  hijriMonth: number,
  hijriDay: number,
): ForbiddenFastingNotice | null {
  if (hijriMonth === 10 && hijriDay === 1) {
    return {
      title: 'Fasting is Prohibited Today — Eid al-Fitr',
      arabicTitle: 'عيد الفطر المبارك',
      reason:
        'Voluntary and Qada fasting are forbidden (Haram) on the 1st of Shawwal (Eid al-Fitr).',
      source: 'Sahih al-Bukhari 1990 · Sahih Muslim 1138',
    };
  }
  if (hijriMonth === 12 && hijriDay === 10) {
    return {
      title: 'Fasting is Prohibited Today — Eid al-Adha',
      arabicTitle: 'عيد الأضحى المبارك',
      reason:
        'Voluntary and Qada fasting are forbidden (Haram) on the 10th of Dhu al-Hijjah (Eid al-Adha).',
      source: 'Sahih al-Bukhari 1990 · Sahih Muslim 1138',
    };
  }
  if (hijriMonth === 12 && hijriDay >= 11 && hijriDay <= 13) {
    return {
      title: 'Fasting is Prohibited — Days of Tashreeq',
      arabicTitle: 'أيام التشريق',
      reason:
        'The 11th, 12th, and 13th of Dhu al-Hijjah are days of eating, drinking, and remembering Allah; fasting is prohibited.',
      source: 'Sahih Muslim 1141',
    };
  }
  return null;
}

export function isWhiteDay(hijriDay: number, hijriMonth?: number): boolean {
  if (hijriMonth === 12 && hijriDay === 13) return false;
  return hijriDay === 13 || hijriDay === 14 || hijriDay === 15;
}

export function loadReminderCategoryPrefs(): Required<ReminderCategoryPrefs> {
  if (typeof window === 'undefined') return { ...DEFAULT_REMINDER_CATEGORY_PREFS };
  try {
    const raw = localStorage.getItem(REMINDER_CATEGORY_PREFS_KEY);
    if (!raw) return { ...DEFAULT_REMINDER_CATEGORY_PREFS };
    const parsed = JSON.parse(raw) as Partial<ReminderCategoryPrefs>;
    return {
      sunnahFasts:
        typeof parsed.sunnahFasts === 'boolean'
          ? parsed.sunnahFasts
          : DEFAULT_REMINDER_CATEGORY_PREFS.sunnahFasts,
      suhoorIftarVoluntary:
        typeof parsed.suhoorIftarVoluntary === 'boolean'
          ? parsed.suhoorIftarVoluntary
          : DEFAULT_REMINDER_CATEGORY_PREFS.suhoorIftarVoluntary,
      jumuah:
        typeof parsed.jumuah === 'boolean'
          ? parsed.jumuah
          : DEFAULT_REMINDER_CATEGORY_PREFS.jumuah,
      jumuahKahfAndHour:
        typeof parsed.jumuahKahfAndHour === 'boolean'
          ? parsed.jumuahKahfAndHour
          : DEFAULT_REMINDER_CATEGORY_PREFS.jumuahKahfAndHour,
      dailyAdhkar:
        typeof parsed.dailyAdhkar === 'boolean'
          ? parsed.dailyAdhkar
          : DEFAULT_REMINDER_CATEGORY_PREFS.dailyAdhkar,
      tahajjud:
        typeof parsed.tahajjud === 'boolean'
          ? parsed.tahajjud
          : DEFAULT_REMINDER_CATEGORY_PREFS.tahajjud,
      bedtimeWindDown:
        typeof parsed.bedtimeWindDown === 'boolean'
          ? parsed.bedtimeWindDown
          : DEFAULT_REMINDER_CATEGORY_PREFS.bedtimeWindDown,
      allCalendarEvents:
        typeof parsed.allCalendarEvents === 'boolean'
          ? parsed.allCalendarEvents
          : DEFAULT_REMINDER_CATEGORY_PREFS.allCalendarEvents,
      quranDailyGoal:
        typeof parsed.quranDailyGoal === 'boolean'
          ? parsed.quranDailyGoal
          : DEFAULT_REMINDER_CATEGORY_PREFS.quranDailyGoal,
      historicalMilestones:
        typeof parsed.historicalMilestones === 'boolean'
          ? parsed.historicalMilestones
          : DEFAULT_REMINDER_CATEGORY_PREFS.historicalMilestones,
    };
  } catch {
    return { ...DEFAULT_REMINDER_CATEGORY_PREFS };
  }
}

export function saveReminderCategoryPrefs(next: ReminderCategoryPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(REMINDER_CATEGORY_PREFS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function isEventReminderAllowed(
  event: IslamicEventItem,
  disabledCanonicalIds: ReadonlySet<string>,
  categoryPrefs: ReminderCategoryPrefs,
): boolean {
  if (event.isCustom) {
    return Boolean(event.reminderEnabled && !event.completed);
  }
  if (disabledCanonicalIds.has(event.id) || event.reminderEnabled === false) {
    return false;
  }
  if (event.category === 'historical' || event.category === 'birthday') {
    return categoryPrefs.historicalMilestones;
  }
  if (categoryPrefs.allCalendarEvents === false) {
    return false;
  }
  if (
    event.rulingType === 'sunnah_nafl' &&
    !categoryPrefs.sunnahFasts &&
    (event.id === 'muharram_10' ||
      event.id === 'shawwal_2_six' ||
      event.id === 'dhul_hijjah_9' ||
      event.id === 'dhul_hijjah_1_9')
  ) {
    return false;
  }
  return Boolean(event.reminderEnabled || categoryPrefs.allCalendarEvents);
}

export function filterEventsByCategory(
  events: ReadonlyArray<IslamicEventItem>,
  activeCategory: string,
): IslamicEventItem[] {
  if (activeCategory === 'all') return [...events];
  if (activeCategory === 'forbidden_fast') {
    return events.filter((e) => e.rulingType === 'forbidden_fast');
  }
  if (activeCategory === 'task') {
    return events.filter(
      (e) => e.category === 'task' || e.category === 'custom' || e.isCustom,
    );
  }
  return events.filter((e) => e.category === activeCategory);
}

const VALID_CATEGORIES: ReadonlySet<string> = new Set<IslamicEventCategory>([
  'festival',
  'historical',
  'worship',
  'birthday',
  'custom',
  'task',
]);

const VALID_RULINGS = new Set([
  'fard',
  'wajib',
  'sunnah_muakkadah',
  'sunnah_nafl',
  'mubah',
  'makruh',
  'haram',
  'forbidden_fast',
  'historical',
]);

const VALID_CONFIDENCE = new Set([
  'established',
  'scholarly_variance',
  'estimated_window',
]);

/**
 * Safely merges optional Remote Config JSON event overlays onto canonical offline events.
 * Never deletes or weakens canonical sacred entries and caps overlays strictly at 20 items.
 */
export function mergeEventOverlays(
  canonical: ReadonlyArray<IslamicEventItem>,
  overlayJson: string | undefined,
): IslamicEventItem[] {
  if (!overlayJson || !overlayJson.trim()) return [...canonical];
  try {
    const parsed = JSON.parse(overlayJson);
    if (!Array.isArray(parsed)) return [...canonical];
    const canonicalIds = new Set(canonical.map((e) => e.id));
    const seenOverlayIds = new Set<string>();
    const extras: IslamicEventItem[] = [];

    for (const raw of parsed.slice(0, 20)) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 60) : '';
      const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
      const category =
        typeof obj.category === 'string' && VALID_CATEGORIES.has(obj.category)
          ? (obj.category as IslamicEventCategory)
          : null;
      const hijriMonth =
        typeof obj.hijriMonth === 'number' && Number.isInteger(obj.hijriMonth)
          ? obj.hijriMonth
          : 0;
      const hijriDay =
        typeof obj.hijriDay === 'number' && Number.isInteger(obj.hijriDay)
          ? obj.hijriDay
          : 0;

      if (
        !id ||
        !/^[a-zA-Z0-9_-]+$/.test(id) ||
        !title ||
        !category ||
        canonicalIds.has(id) ||
        seenOverlayIds.has(id) ||
        hijriMonth < 1 ||
        hijriMonth > 12 ||
        hijriDay < 1 ||
        hijriDay > 30
      ) {
        continue;
      }
      seenOverlayIds.add(id);

      extras.push({
        id: `rc_${id}`,
        title,
        arabicTitle:
          typeof obj.arabicTitle === 'string' ? obj.arabicTitle.trim().slice(0, 120) : title,
        category,
        hijriMonth,
        hijriDay,
        gregorianApprox:
          typeof obj.gregorianApprox === 'string'
            ? obj.gregorianApprox.trim().slice(0, 48)
            : 'Seasonal',
        description:
          typeof obj.description === 'string' ? obj.description.trim().slice(0, 400) : '',
        virtueOrSignificance:
          typeof obj.virtueOrSignificance === 'string'
            ? obj.virtueOrSignificance.trim().slice(0, 280)
            : '',
        rulingType:
          typeof obj.rulingType === 'string' && VALID_RULINGS.has(obj.rulingType)
            ? (obj.rulingType as IslamicEventItem['rulingType'])
            : undefined,
        dateConfidence:
          typeof obj.dateConfidence === 'string' && VALID_CONFIDENCE.has(obj.dateConfidence)
            ? (obj.dateConfidence as IslamicEventItem['dateConfidence'])
            : 'scholarly_variance',
        scholarlyNote:
          typeof obj.scholarlyNote === 'string'
            ? obj.scholarlyNote.trim().slice(0, 500)
            : undefined,
        sources: Array.isArray(obj.sources)
          ? obj.sources
              .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
              .map((s) => s.trim().slice(0, 120))
              .slice(0, 5)
          : undefined,
        reminderEnabled: Boolean(obj.reminderEnabled),
      });
    }

    return [...canonical, ...extras];
  } catch {
    return [...canonical];
  }
}

const TARGET_GUIDE_KEY = 'noor_al_huda_target_guide_v1';

export function setPendingGuideTarget(guideId: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(TARGET_GUIDE_KEY, guideId);
  } catch {
    // Ignore storage errors
  }
}

export function consumePendingGuideTarget(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = sessionStorage.getItem(TARGET_GUIDE_KEY);
    if (val) sessionStorage.removeItem(TARGET_GUIDE_KEY);
    return val;
  } catch {
    return null;
  }
}
