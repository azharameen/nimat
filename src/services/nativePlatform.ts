import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

export type RuntimePlatform = 'web' | 'android' | 'ios' | 'desktop';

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

export async function triggerNativeHaptic(
  kind: 'light' | 'medium' | 'success' = 'light',
): Promise<void> {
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
