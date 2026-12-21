import {
  getAnalytics,
  isSupported as isAnalyticsSupported,
  logEvent,
  setAnalyticsCollectionEnabled,
  type Analytics,
} from 'firebase/analytics';
import {
  getToken as getAppCheckToken,
  type AppCheck,
} from 'firebase/app-check';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getPerformance, trace, type FirebasePerformance } from 'firebase/performance';
import { FirebaseCrashlytics } from '@capacitor-firebase/crashlytics';
import { isNativeCapacitor } from './nativePlatform';
import type { AppTab, TelemetryErrorSource } from '../types/app';
import {
  app,
  auth,
  db,
  ensureAppCheckInitialized,
  getMeasurementId,
  handleFirestoreError,
  isFirestoreDegraded,
  isInternalAssertionFirestoreError,
  isOfflineOrUnavailableFirestoreError,
  markFirestoreDegraded,
  OperationType,
} from './firebase';
import { APP_VERSION } from '../utils/appVersion';

const TELEMETRY_OPT_OUT_KEY = 'noor_al_huda_telemetry_opt_out_v1';
const MAX_ERROR_REPORTS_PER_SESSION = 5;

let analyticsInstance: Analytics | null = null;
let performanceInstance: FirebasePerformance | null = null;
let appCheckInstance: AppCheck | null = null;
let initPromise: Promise<void> | null = null;
let listenersInstalled = false;

const reportedErrorSignatures = new Set<string>();
let sessionErrorReportCount = 0;

export function getTelemetryOptOut(): boolean {
  try {
    return localStorage.getItem(TELEMETRY_OPT_OUT_KEY) === 'true';
  } catch {
    return false;
  }
}

function applyCollectionFlags(optedOut: boolean): void {
  const enabled = !optedOut;
  if (analyticsInstance) {
    try {
      setAnalyticsCollectionEnabled(analyticsInstance, enabled);
    } catch {
      // Ignore analytics flag failures in restricted environments
    }
  }
  if (performanceInstance) {
    try {
      performanceInstance.dataCollectionEnabled = enabled;
      performanceInstance.instrumentationEnabled = enabled;
    } catch {
      // Ignore performance flag failures in restricted environments
    }
  }
  if (isNativeCapacitor()) {
    void FirebaseCrashlytics.setEnabled({ enabled }).catch(() => {
      // Ignore Crashlytics flag errors if native plugin is unavailable
    });
  }
}

export function setTelemetryOptOut(optOut: boolean): void {
  try {
    localStorage.setItem(TELEMETRY_OPT_OUT_KEY, optOut ? 'true' : 'false');
  } catch {
    // Ignore storage quota errors
  }
  applyCollectionFlags(optOut);
}

export async function initializeFirebaseTelemetry(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const optedOut = getTelemetryOptOut();

    // 1. Firebase App Check (Graceful capability gating on recaptchaSiteKey)
    appCheckInstance = ensureAppCheckInitialized();

    // 1b. Native Firebase Crashlytics (Android / iOS)
    if (isNativeCapacitor()) {
      void FirebaseCrashlytics.setEnabled({ enabled: !optedOut }).catch(() => {
        // Non-fatal if Crashlytics is unavailable on current build
      });
    }

    // 2. Firebase Performance Monitoring
    try {
      performanceInstance = getPerformance(app);
      performanceInstance.dataCollectionEnabled = !optedOut;
      performanceInstance.instrumentationEnabled = !optedOut;
    } catch {
      performanceInstance = null;
    }

    // 3. Firebase Analytics (Requires measurementId & browser support)
    const measurementId = getMeasurementId();
    if (measurementId) {
      try {
        const supported = await isAnalyticsSupported();
        if (supported) {
          analyticsInstance = getAnalytics(app);
          setAnalyticsCollectionEnabled(analyticsInstance, !optedOut);
        }
      } catch {
        analyticsInstance = null;
      }
    }
  })();

  return initPromise;
}

export async function getOptionalAppCheckToken(): Promise<string | null> {
  if (!appCheckInstance) return null;
  try {
    const result = await getAppCheckToken(appCheckInstance, false);
    return result?.token || null;
  } catch {
    return null;
  }
}

function sanitizeEventParams(
  params?: Record<string, string | number | boolean | undefined>,
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  if (!params) return clean;
  const BLOCKED_KEYS = new Set(['email', 'question', 'prompt', 'note', 'content', 'token', 'uid']);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    const safeKey = key.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 40);
    if (!safeKey || BLOCKED_KEYS.has(safeKey.toLowerCase())) continue;
    if (typeof value === 'string') {
      clean[safeKey] = value.slice(0, 100);
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      clean[safeKey] = value;
    } else if (typeof value === 'boolean') {
      clean[safeKey] = value;
    }
  }
  return clean;
}

export function logAppEvent(
  eventName: string,
  params?: Record<string, string | number | boolean | undefined>,
): void {
  if (getTelemetryOptOut()) return;
  void initializeFirebaseTelemetry().then(() => {
    if (!analyticsInstance || getTelemetryOptOut()) return;
    try {
      const safeName = eventName.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 40);
      if (!safeName) return;
      logEvent(analyticsInstance, safeName, sanitizeEventParams(params));
    } catch {
      // Never throw from analytics telemetry
    }
  });
}

