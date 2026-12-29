import type {
  HealthAlertPrefs,
  HealthDailyRecord,
  HealthGoals,
  HealthPlatformSource,
  LocalHealthVault,
} from '../types/health';

export const LOCAL_HEALTH_VAULT_KEY = 'nimat_local_health_vault_v1';
const MAX_STORED_DAYS = 30;
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const DEFAULT_HEALTH_GOALS: HealthGoals = {
  dailySteps: 8000,
  dailyWaterMl: 2000,
  dailySleepHours: 7.5,
  sittingBreakMinutes: 60,
};

export const DEFAULT_HEALTH_ALERT_PREFS: HealthAlertPrefs = {
  hydrationAlertsEnabled: true,
  hydrationIntervalMinutes: 90,
  pauseHydrationDuringFast: true,
  sittingAlertsEnabled: true,
  sittingAlertThresholdMinutes: 60,
  syncOnOpen: true,
};

const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Never allow one subscriber failure to break others
    }
  });
}

export function subscribeLocalHealthVault(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_HEALTH_VAULT_KEY) listener();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function clampFloat(raw: unknown, fallback: number, min: number, max: number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(min, Math.min(max, num));
  return Math.round(clamped * 2) / 2;
}

export function sanitizeHealthSource(raw: unknown): HealthPlatformSource {
  if (raw === 'health_connect' || raw === 'healthkit' || raw === 'manual') return raw;
  return 'none';
}

export function createEmptyDailyRecord(dateKey: string, nowMs = Date.now()): HealthDailyRecord {
  return {
    dateKey: DATE_KEY_RE.test(dateKey) ? dateKey : '1970-01-01',
    steps: 0,
    hydrationMl: 0,
    sleepMinutes: 0,
    sittingMinutesToday: 0,
    heartRateBpm: null,
    activeCaloriesKcal: 0,
    source: 'none',
    updatedAtMs: Math.max(0, Math.round(nowMs)),
  };
}

export function sanitizeHealthDailyRecord(
  dateKey: string,
  raw: unknown,
  fallbackNowMs = Date.now(),
): HealthDailyRecord {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const hrRaw = obj.heartRateBpm;
  const heartRateBpm =
    hrRaw === null || hrRaw === undefined || hrRaw === ''
      ? null
      : clampInt(hrRaw, 0, 30, 240) || null;

  return {
    dateKey: DATE_KEY_RE.test(dateKey) ? dateKey : '1970-01-01',
    steps: clampInt(obj.steps, 0, 0, 200_000),
    hydrationMl: clampInt(obj.hydrationMl, 0, 0, 15_000),
    sleepMinutes: clampInt(obj.sleepMinutes, 0, 0, 1_440),
    sittingMinutesToday: clampInt(obj.sittingMinutesToday, 0, 0, 1_440),
    heartRateBpm,
    activeCaloriesKcal: clampInt(obj.activeCaloriesKcal, 0, 0, 20_000),
    source: sanitizeHealthSource(obj.source),
    updatedAtMs: clampInt(obj.updatedAtMs, fallbackNowMs, 0, Number.MAX_SAFE_INTEGER),
  };
}

export function sanitizeHealthGoals(raw: unknown): HealthGoals {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    dailySteps: clampInt(obj.dailySteps, DEFAULT_HEALTH_GOALS.dailySteps, 1000, 50_000),
    dailyWaterMl: clampInt(obj.dailyWaterMl, DEFAULT_HEALTH_GOALS.dailyWaterMl, 500, 6_000),
    dailySleepHours: clampFloat(obj.dailySleepHours, DEFAULT_HEALTH_GOALS.dailySleepHours, 4, 12),
    sittingBreakMinutes: clampInt(
      obj.sittingBreakMinutes,
      DEFAULT_HEALTH_GOALS.sittingBreakMinutes,
      20,
      180,
    ),
  };
}

export function sanitizeHealthAlertPrefs(raw: unknown): HealthAlertPrefs {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    hydrationAlertsEnabled:
      typeof obj.hydrationAlertsEnabled === 'boolean'
        ? obj.hydrationAlertsEnabled
        : DEFAULT_HEALTH_ALERT_PREFS.hydrationAlertsEnabled,
    hydrationIntervalMinutes: clampInt(
      obj.hydrationIntervalMinutes,
      DEFAULT_HEALTH_ALERT_PREFS.hydrationIntervalMinutes,
      30,
      240,
    ),
    pauseHydrationDuringFast:
      typeof obj.pauseHydrationDuringFast === 'boolean'
        ? obj.pauseHydrationDuringFast
        : DEFAULT_HEALTH_ALERT_PREFS.pauseHydrationDuringFast,
    sittingAlertsEnabled:
      typeof obj.sittingAlertsEnabled === 'boolean'
        ? obj.sittingAlertsEnabled
        : DEFAULT_HEALTH_ALERT_PREFS.sittingAlertsEnabled,
    sittingAlertThresholdMinutes: clampInt(
      obj.sittingAlertThresholdMinutes,
      DEFAULT_HEALTH_ALERT_PREFS.sittingAlertThresholdMinutes,
      20,
      180,
    ),
    syncOnOpen:
      typeof obj.syncOnOpen === 'boolean'
        ? obj.syncOnOpen
        : DEFAULT_HEALTH_ALERT_PREFS.syncOnOpen,
  };
}

