import {
  getAnalytics,
  isSupported as isAnalyticsSupported,
  logEvent,
  setAnalyticsCollectionEnabled,
  setUserId as setAnalyticsUserId,
  setUserProperties as setAnalyticsUserProperties,
  type Analytics,
} from 'firebase/analytics';
import {
  getToken as getAppCheckToken,
  type AppCheck,
} from 'firebase/app-check';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getPerformance, trace, type FirebasePerformance } from 'firebase/performance';
import {
  FirebaseCrashlytics,
  type CustomKeyAndValue,
  type StackFrame,
} from '@capacitor-firebase/crashlytics';
import { getRuntimePlatform, isNativeCapacitor } from './nativePlatform';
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

function applyNativeCrashlyticsBaseKeys(): void {
  if (!isNativeCapacitor() || getTelemetryOptOut()) return;
  const platform = getRuntimePlatform();
  void FirebaseCrashlytics.setCustomKey({
    key: 'platform',
    value: platform,
    type: 'string',
  }).catch(() => {});
  void FirebaseCrashlytics.setCustomKey({
    key: 'app_version',
    value: APP_VERSION.slice(0, 32),
    type: 'string',
  }).catch(() => {});
}

function applyCollectionFlags(optedOut: boolean): void {
  const enabled = !optedOut;
  if (analyticsInstance) {
    try {
      setAnalyticsCollectionEnabled(analyticsInstance, enabled);
      if (optedOut) {
        setAnalyticsUserId(analyticsInstance, null);
      }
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
    if (optedOut) {
      void FirebaseCrashlytics.setUserId({ userId: '' }).catch(() => {});
    } else {
      applyNativeCrashlyticsBaseKeys();
    }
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
    const platform = getRuntimePlatform();

    // 1. Firebase App Check (Graceful capability gating on recaptchaSiteKey)
    appCheckInstance = ensureAppCheckInitialized();

    // 1b. Native Firebase Crashlytics (Android / iOS)
    if (isNativeCapacitor()) {
      void FirebaseCrashlytics.setEnabled({ enabled: !optedOut }).catch(() => {
        // Non-fatal if Crashlytics is unavailable on current build
      });
      if (!optedOut) {
        applyNativeCrashlyticsBaseKeys();
      }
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
          if (!optedOut) {
            setAnalyticsUserProperties(analyticsInstance, {
              platform,
              app_version: APP_VERSION.slice(0, 36),
            });
          }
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

export function setTelemetryUser(user: { uid: string } | null): void {
  const optedOut = getTelemetryOptOut();
  const uid = optedOut ? '' : (user?.uid ?? '').trim();
  const platform = getRuntimePlatform();

  if (isNativeCapacitor()) {
    void FirebaseCrashlytics.setUserId({ userId: uid }).catch(() => {});
    if (!optedOut) {
      applyNativeCrashlyticsBaseKeys();
    }
  }

  void initializeFirebaseTelemetry().then(() => {
    if (!analyticsInstance) return;
    try {
      if (getTelemetryOptOut()) {
        setAnalyticsUserId(analyticsInstance, null);
        return;
      }
      setAnalyticsUserId(analyticsInstance, uid || null);
      setAnalyticsUserProperties(analyticsInstance, {
        platform,
        app_version: APP_VERSION.slice(0, 36),
        auth_state: uid ? 'signed_in' : 'guest',
      });
    } catch {
      // Never throw from analytics user updates
    }
  });
}

export function logTelemetryBreadcrumb(message: string): void {
  if (getTelemetryOptOut() || !isNativeCapacitor()) return;
  const clean = redactPii(message).slice(0, 160);
  if (!clean) return;
  void FirebaseCrashlytics.log({ message: clean }).catch(() => {});
}

export function reportAuthEvent(
  outcome: 'success' | 'error' | 'cancelled',
  details?: { code?: string; message?: string },
): void {
  if (getTelemetryOptOut()) return;
  const platform = getRuntimePlatform();
  const safeCode = (details?.code || (outcome === 'error' ? 'auth/unknown' : '')).slice(0, 64);

  if (outcome === 'cancelled') {
    logTelemetryBreadcrumb(`auth_cancelled:${platform}`);
    return;
  }

  if (outcome === 'success') {
    logTelemetryBreadcrumb(`auth_success:${platform}`);
    logAppEvent('login', { method: 'google', platform });
    return;
  }

  const cleanDesc = redactPii(details?.message || 'Google Sign-In failed').slice(0, 200);
  logTelemetryBreadcrumb(`auth_error:${platform}:${safeCode}`);
  logAppEvent('auth_error', {
    method: 'google',
    platform,
    code: safeCode,
    description: cleanDesc.slice(0, 100),
  });

  if (isNativeCapacitor()) {
    const keysAndValues: CustomKeyAndValue[] = [
      { key: 'source', value: 'auth_signin', type: 'string' },
      { key: 'auth_code', value: safeCode || 'auth/unknown', type: 'string' },
      { key: 'platform', value: platform, type: 'string' },
      { key: 'app_version', value: APP_VERSION.slice(0, 32), type: 'string' },
    ];
    void FirebaseCrashlytics.recordException({
      message: `[${safeCode || 'auth/unknown'}] ${cleanDesc}`,
      keysAndValues,
    }).catch(() => {});
  }
}

export function logScreenView(screenName: AppTab): void {
  logTelemetryBreadcrumb(`screen:${screenName}`);
  logAppEvent('screen_view', {
    firebase_screen: screenName,
    firebase_screen_class: 'NoorWorkspace',
  });
}

async function waitForTelemetryInitBriefly(maxMs: number = 1200): Promise<void> {
  if (typeof window === 'undefined' || performanceInstance) return;
  await Promise.race([
    initializeFirebaseTelemetry(),
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, maxMs);
    }),
  ]);
}

export async function traceAsync<T>(
  traceName: string,
  fn: () => Promise<T>,
  attributes?: Record<string, string>,
): Promise<T> {
  if (getTelemetryOptOut()) {
    return fn();
  }
  if (!performanceInstance && typeof window !== 'undefined') {
    await waitForTelemetryInitBriefly();
  }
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

function parseStackFrames(rawStack: string): StackFrame[] {
  if (!rawStack) return [];
  const frames: StackFrame[] = [];
  for (const line of rawStack.split('\n')) {
    if (frames.length >= 10) break;
    const trimmed = line.trim();
    const match =
      trimmed.match(/^at\s+(?:([^\s(]+)\s+\()?([^()\s]+):(\d+):(\d+)\)?$/) ||
      trimmed.match(/^([^@]+)@([^\s]+):(\d+):(\d+)$/);
    if (!match) continue;
    const functionName = (match[1] || '<anonymous>').slice(0, 80);
    const fileName = redactPii(match[2] || '').slice(0, 140);
    const lineNumber = Number.parseInt(match[3], 10);
    const columnNumber = Number.parseInt(match[4], 10);
    frames.push({
      functionName,
      fileName,
      ...(Number.isFinite(lineNumber) ? { lineNumber } : {}),
      ...(Number.isFinite(columnNumber) ? { columnNumber } : {}),
    });
  }
  return frames;
}

export async function reportWebError(input: {
  source: TelemetryErrorSource;
  error: unknown;
  activeTab?: AppTab;
  componentStack?: string;
}): Promise<void> {
  if (isInternalAssertionFirestoreError(input.error)) {
    markFirestoreDegraded();
    return;
  }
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
  const combinedStack = input.componentStack
    ? `${rawStack}\n${input.componentStack}`
    : rawStack;
  const cleanStack = redactPii(combinedStack).slice(0, 600);
  const safeTab = (input.activeTab ?? 'home').slice(0, 40);
  const platform = getRuntimePlatform();

  logAppEvent('exception', {
    description: cleanMsg.slice(0, 100),
    fatal: input.source === 'error_boundary',
    source: input.source,
    active_tab: safeTab,
    platform,
  });

  if (isNativeCapacitor()) {
    const keysAndValues: CustomKeyAndValue[] = [
      { key: 'source', value: input.source, type: 'string' },
      { key: 'active_tab', value: safeTab, type: 'string' },
      { key: 'platform', value: platform, type: 'string' },
      { key: 'app_version', value: APP_VERSION.slice(0, 32), type: 'string' },
    ];
    const stacktrace = parseStackFrames(rawStack);
    void FirebaseCrashlytics.recordException({
      message: cleanMsg,
      keysAndValues,
      ...(stacktrace.length > 0 ? { stacktrace } : {}),
    }).catch(() => {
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
    const rawError = event.error ?? event.message ?? 'Uncaught window error';
    if (isInternalAssertionFirestoreError(rawError)) {
      markFirestoreDegraded();
    }
    void reportWebError({
      source: 'window_error',
      error: rawError,
      activeTab: getActiveTab(),
    });
  };

  const onRejection = (event: PromiseRejectionEvent) => {
    const rawReason = event.reason ?? 'Unhandled promise rejection';
    if (isInternalAssertionFirestoreError(rawReason)) {
      markFirestoreDegraded();
    }
    void reportWebError({
      source: 'unhandled_rejection',
      error: rawReason,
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
