import {
  isInternalAssertionFirestoreError,
  isOfflineOrUnavailableFirestoreError,
} from './firebase';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  deleteToken,
  getMessaging,
  getToken,
  isSupported as isMessagingSupported,
  onMessage,
  type Messaging,
} from 'firebase/messaging';
import type {
  LocalAppState,
  PushRegistrationState,
  SalahPrayerKey,
  UserPreferences,
} from '../types/app';
import { computeActiveDueAlerts } from '../utils/alertInboxHelpers';
import {
  DEFAULT_APP_TITLE,
  formatTabCountdownTitle,
  parseSalahPrayerKey,
  resolveNotificationNavigationTarget,
  type NotificationNavigationTarget,
} from '../utils/notificationActionHelpers';
import {
  generateRollingNotificationPlan,
  resolveNotificationDeliveryPolicy,
  type NotificationDeliveryPolicy,
} from '../utils/notificationPlanner';
import { sanitizePrayerSoundMode } from '../utils/syncStateSanitizers';
import { app, auth, db, getVapidKey, handleFirestoreError, OperationType } from './firebase';
import {
  evaluateDeviceMasjidQuiet,
  loadMasjidVault,
  refreshBrowserPositionQuietly,
  saveMasjidVault,
} from './masjidQuietService';
import {
  applyMasjidAutoSilenceDevice,
  dispatchDesktopNotification,
  getDesktopNotificationPermission,
  getNativeNotificationCapabilities,
  getRuntimePlatform,
  isNativeCapacitor,
  isTauriDesktop,
  reconcileMasjidAutoSilence,
  requestDesktopNotificationPermission,
  restoreDeviceSoundAfterMasjid,
  syncAppBadgeCount,
  syncNativeNotificationChannels,
  triggerNativeHaptic,
  updateDesktopTrayTooltip,
  type DeviceNotificationCapabilities,
} from './nativePlatform';
import { playPrayerAlertSound } from './prayerAudioEngine';
import { computeDailyPrayerSchedule, resolvePrayerSnapshot } from './prayerService';
import { getTodayDateKey } from './syncRepository';

const DEVICE_TOKEN_ID_KEY = 'noor_al_huda_push_token_id_v1';
const SENT_REMINDERS_KEY = 'noor_al_huda_sent_reminders_v1';
const FCM_ACTIVE_KEY = 'noor_al_huda_fcm_active_v1';
const FARD_SALAH_ACTION_TYPE_ID = 'FARD_SALAH_ACTIONS';

interface PluginHandleLike {
  remove: () => Promise<void>;
}

let messagingInstance: Messaging | null = null;
let unsubscribeForegroundMessage: (() => void) | null = null;
let nativeRegHandle: PluginHandleLike | null = null;
let nativeRegErrHandle: PluginHandleLike | null = null;
let nativeFgPushHandle: PluginHandleLike | null = null;
let latestNativePushToken: string | null = null;
let activeForegroundPushHandler: ((title: string, body: string) => void) | null = null;
let activePushSyncTarget: { uid: string | null; preferences: UserPreferences } | null = null;
let lastScheduleFingerprint = '';
let cachedWifiSsid: string | undefined;
let lastWifiProbeMs = 0;
let lastLocationProbeMs = 0;
const knownPushTokenDocKeys = new Set<string>();

function isPwaDisplayMode(): 'pwa' | 'web' {
  if (typeof window === 'undefined') return 'web';
  const standalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    (window.navigator as { standalone?: boolean }).standalone === true;
  return standalone ? 'pwa' : 'web';
}

