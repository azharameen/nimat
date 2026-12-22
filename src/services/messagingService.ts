import { LocalNotifications } from '@capacitor/local-notifications';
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
import { CANONICAL_ISLAMIC_EVENTS } from '../data/islamicEvents';
import type { PushRegistrationState, UserPreferences } from '../types/app';
import { app, auth, db, getVapidKey, handleFirestoreError, OperationType } from './firebase';
import { clampHijriOffset, getHijriDate } from './hijriCalendar';
import { dispatchDesktopNotification, getRuntimePlatform, isNativeCapacitor, isTauriDesktop } from './nativePlatform';
import { computeDailyPrayerSchedule, resolveLocationTimeZone } from './prayerService';
import { getTodayDateKey } from './syncRepository';
import {
  getForbiddenFastingNotice,
  isEventReminderAllowed,
  isWhiteDay,
  loadReminderCategoryPrefs,
} from '../utils/islamicContentHelpers';

const DEVICE_TOKEN_ID_KEY = 'noor_al_huda_push_token_id_v1';
const SENT_REMINDERS_KEY = 'noor_al_huda_sent_reminders_v1';

let messagingInstance: Messaging | null = null;
let unsubscribeForegroundMessage: (() => void) | null = null;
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

export async function getPushSupportState(): Promise<PushRegistrationState> {
  if (isNativeCapacitor()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      const mapped: NotificationPermission =
        perm.display === 'granted'
          ? 'granted'
          : perm.display === 'denied'
            ? 'denied'
            : 'default';
      return {
        supported: true,
        vapidConfigured: true,
        permission: mapped,
        tokenRegistered: mapped === 'granted',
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
    return {
      supported: true,
      vapidConfigured: false,
      permission: 'granted',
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
  return {
    supported: true,
    vapidConfigured: fcmSupported && Boolean(getVapidKey()),
    permission: Notification.permission,
    tokenRegistered: Boolean(localStorage.getItem('noor_al_huda_fcm_active_v1')),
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
): Promise<void> {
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

  let isLocallyActive = false;
  try {
    isLocallyActive = localStorage.getItem('noor_al_huda_fcm_active_v1') === '1';
  } catch {
    isLocallyActive = false;
  }

  try {
    if (knownPushTokenDocKeys.has(cacheKey) || isLocallyActive) {
      try {
        await updateDoc(ref, updateFields);
        knownPushTokenDocKeys.add(cacheKey);
        return;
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
    try {
      localStorage.setItem('noor_al_huda_fcm_active_v1', '1');
    } catch {
      // Ignore storage errors
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function enableNotificationsAndPush(
  uid: string | null,
  preferences: UserPreferences,
  onForegroundPush?: (title: string, body: string) => void,
): Promise<{ granted: boolean; fcmRegistered: boolean; reason?: string }> {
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

      let pushRegistered = false;
      try {
        let pushPerm = await PushNotifications.checkPermissions();
        if (pushPerm.receive === 'prompt' || pushPerm.receive === 'prompt-with-rationale') {
          pushPerm = await PushNotifications.requestPermissions();
        }
        if (pushPerm.receive === 'granted') {
          await PushNotifications.removeAllListeners();
          await PushNotifications.addListener('registration', (token) => {
            if (token.value && uid && auth.currentUser?.emailVerified) {
              void persistPushTokenToCloud(uid, token.value, preferences).catch(() => {});
            }
          });
          if (onForegroundPush) {
            await PushNotifications.addListener('pushNotificationReceived', (notification) => {
              onForegroundPush(
                notification.title ?? 'Nimat - Live with Islam',
                notification.body ?? '',
              );
            });
          }
          await PushNotifications.register();
          pushRegistered = true;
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
    return { granted: true, fcmRegistered: false };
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

    if (onForegroundPush && !unsubscribeForegroundMessage) {
      unsubscribeForegroundMessage = onMessage(messagingInstance, (payload) => {
        const title = payload.notification?.title ?? 'Nimat - Live with Islam';
        const body = payload.notification?.body ?? '';
        onForegroundPush(title, body);
      });
    }

    const token = await getToken(messagingInstance, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (token && uid && auth.currentUser?.emailVerified) {
      await persistPushTokenToCloud(uid, token, preferences);
      return { granted: true, fcmRegistered: true };
    }
    return { granted: true, fcmRegistered: Boolean(token) };
  } catch {
    return { granted: true, fcmRegistered: false };
  }
}

export async function syncPushPreferencesIfActive(
  uid: string | null,
  preferences: UserPreferences,
): Promise<void> {
  if (!uid || !auth.currentUser?.emailVerified) return;
  if (!preferences.notificationsEnabled) return;
  const isActive = localStorage.getItem('noor_al_huda_fcm_active_v1') === '1';
  if (!isActive || !getVapidKey()) return;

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

export async function disableNotificationsAndPush(uid: string | null): Promise<void> {
  if (isNativeCapacitor()) {
    try {
      await PushNotifications.removeAllListeners();
      await PushNotifications.unregister();
    } catch {
      // Ignore native unregister errors
    }
  }
  try {
    localStorage.removeItem('noor_al_huda_fcm_active_v1');
  } catch {
    // Ignore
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
    const tokenDocId = localStorage.getItem(DEVICE_TOKEN_ID_KEY);
    if (tokenDocId && /^[a-zA-Z0-9_-]{8,64}$/.test(tokenDocId)) {
      const path = `users/${uid}/pushTokens/${tokenDocId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'pushTokens', tokenDocId));
        knownPushTokenDocKeys.delete(`${uid}:${tokenDocId}`);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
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
      JSON.stringify({ dateKey: todayKey, keys: Array.from(existing).slice(-20) }),
    );
  } catch {
    // Ignore storage errors
  }
}

function dispatchBrowserNotification(title: string, body: string): void {
  if (isNativeCapacitor()) {
    void LocalNotifications.schedule({
      notifications: [
        {
          id: Math.abs(Date.now() % 2_000_000_000),
          title,
          body,
          schedule: { at: new Date(Date.now() + 250) },
        },
      ],
    }).catch(() => {
      // Fallback handled by caller toast
    });
    return;
  }

  if (isTauriDesktop()) {
    void dispatchDesktopNotification(title, body);
    return;
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: title,
    });
  } catch {
    // Fallback handled by caller toast
  }
}

export function startLocalReminderScheduler(options: {
  getPreferences: () => UserPreferences;
  getDueHifzCount: () => number;
  onReminderToast: (title: string, description: string) => void;
}): () => void {
  if (typeof window === 'undefined') return () => {};

  const checkReminders = () => {
    const prefs = options.getPreferences();
    if (!prefs.notificationsEnabled) return;

    const now = new Date();
    const todayKey = getTodayDateKey(now);
    const sent = loadSentReminderKeys(todayKey);

    // 1. Prayer time reminders based on user's lead-time (0, 10, or 15 min)
    const schedule = computeDailyPrayerSchedule(prefs, now);
    const leadMs = prefs.prayerReminderMinutes * 60_000;
    const nowMs = now.getTime();

    for (const item of schedule.items) {
      if (!item.isObligatory) continue;
      const triggerMs = item.time.getTime() - leadMs;
      const delta = nowMs - triggerMs;
      const key = `prayer_${item.key}_${prefs.prayerReminderMinutes}`;
      if (delta >= 0 && delta < 90_000 && !sent.has(key)) {
        markReminderSent(todayKey, key);
        const title =
          prefs.prayerReminderMinutes > 0
            ? `${item.label} in ${prefs.prayerReminderMinutes} min`
            : `${item.label} Prayer Time`;
        const body = `${item.label} (${item.arabicLabel}) is at ${item.formattedTime} in ${prefs.location.name}.`;
        dispatchBrowserNotification(title, body);
        options.onReminderToast(title, body);
      }
    }

    // 2. Daily Hifz review reminder once after 09:00 local time if cards are due
    if (prefs.hifzReminderEnabled && now.getHours() >= 9) {
      const dueCount = options.getDueHifzCount();
      const hifzKey = 'hifz_daily_due';
      if (dueCount > 0 && !sent.has(hifzKey)) {
        markReminderSent(todayKey, hifzKey);
        const title = 'Hifz Review Ready';
        const body = `You have ${dueCount} memorization ${dueCount === 1 ? 'card' : 'cards'} due for today’s spaced-repetition session.`;
        dispatchBrowserNotification(title, body);
        options.onReminderToast(title, body);
      }
    }

    // 3. Islamic calendar event & custom task reminders once after 08:00 local time on matching Hijri date
    const categoryPrefs = loadReminderCategoryPrefs();
    if (now.getHours() >= 8) {
      const activeTimeZone = resolveLocationTimeZone(prefs.location);
      const hijriToday = getHijriDate(now, activeTimeZone, clampHijriOffset(prefs.hijriOffsetDays));
      const disabledSet = new Set(prefs.disabledEventReminders ?? []);
      const activeEvents = [
        ...CANONICAL_ISLAMIC_EVENTS.filter((ev) =>
          isEventReminderAllowed(ev, disabledSet, categoryPrefs),
        ),
        ...(prefs.customIslamicEvents ?? []).filter((ev) =>
          isEventReminderAllowed(ev, disabledSet, categoryPrefs),
        ),
      ];

      for (const ev of activeEvents) {
        if (ev.hijriMonth !== hijriToday.month || ev.hijriDay !== hijriToday.day) continue;
        const eventKey = `islamic_event_${ev.id}`;
        if (!sent.has(eventKey)) {
          markReminderSent(todayKey, eventKey);
          const title = ev.title;
          const body = `${hijriToday.formatted} · ${ev.virtueOrSignificance || ev.description}`;
          dispatchBrowserNotification(title, body);
          options.onReminderToast(title, body);
        }
      }

      // 3b. Optional recurring White Days (13, 14, 15 — excluding 13 Dhul Hijjah / Days of Tashreeq)
      if (
        categoryPrefs.sunnahFasts &&
        !getForbiddenFastingNotice(hijriToday.month, hijriToday.day) &&
        isWhiteDay(hijriToday.day, hijriToday.month) &&
        !sent.has('sunnah_white_day')
      ) {
        markReminderSent(todayKey, 'sunnah_white_day');
        const title = `White Days Sunnah Fast (${hijriToday.day} ${hijriToday.monthName})`;
        const body = 'Today is one of the blessed White Days (Ayyam al-Bid: 13–15).';
        dispatchBrowserNotification(title, body);
        options.onReminderToast(title, body);
      }

      // 3c. Optional Friday Jumu'ah Surah Al-Kahf & Salawat nudge
      if (categoryPrefs.jumuah && now.getDay() === 5 && now.getHours() >= 9 && !sent.has('jumuah_kahf')) {
        markReminderSent(todayKey, 'jumuah_kahf');
        const title = "Jumu'ah Mubarak — Surah Al-Kahf";
        const body = 'Recite Surah Al-Kahf (18) and send abundant Salawat upon the Prophet ﷺ today.';
        dispatchBrowserNotification(title, body);
        options.onReminderToast(title, body);
      }
    }

    // 4. Optional Daily Adhkar morning/evening nudges
    if (categoryPrefs.dailyAdhkar) {
      const hour = now.getHours();
      if (hour >= 6 && hour < 10 && !sent.has('adhkar_morning')) {
        markReminderSent(todayKey, 'adhkar_morning');
        const title = 'Morning Adhkar';
        const body = 'Pause for a moment of protection and gratitude in Duas & Tasbeeh.';
        dispatchBrowserNotification(title, body);
        options.onReminderToast(title, body);
      } else if (hour >= 17 && hour < 21 && !sent.has('adhkar_evening')) {
        markReminderSent(todayKey, 'adhkar_evening');
        const title = 'Evening Adhkar';
        const body = 'Close the day gently with authentic evening remembrance.';
        dispatchBrowserNotification(title, body);
        options.onReminderToast(title, body);
      }
    }
  };

  const initialTimer = window.setTimeout(checkReminders, 5_000);
  const intervalId = window.setInterval(checkReminders, 60_000);

  return () => {
    window.clearTimeout(initialTimer);
    window.clearInterval(intervalId);
  };
}
