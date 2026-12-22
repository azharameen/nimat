import type {
  CanonicalDhikrPresetId,
  DeviceCapability,
  PlatformTier,
  SyncCategoryKey,
  WatchAdapterCursor,
  WatchTasbeehDeltaPayload,
} from '../types/app';

const WATCH_PHRASE_ALIASES: Readonly<Record<string, CanonicalDhikrPresetId>> = {
  subhanallah: 'subhanallah',
  subhan_allah: 'subhanallah',
  alhamdulillah: 'alhamdulillah',
  allahu_akbar: 'allahuakbar',
  'allahu akbar': 'allahuakbar',
  allahuakbar: 'allahuakbar',
  astaghfirullah: 'astaghfirullah',
  salawat: 'salawat',
  subhanallah_wabihamdihi: 'subhanallah_wabihamdihi',
  tahlil: 'tahlil',
};

export function normalizeWatchPhraseId(raw: string): CanonicalDhikrPresetId | null {
  const key = raw.trim().toLowerCase();
  return WATCH_PHRASE_ALIASES[key] ?? null;
}

export function normalizeWatchTimestampMs(rawTimestamp: number): number {
  if (!Number.isFinite(rawTimestamp) || rawTimestamp <= 0) return Date.now();
  // Values < 1e11 represent epoch seconds (e.g., watchOS Date().timeIntervalSince1970)
  return rawTimestamp < 100_000_000_000 ? Math.round(rawTimestamp * 1000) : Math.round(rawTimestamp);
}

/**
 * Reconciles both v1 count-only messages (Wear OS wrap at 33 / watchOS reset-on-switch)
 * and v2 delta+resetEpoch payloads into a safe monotonic delta >= 0.
 */
export function adaptWatchTasbeehMessage(
  raw: {
    deviceId: string;
    phraseRaw: string;
    count: number;
    delta?: number;
    resetEpoch?: number;
    dailyPhraseCounts?: Readonly<Record<string, number>>;
    timestampRaw: number;
    dateKey: string;
  },
  cursor: WatchAdapterCursor | undefined,
): { payload: WatchTasbeehDeltaPayload | null; nextCursor: WatchAdapterCursor | undefined } {
  const phraseId = normalizeWatchPhraseId(raw.phraseRaw);
  const safeDeviceId = raw.deviceId.trim();
  if (!phraseId || !safeDeviceId) {
    return { payload: null, nextCursor: cursor };
  }

  const count = Number.isFinite(raw.count) && raw.count >= 0 ? Math.floor(raw.count) : 0;
  const updatedAtMs = normalizeWatchTimestampMs(raw.timestampRaw);
  const resetEpoch =
    typeof raw.resetEpoch === 'number' && Number.isFinite(raw.resetEpoch) && raw.resetEpoch >= 0
      ? Math.floor(raw.resetEpoch)
      : cursor?.lastResetEpoch ?? 0;

  let normalizedDaily: Partial<Record<CanonicalDhikrPresetId, number>> | undefined;
  if (raw.dailyPhraseCounts && typeof raw.dailyPhraseCounts === 'object') {
    const out: Partial<Record<CanonicalDhikrPresetId, number>> = {};
    for (const [k, v] of Object.entries(raw.dailyPhraseCounts)) {
      const canonical = normalizeWatchPhraseId(k);
      if (canonical && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        out[canonical] = Math.floor(v);
      }
    }
    if (Object.keys(out).length > 0) {
      normalizedDaily = out;
    }
  }

  // Idempotent guard: ignore stale or exact duplicate snapshots
  if (
    cursor &&
    updatedAtMs <= cursor.lastUpdatedAtMs &&
    count === cursor.lastSeenCount &&
    phraseId === cursor.lastPhraseId &&
    resetEpoch === cursor.lastResetEpoch &&
    !normalizedDaily
  ) {
    return { payload: null, nextCursor: cursor };
  }

  let delta = 0;
  let effectiveResetEpoch = resetEpoch;
  if (typeof raw.delta === 'number' && Number.isFinite(raw.delta) && raw.delta >= 0) {
    delta = Math.floor(raw.delta);
  } else if (!cursor || cursor.lastPhraseId !== phraseId) {
    delta = count;
    if (cursor && cursor.lastPhraseId !== phraseId) {
      effectiveResetEpoch = (cursor.lastResetEpoch ?? 0) + 1;
    }
  } else if (count >= cursor.lastSeenCount) {
    delta = count - cursor.lastSeenCount;
  } else {
    // v1 wrap (e.g., 33 -> 0) or manual reset
    delta = count;
    effectiveResetEpoch = (cursor.lastResetEpoch ?? 0) + 1;
  }

  const nextCursor: WatchAdapterCursor = {
    deviceId: safeDeviceId,
    lastSeenCount: count,
    lastPhraseId: phraseId,
    lastResetEpoch: effectiveResetEpoch,
    lastUpdatedAtMs: updatedAtMs,
  };

  return {
    payload: {
      type: normalizedDaily ? 'tasbeeh_daily_snapshot' : 'tasbeeh_update',
      deviceId: safeDeviceId,
      dateKey: raw.dateKey,
      phraseId,
      count,
      delta,
      resetEpoch: effectiveResetEpoch,
      ...(normalizedDaily ? { dailyPhraseCounts: normalizedDaily } : {}),
      updatedAtMs,
    },
    nextCursor,
  };
}