export function logScreenView(screenName: AppTab): void {
  logAppEvent('screen_view', {
    firebase_screen: screenName,
    firebase_screen_class: 'NoorWorkspace',
  });
}

export async function traceAsync<T>(
  traceName: string,
  fn: () => Promise<T>,
  attributes?: Record<string, string>,
): Promise<T> {
  if (getTelemetryOptOut() || !performanceInstance) {
    return fn();
  }
  const safeName = traceName.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 80);
  let activeTrace: ReturnType<typeof trace> | null = null;
  try {
    activeTrace = trace(performanceInstance, safeName);
    if (attributes) {
      for (const [k, v] of Object.entries(attributes).slice(0, 5)) {
        activeTrace.putAttribute(k.slice(0, 40), String(v).slice(0, 100));
      }
    }
    activeTrace.start();
  } catch {
    activeTrace = null;
  }

  try {
    const result = await fn();
    if (activeTrace) {
      try {
        activeTrace.putAttribute('outcome', 'success');
        activeTrace.stop();
      } catch {
        // Ignore stop errors
      }
    }
    return result;
  } catch (err) {
    if (activeTrace) {
      try {
        activeTrace.putAttribute('outcome', 'error');
        activeTrace.stop();
      } catch {
        // Ignore stop errors
      }
    }
    throw err;
  }
}

function redactPii(raw: string): string {
  return raw
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted-email]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [redacted]')
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[redacted-key]')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function reportWebError(input: {
  source: TelemetryErrorSource;
  error: unknown;
  activeTab?: AppTab;
}): Promise<void> {
  if (getTelemetryOptOut()) return;
  if (sessionErrorReportCount >= MAX_ERROR_REPORTS_PER_SESSION) return;

  const rawMsg =
    input.error instanceof Error
      ? input.error.message
      : typeof input.error === 'string'
        ? input.error
        : 'Unexpected client error';
  const cleanMsg = redactPii(rawMsg).slice(0, 300) || 'Unexpected client error';

  // Prevent infinite loop if error reporting itself or Firestore error strings are passed
  if (cleanMsg.includes('"operationType"') && cleanMsg.includes('errorLogs')) return;

  const signature = `${input.source}:${cleanMsg.slice(0, 120)}`;
  if (reportedErrorSignatures.has(signature)) return;
  reportedErrorSignatures.add(signature);
  sessionErrorReportCount += 1;

  const rawStack = input.error instanceof Error ? (input.error.stack ?? '') : '';
  const cleanStack = redactPii(rawStack).slice(0, 600);
  const safeTab = (input.activeTab ?? 'home').slice(0, 40);

  logAppEvent('exception', {
    description: cleanMsg.slice(0, 100),
    fatal: input.source === 'error_boundary',
    source: input.source,
    active_tab: safeTab,
  });

  if (isNativeCapacitor()) {
    void FirebaseCrashlytics.recordException({ message: cleanMsg }).catch(() => {
      // Never throw from native crash reporter
    });
  }

  if (isInternalAssertionFirestoreError(input.error)) {
    markFirestoreDegraded();
    return;
  }
  if (isFirestoreDegraded() || isOfflineOrUnavailableFirestoreError(input.error)) {
    return;
  }

  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const uid = currentUser.uid;
  const logId = `err_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `users/${uid}/errorLogs/${logId}`;

  try {
    const payload: Record<string, unknown> = {
      id: logId,
      ownerId: uid,
      source: input.source,
      message: cleanMsg,
      activeTab: safeTab,
      appVersion: APP_VERSION,
      createdAt: serverTimestamp(),
    };
    if (cleanStack) {
      payload.stackSummary = cleanStack;
    }
    await setDoc(doc(db, 'users', uid, 'errorLogs', logId), payload);
  } catch (writeErr) {
    if (isInternalAssertionFirestoreError(writeErr)) {
      markFirestoreDegraded();
      return;
    }
    if (isOfflineOrUnavailableFirestoreError(writeErr)) {
      return;
    }
    // Log via standard handler wrapper safely without crashing the app
    try {
      handleFirestoreError(writeErr, OperationType.WRITE, path);
    } catch {
      // Never rethrow from crash reporter
    }
  }
}

export function installGlobalErrorListeners(getActiveTab: () => AppTab): () => void {
  if (typeof window === 'undefined' || listenersInstalled) {
    return () => {};
  }
  listenersInstalled = true;

  const onError = (event: ErrorEvent) => {
    void reportWebError({
      source: 'window_error',
      error: event.error ?? event.message ?? 'Uncaught window error',
      activeTab: getActiveTab(),
    });
  };

  const onRejection = (event: PromiseRejectionEvent) => {
    void reportWebError({
      source: 'unhandled_rejection',
      error: event.reason ?? 'Unhandled promise rejection',
      activeTab: getActiveTab(),
    });
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  return () => {
    listenersInstalled = false;
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
