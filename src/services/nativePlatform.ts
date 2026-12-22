import { KeepAwake } from '@capacitor-community/keep-awake';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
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

export async function dispatchDesktopNotification(title: string, body: string): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  const win = getWindowRecord();
  const internals = win?.__TAURI_INTERNALS__;
  if (
    typeof internals !== 'object' ||
    internals === null ||
    typeof (internals as { invoke?: unknown }).invoke !== 'function'
  ) {
    return false;
  }
  try {
    const invoke = (internals as { invoke: (cmd: string, args?: unknown) => Promise<unknown> })
      .invoke;
    await invoke('plugin:notification|notify', {
      options: { title, body },
    });
    return true;
  } catch {
    return false;
  }
}

export async function updateDesktopTrayTooltip(tooltip: string): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  const win = getWindowRecord();
  const internals = win?.__TAURI_INTERNALS__;
  if (
    typeof internals !== 'object' ||
    internals === null ||
    typeof (internals as { invoke?: unknown }).invoke !== 'function'
  ) {
    return false;
  }
  try {
    const invoke = (internals as { invoke: (cmd: string, args?: unknown) => Promise<unknown> })
      .invoke;
    await invoke('update_tray_countdown', { tooltip: tooltip.slice(0, 120) });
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
