import { KeepAwake } from '@capacitor-community/keep-awake';
import { registerPlugin } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';

export type RuntimePlatform = 'web' | 'android' | 'ios' | 'desktop';

const HAPTICS_ENABLED_STORAGE_KEY = 'nimat_haptics_enabled_v1';

let globalHapticsEnabledCache: boolean | null = null;

export interface DeviceNotificationCapabilities {
  exactAlarmGranted: boolean;
  dndPolicyGranted: boolean;
  timeSensitiveGranted: boolean;
  dndActive: boolean;
  ringerMode: 'normal' | 'vibrate' | 'silent' | 'unknown';
  wifiSsid?: string;
}

interface NimatAlertBridgePlugin {
  getDeviceNotificationCapabilities(): Promise<DeviceNotificationCapabilities>;
  syncNotificationChannels?: (options: { bypassDnd: boolean }) => Promise<{ synced: boolean }>;
  applyMasjidAutoSilence?: (options?: {
    restoreAtMs?: number;
    masjidName?: string;
  }) => Promise<{ applied: boolean; reason?: string }>;
  restoreDeviceSound?: () => Promise<{ restored: boolean }>;
  reconcileMasjidAutoSilence?: () => Promise<{ restored: boolean }>;
  openExactAlarmSettings?: () => Promise<void>;
  openDndPolicySettings?: () => Promise<void>;
  openAppNotificationSettings?: () => Promise<void>;
}

const NimatAlertBridge = registerPlugin<NimatAlertBridgePlugin>('NimatAlertBridge');

interface CapacitorLike {
  isNativePlatform?: () => unknown;
  getPlatform?: () => unknown;
}

function getWindowRecord(): Record<string, unknown> | null {
  if (typeof window === 'undefined' || window === null) {
    return null;
  }
  return window as unknown as Record<string, unknown>;
}

function getCapacitorGlobal(): CapacitorLike | null {
  const win = getWindowRecord();
  if (!win) return null;
  const raw = win.Capacitor;
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  return raw as CapacitorLike;
}

export function isNativeCapacitor(): boolean {
  const cap = getCapacitorGlobal();
  if (!cap || typeof cap.isNativePlatform !== 'function') {
    return false;
  }
  try {
    return cap.isNativePlatform() === true;
  } catch {
    return false;
  }
}

export function isTauriDesktop(): boolean {
  const win = getWindowRecord();
  if (!win) return false;
  return '__TAURI_INTERNALS__' in win || '__TAURI__' in win;
}

export function getRuntimePlatform(): RuntimePlatform {
  if (isTauriDesktop()) {
    return 'desktop';
  }
  if (isNativeCapacitor()) {
    const cap = getCapacitorGlobal();
    if (cap && typeof cap.getPlatform === 'function') {
      try {
        const platform = cap.getPlatform();
        if (platform === 'android') return 'android';
        if (platform === 'ios') return 'ios';
      } catch {
        // Fallback below
      }
    }
  }
  return 'web';
}

export function isGlobalHapticsEnabled(): boolean {
  if (globalHapticsEnabledCache !== null) {
    return globalHapticsEnabledCache;
  }
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(HAPTICS_ENABLED_STORAGE_KEY);
    globalHapticsEnabledCache = raw === '0' ? false : true;
    return globalHapticsEnabledCache;
  } catch {
    return true;
  }
}

export function setGlobalHapticsEnabled(enabled: boolean): void {
  globalHapticsEnabledCache = enabled;
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HAPTICS_ENABLED_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}

export async function triggerNativeHaptic(
  kind: 'light' | 'medium' | 'success' = 'light',
): Promise<void> {
  if (!isGlobalHapticsEnabled()) {
    return;
  }

  if (isNativeCapacitor()) {
    try {
      if (kind === 'success') {
        await Haptics.notification({ type: NotificationType.Success });
      } else {
        await Haptics.impact({
          style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light,
        });
      }
      return;
    } catch {
      // Fall through to Web Vibration API if plugin is unavailable
    }
  }

  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(kind === 'success' ? [30, 50, 30] : kind === 'medium' ? 14 : 8);
    } catch {
      // Ignore on unsupported browsers
    }
  }
}

export async function syncNativeStatusBar(isDark: boolean): Promise<void> {
  if (!isNativeCapacitor()) return;
  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
  } catch {
    // Non-fatal on platforms without StatusBar control
  }
}

function getTauriInvoke(): ((cmd: string, args?: unknown) => Promise<unknown>) | null {
  if (!isTauriDesktop()) return null;
  const win = getWindowRecord();
  const internals = win?.__TAURI_INTERNALS__;
  if (
    typeof internals !== 'object' ||
    internals === null ||
    typeof (internals as { invoke?: unknown }).invoke !== 'function'
  ) {
    return null;
  }
  return (internals as { invoke: (cmd: string, args?: unknown) => Promise<unknown> }).invoke;
}