export function createDefaultHealthVault(nowMs = Date.now()): LocalHealthVault {
  return {
    version: 1,
    goals: { ...DEFAULT_HEALTH_GOALS },
    alerts: { ...DEFAULT_HEALTH_ALERT_PREFS },
    sitting: {
      anchorAtMs: nowMs,
      isTracking: false,
      lastBreakAtMs: nowMs,
    },
    recordsByDate: {},
    lastSyncedAtMs: 0,
    connectedProvider: 'none',
  };
}

export function sanitizeHealthVault(raw: unknown, nowMs = Date.now()): LocalHealthVault {
  if (!raw || typeof raw !== 'object') {
    return createDefaultHealthVault(nowMs);
  }
  const obj = raw as Record<string, unknown>;
  const sittingObj =
    obj.sitting && typeof obj.sitting === 'object' ? (obj.sitting as Record<string, unknown>) : {};
  const recordsRaw =
    obj.recordsByDate && typeof obj.recordsByDate === 'object'
      ? (obj.recordsByDate as Record<string, unknown>)
      : {};

  const validKeys = Object.keys(recordsRaw)
    .filter((k) => DATE_KEY_RE.test(k))
    .sort()
    .slice(-MAX_STORED_DAYS);

  const recordsByDate: Record<string, HealthDailyRecord> = {};
  for (const key of validKeys) {
    recordsByDate[key] = sanitizeHealthDailyRecord(key, recordsRaw[key], nowMs);
  }

  const provider =
    obj.connectedProvider === 'health_connect' || obj.connectedProvider === 'healthkit'
      ? obj.connectedProvider
      : 'none';

  return {
    version: 1,
    goals: sanitizeHealthGoals(obj.goals),
    alerts: sanitizeHealthAlertPrefs(obj.alerts),
    sitting: {
      anchorAtMs: clampInt(sittingObj.anchorAtMs, nowMs, 0, Number.MAX_SAFE_INTEGER),
      isTracking: typeof sittingObj.isTracking === 'boolean' ? sittingObj.isTracking : false,
      lastBreakAtMs: clampInt(sittingObj.lastBreakAtMs, nowMs, 0, Number.MAX_SAFE_INTEGER),
    },
    recordsByDate,
    lastSyncedAtMs: clampInt(obj.lastSyncedAtMs, 0, 0, Number.MAX_SAFE_INTEGER),
    connectedProvider: provider,
  };
}

export function loadLocalHealthVault(): LocalHealthVault {
  if (typeof window === 'undefined') return createDefaultHealthVault();
  try {
    const raw = window.localStorage.getItem(LOCAL_HEALTH_VAULT_KEY);
    if (!raw) return createDefaultHealthVault();
    return sanitizeHealthVault(JSON.parse(raw));
  } catch {
    return createDefaultHealthVault();
  }
}

export function saveLocalHealthVault(vault: LocalHealthVault): LocalHealthVault {
  const sanitized = sanitizeHealthVault(vault);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_HEALTH_VAULT_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota errors safely
    }
  }
  notifyListeners();
  return sanitized;
}

export function upsertDailyHealthRecord(
  vault: LocalHealthVault,
  dateKey: string,
  patch: Partial<Omit<HealthDailyRecord, 'dateKey'>>,
  nowMs = Date.now(),
): LocalHealthVault {
  const existing = vault.recordsByDate[dateKey] ?? createEmptyDailyRecord(dateKey, nowMs);
  const nextRecord = sanitizeHealthDailyRecord(
    dateKey,
    {
      ...existing,
      ...patch,
      source: patch.source ?? (existing.source === 'none' ? 'manual' : existing.source),
      updatedAtMs: nowMs,
    },
    nowMs,
  );
  return saveLocalHealthVault({
    ...vault,
    recordsByDate: {
      ...vault.recordsByDate,
      [dateKey]: nextRecord,
    },
  });
}

export function clearLocalHealthVault(): LocalHealthVault {
  const fresh = createDefaultHealthVault();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(LOCAL_HEALTH_VAULT_KEY);
    } catch {
      // Non-fatal
    }
  }
  notifyListeners();
  return fresh;
}

export function serializeHealthVaultExport(vault: LocalHealthVault): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      privacyNote: 'Local device export from Nimat. Zero health data is stored in the cloud.',
      vault: sanitizeHealthVault(vault),
    },
    null,
    2,
  );
}
