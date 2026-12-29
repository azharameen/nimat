import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore';
import { APP_VERSION } from '../utils/appVersion';
import { toSafeFirestoreId } from '../utils/syncStateSanitizers';
import {
  getDefaultCapabilitiesForTier,
  getDefaultSyncCategoriesForTier,
} from '../utils/watchSyncAdapter';
import type {
  DeviceCapability,
  LinkedDeviceRecord,
  PlatformTier,
  SyncCategoryKey,
  SyncConnectionState,
  SyncTransport,
} from '../types/app';
import {
  db,
  handleFirestoreError,
  isFirestoreDegraded,
  isInternalAssertionFirestoreError,
  isOfflineOrUnavailableFirestoreError,
  OperationType,
} from './firebase';
import { getRuntimePlatform } from './nativePlatform';

const CURRENT_DEVICE_ID_KEY = 'nimat_device_id_v1';
const CURRENT_DEVICE_NAME_KEY = 'nimat_device_name_v1';

export function getOrCreateCurrentDeviceId(): string {
  if (typeof window === 'undefined') return 'device_server_01';
  try {
    const existing = localStorage.getItem(CURRENT_DEVICE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(CURRENT_DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function getStoredCurrentDeviceName(): string {
  const platform = getRuntimePlatform();
  const fallback =
    platform === 'android'
      ? 'Android Phone'
      : platform === 'ios'
        ? 'iPhone / iPad'
        : platform === 'desktop'
          ? 'Nimat Desktop'
          : 'Web Browser';
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = localStorage.getItem(CURRENT_DEVICE_NAME_KEY);
    if (stored && stored.trim().length > 0) return stored.trim().slice(0, 60);
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

export function setStoredCurrentDeviceName(name: string): string {
  const clean = name.trim().slice(0, 60) || getStoredCurrentDeviceName();
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CURRENT_DEVICE_NAME_KEY, clean);
    } catch {
      // Ignore storage errors
    }
  }
  return clean;
}

export function detectCurrentPlatformTier(): PlatformTier {
  const runtime = getRuntimePlatform();
  if (runtime === 'android') return 'android';
  if (runtime === 'ios') return 'ios';
  if (runtime === 'desktop') {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent.toLowerCase();
      if (ua.includes('mac')) return 'desktop_mac';
      if (ua.includes('linux')) return 'desktop_linux';
    }
    return 'desktop_win';
  }
  return 'web_pwa';
}

export function buildLocalCurrentDeviceRecord(
  uid: string | null,
  overrides?: {
    deviceName?: string;
    syncCategories?: Partial<Record<SyncCategoryKey, boolean>>;
    connectionState?: SyncConnectionState;
  },
): LinkedDeviceRecord {
  const tier = detectCurrentPlatformTier();
  const now = Date.now();
  const baseCategories = getDefaultSyncCategoriesForTier(tier);
  return {
    id: getOrCreateCurrentDeviceId(),
    ownerId: uid ?? 'local',
    deviceName: (overrides?.deviceName ?? getStoredCurrentDeviceName()).slice(0, 60),
    platformTier: tier,
    appVersion: APP_VERSION.slice(0, 32),
    syncTransport: 'cloud_firestore',
    pairingMode: 'account',
    connectionState:
      overrides?.connectionState ??
      (isFirestoreDegraded()
        ? 'degraded_firestore'
        : uid
          ? typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'synced_cached'
            : 'connected_live'
          : 'standalone_offline'),
    capabilities: getDefaultCapabilitiesForTier(tier),
    syncCategories: {
      ...baseCategories,
      ...(overrides?.syncCategories ?? {}),
    },
    revoked: false,
    lastSyncedAt: now,
    createdAt: now,
    updatedAt: now,
  };
}

function toMillisSafe(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val) {
    const fn = (val as { toMillis?: unknown }).toMillis;
    if (typeof fn === 'function') {
      try {
        return Number((val as Timestamp).toMillis()) || fallback;
      } catch {
        return fallback;
      }
    }
  }
  return fallback;
}

