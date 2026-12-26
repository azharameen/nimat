export type HealthPlatformSource = 'health_connect' | 'healthkit' | 'manual' | 'none';

export type HealthMetricKey =
  | 'steps'
  | 'hydration'
  | 'sleep'
  | 'sitting'
  | 'heartRate'
  | 'activeCalories';

export type HealthPermissionState =
  | 'granted'
  | 'denied'
  | 'not_determined'
  | 'unavailable';

export interface HealthCapabilities {
  platform: 'android' | 'ios' | 'web' | 'desktop';
  provider: 'health_connect' | 'healthkit' | 'manual';
  available: boolean;
  connected: boolean;
  unavailableReason?: string;
  permissions: Record<HealthMetricKey, HealthPermissionState>;
}

export interface HealthDailyRecord {
  dateKey: string;
  steps: number;
  hydrationMl: number;
  sleepMinutes: number;
  sittingMinutesToday: number;
  heartRateBpm: number | null;
  activeCaloriesKcal: number;
  source: HealthPlatformSource;
  updatedAtMs: number;
}

export interface HealthGoals {
  dailySteps: number;
  dailyWaterMl: number;
  dailySleepHours: number;
  sittingBreakMinutes: number;
}

export interface HealthAlertPrefs {
  hydrationAlertsEnabled: boolean;
  hydrationIntervalMinutes: number;
  pauseHydrationDuringFast: boolean;
  sittingAlertsEnabled: boolean;
  sittingAlertThresholdMinutes: number;
  syncOnOpen: boolean;
}

export interface HealthSittingState {
  anchorAtMs: number;
  isTracking: boolean;
  lastBreakAtMs: number;
}

export interface LocalHealthVault {
  version: 1;
  goals: HealthGoals;
  alerts: HealthAlertPrefs;
  sitting: HealthSittingState;
  recordsByDate: Record<string, HealthDailyRecord>;
  lastSyncedAtMs: number;
  connectedProvider: 'health_connect' | 'healthkit' | 'none';
}

export interface HealthDuaSuggestion {
  id: string;
  reasonLabel: string;
  duaId: string;
  title: string;
  arabic: string;
  transliteration: string;
  translation: string;
  source: string;
  grade: string;
  repeatCount: number;
  tasbeeh: {
    arabic: string;
    label: string;
    targetCount: number;
    source: string;
  };
}
