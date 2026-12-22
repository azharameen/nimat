import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type {
  WatchAdapterCursor,
  WatchPrayerSyncPayload,
  WatchTasbeehDeltaPayload,
} from '../types/app';
import { adaptWatchTasbeehMessage } from '../utils/watchSyncAdapter';
import { getRuntimePlatform, isNativeCapacitor } from './nativePlatform';

export interface WatchBridgePlugin {
  pushPrayerSchedule(payload: WatchPrayerSyncPayload): Promise<{ synced: boolean }>;
  addListener(
    eventName: 'tasbeehUpdate',
    listenerFunc: (event: Record<string, unknown>) => void,
  ): Promise<PluginListenerHandle>;
}

const NimatWearBridge = registerPlugin<WatchBridgePlugin>('NimatWearBridge');
const NimatWatchBridge = registerPlugin<WatchBridgePlugin>('NimatWatchBridge');

const CURSOR_STORAGE_PREFIX = 'nimat_watch_cursor_v1_';

function getActiveWatchPlugin(): WatchBridgePlugin | null {
  if (!isNativeCapacitor()) return null;
  const platform = getRuntimePlatform();
  if (platform === 'android') return NimatWearBridge;
  if (platform === 'ios') return NimatWatchBridge;
  return null;
}

export function loadWatchCursor(deviceId: string): WatchAdapterCursor | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem(`${CURSOR_STORAGE_PREFIX}${deviceId}`);
    if (!raw) return undefined;
    return JSON.parse(raw) as WatchAdapterCursor;
  } catch {
    return undefined;
  }
}

export function saveWatchCursor(cursor: WatchAdapterCursor): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${CURSOR_STORAGE_PREFIX}${cursor.deviceId}`, JSON.stringify(cursor));
  } catch {
    // Ignore storage quota errors
  }
}

export async function pushPrayerScheduleToWatch(
  payload: WatchPrayerSyncPayload,
): Promise<boolean> {
  const plugin = getActiveWatchPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.pushPrayerSchedule(payload);
    return Boolean(res?.synced);
  } catch {
    return false;
  }
}

export async function subscribeWatchTasbeehUpdates(
  onPayload: (payload: WatchTasbeehDeltaPayload) => void,
): Promise<() => void> {
  const plugin = getActiveWatchPlugin();
  if (!plugin) return () => undefined;

  let handle: PluginListenerHandle | null = null;
  try {
    handle = await plugin.addListener('tasbeehUpdate', (raw) => {
      const deviceId =
        typeof raw.deviceId === 'string' && raw.deviceId.trim()
          ? raw.deviceId.trim()
          : getRuntimePlatform() === 'ios'
            ? 'watch_ios_default'
            : 'watch_wear_default';
      const dateKey =
        typeof raw.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dateKey)
          ? raw.dateKey
          : new Date().toISOString().slice(0, 10);

      const event: Parameters<typeof adaptWatchTasbeehMessage>[0] = {
        deviceId,
        dateKey,
        phraseRaw: typeof raw.phraseId === 'string' ? raw.phraseId : String(raw.phrase ?? ''),
        count: Number(raw.count ?? 0),
        delta: typeof raw.delta === 'number' ? raw.delta : undefined,
        resetEpoch: typeof raw.resetEpoch === 'number' ? raw.resetEpoch : undefined,
        dailyPhraseCounts:
          raw.dailyPhraseCounts && typeof raw.dailyPhraseCounts === 'object'
            ? (raw.dailyPhraseCounts as Record<string, number>)
            : undefined,
        timestampRaw: Number(raw.timestamp ?? raw.updatedAt ?? Date.now()),
      };

      const cursor = loadWatchCursor(deviceId);
      const { payload, nextCursor } = adaptWatchTasbeehMessage(event, cursor);
      if (nextCursor) {
        saveWatchCursor(nextCursor);
      }
      if (payload) {
        onPayload(payload);
      }
    });
  } catch {
    return () => undefined;
  }

  return () => {
    if (handle) {
      void handle.remove().catch(() => undefined);
    }
  };
}