function getOrCreateDeviceDocId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_TOKEN_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const created = `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_TOKEN_ID_KEY, created);
    return created;
  } catch {
    return `web_${Date.now().toString(36)}`;
  }
}

export async function getExtendedNotificationCapabilities(): Promise<DeviceNotificationCapabilities | null> {
  const caps = await getNativeNotificationCapabilities();
  if (caps?.wifiSsid) {
    cachedWifiSsid = caps.wifiSsid;
  }
  return caps;
}

function readFcmActiveFlag(): boolean {
  try {
    return localStorage.getItem(FCM_ACTIVE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeFcmActiveFlag(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(FCM_ACTIVE_KEY, '1');
    } else {
      localStorage.removeItem(FCM_ACTIVE_KEY);
    }
  } catch {
    // Ignore storage quota / restriction errors
  }
}

export async function getPushSupportState(): Promise<PushRegistrationState> {
  if (isNativeCapacitor()) {
    try {
      const [perm, caps, pushPerm] = await Promise.all([
        LocalNotifications.checkPermissions(),
        getExtendedNotificationCapabilities(),
        PushNotifications.checkPermissions().catch(() => ({ receive: 'prompt' as const })),
      ]);
      const mapped: NotificationPermission =
        perm.display === 'granted'
          ? 'granted'
          : perm.display === 'denied'
            ? 'denied'
            : 'default';
      const pushGranted = pushPerm.receive === 'granted';
      return {
        supported: true,
        vapidConfigured: true,
        permission: mapped,
        tokenRegistered: pushGranted && (Boolean(latestNativePushToken) || readFcmActiveFlag()),
        exactAlarmGranted: caps?.exactAlarmGranted ?? true,
        dndPolicyGranted: caps?.dndPolicyGranted ?? false,
        timeSensitiveGranted: caps?.timeSensitiveGranted ?? false,
        ringerMode: caps?.ringerMode ?? 'unknown',
        dndActive: caps?.dndActive ?? false,
      };
    } catch {
      return {
        supported: false,
        vapidConfigured: false,
        permission: 'unsupported',
        tokenRegistered: false,
      };
    }
  }

  if (isTauriDesktop()) {
    const permission = await getDesktopNotificationPermission();
    return {
      supported: true,
      vapidConfigured: false,
      permission,
      tokenRegistered: false,
    };
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      supported: false,
      vapidConfigured: Boolean(getVapidKey()),
      permission: 'unsupported',
      tokenRegistered: false,
    };
  }
  let fcmSupported = false;
  try {
    fcmSupported = await isMessagingSupported();
  } catch {
    fcmSupported = false;
  }
  const hasSignedInVerifiedUser = Boolean(auth.currentUser?.uid && auth.currentUser?.emailVerified);
  return {
    supported: true,
    vapidConfigured: fcmSupported && Boolean(getVapidKey()),
    permission: Notification.permission,
    tokenRegistered:
      Notification.permission === 'granted' && readFcmActiveFlag() && hasSignedInVerifiedUser,
  };
}

async function getScopedMessagingRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return undefined;
  }
  return navigator.serviceWorker.register('/firebase-messaging-sw.js', {
    scope: '/firebase-cloud-messaging-push-scope',
  });
}

async function persistPushTokenToCloud(
  uid: string,
  fcmToken: string,
  preferences: UserPreferences,
): Promise<boolean> {
  if (!uid || !auth.currentUser?.emailVerified) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  const tokenDocId = getOrCreateDeviceDocId();
  const cacheKey = `${uid}:${tokenDocId}`;
  const path = `users/${uid}/pushTokens/${tokenDocId}`;
  const ref = doc(db, 'users', uid, 'pushTokens', tokenDocId);
  const updateFields = {
    token: fcmToken.slice(0, 512),
    platform: isNativeCapacitor() ? getRuntimePlatform() : isPwaDisplayMode(),
    prayerReminderMinutes: preferences.prayerReminderMinutes,
    hifzReminderEnabled: preferences.hifzReminderEnabled,
    updatedAt: serverTimestamp(),
  };

  const isLocallyActive = readFcmActiveFlag();

  try {
    if (knownPushTokenDocKeys.has(cacheKey) || isLocallyActive) {
      try {
        await updateDoc(ref, updateFields);
        knownPushTokenDocKeys.add(cacheKey);
        writeFcmActiveFlag(true);
        return true;
      } catch (err) {
        const isNotFound =
          typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code?: unknown }).code === 'not-found';
        if (!isNotFound) throw err;
        knownPushTokenDocKeys.delete(cacheKey);
      }
    }

    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: tokenDocId,
        ownerId: uid,
        ...updateFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, updateFields);
    }
    knownPushTokenDocKeys.add(cacheKey);
    writeFcmActiveFlag(true);
    return true;
  } catch (error) {
    if (isOfflineOrUnavailableFirestoreError(error) || isInternalAssertionFirestoreError(error)) {
      return false;
    }
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      return false;
    }
  }
}

async function ensureNativePushRegistrationListeners(): Promise<void> {
  if (!isNativeCapacitor()) return;
  if (!nativeRegHandle) {
    nativeRegHandle = await PushNotifications.addListener('registration', (token) => {
      if (!token.value) return;
      latestNativePushToken = token.value;
      const target = activePushSyncTarget;
      if (target?.uid && auth.currentUser?.emailVerified) {
        void persistPushTokenToCloud(target.uid, token.value, target.preferences);
      }
    });
  }
  if (!nativeRegErrHandle) {
    nativeRegErrHandle = await PushNotifications.addListener('registrationError', (err) => {
      console.warn('[Push Registration Warning]:', err?.error ?? err);
    });
  }
  if (!nativeFgPushHandle) {
    nativeFgPushHandle = await PushNotifications.addListener(
      'pushNotificationReceived',
      (notification) => {
        activeForegroundPushHandler?.(
          notification.title ?? 'Nimat - Live with Islam',
          notification.body ?? '',
        );
      },
    );
  }
}

function ensureWebForegroundMessageListener(): void {
  if (!messagingInstance || unsubscribeForegroundMessage) return;
  unsubscribeForegroundMessage = onMessage(messagingInstance, (payload) => {
    const title = payload.notification?.title ?? 'Nimat - Live with Islam';
    const body = payload.notification?.body ?? '';
    activeForegroundPushHandler?.(title, body);
  });
}

export async function enableNotificationsAndPush(
  uid: string | null,
  preferences: UserPreferences,
  onForegroundPush?: (title: string, body: string) => void,
): Promise<{ granted: boolean; fcmRegistered: boolean; reason?: string }> {
  if (onForegroundPush) {
    activeForegroundPushHandler = onForegroundPush;
  }
  activePushSyncTarget = { uid, preferences };

  if (isNativeCapacitor()) {
    try {
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') {
        perm = await LocalNotifications.requestPermissions();
      }
      if (perm.display !== 'granted') {
        return {
          granted: false,
          fcmRegistered: false,
          reason: 'Notification permission was not granted.',
        };
      }

      await syncNativeNotificationChannels(Boolean(preferences.fardDndBypassEnabled));

      let pushRegistered = false;
      try {
        let pushPerm = await PushNotifications.checkPermissions();
        if (pushPerm.receive === 'prompt' || pushPerm.receive === 'prompt-with-rationale') {
          pushPerm = await PushNotifications.requestPermissions();
        }
        if (pushPerm.receive === 'granted') {
          await ensureNativePushRegistrationListeners();
          await PushNotifications.register();
          if (latestNativePushToken && uid && auth.currentUser?.emailVerified) {
            pushRegistered = await persistPushTokenToCloud(uid, latestNativePushToken, preferences);
          } else {
            pushRegistered = Boolean(uid && auth.currentUser?.emailVerified);
          }
        }
      } catch {
        // Local offline notifications continue working even if FCM/APNs registration is unavailable
      }
      return { granted: true, fcmRegistered: pushRegistered };
    } catch {
      return {
        granted: false,
        fcmRegistered: false,
        reason: 'Unable to request native notification permission.',
      };
    }
  }

  if (isTauriDesktop()) {
    const allowed = await requestDesktopNotificationPermission();
    return allowed
      ? { granted: true, fcmRegistered: false }
      : {
          granted: false,
          fcmRegistered: false,
          reason: 'Desktop notification permission was not granted.',
        };
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      granted: false,
      fcmRegistered: false,
      reason: 'Browser notifications are unavailable in this environment.',
    };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return {
      granted: false,
      fcmRegistered: false,
      reason: 'Notification permission was not granted.',
    };
  }

  const vapidKey = getVapidKey();
  if (!vapidKey) {
    return { granted: true, fcmRegistered: false };
  }

  try {
    const supported = await isMessagingSupported();
    if (!supported) {
      return { granted: true, fcmRegistered: false };
    }

    const registration = await getScopedMessagingRegistration();
    if (!messagingInstance) {
      messagingInstance = getMessaging(app);
    }
    ensureWebForegroundMessageListener();

    const token = await getToken(messagingInstance, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (token && uid && auth.currentUser?.emailVerified) {
      const persisted = await persistPushTokenToCloud(uid, token, preferences);
      return { granted: true, fcmRegistered: persisted };
    }
    return { granted: true, fcmRegistered: false };
  } catch {
    return { granted: true, fcmRegistered: false };
  }
}

/**
 * Re-attaches foreground FCM listeners on boot and upgrades guest-enabled notifications
 * to cloud FCM token registration as soon as the user signs in with a verified email.
 */
export async function syncActivePushSession(options: {
  uid: string | null;
  emailVerified: boolean;
  preferences: UserPreferences;
  onForegroundPush?: (title: string, body: string) => void;
}): Promise<void> {
  const { uid, emailVerified, preferences, onForegroundPush } = options;
  if (onForegroundPush) {
    activeForegroundPushHandler = onForegroundPush;
  }
  activePushSyncTarget = { uid, preferences };

  if (!preferences.notificationsEnabled) return;

  if (isNativeCapacitor()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return;
      await syncNativeNotificationChannels(Boolean(preferences.fardDndBypassEnabled));

      const pushPerm = await PushNotifications.checkPermissions().catch(() => ({
        receive: 'denied' as const,
      }));
      if (pushPerm.receive !== 'granted') return;
      await ensureNativePushRegistrationListeners();
      if (latestNativePushToken && uid && emailVerified) {
        await persistPushTokenToCloud(uid, latestNativePushToken, preferences);
      } else {
        await PushNotifications.register();
      }
    } catch {
      // Non-fatal; offline local reminders continue operating
    }
    return;
  }

  if (isTauriDesktop() || typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const vapidKey = getVapidKey();
  if (!vapidKey) return;

  try {
    const supported = await isMessagingSupported();
    if (!supported) return;
    const registration = await getScopedMessagingRegistration();
    if (!messagingInstance) {
      messagingInstance = getMessaging(app);
    }
    ensureWebForegroundMessageListener();

    if (uid && emailVerified) {
      const token = await getToken(messagingInstance, {
        vapidKey,
        serviceWorkerRegistration: registration,
      });
      if (token) {
        await persistPushTokenToCloud(uid, token, preferences);
      }
    }
  } catch {
    // Non-fatal; local browser reminders continue working
  }
}

export async function syncPushPreferencesIfActive(
  uid: string | null,
  preferences: UserPreferences,
): Promise<void> {
  activePushSyncTarget = { uid, preferences };
  if (!uid || !auth.currentUser?.emailVerified) return;
  if (!preferences.notificationsEnabled) return;

  if (isNativeCapacitor()) {
    try {
      const pushPerm = await PushNotifications.checkPermissions().catch(() => ({
        receive: 'denied' as const,
      }));
      if (pushPerm.receive !== 'granted') return;
      if (latestNativePushToken) {
        await persistPushTokenToCloud(uid, latestNativePushToken, preferences);
      } else if (readFcmActiveFlag()) {
        await ensureNativePushRegistrationListeners();
        await PushNotifications.register();
      }
    } catch {
      // Non-fatal
    }
    return;
  }

  if (!readFcmActiveFlag() || !getVapidKey()) return;

  try {
    const supported = await isMessagingSupported();
    if (!supported) return;
    if (!messagingInstance) messagingInstance = getMessaging(app);
    const registration = await getScopedMessagingRegistration();
    const token = await getToken(messagingInstance, {
      vapidKey: getVapidKey(),
      serviceWorkerRegistration: registration,
    });
    if (token) {
      await persistPushTokenToCloud(uid, token, preferences);
    }
  } catch {
    // Non-fatal; local reminders continue working
  }
}

async function revokeCloudPushArtifacts(uid: string | null): Promise<void> {
  activePushSyncTarget = null;
  latestNativePushToken = null;
  writeFcmActiveFlag(false);

  if (isNativeCapacitor()) {
    try {
      await nativeRegHandle?.remove();
      await nativeRegErrHandle?.remove();
      await nativeFgPushHandle?.remove();
    } catch {
      // Ignore cleanup errors
    }
    nativeRegHandle = null;
    nativeRegErrHandle = null;
    nativeFgPushHandle = null;
    try {
      await PushNotifications.unregister();
    } catch {
      // Ignore native unregister errors
    }
  }

  if (unsubscribeForegroundMessage) {
    unsubscribeForegroundMessage();
    unsubscribeForegroundMessage = null;
  }
  if (messagingInstance) {
    try {
      await deleteToken(messagingInstance);
    } catch {
      // Ignore revoke errors if token does not exist
    }
  }
  if (uid && auth.currentUser?.emailVerified) {
    const tokenDocId = (() => {
      try {
        return localStorage.getItem(DEVICE_TOKEN_ID_KEY);
      } catch {
        return null;
      }
    })();
    if (tokenDocId && /^[a-zA-Z0-9_-]{8,64}$/.test(tokenDocId)) {
      try {
        await deleteDoc(doc(db, 'users', uid, 'pushTokens', tokenDocId));
        knownPushTokenDocKeys.delete(`${uid}:${tokenDocId}`);
      } catch {
        // Non-fatal if offline during sign-out or toggle-off
      }
    }
  }
}

/**
 * Revokes account-scoped FCM registration when signing out WITHOUT cancelling
 * offline-capable local prayer alarms.
 */
export async function revokePushTokenOnSignOut(uid: string | null): Promise<void> {
  await revokeCloudPushArtifacts(uid);
}

export async function disableNotificationsAndPush(uid: string | null): Promise<void> {
  if (isNativeCapacitor()) {
    try {
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map((n) => ({ id: n.id })),
        });
      }
      lastScheduleFingerprint = '';
    } catch {
      // Ignore pending cancel errors
    }
  }
  await revokeCloudPushArtifacts(uid);
}

export async function registerNotificationActionListeners(options: {
  onMarkSalahPrayed: (prayerKey: SalahPrayerKey) => void;
  onNavigateTarget: (target: NotificationNavigationTarget) => void;
}): Promise<() => void> {
  const cleanups: Array<() => void> = [];

  if (isNativeCapacitor()) {
    try {
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: FARD_SALAH_ACTION_TYPE_ID,
            actions: [
              { id: 'mark_prayed', title: 'Mark Prayed', foreground: false },
              { id: 'open_worship', title: 'Open Prayer Times', foreground: true },
            ],
          },
        ],
      });
      const localHandle = await LocalNotifications.addListener(
        'localNotificationActionPerformed',
        (event) => {
          const extra = event.notification.extra as
            | { tab?: unknown; section?: unknown; worshipSection?: unknown; prayerKey?: unknown }
            | undefined;
          const prayerKey = parseSalahPrayerKey(extra?.prayerKey);
          if (event.actionId === 'mark_prayed' && prayerKey) {
            options.onMarkSalahPrayed(prayerKey);
            return;
          }
          options.onNavigateTarget(resolveNotificationNavigationTarget(extra));
        },
      );
      cleanups.push(() => {
        void localHandle.remove();
      });

      const pushActionHandle = await PushNotifications.addListener(
        'pushNotificationActionPerformed',
        (event) => {
          const data = event.notification.data as
            | { tab?: unknown; section?: unknown; worshipSection?: unknown; prayerKey?: unknown }
            | undefined;
          const prayerKey = parseSalahPrayerKey(data?.prayerKey);
          if (event.actionId === 'mark_prayed' && prayerKey) {
            options.onMarkSalahPrayed(prayerKey);
            return;
          }
          options.onNavigateTarget(resolveNotificationNavigationTarget(data));
        },
      );
      cleanups.push(() => {
        void pushActionHandle.remove();
      });
    } catch {
      // Non-fatal on runtimes without notification actions
    }
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as
        | {
            type?: string;
            action?: string;
            prayerKey?: unknown;
            tab?: unknown;
            section?: unknown;
          }
        | undefined;
      if (!data || data.type !== 'NIMAT_PUSH_ACTION') return;
      const prayerKey = parseSalahPrayerKey(data.prayerKey);
      if (data.action === 'mark_prayed' && prayerKey) {
        options.onMarkSalahPrayed(prayerKey);
      } else {
        options.onNavigateTarget(resolveNotificationNavigationTarget(data));
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    cleanups.push(() => navigator.serviceWorker.removeEventListener('message', onSwMessage));
  }

  return () => {
    for (const fn of cleanups) {
      fn();
    }
  };
}

/**
 * Synchronizes a 7-day rolling offline schedule of native Android/iOS LocalNotifications.
 * Strictly guards against unprompted exact-alarm settings redirects and respects Fard DND + Masjid Quiet rules.
 */
export async function syncScheduledLocalNotifications(options: {
  state: LocalAppState;
  zakatDueNow?: boolean;
  force?: boolean;
}): Promise<{ scheduledCount: number }> {
  if (!isNativeCapacitor()) return { scheduledCount: 0 };

  const { state, zakatDueNow = false, force = false } = options;
  const { preferences } = state;

  if (!preferences.notificationsEnabled) {
    try {
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map((n) => ({ id: n.id })),
        });
      }
    } catch {
      // Ignore cancel errors
    }
    lastScheduleFingerprint = 'disabled';
    return { scheduledCount: 0 };
  }

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      return { scheduledCount: 0 };
    }

    const soundMode = sanitizePrayerSoundMode(
      preferences.prayerSoundMode,
      preferences.prayerChimeEnabled,
      'chime',
    );
    const dueHifzCount = state.hifzCards.filter((c) => c.nextReviewAt <= Date.now()).length;
    const plan = generateRollingNotificationPlan({
      preferences,
      progress: state.progress,
      dueHifzCount,
      zakatDueNow,
      daysAhead: 7,
    });

    const vault = loadMasjidVault();
    const fingerprint = JSON.stringify({
      soundMode,
      bypass: Boolean(preferences.fardDndBypassEnabled),
      vibrateOnly: preferences.fardSilentVibrateOnly !== false,
      manualQuietUntilMs: vault.manualQuietUntilMs,
      ids: plan.map((p) => `${p.id}:${p.triggerAtMs}`),
    });

    if (!force && fingerprint === lastScheduleFingerprint) {
      return { scheduledCount: plan.length };
    }

    await syncNativeNotificationChannels(Boolean(preferences.fardDndBypassEnabled));
    const caps = await getExtendedNotificationCapabilities();
    const exactAlarmAllowed = caps?.exactAlarmGranted ?? false;

    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }

    if (plan.length === 0) {
      lastScheduleFingerprint = fingerprint;
      return { scheduledCount: 0 };
    }

    const schemas: LocalNotificationSchema[] = plan.map((item) => {
      const coveredByManualQuiet =
        Boolean(preferences.masjidQuietEnabled) &&
        vault.manualQuietUntilMs > Date.now() &&
        item.triggerAtMs <= vault.manualQuietUntilMs;

      const policy = resolveNotificationDeliveryPolicy({
        urgency: item.urgency,
        soundMode,
        fardDndBypassEnabled: Boolean(preferences.fardDndBypassEnabled),
        fardSilentVibrateOnly: preferences.fardSilentVibrateOnly !== false,
        isMasjidQuiet: coveredByManualQuiet,
      });

      return {
        id: item.id,
        title: item.title,
        body: item.body,
        schedule: {
          at: new Date(item.triggerAtMs),
          allowWhileIdle: true,
        },
        channelId: policy.channelId,
        ...(policy.soundFile ? { sound: policy.soundFile } : {}),
        interruptionLevel: policy.interruptionLevel,
        ...(item.prayerKey ? { actionTypeId: FARD_SALAH_ACTION_TYPE_ID } : {}),
        isExactNotification: exactAlarmAllowed,
        extra: {
          tab: item.tabTarget,
          worshipSection: item.worshipSection ?? '',
          prayerKey: item.prayerKey ?? '',
          urgency: item.urgency,
        },
      };
    });

    await LocalNotifications.schedule({ notifications: schemas });
    lastScheduleFingerprint = fingerprint;
    return { scheduledCount: schemas.length };
  } catch {
    return { scheduledCount: 0 };
  }
}

function loadSentReminderKeys(todayKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(SENT_REMINDERS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { dateKey?: string; keys?: string[] };
    if (parsed.dateKey !== todayKey || !Array.isArray(parsed.keys)) return new Set();
    return new Set(parsed.keys.filter((x): x is string => typeof x === 'string'));
  } catch {
    return new Set();
  }
}

function markReminderSent(todayKey: string, key: string): void {
  const existing = loadSentReminderKeys(todayKey);
  existing.add(key);
  try {
    localStorage.setItem(
      SENT_REMINDERS_KEY,
      JSON.stringify({ dateKey: todayKey, keys: Array.from(existing).slice(-60) }),
    );
  } catch {
    // Ignore storage errors
  }
}

function dispatchSystemOrWebNotification(
  title: string,
  body: string,
  policy: NotificationDeliveryPolicy,
  isForegroundCheck = false,
): void {
  if (isNativeCapacitor()) {
    // Native future items are scheduled ahead via syncScheduledLocalNotifications;
    // only dispatch an immediate local banner for explicit test notifications or overdue catchup.
    if (!isForegroundCheck) return;
    void LocalNotifications.schedule({
      notifications: [
        {
          id: Math.abs(Date.now() % 2_000_000_000),
          title,
          body,
          schedule: { at: new Date(Date.now() + 300) },
          channelId: policy.channelId,
          ...(policy.soundFile ? { sound: policy.soundFile } : {}),
          interruptionLevel: policy.interruptionLevel,
          isExactNotification: false,
        },
      ],
    }).catch(() => {});
    return;
  }

  if (isTauriDesktop()) {
    void dispatchDesktopNotification(title, body, { silent: policy.silent });
    return;
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: title,
      silent: policy.silent,
    });
  } catch {
    // Fallback handled by caller toast
  }
}

export async function sendTestPrayerNotification(
  preferences: UserPreferences,
  onToast?: (title: string, description: string) => void,
): Promise<{ delivered: boolean }> {
  const schedule = computeDailyPrayerSchedule(preferences, new Date());
  const masjidEval = evaluateDeviceMasjidQuiet(
    Boolean(preferences.masjidQuietEnabled),
    schedule,
    cachedWifiSsid,
  );
  const soundMode = sanitizePrayerSoundMode(
    preferences.prayerSoundMode,
    preferences.prayerChimeEnabled,
    'chime',
  );
  const policy = resolveNotificationDeliveryPolicy({
    urgency: 'fard',
    soundMode,
    fardDndBypassEnabled: Boolean(preferences.fardDndBypassEnabled),
    fardSilentVibrateOnly: preferences.fardSilentVibrateOnly !== false,
    isMasjidQuiet: masjidEval.quietActive,
  });

  const title = masjidEval.quietActive
    ? 'Test Fard Alert (Masjid Quiet Active)'
    : 'Test Fard Prayer Alert';
  const body = masjidEval.quietActive
    ? `Audio muted respectfully (${masjidEval.matchedName ?? 'Masjid Quiet'}).`
    : `Alerts use ${soundMode === 'adhan' ? 'Pure Vocal Adhan' : soundMode === 'chime' ? 'Soft Two-Tone Chime' : soundMode === 'system' ? 'Device System Tone' : 'Silent Mode'}.`;

  if (policy.vibrate) {
    void triggerNativeHaptic('success');
  }
  await playPrayerAlertSound(soundMode, { isMasjidQuiet: masjidEval.quietActive, isPreview: true });
  dispatchSystemOrWebNotification(title, body, policy, true);
  onToast?.(title, body);
  return { delivered: true };
}

export function startLocalReminderScheduler(options: {
  getState: () => LocalAppState;
  getZakatDueNow?: () => boolean;
  onReminderToast: (title: string, description: string, prayerKey?: SalahPrayerKey) => void;
  onMasjidQuietChange?: (active: boolean, masjidName: string | null) => void;
}): () => void {
  if (typeof window === 'undefined') return () => {};

  let lastMasjidActive: boolean | null = null;
  let lastMasjidName: string | null = null;

  const checkReminders = async () => {
    const state = options.getState();
    const prefs = state.preferences;
    const now = new Date();
    const nowMs = now.getTime();
    const todayKey = getTodayDateKey(now);
    const schedule = computeDailyPrayerSchedule(prefs, now);

    // Periodically refresh lightweight geolocation/Wi-Fi only when Masjid Quiet is opted-in
    if (prefs.masjidQuietEnabled) {
      if (isNativeCapacitor() && nowMs - lastWifiProbeMs > 90_000) {
        lastWifiProbeMs = nowMs;
        void getExtendedNotificationCapabilities().catch(() => {});
      }
      if (nowMs - lastLocationProbeMs > 5 * 60_000) {
        lastLocationProbeMs = nowMs;
        void refreshBrowserPositionQuietly().catch(() => {});
      }
    }

    const masjidQuiet = evaluateDeviceMasjidQuiet(
      Boolean(prefs.masjidQuietEnabled),
      schedule,
      cachedWifiSsid,
      nowMs,
    );

    if (masjidQuiet.quietActive !== lastMasjidActive || masjidQuiet.matchedName !== lastMasjidName) {
      lastMasjidActive = masjidQuiet.quietActive;
      lastMasjidName = masjidQuiet.matchedName;
      options.onMasjidQuietChange?.(masjidQuiet.quietActive, masjidQuiet.matchedName);
    }

    // Android Masjid auto-silence OS ringer management (with auto-restore afterward)
    if (getRuntimePlatform() === 'android') {
      const vault = loadMasjidVault();
      if (prefs.masjidQuietEnabled && prefs.masjidAutoSilenceDevice && masjidQuiet.quietActive) {
        if (!vault.ringerSnapshot?.active) {
          const restoreAtMs = masjidQuiet.endsAtMs ?? nowMs + 45 * 60_000;
          const applied = await applyMasjidAutoSilenceDevice({
            restoreAtMs,
            masjidName: masjidQuiet.matchedName ?? undefined,
          });
          if (applied) {
            vault.ringerSnapshot = {
              active: true,
              previousRingerMode: 2,
              previousInterruptionFilter: 1,
              restoreAtMs,
              masjidName: masjidQuiet.matchedName ?? undefined,
            };
            saveMasjidVault(vault);
            options.onReminderToast(
              'Masjid Auto-Silent On',
              `Device ringer switched to Vibrate${masjidQuiet.matchedName ? ` (${masjidQuiet.matchedName})` : ''}. Sound will restore after prayer.`,
            );
          }
        }
      } else if (vault.ringerSnapshot?.active) {
        const restored = await restoreDeviceSoundAfterMasjid();
        vault.ringerSnapshot = null;
        saveMasjidVault(vault);
        if (restored) {
          options.onReminderToast(
            'Device Sound Restored',
            'Masjid prayer window ended — normal device ringer restored.',
          );
        }
      }
    }

    // Update Desktop tray tooltip, Web/PWA browser tab countdown & PWA app icon badge
    const zakatDueNow = options.getZakatDueNow?.() ?? false;
    const dueInbox = computeActiveDueAlerts({
      state,
      masjidQuietActive: masjidQuiet.quietActive,
      masjidName: masjidQuiet.matchedName,
      zakatDueNow,
      now,
    });
    void syncAppBadgeCount(dueInbox.filter((i) => i.urgency === 'fard').length);

    if (isTauriDesktop()) {
      syncDesktopTrayCountdownSnapshot(prefs, masjidQuiet.quietActive, schedule, now);
    } else if (!isNativeCapacitor()) {
      syncBrowserTabCountdownTitle(prefs, masjidQuiet.quietActive, schedule, now);
    }

    if (!prefs.notificationsEnabled) return;

    const soundMode = sanitizePrayerSoundMode(
      prefs.prayerSoundMode,
      prefs.prayerChimeEnabled,
      'chime',
    );
    const dueHifzCount = state.hifzCards.filter((c) => c.nextReviewAt <= nowMs).length;

    // Look back 2 minutes so midnight transitions & current-minute triggers match reliably
    const rolling = generateRollingNotificationPlan({
      preferences: prefs,
      progress: state.progress,
      dueHifzCount,
      zakatDueNow,
      now: new Date(nowMs - 120_000),
      daysAhead: 2,
    });

    const sent = loadSentReminderKeys(todayKey);

    for (const item of rolling) {
      const delta = nowMs - item.triggerAtMs;
      if (delta < 0 || delta >= 95_000) continue;
      if (sent.has(item.dedupeKey)) continue;

      markReminderSent(todayKey, item.dedupeKey);
      const policy = resolveNotificationDeliveryPolicy({
        urgency: item.urgency,
        soundMode,
        fardDndBypassEnabled: Boolean(prefs.fardDndBypassEnabled),
        fardSilentVibrateOnly: prefs.fardSilentVibrateOnly !== false,
        isMasjidQuiet: masjidQuiet.quietActive,
      });

      if (policy.vibrate) {
        void triggerNativeHaptic(item.urgency === 'fard' ? 'success' : 'light');
      }

      // Play foreground audio: on Web/Desktop play selected sound; on Mobile play Adhan in foreground
      if (!policy.silent && (!isNativeCapacitor() || soundMode === 'adhan')) {
        void playPrayerAlertSound(soundMode, { isMasjidQuiet: masjidQuiet.quietActive });
      }

      dispatchSystemOrWebNotification(item.title, item.body, policy, false);
      options.onReminderToast(item.title, item.body, item.prayerKey);
    }
  };

  const initialTimer = window.setTimeout(() => {
    void checkReminders();
  }, 3_000);
  const intervalId = window.setInterval(() => {
    void checkReminders();
  }, 60_000);

  return () => {
    window.clearTimeout(initialTimer);
    window.clearInterval(intervalId);
    if (!isNativeCapacitor() && !isTauriDesktop() && typeof document !== 'undefined') {
      document.title = DEFAULT_APP_TITLE;
    }
  };
}

export async function reconcileExpiredMasjidRingerSnapshot(
  preferences: UserPreferences,
): Promise<boolean> {
  if (getRuntimePlatform() !== 'android') return false;
  const vault = loadMasjidVault();
  const shouldClearExplicitly =
    Boolean(vault.ringerSnapshot?.active) &&
    (!preferences.masjidQuietEnabled ||
      !preferences.masjidAutoSilenceDevice ||
      (vault.ringerSnapshot?.restoreAtMs ?? 0) <= Date.now());

  if (shouldClearExplicitly) {
    const restored = await restoreDeviceSoundAfterMasjid();
    vault.ringerSnapshot = null;
    saveMasjidVault(vault);
    return restored;
  }

  const nativeRestored = await reconcileMasjidAutoSilence();
  if (nativeRestored && vault.ringerSnapshot?.active) {
    vault.ringerSnapshot = null;
    saveMasjidVault(vault);
  }
  return nativeRestored;
}

export function syncBrowserTabCountdownTitle(
  preferences: UserPreferences,
  masjidQuietOverride?: boolean,
  precomputedSchedule?: ReturnType<typeof computeDailyPrayerSchedule>,
  now: Date = new Date(),
): void {
  if (isNativeCapacitor() || isTauriDesktop() || typeof document === 'undefined') return;
  if (!preferences.notificationsEnabled) {
    document.title = DEFAULT_APP_TITLE;
    return;
  }
  const schedule = precomputedSchedule ?? computeDailyPrayerSchedule(preferences, now);
  const quietActive =
    masjidQuietOverride ??
    evaluateDeviceMasjidQuiet(
      Boolean(preferences.masjidQuietEnabled),
      schedule,
      cachedWifiSsid,
      now.getTime(),
    ).quietActive;
  const next = resolvePrayerSnapshot(schedule, now).nextPrayer;
  document.title = formatTabCountdownTitle(next?.label, next?.countdownText, {
    enabled: preferences.notificationsEnabled,
    isMasjidQuiet: quietActive,
  });
}

export function syncDesktopTrayCountdownSnapshot(
  preferences: UserPreferences,
  masjidQuietOverride?: boolean,
  precomputedSchedule?: ReturnType<typeof computeDailyPrayerSchedule>,
  now: Date = new Date(),
): void {
  if (!isTauriDesktop()) return;
  const schedule = precomputedSchedule ?? computeDailyPrayerSchedule(preferences, now);
  const quietActive =
    masjidQuietOverride ??
    evaluateDeviceMasjidQuiet(
      Boolean(preferences.masjidQuietEnabled),
      schedule,
      cachedWifiSsid,
      now.getTime(),
    ).quietActive;
  const next = resolvePrayerSnapshot(schedule, now).nextPrayer;
  const suffix = quietActive ? ' · Masjid Quiet' : '';
  void updateDesktopTrayTooltip(
    next ? `Nimat · ${next.label} in ${next.countdownText}${suffix}` : 'Nimat - Live with Islam',
  );
}
