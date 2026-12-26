import { registerPlugin } from '@capacitor/core';
import type {
  HealthCapabilities,
  HealthDailyRecord,
  HealthMetricKey,
  HealthPermissionState,
} from '../types/health';
import { getRuntimePlatform, isNativeCapacitor } from './nativePlatform';

interface NativeHealthSnapshotResponse {
  steps?: number;
  hydrationMl?: number;
  sleepMinutes?: number;
  heartRateBpm?: number | null;
  activeCaloriesKcal?: number;
}

interface NativeHealthPermissionsResponse {
  available: boolean;
  connected: boolean;
  unavailableReason?: string;
  permissions?: Partial<Record<HealthMetricKey, HealthPermissionState>>;
}

interface NimatHealthBridgePlugin {
  getCapabilities(): Promise<NativeHealthPermissionsResponse>;
  requestPermissions(): Promise<NativeHealthPermissionsResponse>;
  readTodaySnapshot(options: { dateKey: string }): Promise<NativeHealthSnapshotResponse>;
  writeHydration(options: { amountMl: number }): Promise<{ written: boolean }>;
  openHealthSettings(): Promise<{ opened: boolean }>;
}

const NimatHealthBridge = registerPlugin<NimatHealthBridgePlugin>('NimatHealthBridge');

function emptyPermissions(state: HealthPermissionState): Record<HealthMetricKey, HealthPermissionState> {
  return {
    steps: state,
    hydration: state,
    sleep: state,
    sitting: 'granted', // Sitting break timer runs locally on every device
    heartRate: state,
    activeCalories: state,
  };
}

function normalizePermissions(
  raw?: Partial<Record<HealthMetricKey, HealthPermissionState>>,
  fallback: HealthPermissionState = 'not_determined',
): Record<HealthMetricKey, HealthPermissionState> {
  return {
    steps: raw?.steps ?? fallback,
    hydration: raw?.hydration ?? fallback,
    sleep: raw?.sleep ?? fallback,
    sitting: 'granted',
    heartRate: raw?.heartRate ?? fallback,
    activeCalories: raw?.activeCalories ?? fallback,
  };
}

export async function getHealthCapabilities(): Promise<HealthCapabilities> {
  const platform = getRuntimePlatform();

  if (platform === 'android' || platform === 'ios') {
    const provider = platform === 'android' ? 'health_connect' : 'healthkit';
    try {
      const res = await NimatHealthBridge.getCapabilities();
      return {
        platform,
        provider,
        available: Boolean(res.available),
        connected: Boolean(res.connected),
        unavailableReason: res.unavailableReason,
        permissions: normalizePermissions(
          res.permissions,
          res.available ? 'not_determined' : 'unavailable',
        ),
      };
    } catch {
      return {
        platform,
        provider,
        available: false,
        connected: false,
        unavailableReason:
          platform === 'android'
            ? 'Health Connect is not installed or ready on this device yet. You can still log locally.'
            : 'Apple HealthKit is unavailable on this device. You can still log locally.',
        permissions: emptyPermissions('unavailable'),
      };
    }
  }

  return {
    platform,
    provider: 'manual',
    available: false,
    connected: false,
    unavailableReason:
      platform === 'desktop'
        ? 'Desktop browsers do not expose OS health stores. Track locally here or connect via Nimat on Android/iOS.'
        : 'Web browsers do not grant direct access to Health Connect or Apple HealthKit. Track locally here or connect on the mobile app.',
    permissions: emptyPermissions('unavailable'),
  };
}

export async function requestHealthPermissions(): Promise<HealthCapabilities> {
  const platform = getRuntimePlatform();
  if (!isNativeCapacitor() || (platform !== 'android' && platform !== 'ios')) {
    return getHealthCapabilities();
  }
  const provider = platform === 'android' ? 'health_connect' : 'healthkit';
  try {
    const res = await NimatHealthBridge.requestPermissions();
    return {
      platform,
      provider,
      available: Boolean(res.available),
      connected: Boolean(res.connected),
      unavailableReason: res.unavailableReason,
      permissions: normalizePermissions(
        res.permissions,
        res.available ? 'not_determined' : 'unavailable',
      ),
    };
  } catch {
    return getHealthCapabilities();
  }
}

export async function readTodayHealthSnapshot(
  dateKey: string,
): Promise<Partial<Omit<HealthDailyRecord, 'dateKey'>> | null> {
  const platform = getRuntimePlatform();
  if (!isNativeCapacitor() || (platform !== 'android' && platform !== 'ios')) {
    return null;
  }
  try {
    const res = await NimatHealthBridge.readTodaySnapshot({ dateKey });
    if (!res || typeof res !== 'object') return null;
    const patch: Partial<Omit<HealthDailyRecord, 'dateKey'>> = {
      source: platform === 'android' ? 'health_connect' : 'healthkit',
    };
    if (typeof res.steps === 'number' && Number.isFinite(res.steps)) patch.steps = res.steps;
    if (typeof res.hydrationMl === 'number' && Number.isFinite(res.hydrationMl)) {
      patch.hydrationMl = res.hydrationMl;
    }
    if (typeof res.sleepMinutes === 'number' && Number.isFinite(res.sleepMinutes)) {
      patch.sleepMinutes = res.sleepMinutes;
    }
    if (res.heartRateBpm === null || (typeof res.heartRateBpm === 'number' && Number.isFinite(res.heartRateBpm))) {
      patch.heartRateBpm = res.heartRateBpm;
    }
    if (typeof res.activeCaloriesKcal === 'number' && Number.isFinite(res.activeCaloriesKcal)) {
      patch.activeCaloriesKcal = res.activeCaloriesKcal;
    }
    return patch;
  } catch {
    return null;
  }
}

export async function writeHydrationToDeviceHealth(amountMl: number): Promise<boolean> {
  if (!isNativeCapacitor() || amountMl <= 0) return false;
  try {
    const res = await NimatHealthBridge.writeHydration({ amountMl: Math.round(amountMl) });
    return Boolean(res?.written);
  } catch {
    return false;
  }
}

export async function openPlatformHealthSettings(): Promise<boolean> {
  if (!isNativeCapacitor()) return false;
  try {
    const res = await NimatHealthBridge.openHealthSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function sendLocalHealthNudgeNotification(
  title: string,
  body: string,
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  try {
    if (Notification.permission === 'granted') {
      new Notification(title, { body, tag: 'nimat-health-nudge' });
      return true;
    }
    if (Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        new Notification(title, { body, tag: 'nimat-health-nudge' });
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}
