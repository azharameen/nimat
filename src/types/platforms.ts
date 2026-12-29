export type PlatformTier =
  | 'web_pwa'
  | 'android'
  | 'ios'
  | 'desktop_win'
  | 'desktop_mac'
  | 'desktop_linux'
  | 'wear_os'
  | 'apple_watch'
  | 'android_tv'
  | 'apple_tv';

export type SyncTransport =
  | 'cloud_firestore'
  | 'wear_data_layer'
  | 'watch_connectivity'
  | 'tv_paired_channel';

export type SyncConnectionState =
  | 'connected_live'
  | 'synced_cached'
  | 'syncing'
  | 'standalone_offline'
  | 'pairing_pending'
  | 'stale_offline'
  | 'degraded_firestore'
  | 'auth_required'
  | 'revoked';

export type SyncCategoryKey =
  | 'prayerSchedule'
  | 'tasbeehAndAdhkar'
  | 'salahAndFastingLogs'
  | 'quranPosition'
  | 'hifzAndBookmarks'
  | 'preferencesAndTheme'
  | 'tvScheduleBoard';

export type DeviceCapability =
  | 'prayer_times'
  | 'qibla_compass'
  | 'tasbeeh_haptics'
  | 'quran_reader'
  | 'hifz_deck'
  | 'ai_scholar'
  | 'ai_recitation'
  | 'push_alerts'
  | 'tray_hotkey'
  | 'ten_foot_display'
  | 'offline_cache';

export interface LinkedDeviceRecord {
  id: string;
  ownerId: string;
  deviceName: string;
  platformTier: PlatformTier;
  appVersion: string;
  syncTransport: SyncTransport;
  pairingMode: 'account' | 'tethered' | 'household_tv' | 'masjid_tv';
  connectionState: SyncConnectionState;
  capabilities: DeviceCapability[];
  syncCategories: Record<SyncCategoryKey, boolean>;
  hostDeviceId?: string;
  scheduleId?: string;
  channelId?: string;
  revoked: boolean;
  lastSyncedAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface WatchPrayerSlot {
  id: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  name: string;
  arabicName: string;
  time: string;
  isNext: boolean;
}

export interface WatchPrayerSyncPayload {
  schemaVersion: 2;
  dateKey: string;
  cityName: string;
  hijriDate: string;
  calculationMethod: string;
  asrMadhab: 'shafi' | 'hanafi';
  sunrise: string;
  prayers: WatchPrayerSlot[];
  nextPrayerName: string;
  nextPrayerTime: string;
  qiblaBearing: number;
  latitude: number;
  longitude: number;
  salahCompletedToday?: Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', boolean>;
  updatedAtMs: number;
}

export type CanonicalDhikrPresetId =
  | 'subhanallah'
  | 'alhamdulillah'
  | 'allahuakbar'
  | 'astaghfirullah'
  | 'salawat'
  | 'subhanallah_wabihamdihi'
  | 'tahlil';

export interface WatchTasbeehDeltaPayload {
  type: 'tasbeeh_update' | 'tasbeeh_daily_snapshot';
  deviceId: string;
  dateKey: string;
  phraseId: CanonicalDhikrPresetId;
  count: number;
  delta: number;
  resetEpoch: number;
  dailyPhraseCounts?: Partial<Record<CanonicalDhikrPresetId, number>>;
  updatedAtMs: number;
}

export interface WatchAdapterCursor {
  deviceId: string;
  lastSeenCount: number;
  lastPhraseId: CanonicalDhikrPresetId | null;
  lastResetEpoch: number;
  lastUpdatedAtMs: number;
}

export interface PendingTvPairTarget {
  code: string;
  sessionId?: string;
  env?: string;
}

export interface TvPairingSession {
  sessionId: string;
  code: string;
  pollSecretHash: string;
  tvDeviceId: string;
  tvPlatform: 'android_tv' | 'apple_tv';
  env: 'development' | 'production';
  failedAttempts: number;
  status: 'pending' | 'claimed' | 'consumed' | 'locked' | 'expired';
  claimedByUid?: string;
  displayMode?: 'household' | 'masjid';
  scheduleId?: string;
  handoffChannelId?: string;
  consumedGraceUntil?: number;
  expiresAt: number;
  expireAt: unknown;
  createdAt: number;
}

export interface TvPairingCodeIndex {
  code: string;
  sessionId: string;
  env: 'development' | 'production';
  expiresAt: number;
  expireAt: unknown;
}

export interface TvChannelRecord {
  channelId: string;
  ownerUid: string;
  scheduleId: string;
  tvDeviceId: string;
  tvPlatform: 'android_tv' | 'apple_tv';
  env: 'development' | 'production';
  tokenHash: string;
  revoked: boolean;
  createdAt: number;
  lastPolledAt: number;
}

export interface SharedDisplaySchedule {
  id: string;
  ownerUid: string;
  displayMode: 'household' | 'masjid';
  displayTitle: string;
  location: {
    name: string;
    country: string;
    latitude: number;
    longitude: number;
    timeZone?: string;
    recommendedMethod: string;
  };
  prayerMethod: string;
  asrMadhab: 'shafi' | 'hanafi';
  prayerOffsets: {
    fajr: number;
    dhuhr: number;
    asr: number;
    maghrib: number;
    isha: number;
  };
  hijriOffsetDays: number;
  iqamahOffsetsMinutes?: {
    fajr: number;
    dhuhr: number;
    asr: number;
    maghrib: number;
    isha: number;
  };
  jumuahTime?: string;
  masjidNotice?: string;
  themeMode: 'dark' | 'oled' | 'mushaf' | 'elder';
  autoNightMode: boolean;
  elderComfort: boolean;
  channelRevokedVersion: number;
  updatedAt: number;
}

export type PublicSharedDisplaySchedule = Omit<SharedDisplaySchedule, 'ownerUid'>;