export function getDefaultSyncCategoriesForTier(
  tier: PlatformTier,
): Record<SyncCategoryKey, boolean> {
  if (tier === 'android_tv' || tier === 'apple_tv') {
    return {
      prayerSchedule: true,
      tasbeehAndAdhkar: false,
      salahAndFastingLogs: false,
      quranPosition: false,
      hifzAndBookmarks: false,
      preferencesAndTheme: true,
      tvScheduleBoard: true,
    };
  }
  if (tier === 'wear_os' || tier === 'apple_watch') {
    return {
      prayerSchedule: true,
      tasbeehAndAdhkar: true,
      salahAndFastingLogs: true,
      quranPosition: false,
      hifzAndBookmarks: false,
      preferencesAndTheme: true,
      tvScheduleBoard: false,
    };
  }
  return {
    prayerSchedule: true,
    tasbeehAndAdhkar: true,
    salahAndFastingLogs: true,
    quranPosition: true,
    hifzAndBookmarks: true,
    preferencesAndTheme: true,
    tvScheduleBoard: true,
  };
}

export function getDefaultCapabilitiesForTier(tier: PlatformTier): DeviceCapability[] {
  switch (tier) {
    case 'wear_os':
    case 'apple_watch':
      return ['prayer_times', 'qibla_compass', 'tasbeeh_haptics', 'offline_cache'];
    case 'android_tv':
    case 'apple_tv':
      return ['prayer_times', 'ten_foot_display', 'offline_cache'];
    case 'desktop_win':
    case 'desktop_mac':
    case 'desktop_linux':
      return [
        'prayer_times',
        'qibla_compass',
        'quran_reader',
        'hifz_deck',
        'ai_scholar',
        'ai_recitation',
        'push_alerts',
        'tray_hotkey',
        'offline_cache',
      ];
    case 'android':
    case 'ios':
      return [
        'prayer_times',
        'qibla_compass',
        'tasbeeh_haptics',
        'quran_reader',
        'hifz_deck',
        'ai_scholar',
        'ai_recitation',
        'push_alerts',
        'offline_cache',
      ];
    case 'web_pwa':
    default:
      return [
        'prayer_times',
        'qibla_compass',
        'quran_reader',
        'hifz_deck',
        'ai_scholar',
        'ai_recitation',
        'push_alerts',
        'offline_cache',
      ];
  }
}
