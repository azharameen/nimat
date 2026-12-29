import { CANONICAL_ISLAMIC_EVENTS } from '../data/islamicEvents';
import { clampHijriOffset, getHijriDate } from '../services/hijriCalendar';
import {
  computeDailyPrayerSchedule,
  getCityDateKey,
  resolveLocationTimeZone,
} from '../services/prayerService';
import type {
  AppTab,
  PrayerSoundMode,
  ReadingProgress,
  ReminderCategoryPrefs,
  SalahPrayerKey,
  UserPreferences,
} from '../types/app';
import {
  getForbiddenFastingNotice,
  isEventReminderAllowed,
  isWhiteDay,
} from './islamicContentHelpers';
import {
  parseTimeOfDayMinutes,
  sanitizeFardDutiesAlerts,
  sanitizePerPrayerAlerts,
  sanitizePersonalProfile,
  sanitizePrayerSoundMode,
  sanitizeReminderCategories,
} from './syncStateSanitizers';

export type NotificationUrgency = 'fard' | 'sunnah';

export type NotificationCategory =
  | 'fard_salah'
  | 'fard_lead'
  | 'fard_duty'
  | 'hifz'
  | 'adhkar'
  | 'jumuah'
  | 'fasting'
  | 'tahajjud'
  | 'bedtime_winddown'
  | 'calendar_event'
  | 'quran_goal';

export interface PlannedNotificationItem {
  id: number;
  dedupeKey: string;
  dateKey: string;
  triggerAtMs: number;
  title: string;
  body: string;
  urgency: NotificationUrgency;
  category: NotificationCategory;
  prayerKey?: SalahPrayerKey;
  tabTarget: AppTab;
  worshipSection?: string;
}

export type AndroidChannelId =
  | 'fard_dnd_bypass'
  | 'fard_vibrate_only'
  | 'fard_system'
  | 'fard_standard'
  | 'sunnah_gentle'
  | 'sunnah_system';

export type IosInterruptionLevel = 'passive' | 'active' | 'timeSensitive';

export interface NotificationDeliveryPolicy {
  channelId: AndroidChannelId;
  interruptionLevel: IosInterruptionLevel;
  soundFile?: string;
  silent: boolean;
  vibrate: boolean;
}

/**
 * Computes a positive deterministic 31-bit integer ID suitable for Android/iOS LocalNotifications.
 */
export function deterministicNotificationId(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash & 0x7fff_ffff) || 1;
}

export function resolveNotificationDeliveryPolicy(params: {
  urgency: NotificationUrgency;
  soundMode: PrayerSoundMode;
  fardDndBypassEnabled: boolean;
  fardSilentVibrateOnly: boolean;
  isMasjidQuiet?: boolean;
}): NotificationDeliveryPolicy {
  const { urgency, soundMode, fardDndBypassEnabled, fardSilentVibrateOnly, isMasjidQuiet } = params;

  if (isMasjidQuiet) {
    return {
      channelId: 'fard_vibrate_only',
      interruptionLevel: 'passive',
      silent: true,
      vibrate: urgency === 'fard' ? fardSilentVibrateOnly : false,
    };
  }

  if (urgency === 'fard') {
    if (fardDndBypassEnabled) {
      return {
        channelId: 'fard_dnd_bypass',
        interruptionLevel: 'timeSensitive',
        soundFile: soundMode === 'system' ? undefined : soundMode === 'silent' ? undefined : 'nimat_chime.wav',
        silent: soundMode === 'silent',
        vibrate: true,
      };
    }

    if (soundMode === 'silent') {
      return {
        channelId: 'fard_vibrate_only',
        interruptionLevel: 'active',
        silent: true,
        vibrate: fardSilentVibrateOnly,
      };
    }

    if (soundMode === 'system') {
      return {
        channelId: 'fard_system',
        interruptionLevel: 'active',
        silent: false,
        vibrate: true,
      };
    }

    return {
      channelId: 'fard_standard',
      interruptionLevel: 'active',
      soundFile: 'nimat_chime.wav',
      silent: false,
      vibrate: true,
    };
  }

  // Sunnah / voluntary / calendar notifications never bypass DND
  if (soundMode === 'silent') {
    return {
      channelId: 'sunnah_gentle',
      interruptionLevel: 'passive',
      silent: true,
      vibrate: false,
    };
  }

  if (soundMode === 'system') {
    return {
      channelId: 'sunnah_system',
      interruptionLevel: 'active',
      silent: false,
      vibrate: true,
    };
  }

  return {
    channelId: 'sunnah_gentle',
    interruptionLevel: 'active',
    soundFile: 'nimat_chime.wav',
    silent: false,
    vibrate: true,
  };
}

