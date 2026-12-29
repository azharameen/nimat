import { CANONICAL_ISLAMIC_EVENTS } from '../data/islamicEvents';
import { clampHijriOffset, getHijriDate } from '../services/hijriCalendar';
import {
  computeDailyPrayerSchedule,
  getCityDateKey,
  resolveLocationTimeZone,
} from '../services/prayerService';
import type { LocalAppState, SalahPrayerKey } from '../types/app';
import {
  getForbiddenFastingNotice,
  isEventReminderAllowed,
  isWhiteDay,
} from './islamicContentHelpers';
import { sanitizeFardDutiesAlerts, sanitizeReminderCategories } from './syncStateSanitizers';

export interface ActiveAlertItem {
  id: string;
  urgency: 'fard' | 'sunnah';
  title: string;
  detail: string;
  actionType: 'mark_salah' | 'open_worship' | 'open_hifz' | 'open_quran';
  prayerKey?: SalahPrayerKey;
  worshipSection?: string;
}

export function computeActiveDueAlerts(options: {
  state: LocalAppState;
  masjidQuietActive?: boolean;
  masjidName?: string | null;
  zakatDueNow?: boolean;
  now?: Date;
}): ActiveAlertItem[] {
  const { state, masjidQuietActive = false, masjidName, zakatDueNow = false, now = new Date() } =
    options;
  const { preferences, progress } = state;
  const activeTimeZone = resolveLocationTimeZone(preferences.location);
  const dateKey = getCityDateKey(now, activeTimeZone);
  const schedule = computeDailyPrayerSchedule(preferences, now);
  const todayLog = progress.dailySalahLogs?.[dateKey];
  const nowMs = now.getTime();
  const categoryPrefs = sanitizeReminderCategories(preferences.reminderCategories);
  const fardDuties = sanitizeFardDutiesAlerts(preferences.fardDutiesAlerts);

  const items: ActiveAlertItem[] = [];

  if (masjidQuietActive) {
    items.push({
      id: 'masjid_quiet_active',
      urgency: 'sunnah',
      title: `Masjid Quiet Mode Active${masjidName ? ` · ${masjidName}` : ''}`,
      detail: 'Chime and Vocal Adhan are muted respectfully during this prayer window.',
      actionType: 'open_worship',
      worshipSection: 'prayer',
    });
  }

  // 1. Unlogged Fard prayers whose entry time has passed today
  for (const p of schedule.items) {
    if (!p.isObligatory) continue;
    const pKey = p.key as SalahPrayerKey;
    if (p.time.getTime() <= nowMs && !todayLog?.prayers?.[pKey]) {
      items.push({
        id: `due_salah_${pKey}_${dateKey}`,
        urgency: 'fard',
        title: `${p.label} entered at ${p.formattedTime}`,
        detail: 'Confirm if completed so your daily Salah record stays accurate.',
        actionType: 'mark_salah',
        prayerKey: pKey,
      });
    }
  }

  // 2. Due Hifz cards
  const dueHifz = state.hifzCards.filter((c) => c.nextReviewAt <= nowMs).length;
  if (dueHifz > 0) {
    items.push({
      id: `due_hifz_${dateKey}`,
      urgency: 'sunnah',
      title: `${dueHifz} Hifz ${dueHifz === 1 ? 'card' : 'cards'} due today`,
      detail: 'Review due Quran and Hadith flashcards before evening.',
      actionType: 'open_hifz',
    });
  }

  // 3. Ramadan / White Days / Friday Jumu'ah / Today's Hijri Event
  const hijri = getHijriDate(now, activeTimeZone, clampHijriOffset(preferences.hijriOffsetDays));
  const forbidden = getForbiddenFastingNotice(hijri.month, hijri.day);

  if (now.getDay() === 5 && (categoryPrefs.jumuah || categoryPrefs.jumuahKahfAndHour)) {
    items.push({
      id: `jumuah_${dateKey}`,
      urgency: 'fard',
      title: "Jumu'ah Checklist · Surah Al-Kahf & Khutbah",
      detail: 'Recite Surah Al-Kahf, send abundant Salawat, and attend Jumu’ah calmly.',
      actionType: 'open_worship',
      worshipSection: 'calendar',
    });
  }

  if (!forbidden && categoryPrefs.sunnahFasts && isWhiteDay(hijri.day, hijri.month)) {
    items.push({
      id: `white_day_${dateKey}`,
      urgency: 'sunnah',
      title: `Blessed White Day (${hijri.day} ${hijri.monthName})`,
      detail: 'Recommended Sunnah fast (Ayyam al-Bid: 13–15 Hijri).',
      actionType: 'open_worship',
      worshipSection: 'fasting',
    });
  }

  const disabledSet = new Set(preferences.disabledEventReminders ?? []);
  const matchingEvents = [
    ...CANONICAL_ISLAMIC_EVENTS,
    ...(preferences.customIslamicEvents ?? []),
  ].filter(
    (ev) =>
      ev.hijriMonth === hijri.month &&
      ev.hijriDay === hijri.day &&
      isEventReminderAllowed(ev, disabledSet, categoryPrefs),
  );

  for (const ev of matchingEvents) {
    items.push({
      id: `event_${ev.id}_${dateKey}`,
      urgency: ev.rulingType === 'fard' || ev.rulingType === 'wajib' ? 'fard' : 'sunnah',
      title: ev.title,
      detail: `${hijri.formatted} · ${ev.virtueOrSignificance || ev.description}`,
      actionType: 'open_worship',
      worshipSection: 'calendar',
    });
  }

  if (fardDuties.zakatHawl && zakatDueNow) {
    items.push({
      id: `zakat_${dateKey}`,
      urgency: 'fard',
      title: 'Zakat Vault meets Nisab threshold',
      detail: 'Check your annual Hawl status in Zakat & Sadaqah.',
      actionType: 'open_worship',
      worshipSection: 'zakat',
    });
  }

  return items;
}
