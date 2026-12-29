import { useEffect, useMemo, useState } from 'react';
import { getHijriDate, clampHijriOffset, type HijriDateInfo } from '../services/hijriCalendar';
import {
  evaluateDeviceMasjidQuiet,
  loadMasjidVault,
  subscribeMasjidVaultChanges,
  type MasjidQuietVault,
} from '../services/masjidQuietService';
import {
  computeDailyPrayerSchedule,
  getCityDateKey,
  resolveLocationTimeZone,
  resolvePrayerSnapshot,
  type PrayerDailySchedule,
  type ComputedPrayerData,
} from '../services/prayerService';
import { getTodayDateKey } from '../services/syncRepository';
import type { UserPreferences } from '../types/app';
import {
  getDislikedPrayerWindow,
  getRamadanSanctuaryInfo,
  type DislikedPrayerWindowInfo,
  type RamadanSanctuaryInfo,
} from '../utils/companionModes';
import type { MasjidQuietEvaluation } from '../utils/masjidQuietEngine';

export interface LivePrayerContextOptions {
  preferences: UserPreferences;
  completedJuzCount?: number;
  wifiSsid?: string;
  tickMs?: number;
}

export interface LivePrayerContextValue {
  now: Date;
  dayKey: string;
  cityDayKey: string;
  activeTimeZone: string | undefined;
  hijriToday: HijriDateInfo;
  isFriday: boolean;
  dailySchedule: PrayerDailySchedule;
  prayerData: ComputedPrayerData;
  ramadanInfo: RamadanSanctuaryInfo | null;
  dislikedWindow: DislikedPrayerWindowInfo;
  masjidVault: MasjidQuietVault;
  masjidQuietEval: MasjidQuietEvaluation;
  manualQuietRemainingMin: number;
}

/**
 * Shared live clock, prayer schedule, Hijri date, Ramadan/disliked window, and Masjid Quiet hook.
 * Subscribes to masjidQuietService updates so toggling quiet anywhere updates all mounted views immediately.
 */
export function useLivePrayerContext({
  preferences,
  completedJuzCount = 0,
  wifiSsid,
  tickMs = 1000,
}: LivePrayerContextOptions): LivePrayerContextValue {
  const [now, setNow] = useState<Date>(() => new Date());
  const [vaultTick, setVaultTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), tickMs);
    return () => window.clearInterval(id);
  }, [tickMs]);

  useEffect(() => subscribeMasjidVaultChanges(() => setVaultTick((v) => v + 1)), []);

  const dayKey = getTodayDateKey(now);
  const activeTimeZone = resolveLocationTimeZone(preferences.location);
  const cityDayKey = getCityDateKey(now, activeTimeZone);
  const hijriOffset = clampHijriOffset(preferences.hijriOffsetDays);

  const hijriToday = useMemo(
    () => getHijriDate(now, activeTimeZone, hijriOffset),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cityDayKey, activeTimeZone, hijriOffset],
  );

  const isFriday = now.getDay() === 5;

  const dailySchedule = useMemo(
    () => computeDailyPrayerSchedule(preferences, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [preferences, cityDayKey],
  );

  const prayerData = useMemo(
    () => resolvePrayerSnapshot(dailySchedule, now),
    [dailySchedule, now],
  );

  const ramadanInfo = useMemo(
    () => getRamadanSanctuaryInfo(hijriToday, dailySchedule, completedJuzCount, now),
    [hijriToday, dailySchedule, completedJuzCount, now],
  );

  const dislikedWindow = useMemo(
    () => getDislikedPrayerWindow(dailySchedule, now),
    [dailySchedule, now],
  );

  const masjidVault = useMemo(
    () => loadMasjidVault(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vaultTick],
  );

  const quietBucket = Math.floor(now.getTime() / 15_000);
  const masjidQuietEval = useMemo(
    () =>
      evaluateDeviceMasjidQuiet(
        Boolean(preferences.masjidQuietEnabled),
        dailySchedule,
        wifiSsid || undefined,
        now.getTime(),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [preferences.masjidQuietEnabled, dailySchedule, wifiSsid, vaultTick, quietBucket],
  );

  const manualQuietRemainingMin =
    masjidVault.manualQuietUntilMs > now.getTime()
      ? Math.max(1, Math.ceil((masjidVault.manualQuietUntilMs - now.getTime()) / 60_000))
      : 0;

  return {
    now,
    dayKey,
    cityDayKey,
    activeTimeZone,
    hijriToday,
    isFriday,
    dailySchedule,
    prayerData,
    ramadanInfo,
    dislikedWindow,
    masjidVault,
    masjidQuietEval,
    manualQuietRemainingMin,
  };
}