function mapLinkedDeviceDoc(docSnap: QueryDocumentSnapshot<DocumentData>): LinkedDeviceRecord {
  const raw = docSnap.data();
  const tier = (
    typeof raw.platformTier === 'string' ? raw.platformTier : 'web_pwa'
  ) as PlatformTier;
  const now = Date.now();
  const defaultCats = getDefaultSyncCategoriesForTier(tier);
  const rawCats =
    raw.syncCategories &&
    typeof raw.syncCategories === 'object' &&
    !Array.isArray(raw.syncCategories)
      ? (raw.syncCategories as Record<string, unknown>)
      : {};
  const syncCategories: Record<SyncCategoryKey, boolean> = {
    prayerSchedule:
      typeof rawCats.prayerSchedule === 'boolean'
        ? rawCats.prayerSchedule
        : defaultCats.prayerSchedule,
    tasbeehAndAdhkar:
      typeof rawCats.tasbeehAndAdhkar === 'boolean'
        ? rawCats.tasbeehAndAdhkar
        : defaultCats.tasbeehAndAdhkar,
    salahAndFastingLogs:
      typeof rawCats.salahAndFastingLogs === 'boolean'
        ? rawCats.salahAndFastingLogs
        : defaultCats.salahAndFastingLogs,
    quranPosition:
      typeof rawCats.quranPosition === 'boolean'
        ? rawCats.quranPosition
        : defaultCats.quranPosition,
    hifzAndBookmarks:
      typeof rawCats.hifzAndBookmarks === 'boolean'
        ? rawCats.hifzAndBookmarks
        : defaultCats.hifzAndBookmarks,
    preferencesAndTheme:
      typeof rawCats.preferencesAndTheme === 'boolean'
        ? rawCats.preferencesAndTheme
        : defaultCats.preferencesAndTheme,
    tvScheduleBoard:
      typeof rawCats.tvScheduleBoard === 'boolean'
        ? rawCats.tvScheduleBoard
        : defaultCats.tvScheduleBoard,
  };

  return {
    id: docSnap.id,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : '',
    deviceName:
      typeof raw.deviceName === 'string' && raw.deviceName.trim()
        ? raw.deviceName.trim().slice(0, 60)
        : 'Linked Device',
    platformTier: tier,
    appVersion: typeof raw.appVersion === 'string' ? raw.appVersion.slice(0, 32) : '1.0.0',
    syncTransport: (typeof raw.syncTransport === 'string'
      ? raw.syncTransport
      : 'cloud_firestore') as SyncTransport,
    pairingMode: (typeof raw.pairingMode === 'string' ? raw.pairingMode : 'account') as
      | 'account'
      | 'tethered'
      | 'household_tv'
      | 'masjid_tv',
    connectionState: (typeof raw.connectionState === 'string'
      ? raw.connectionState
      : 'synced_cached') as SyncConnectionState,
    capabilities: Array.isArray(raw.capabilities)
      ? raw.capabilities.filter((c): c is DeviceCapability => typeof c === 'string').slice(0, 12)
      : getDefaultCapabilitiesForTier(tier),
    syncCategories,
    ...(typeof raw.hostDeviceId === 'string' ? { hostDeviceId: raw.hostDeviceId } : {}),
    ...(typeof raw.scheduleId === 'string' ? { scheduleId: raw.scheduleId } : {}),
    ...(typeof raw.channelId === 'string' ? { channelId: raw.channelId } : {}),
    revoked: raw.revoked === true,
    lastSyncedAt: typeof raw.lastSyncedAt === 'number' ? raw.lastSyncedAt : now,
    createdAt: toMillisSafe(raw.createdAt, now),
    updatedAt: toMillisSafe(raw.updatedAt, now),
  };
}

export async function listLinkedDevicesCloud(uid: string): Promise<LinkedDeviceRecord[]> {
  if (!uid || isFirestoreDegraded()) return [];
  const path = `users/${uid}/devices`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'devices'), orderBy('updatedAt', 'desc'), limit(20)),
    );
    return snap.docs.map(mapLinkedDeviceDoc);
  } catch (error) {
    if (isOfflineOrUnavailableFirestoreError(error) || isInternalAssertionFirestoreError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertLinkedDeviceCloud(
  uid: string,
  record: LinkedDeviceRecord,
): Promise<void> {
  if (!uid || isFirestoreDegraded()) return;
  const safeId = toSafeFirestoreId(record.id);
  const path = `users/${uid}/devices/${safeId}`;
  const ref = doc(db, 'users', uid, 'devices', safeId);
  try {
    const existing = await getDoc(ref);
    const basePayload = {
      id: safeId,
      ownerId: uid,
      deviceName: record.deviceName.trim().slice(0, 60) || 'Nimat Device',
      platformTier: record.platformTier,
      appVersion: record.appVersion.slice(0, 32),
      syncTransport: record.syncTransport,
      pairingMode: record.pairingMode,
      connectionState: record.connectionState,
      capabilities: record.capabilities.slice(0, 12),
      syncCategories: record.syncCategories,
      ...(record.hostDeviceId ? { hostDeviceId: record.hostDeviceId.slice(0, 64) } : {}),
      ...(record.scheduleId ? { scheduleId: record.scheduleId.slice(0, 64) } : {}),
      ...(record.channelId ? { channelId: record.channelId.slice(0, 64) } : {}),
      revoked: Boolean(record.revoked),
      lastSyncedAt: Math.max(0, Math.floor(record.lastSyncedAt)),
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, basePayload);
    }
  } catch (error) {
    if (isOfflineOrUnavailableFirestoreError(error) || isInternalAssertionFirestoreError(error)) {
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteLinkedDeviceCloud(uid: string, deviceId: string): Promise<void> {
  if (!uid || isFirestoreDegraded()) return;
  const safeId = toSafeFirestoreId(deviceId);
  const path = `users/${uid}/devices/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'devices', safeId));
  } catch (error) {
    if (isOfflineOrUnavailableFirestoreError(error) || isInternalAssertionFirestoreError(error)) {
      return;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