export async function getDesktopNotificationPermission(): Promise<NotificationPermission> {
  const invoke = getTauriInvoke();
  if (!invoke) return 'default';
  try {
    const granted = await invoke('plugin:notification|is_permission_granted');
    return granted === true ? 'granted' : 'default';
  } catch {
    return 'default';
  }
}

export async function requestDesktopNotificationPermission(): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    const alreadyGranted = await invoke('plugin:notification|is_permission_granted');
    if (alreadyGranted === true) return true;
    const requested = await invoke('plugin:notification|request_permission');
    return requested === 'granted' || requested === true;
  } catch {
    return false;
  }
}

export async function dispatchDesktopNotification(
  title: string,
  body: string,
  options?: { silent?: boolean },
): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    const allowed = await requestDesktopNotificationPermission();
    if (!allowed) {
      return false;
    }
    await invoke('plugin:notification|notify', {
      options: {
        title,
        body,
        ...(options?.silent ? { silent: true } : {}),
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function updateDesktopTrayTooltip(tooltip: string): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    await invoke('update_tray_countdown', { tooltip: tooltip.slice(0, 120) });
    return true;
  } catch {
    return false;
  }
}

export async function startDesktopGoogleOAuthPkce(clientId: string): Promise<string> {
  const invoke = getTauriInvoke();
  if (!invoke) {
    throw new Error('Desktop OAuth bridge is unavailable outside the Tauri desktop runtime.');
  }
  const result = await invoke('start_google_oauth_pkce', { clientId: clientId.trim() });
  if (typeof result !== 'string' || !result.trim()) {
    throw new Error('Desktop Google Sign-In did not return a valid ID token.');
  }
  return result.trim();
}

export async function getNativeNotificationCapabilities(): Promise<DeviceNotificationCapabilities | null> {
  if (!isNativeCapacitor()) return null;
  try {
    return await NimatAlertBridge.getDeviceNotificationCapabilities();
  } catch {
    return null;
  }
}

export async function syncNativeNotificationChannels(bypassDnd: boolean): Promise<void> {
  if (getRuntimePlatform() !== 'android') return;
  try {
    await NimatAlertBridge.syncNotificationChannels?.({ bypassDnd });
  } catch {
    // Non-fatal
  }
}

export async function applyMasjidAutoSilenceDevice(options?: {
  restoreAtMs?: number;
  masjidName?: string;
}): Promise<boolean> {
  if (getRuntimePlatform() !== 'android') return false;
  try {
    const res = await NimatAlertBridge.applyMasjidAutoSilence?.(options);
    return Boolean(res?.applied);
  } catch {
    return false;
  }
}

export async function restoreDeviceSoundAfterMasjid(): Promise<boolean> {
  if (getRuntimePlatform() !== 'android') return false;
  try {
    const res = await NimatAlertBridge.restoreDeviceSound?.();
    return Boolean(res?.restored);
  } catch {
    return false;
  }
}

export async function reconcileMasjidAutoSilence(): Promise<boolean> {
  if (getRuntimePlatform() !== 'android') return false;
  try {
    const res = await NimatAlertBridge.reconcileMasjidAutoSilence?.();
    return Boolean(res?.restored);
  } catch {
    return false;
  }
}

export async function openNativeExactAlarmSettings(): Promise<boolean> {
  if (getRuntimePlatform() !== 'android') return false;
  try {
    await NimatAlertBridge.openExactAlarmSettings?.();
    return true;
  } catch {
    return false;
  }
}

export async function openNativeDndPolicySettings(): Promise<boolean> {
  const platform = getRuntimePlatform();
  if (platform === 'android') {
    try {
      await NimatAlertBridge.openDndPolicySettings?.();
      return true;
    } catch {
      return false;
    }
  }
  if (platform === 'ios') {
    try {
      await NimatAlertBridge.openAppNotificationSettings?.();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function syncAppBadgeCount(count: number): Promise<void> {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0 && typeof nav.setAppBadge === 'function') {
      await nav.setAppBadge(count);
    } else if (count <= 0 && typeof nav.clearAppBadge === 'function') {
      await nav.clearAppBadge();
    }
  } catch {
    // Non-fatal on browsers without Badging API
  }
}

export function downloadIcsFile(filename: string, content: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

export async function setScreenKeepAwake(enabled: boolean): Promise<void> {
  if (!isNativeCapacitor()) return;
  try {
    if (enabled) {
      await KeepAwake.keepAwake();
    } else {
      await KeepAwake.allowSleep();
    }
  } catch {
    // Non-fatal if device/OS disallows wake lock
  }
}

export async function shareNativeText(options: {
  title: string;
  text: string;
  dialogTitle?: string;
}): Promise<boolean> {
  if (isNativeCapacitor()) {
    try {
      await Share.share({
        title: options.title,
        text: options.text,
        dialogTitle: options.dialogTitle ?? 'Share from Nimat',
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    await navigator.share({
      title: options.title,
      text: options.text,
    });
    return true;
  }

  return false;
}