function buildLocalTimeOnDay(baseDate: Date, hours: number, minutes: number): Date {
  const copy = new Date(baseDate.getTime());
  copy.setHours(hours, minutes, 0, 0);
  return copy;
}

export function generateRollingNotificationPlan(options: {
  preferences: UserPreferences;
  progress?: ReadingProgress;
  dueHifzCount: number;
  zakatDueNow?: boolean;
  reminderCategories?: ReminderCategoryPrefs;
  now?: Date;
  daysAhead?: number;
}): PlannedNotificationItem[] {
  const {
    preferences,
    progress,
    dueHifzCount,
    zakatDueNow = false,
    now = new Date(),
    daysAhead = 7,
  } = options;

  if (!preferences.notificationsEnabled) return [];

  const categoryPrefs = sanitizeReminderCategories(
    options.reminderCategories ?? preferences.reminderCategories,
  );
  const personalProfile = sanitizePersonalProfile(preferences.personalProfile);
  const perPrayer = sanitizePerPrayerAlerts(preferences.perPrayerAlerts);
  const fardDuties = sanitizeFardDutiesAlerts(preferences.fardDutiesAlerts);
  const soundMode = sanitizePrayerSoundMode(
    preferences.prayerSoundMode,
    preferences.prayerChimeEnabled,
    'chime',
  );
  void soundMode;

  const activeTimeZone = resolveLocationTimeZone(preferences.location);
  const leadMinutes = preferences.prayerReminderMinutes;
  const nowMs = now.getTime();
  const minFutureMs = nowMs + 15_000;
  const safeDays = Math.max(1, Math.min(7, Math.round(daysAhead)));

  const items: PlannedNotificationItem[] = [];
  const seenKeys = new Set<string>();

  const pushItem = (item: Omit<PlannedNotificationItem, 'id'>) => {
    if (item.triggerAtMs <= minFutureMs) return;
    if (seenKeys.has(item.dedupeKey)) return;
    seenKeys.add(item.dedupeKey);
    items.push({
      ...item,
      id: deterministicNotificationId(item.dedupeKey),
    });
  };

  const pendingQadaTotal = progress?.qadaCounts
    ? Object.values(progress.qadaCounts).reduce((sum, count) => sum + (Number(count) || 0), 0)
    : 0;

  for (let offset = 0; offset < safeDays; offset++) {
    const dayDate = new Date(now.getTime() + offset * 86_400_000);
    const dateKey = getCityDateKey(dayDate, activeTimeZone);
    const dayOfWeek = dayDate.getDay();
    const isFriday = dayOfWeek === 5;
    const isMonOrThu = dayOfWeek === 1 || dayOfWeek === 4;

    const schedule = computeDailyPrayerSchedule(preferences, dayDate);
    const hijri = getHijriDate(
      dayDate,
      activeTimeZone,
      clampHijriOffset(preferences.hijriOffsetDays),
    );
    const forbiddenFast = getForbiddenFastingNotice(hijri.month, hijri.day);
    const isVoluntaryFastDay =
      !hijri.isRamadan &&
      !forbiddenFast &&
      categoryPrefs.sunnahFasts &&
      (isWhiteDay(hijri.day, hijri.month) || isMonOrThu);

    // 1. Five Daily Fard Prayers + Optional Lead-Time Nudges
    for (const prayer of schedule.items) {
      if (!prayer.isObligatory) continue;
      const pKey = prayer.key as SalahPrayerKey;
      if (!perPrayer[pKey]) continue;

      const isJumuahSlot = isFriday && pKey === 'dhuhr' && fardDuties.jumuahFard;
      const prayerTitle = isJumuahSlot
        ? "Jumu'ah Fard Prayer Time"
        : `${prayer.label} Prayer Time`;
      const prayerBody = isJumuahSlot
        ? `Jumu'ah (${prayer.arabicLabel}) is entering at ${prayer.formattedTime} in ${preferences.location.name}. Attend Khutbah with calm focus.`
        : `${prayer.label} (${prayer.arabicLabel}) has entered (${prayer.formattedTime}) · ${preferences.location.name}.`;

      pushItem({
        dedupeKey: `fard_${dateKey}_${pKey}`,
        dateKey,
        triggerAtMs: prayer.time.getTime(),
        title: prayerTitle,
        body: prayerBody,
        urgency: 'fard',
        category: 'fard_salah',
        prayerKey: pKey,
        tabTarget: 'worship',
        worshipSection: 'prayer',
      });

      if (leadMinutes > 0) {
        pushItem({
          dedupeKey: `lead_${dateKey}_${pKey}_${leadMinutes}`,
          dateKey,
          triggerAtMs: prayer.time.getTime() - leadMinutes * 60_000,
          title: isJumuahSlot
            ? `Jumu'ah in ${leadMinutes} min`
            : `${prayer.label} in ${leadMinutes} min`,
          body: `Prepare for ${isJumuahSlot ? "Jumu'ah Salah" : prayer.label} at ${prayer.formattedTime} (${preferences.location.name}).`,
          urgency: 'sunnah',
          category: 'fard_lead',
          prayerKey: pKey,
          tabTarget: 'worship',
          worshipSection: 'prayer',
        });
      }
    }

    // 2. Ramadan Obligatory & Voluntary Suhoor/Iftar Reminders
    const fajrItem = schedule.items.find((p) => p.key === 'fajr');
    const maghribItem = schedule.items.find((p) => p.key === 'maghrib');
    const asrItem = schedule.items.find((p) => p.key === 'asr');
    const ishaItem = schedule.items.find((p) => p.key === 'isha');

    if (
      (hijri.isRamadan && fardDuties.ramadanSuhoorIftar) ||
      (isVoluntaryFastDay && categoryPrefs.suhoorIftarVoluntary)
    ) {
      if (fajrItem) {
        pushItem({
          dedupeKey: `suhoor_${dateKey}`,
          dateKey,
          triggerAtMs: fajrItem.time.getTime() - 40 * 60_000,
          title: hijri.isRamadan ? 'Ramadan Suhoor Ends in 40m' : 'Sunnah Suhoor Window',
          body: `Fajr enters at ${fajrItem.formattedTime}. Complete Suhoor and make intention before dawn.`,
          urgency: hijri.isRamadan ? 'fard' : 'sunnah',
          category: 'fasting',
          tabTarget: 'worship',
          worshipSection: 'fasting',
        });
      }
      if (maghribItem) {
        pushItem({
          dedupeKey: `iftar_${dateKey}`,
          dateKey,
          triggerAtMs: maghribItem.time.getTime(),
          title: hijri.isRamadan ? 'Iftar Time — Maghrib' : 'Fast Breaking Time (Maghrib)',
          body: `Maghrib has entered (${maghribItem.formattedTime}). Alhamdulillah for today’s fast.`,
          urgency: hijri.isRamadan ? 'fard' : 'sunnah',
          category: 'fasting',
          tabTarget: 'worship',
          worshipSection: 'fasting',
        });
      }
    }

    // 3. Last Third of Night / Tahajjud Opt-In (Personalized with wake time)
    if (categoryPrefs.tahajjud && ishaItem) {
      const nightSpanMs = schedule.tomorrowFajr.getTime() - ishaItem.time.getTime();
      if (nightSpanMs > 60 * 60_000) {
        const lastThirdStartMs = schedule.tomorrowFajr.getTime() - Math.round(nightSpanMs / 3);
        const wakeMinutes = parseTimeOfDayMinutes(personalProfile.wakeTime, 5 * 60 + 30);
        const wakeHoursFormatted = `${String(Math.floor(wakeMinutes / 60)).padStart(2, '0')}:${String(wakeMinutes % 60).padStart(2, '0')}`;
        pushItem({
          dedupeKey: `tahajjud_${dateKey}`,
          dateKey,
          triggerAtMs: lastThirdStartMs,
          title: 'Last Third of Night — Tahajjud',
          body: `Blessed quiet hour for Qiyam al-Layl, Istighfar & sincere Dua before your ${wakeHoursFormatted} Fajr routine (Bukhari 1145).`,
          urgency: 'sunnah',
          category: 'tahajjud',
          tabTarget: 'worship',
          worshipSection: 'prayer',
        });
      }
    }

    // 3b. Bedtime Sunnah & Wind-Down Reminder (35m before sleepTime)
    if (categoryPrefs.bedtimeWindDown) {
      const sleepMinutes = parseTimeOfDayMinutes(personalProfile.sleepTime, 22 * 60 + 30);
      const windDownMinutes = (sleepMinutes - 35 + 1440) % 1440;
      const windDownHours = Math.floor(windDownMinutes / 60);
      const windDownMins = windDownMinutes % 60;
      pushItem({
        dedupeKey: `bedtime_winddown_${dateKey}`,
        dateKey,
        triggerAtMs: buildLocalTimeOnDay(dayDate, windDownHours, windDownMins).getTime(),
        title: 'Bedtime Wind-Down & Night Sunnah',
        body: 'Dim screens, sip water seated, and recite 3 Quls & Tasbeeh Fatimah (33·33·34) before sleep (Bukhari 568 & 3113).',
        urgency: 'sunnah',
        category: 'bedtime_winddown',
        tabTarget: 'worship',
        worshipSection: 'tasbeeh',
      });
    }

    // 4. Morning & Evening Adhkar
    if (categoryPrefs.dailyAdhkar) {
      const morningBase = fajrItem
        ? Math.max(fajrItem.time.getTime() + 25 * 60_000, buildLocalTimeOnDay(dayDate, 6, 45).getTime())
        : buildLocalTimeOnDay(dayDate, 7, 0).getTime();
      pushItem({
        dedupeKey: `adhkar_morning_${dateKey}`,
        dateKey,
        triggerAtMs: morningBase,
        title: 'Morning Adhkar',
        body: 'Begin your day with prophetic remembrance and protection.',
        urgency: 'sunnah',
        category: 'adhkar',
        tabTarget: 'worship',
        worshipSection: 'tasbeeh',
      });

      const eveningBase = asrItem
        ? Math.max(asrItem.time.getTime() + 25 * 60_000, buildLocalTimeOnDay(dayDate, 17, 0).getTime())
        : buildLocalTimeOnDay(dayDate, 17, 30).getTime();
      pushItem({
        dedupeKey: `adhkar_evening_${dateKey}`,
        dateKey,
        triggerAtMs: eveningBase,
        title: 'Evening Adhkar',
        body: 'Pause gently for evening Adhkar and gratitude.',
        urgency: 'sunnah',
        category: 'adhkar',
        tabTarget: 'worship',
        worshipSection: 'tasbeeh',
      });
    }

    // 5. Daily Hifz Spaced Repetition
    if (preferences.hifzReminderEnabled && dueHifzCount > 0) {
      const hifzTime = buildLocalTimeOnDay(dayDate, 9, 0).getTime();
      pushItem({
        dedupeKey: `hifz_${dateKey}`,
        dateKey,
        triggerAtMs: hifzTime,
        title: 'Hifz Review Ready',
        body: `You have ${dueHifzCount} memorization ${dueHifzCount === 1 ? 'card' : 'cards'} due for today’s session.`,
        urgency: 'sunnah',
        category: 'hifz',
        tabTarget: 'hifz',
      });
    }

    // 6. Daily Quran Goal Evening Protection
    if (categoryPrefs.quranDailyGoal) {
      pushItem({
        dedupeKey: `quran_goal_${dateKey}`,
        dateKey,
        triggerAtMs: buildLocalTimeOnDay(dayDate, 19, 30).getTime(),
        title: 'Daily Quran Reading Goal',
        body: `Take a calm moment for your daily ${preferences.dailyGoalTarget} ${preferences.dailyGoalUnit} of Quran.`,
        urgency: 'sunnah',
        category: 'quran_goal',
        tabTarget: 'quran',
      });
    }

    // 7. Jumu'ah Specials (Friday Kahf + Salawat + Pre-Maghrib Hour of Acceptance)
    if (isFriday && (categoryPrefs.jumuah || categoryPrefs.jumuahKahfAndHour)) {
      pushItem({
        dedupeKey: `jumuah_kahf_${dateKey}`,
        dateKey,
        triggerAtMs: buildLocalTimeOnDay(dayDate, 8, 30).getTime(),
        title: "Jumu'ah Mubarak — Surah Al-Kahf",
        body: 'Recite Surah Al-Kahf (18), prepare early, and send abundant Salawat upon the Prophet ﷺ.',
        urgency: 'sunnah',
        category: 'jumuah',
        tabTarget: 'worship',
        worshipSection: 'calendar',
      });

      if (categoryPrefs.jumuahKahfAndHour && maghribItem) {
        pushItem({
          dedupeKey: `jumuah_hour_${dateKey}`,
          dateKey,
          triggerAtMs: maghribItem.time.getTime() - 45 * 60_000,
          title: "Jumu'ah Hour of Acceptance",
          body: 'Final hour before Maghrib on Friday — a blessed time for sincere personal Dua.',
          urgency: 'sunnah',
          category: 'jumuah',
          tabTarget: 'worship',
          worshipSection: 'duas',
        });
      }
    }

    // 8. White Days Sunnah Fasting
    if (categoryPrefs.sunnahFasts && !forbiddenFast && isWhiteDay(hijri.day, hijri.month)) {
      pushItem({
        dedupeKey: `white_day_${dateKey}`,
        dateKey,
        triggerAtMs: buildLocalTimeOnDay(dayDate, 8, 0).getTime(),
        title: `White Days Sunnah Fast (${hijri.day} ${hijri.monthName})`,
        body: 'Today is one of the blessed White Days (Ayyam al-Bid: 13–15 Hijri).',
        urgency: 'sunnah',
        category: 'fasting',
        tabTarget: 'worship',
        worshipSection: 'fasting',
      });
    }

    // 9. Canonical & Custom Hijri Calendar Events
    const disabledSet = new Set(preferences.disabledEventReminders ?? []);
    const allEvents = [
      ...CANONICAL_ISLAMIC_EVENTS.filter((ev) =>
        isEventReminderAllowed(ev, disabledSet, categoryPrefs),
      ),
      ...(preferences.customIslamicEvents ?? []).filter((ev) =>
        isEventReminderAllowed(ev, disabledSet, categoryPrefs),
      ),
    ];

    for (const ev of allEvents) {
      if (ev.hijriMonth !== hijri.month || ev.hijriDay !== hijri.day) continue;
      const isFardEvent = ev.rulingType === 'fard' || ev.rulingType === 'wajib';
      pushItem({
        dedupeKey: `event_${dateKey}_${ev.id}`,
        dateKey,
        triggerAtMs: buildLocalTimeOnDay(dayDate, 8, 15).getTime(),
        title: ev.title,
        body: `${hijri.formatted} · ${ev.virtueOrSignificance || ev.description}`,
        urgency: isFardEvent ? 'fard' : 'sunnah',
        category: 'calendar_event',
        tabTarget: 'worship',
        worshipSection: 'calendar',
      });
    }

    // 10. Wajib Zakat al-Fitr (27–29 Ramadan) & Zakat Hawl Reminder
    if (fardDuties.zakatHawl) {
      if (hijri.month === 9 && hijri.day === 27) {
        pushItem({
          dedupeKey: `zakat_fitr_${dateKey}`,
          dateKey,
          triggerAtMs: buildLocalTimeOnDay(dayDate, 9, 30).getTime(),
          title: 'Zakat al-Fitr (Obligatory Before Eid Salah)',
          body: 'Ensure Zakat al-Fitr is fulfilled cleanly before Eid prayer so those in need rejoice.',
          urgency: 'fard',
          category: 'fard_duty',
          tabTarget: 'worship',
          worshipSection: 'zakat',
        });
      } else if (offset === 0 && zakatDueNow) {
        pushItem({
          dedupeKey: `zakat_hawl_${dateKey}`,
          dateKey,
          triggerAtMs: buildLocalTimeOnDay(dayDate, 10, 0).getTime(),
          title: 'Zakat Vault · Above Nisab Check',
          body: 'Your saved Zakat Vault meets Nisab threshold. Review your annual Hawl obligation.',
          urgency: 'fard',
          category: 'fard_duty',
          tabTarget: 'worship',
          worshipSection: 'zakat',
        });
      }
    }

    // 11. Pending Qada Makeup Nudge
    if (fardDuties.qadaNudge && pendingQadaTotal > 0) {
      pushItem({
        dedupeKey: `qada_${dateKey}`,
        dateKey,
        triggerAtMs: buildLocalTimeOnDay(dayDate, 20, 15).getTime(),
        title: 'Qada Prayer & Fast Makeup Reminder',
        body: `You have ${pendingQadaTotal} logged makeup duties remaining. Fulfill one steadily when able.`,
        urgency: 'fard',
        category: 'fard_duty',
        tabTarget: 'worship',
        worshipSection: 'qada',
      });
    }
  }

  return items.sort((a, b) => a.triggerAtMs - b.triggerAtMs).slice(0, 56);
}

function formatIcsUtcStamp(ms: number): string {
  const iso = new Date(ms).toISOString(); // YYYY-MM-DDTHH:mm:ss.sssZ
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Generates an RFC 5545 .ics iCalendar file covering planned Fard prayers & worship reminders
 * so users on any browser or OS can import offline calendar alarms.
 */
export function buildIcsCalendarExport(
  items: ReadonlyArray<PlannedNotificationItem>,
  calendarName = 'Nimat Prayer & Worship Alerts',
): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nimat Live with Islam//Worship Alerts//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  const nowStamp = formatIcsUtcStamp(Date.now());
  for (const item of items) {
    const start = formatIcsUtcStamp(item.triggerAtMs);
    const end = formatIcsUtcStamp(item.triggerAtMs + 15 * 60_000);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeIcsText(item.dedupeKey)}@nimat.app`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${escapeIcsText(item.title)}`,
      `DESCRIPTION:${escapeIcsText(item.body)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(item.title)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
