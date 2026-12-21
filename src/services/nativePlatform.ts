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
