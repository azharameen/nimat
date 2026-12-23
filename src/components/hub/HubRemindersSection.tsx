import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellSlash,
  CalendarPlus,
  Check,
  CloudArrowDown,
  DeviceMobile,
  MapPin,
  SpeakerHigh,
  SpeakerSlash,
  Trash,
  Vibrate,
  Watch,
} from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import type { ShowToastOptions } from '../../context/ToastContext';
import {
  addSavedMasjidPin,
  evaluateDeviceMasjidQuiet,
  loadMasjidVault,
  refreshBrowserPositionQuietly,
  refreshNearbyMasajidCache,
  removeSavedMasjidPin,
  setManualMasjidQuietTimer,
  type MasjidQuietVault,
} from '../../services/masjidQuietService';
import {
  disableNotificationsAndPush,
  enableNotificationsAndPush,
  getExtendedNotificationCapabilities,
  getPushSupportState,
  sendTestPrayerNotification,
} from '../../services/messagingService';
import {
  downloadIcsFile,
  getRuntimePlatform,
  isNativeCapacitor,
  openNativeDndPolicySettings,
  openNativeExactAlarmSettings,
  restoreDeviceSoundAfterMasjid,
} from '../../services/nativePlatform';
import { getHijriDate } from '../../services/hijriCalendar';
import { resolveLocationTimeZone } from '../../services/prayerService';
import { pushPrayerScheduleToWatch } from '../../services/watchBridge';
import {
  cacheVocalAdhanAudio,
  clearVocalAdhanCache,
  isPrayerAudioPlaying,
  isVocalAdhanCached,
  playPrayerAlertSound,
  stopPrayerAudio,
  subscribePrayerAudioPlayback,
} from '../../services/prayerAudioEngine';
import { computeDailyPrayerSchedule } from '../../services/prayerService';
import { calculateZakat, loadZakatVault } from '../../services/zakatCalculator';
import type {
  FardDutiesAlerts,
  PerPrayerAlerts,
  PrayerSoundMode,
  PushRegistrationState,
  SalahPrayerKey,
  UserPreferences,
} from '../../types/app';
import { computeActiveDueAlerts } from '../../utils/alertInboxHelpers';
import {
  buildIcsCalendarExport,
  generateRollingNotificationPlan,
} from '../../utils/notificationPlanner';
import {
  sanitizeFardDutiesAlerts,
  sanitizePerPrayerAlerts,
  sanitizePrayerSoundMode,
} from '../../utils/syncStateSanitizers';
import {
  AlertBanner,
  Button,
  FilterChip,
  FormField,
  Input,
  RowList,
  SettingToggleRow,
  SurfaceCard,
  Switch,
} from '../ui';
import { ReminderCategoriesCard } from '../worship/ReminderCategoriesCard';

export interface HubRemindersSectionProps {
  userUid: string | null;
  preferences: UserPreferences;
  pushState: PushRegistrationState | null;
  reminderBusy: boolean;
  onSetReminderBusy: (busy: boolean) => void;
  onSetPushState: (next: PushRegistrationState) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onShowToast: (toast: string | ShowToastOptions) => void;
}

const SALAH_KEYS: ReadonlyArray<{ key: SalahPrayerKey; label: string }> = [
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' },
];

const FARD_DUTY_ROWS: ReadonlyArray<{
  key: keyof FardDutiesAlerts;
  label: string;
  description: string;
}> = [
  {
    key: 'jumuahFard',
    label: "Jumu'ah Obligatory Prayer",
    description: 'Elevates Friday Dhuhr slot to Jumu’ah Khutbah & Salah urgency.',
  },
  {
    key: 'ramadanSuhoorIftar',
    label: 'Ramadan Suhoor & Iftar',
    description: 'Pre-Fajr Suhoor close (40m early) and Maghrib Iftar reminders in Ramadan.',
  },
  {
    key: 'zakatHawl',
    label: 'Wajib Zakat al-Fitr & Hawl Check',
    description: '27 Ramadan Fitr reminder + Nisab vault alerts when eligible.',
  },
  {
    key: 'qadaNudge',
    label: 'Qada Makeup Reminder',
    description: 'Evening check-in whenever you have pending missed prayers/fasts logged.',
  },
];

const SOUND_OPTIONS: ReadonlyArray<{
  id: PrayerSoundMode;
  label: string;
  hint: string;
}> = [
  { id: 'system', label: 'System Default', hint: 'Uses OS notification tone' },
  { id: 'chime', label: 'Soft Chime', hint: 'Pure bundled two-tone chime' },
  { id: 'adhan', label: 'Vocal Adhan', hint: 'Unaccompanied human voice' },
  { id: 'silent', label: 'Silent', hint: 'Visual / haptic only' },
];

export const HubRemindersSection: React.FC<HubRemindersSectionProps> = ({
  userUid,
  preferences,
  pushState,
  reminderBusy,
  onSetReminderBusy,
  onSetPushState,
  onUpdatePreferences,
  onShowToast,
}) => {
  const { state, toggleSalahPrayer, openWorshipSection, setActiveTab } = useApp();
  const runtimePlatform = getRuntimePlatform();

  const [masjidVault, setMasjidVault] = useState<MasjidQuietVault>(() => loadMasjidVault());
  const [wifiSsid, setWifiSsid] = useState<string>('');
  const [osmBusy, setOsmBusy] = useState(false);
  const [adhanCached, setAdhanCached] = useState(false);
  const [adhanCaching, setAdhanCaching] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(() => isPrayerAudioPlaying());
  const [pinName, setPinName] = useState('');
  const [pinWifi, setPinWifi] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  useEffect(() => {
    void isVocalAdhanCached().then(setAdhanCached);
    const unsub = subscribePrayerAudioPlayback(setAudioPlaying);
    if (runtimePlatform === 'android') {
      void getExtendedNotificationCapabilities().then((caps) => {
        if (caps?.wifiSsid) {
          setWifiSsid(caps.wifiSsid);
          setPinWifi((prev) => prev || caps.wifiSsid || '');
        }
      });
    }
    return unsub;
  }, [runtimePlatform]);

  const soundMode = sanitizePrayerSoundMode(
    preferences.prayerSoundMode,
    preferences.prayerChimeEnabled,
    'chime',
  );
  const perPrayer = sanitizePerPrayerAlerts(preferences.perPrayerAlerts);
  const fardDuties = sanitizeFardDutiesAlerts(preferences.fardDutiesAlerts);

  const schedule = useMemo(
    () => computeDailyPrayerSchedule(preferences, new Date()),
    [preferences],
  );
  const masjidEval = useMemo(
    () =>
      evaluateDeviceMasjidQuiet(
        Boolean(preferences.masjidQuietEnabled),
        schedule,
        wifiSsid || undefined,
      ),
    [preferences.masjidQuietEnabled, schedule, wifiSsid, masjidVault],
  );

  const zakatDueNow = useMemo(() => {
    try {
      return calculateZakat(loadZakatVault().assets).zakatDue > 0;
    } catch {
      return false;
    }
  }, []);

  const dueAlerts = useMemo(
    () =>
      computeActiveDueAlerts({
        state,
        masjidQuietActive: masjidEval.quietActive,
        masjidName: masjidEval.matchedName,
        zakatDueNow,
      }),
    [state, masjidEval.quietActive, masjidEval.matchedName, zakatDueNow],
  );

  const manualQuietRemainingMin =
    masjidVault.manualQuietUntilMs > Date.now()
      ? Math.max(1, Math.ceil((masjidVault.manualQuietUntilMs - Date.now()) / 60_000))
      : 0;

  const handleTogglePerPrayer = (key: SalahPrayerKey) => {
    const next: PerPrayerAlerts = { ...perPrayer, [key]: !perPrayer[key] };
    onUpdatePreferences({ perPrayerAlerts: next });
  };

  const handleToggleFardDuty = (key: keyof FardDutiesAlerts) => {
    const next: FardDutiesAlerts = { ...fardDuties, [key]: !fardDuties[key] };
    onUpdatePreferences({ fardDutiesAlerts: next });
  };

  const handleCacheAdhan = async () => {
    setAdhanCaching(true);
    try {
      const ok = await cacheVocalAdhanAudio();
      setAdhanCached(ok);
      onShowToast({
        title: ok ? 'Pure Vocal Adhan cached offline' : 'Could not cache Adhan audio',
        description: ok
          ? 'Plays offline when Adhan mode is selected (outside Masjid Quiet windows).'
          : 'Check your connection or use Soft Chime offline.',
        variant: ok ? 'success' : 'warning',
      });
    } finally {
      setAdhanCaching(false);
    }
  };

  const handleFetchNearbyMosques = async () => {
    setOsmBusy(true);
    try {
      const gps = await refreshBrowserPositionQuietly();
      const lat = gps?.latitude ?? preferences.location.latitude;
      const lng = gps?.longitude ?? preferences.location.longitude;
      const res = await refreshNearbyMasajidCache(lat, lng, true);
      setMasjidVault(loadMasjidVault());
      onShowToast({
        title: res.fetched
          ? `Cached ${res.count} nearby Masajid offline`
          : 'OpenStreetMap mosque lookup unavailable right now',
        description: res.fetched
          ? 'Free OpenStreetMap data stored locally for 14 days — zero paid map keys.'
          : 'You can add a manual Masjid GPS pin or 1-tap timer anytime.',
        variant: res.fetched ? 'success' : 'warning',
      });
    } finally {
      setOsmBusy(false);
    }
  };

  const handleSaveManualPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinBusy(true);
    try {
      const gps = await refreshBrowserPositionQuietly();
      const lat = gps?.latitude ?? preferences.location.latitude;
      const lng = gps?.longitude ?? preferences.location.longitude;
      const next = addSavedMasjidPin({
        name: pinName.trim() || `${preferences.location.name} Masjid`,
        latitude: lat,
        longitude: lng,
        radiusMeters: 120,
        wifiSsid: pinWifi.trim() || undefined,
      });
      setMasjidVault(next);
      setPinName('');
      onUpdatePreferences({ masjidQuietEnabled: true });
      onShowToast({
        title: 'Saved Masjid location pin',
        description: gps
          ? 'Using your current GPS coordinates (120m quiet radius).'
          : `Using ${preferences.location.name} coordinates (enable GPS at the Masjid for exact pin).`,
        variant: 'success',
      });
    } finally {
      setPinBusy(false);
    }
  };

  const handleDownloadIcs = () => {
    const dueHifzCount = state.hifzCards.filter((c) => c.nextReviewAt <= Date.now()).length;
    const plan = generateRollingNotificationPlan({
      preferences: { ...preferences, notificationsEnabled: true },
      progress: state.progress,
      dueHifzCount,
      zakatDueNow,
      daysAhead: 7,
    });
    const ics = buildIcsCalendarExport(plan);
    const saved = downloadIcsFile('nimat-worship-alerts.ics', ics);
    onShowToast({
      title: saved ? `Exported ${plan.length} alerts (.ics)` : 'Calendar export unavailable',
      description: saved
        ? 'Import into Apple Calendar, Google Calendar, or Outlook for OS-level backup alarms.'
        : undefined,
      variant: saved ? 'success' : 'warning',
    });
  };

  const handleSyncWatchAlerts = async () => {
    const now = new Date();
    const tz = resolveLocationTimeZone(preferences.location);
    const hijri = getHijriDate(now, tz, preferences.hijriOffsetDays);
    const sunriseItem = schedule.items.find((p) => p.key === 'sunrise');
    const obligatoryItems = schedule.items.filter(
      (p): p is typeof p & { key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' } =>
        p.key !== 'sunrise',
    );
    const nextItem =
      obligatoryItems.find((p) => p.time.getTime() > now.getTime()) ?? obligatoryItems[0];

    const ok = await pushPrayerScheduleToWatch({
      schemaVersion: 2,
      dateKey: hijri.dateKey,
      cityName: preferences.location.name,
      hijriDate: hijri.formatted,
      calculationMethod: preferences.prayerMethod,
      asrMadhab: preferences.asrMadhab,
      sunrise: sunriseItem?.formattedTime ?? '',
      prayers: obligatoryItems.map((p) => ({
        id: p.key,
        name: p.label,
        arabicName: p.arabicLabel,
        time: p.formattedTime,
        isNext: p.key === nextItem?.key,
      })),
      nextPrayerName: nextItem?.label ?? 'Fajr',
      nextPrayerTime: nextItem?.formattedTime ?? '',
      qiblaBearing: schedule.qiblaDegrees,
      latitude: preferences.location.latitude,
      longitude: preferences.location.longitude,
      updatedAtMs: Date.now(),
    });
    onShowToast({
      title: ok ? 'Synced prayer alerts to watch' : 'No paired watch reachable right now',
      description: ok
        ? 'Your Wear OS or Apple Watch schedule and wrist alerts are updated.'
        : 'Open Nimat on your paired watch with Bluetooth active to sync.',
      variant: ok ? 'success' : 'warning',
    });
  };

  return (
    <div className="space-y-4">
      {/* 1. IN-APP ALERT INBOX & MISSED-SALAH CHECK */}
      {dueAlerts.length > 0 && (
        <SurfaceCard padding="md" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">Due Today &amp; Active Notices</h2>
              <p className="type-micro">
                Works reliably even if device notifications or browser permissions are off.
              </p>
            </div>
            <span className="type-micro font-semibold text-accent tabular-nums">
              {dueAlerts.length} active
            </span>
          </div>
          <div className="divide-y divide-hairline">
            {dueAlerts.slice(0, 6).map((alert) => (
              <div key={alert.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">{alert.title}</p>
                  <p className="type-micro mt-0.5 leading-snug">{alert.detail}</p>
                </div>
                {alert.actionType === 'mark_salah' && alert.prayerKey ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                    onClick={() => toggleSalahPrayer(alert.prayerKey!)}
                  >
                    <Check className="w-3.5 h-3.5 text-accent" weight="bold" />
                    <span>Mark Prayed</span>
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="shrink-0 text-accent"
                    onClick={() => {
                      if (alert.actionType === 'open_hifz') {
                        setActiveTab('hifz');
                      } else if (alert.actionType === 'open_quran') {
                        setActiveTab('quran');
                      } else {
                        openWorshipSection(
                          (alert.worshipSection as 'prayer' | 'fasting' | 'zakat' | 'calendar') ??
                            'prayer',
                        );
                      }
                    }}
                  >
                    <span>Open</span>
                  </Button>
                )}
              </div>
            ))}
          </div>
        </SurfaceCard>
      )}

      {/* 2. MASTER & FARD MANDATORY NOTIFICATION CONTROLS */}
      <SurfaceCard padding="md" className="space-y-3.5">
        <div>
          <h2 className="text-sm font-semibold text-ink">Master &amp; Fard Alert Controls</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Obligatory 5 daily Fard prayers, Ramadan &amp; Zakat duties, plus per-prayer switches across Mobile, Web/PWA, and Desktop.
          </p>
        </div>

        <RowList framed>
          <SettingToggleRow
            leading={<Bell className="w-4 h-4 text-accent" weight="duotone" />}
            label="All Prayer & Worship Alerts"
            description={
              pushState?.permission === 'denied'
                ? 'Blocked in OS/browser settings — In-App Inbox & .ics backup still work below.'
                : preferences.notificationsEnabled && pushState?.tokenRegistered
                  ? '7-day offline local alarms + Firebase Cloud Messaging push active.'
                  : preferences.notificationsEnabled && pushState?.vapidConfigured && !userUid
                    ? 'Local alarms active — sign in with verified email to link Firebase Cloud Push.'
                    : preferences.notificationsEnabled && runtimePlatform === 'web' && !pushState?.vapidConfigured
                      ? 'Local browser alarms active (closed-tab Web Push requires VITE_FIREBASE_VAPID_KEY).'
                      : '7-day offline local alarms, Firebase Cloud Push & desktop reminders.'
            }
            checked={preferences.notificationsEnabled}
            disabled={reminderBusy || pushState?.supported === false}
            onToggle={async () => {
              onSetReminderBusy(true);
              try {
                if (!preferences.notificationsEnabled) {
                  const res = await enableNotificationsAndPush(
                    userUid,
                    preferences,
                    (title, body) =>
                      onShowToast({ title, description: body, variant: 'info', durationMs: 6000 }),
                  );
                  if (!res.granted) {
                    onUpdatePreferences({ notificationsEnabled: false });
                    onShowToast({
                      title: 'Notifications not enabled',
                      description: res.reason ?? 'Allow notifications in your device or site settings.',
                      variant: 'warning',
                    });
                  } else {
                    onUpdatePreferences({ notificationsEnabled: true });
                    onShowToast({
                      title: res.fcmRegistered
                        ? 'Firebase Push & 7-day offline reminders enabled'
                        : '7-day prayer & worship reminders enabled',
                      description:
                        !res.fcmRegistered && !userUid
                          ? 'Sign in with a verified email anytime to link cloud push delivery.'
                          : undefined,
                      variant: 'success',
                    });
                  }
                } else {
                  await disableNotificationsAndPush(userUid);
                  onUpdatePreferences({ notificationsEnabled: false });
                  onShowToast('Notifications paused (In-App Inbox stays active)');
                }
                const refreshed = await getPushSupportState();
                onSetPushState(refreshed);
              } finally {
                onSetReminderBusy(false);
              }
            }}
          />
        </RowList>

        <div className="pt-2.5 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-ink-muted">Early lead-time nudge before Fard time</span>
          <div className="flex items-center gap-1.5">
            {([0, 10, 15] as const).map((mins) => (
              <FilterChip
                key={mins}
                size="sm"
                active={preferences.prayerReminderMinutes === mins}
                onClick={() => onUpdatePreferences({ prayerReminderMinutes: mins })}
                className="tabular-nums"
              >
                {mins === 0 ? 'Exact time only' : `${mins}m early + exact`}
              </FilterChip>
            ))}
          </div>
        </div>

        {/* 5 Daily Fard Prayer Switches */}
        <div className="pt-2.5 border-t border-hairline space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink">Mandatory 5 Fard Prayers</span>
            <span className="type-micro">Per-prayer alert toggles</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {SALAH_KEYS.map((item) => (
              <FilterChip
                key={item.key}
                active={perPrayer[item.key]}
                onClick={() => handleTogglePerPrayer(item.key)}
                className="justify-center"
              >
                {item.label}
              </FilterChip>
            ))}
          </div>
        </div>

        {/* Silent & Do Not Disturb (DND) Behavior for Fard */}
        <div className="pt-2.5 border-t border-hairline space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink">
                Allow Fard Alerts Through Do Not Disturb (DND)
              </p>
              <p className="type-micro leading-snug">
                Android uses a dedicated Fard Bypass channel; iOS uses Time-Sensitive delivery. Sunnah alerts remain gentle.
              </p>
            </div>
            <Switch
              checked={Boolean(preferences.fardDndBypassEnabled)}
              ariaLabel="Toggle Fard DND Override"
              onChange={() =>
                onUpdatePreferences({
                  fardDndBypassEnabled: !preferences.fardDndBypassEnabled,
                })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink">
                Vibrate for Fard in Phone Silent Mode
              </p>
              <p className="type-micro leading-snug">
                Respects Silent mode audibly while vibrating discreetly for obligatory prayers.
              </p>
            </div>
            <Switch
              checked={preferences.fardSilentVibrateOnly !== false}
              ariaLabel="Toggle Fard Silent Mode Vibration"
              onChange={() =>
                onUpdatePreferences({
                  fardSilentVibrateOnly: !(preferences.fardSilentVibrateOnly !== false),
                })
              }
            />
          </div>

          {(runtimePlatform === 'android' || runtimePlatform === 'ios') && (
            <div className="rounded-[var(--ds-radius-inset)] bg-subtle/60 border border-hairline p-2.5 space-y-2">
              <p className="type-micro text-ink">
                <DeviceMobile className="w-3.5 h-3.5 inline mr-1 text-accent" />
                {runtimePlatform === 'android'
                  ? `Android Status: Exact Alarms ${pushState?.exactAlarmGranted ? 'Granted' : 'Needs Permission'} · DND Access ${pushState?.dndPolicyGranted ? 'Granted' : 'Needs Permission'}`
                  : `iOS Time-Sensitive Notifications: ${pushState?.timeSensitiveGranted ? 'Enabled' : 'Check iOS Focus / Settings'}`}
              </p>
              <div className="flex flex-wrap gap-2">
                {runtimePlatform === 'android' && !pushState?.exactAlarmGranted && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void openNativeExactAlarmSettings()}
                  >
                    Grant Exact Alarms
                  </Button>
                )}
                {((runtimePlatform === 'android' && !pushState?.dndPolicyGranted) ||
                  (runtimePlatform === 'ios' && !pushState?.timeSensitiveGranted)) && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void openNativeDndPolicySettings()}
                  >
                    {runtimePlatform === 'android'
                      ? 'Grant DND Policy Access'
                      : 'Open iOS Notification Settings'}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Obligatory Fard & Wajib Duties + Daily Hifz */}
        <div className="pt-2.5 border-t border-hairline space-y-2.5">
          {FARD_DUTY_ROWS.map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink">{row.label}</p>
                <p className="type-micro leading-snug">{row.description}</p>
              </div>
              <Switch
                checked={fardDuties[row.key]}
                ariaLabel={`Toggle ${row.label}`}
                onChange={() => handleToggleFardDuty(row.key)}
              />
            </div>
          ))}

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink">Daily Hifz review reminder</p>
              <p className="type-micro leading-snug">
                Nudge after 9:00 AM when Quran or Hadith memorization cards are due.
              </p>
            </div>
            <Switch
              checked={preferences.hifzReminderEnabled}
              ariaLabel="Toggle daily Hifz review reminder"
              onChange={() =>
                onUpdatePreferences({
                  hifzReminderEnabled: !preferences.hifzReminderEnabled,
                })
              }
            />
          </div>
        </div>
      </SurfaceCard>

      {/* 3. SHARIAH-COMPLIANT AUDIO & GLOBAL HAPTICS */}
      <SurfaceCard padding="md" className="space-y-3.5">
        <div>
          <h2 className="text-sm font-semibold text-ink">Alert Sound &amp; Tactile Haptics</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Pure human Vocal Adhan, soft sine chime, device system sound, or Silent — strictly zero musical instruments.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SOUND_OPTIONS.map((opt) => {
            const active = soundMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onUpdatePreferences({
                    prayerSoundMode: opt.id,
                    prayerChimeEnabled: opt.id === 'chime' || opt.id === 'adhan',
                  })
                }
                aria-pressed={active}
                className={`min-h-[54px] rounded-[var(--ds-radius-inset)] border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? 'bg-accent text-accent-ink border-transparent'
                    : 'bg-canvas border-hairline text-ink hover:border-accent/45'
                }`}
              >
                <p className="text-xs font-semibold">{opt.label}</p>
                <p
                  className={`type-micro mt-0.5 ${
                    active ? 'text-accent-ink/85' : 'text-ink-muted'
                  }`}
                >
                  {opt.hint}
                </p>
              </button>
            );
          })}
        </div>

        {soundMode === 'adhan' && (
          <div className="rounded-[var(--ds-radius-inset)] bg-subtle/50 border border-hairline p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink">
                Pure Vocal Adhan Offline Cache
              </p>
              <p className="type-micro">
                {adhanCached
                  ? 'Cached offline on this device (plays anytime without Wi-Fi).'
                  : 'Download once (~1.2 MB) so Vocal Adhan plays reliably offline.'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!adhanCached ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={adhanCaching}
                  onClick={() => void handleCacheAdhan()}
                >
                  <CloudArrowDown className="w-4 h-4 text-accent" />
                  <span>{adhanCaching ? 'Caching…' : 'Cache Offline'}</span>
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await clearVocalAdhanCache();
                    setAdhanCached(false);
                    onShowToast('Cleared cached Vocal Adhan audio');
                  }}
                >
                  <Trash className="w-3.5 h-3.5" />
                  <span>Remove Cache</span>
                </Button>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              void playPrayerAlertSound(soundMode, {
                isMasjidQuiet: masjidEval.quietActive,
                isPreview: true,
              })
            }
          >
            <SpeakerHigh className="w-4 h-4 text-accent" />
            <span>Preview Sound</span>
          </Button>
          {audioPlaying && (
            <Button variant="ghost" size="sm" onClick={stopPrayerAudio}>
              <SpeakerSlash className="w-4 h-4" />
              <span>Stop Audio</span>
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              void sendTestPrayerNotification(preferences, (title, description) =>
                onShowToast({ title, description, variant: 'info', durationMs: 5000 }),
              )
            }
          >
            <Bell className="w-4 h-4 text-accent" />
            <span>Send Test Notification</span>
          </Button>
        </div>

        <div className="pt-2.5 border-t border-hairline flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Vibrate className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink">Tactile Haptic Feedback</p>
              <p className="type-micro leading-snug">
                Subtle haptics on Salah logging, Qibla Kaaba alignment lock, Tasbeeh, Hifz, and Quran bookmarks.
              </p>
            </div>
          </div>
          <Switch
            checked={preferences.hapticsEnabled !== false}
            ariaLabel="Toggle tactile haptic feedback"
            onChange={() =>
              onUpdatePreferences({
                hapticsEnabled: !(preferences.hapticsEnabled !== false),
              })
            }
          />
        </div>
      </SurfaceCard>

      {/* 4. SMART MASJID AUTO-SILENT (ZERO PAID MAPS) */}
      <SurfaceCard padding="md" className="space-y-3.5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-ink flex items-center gap-1.5">
              <BellSlash className="w-4 h-4 text-accent" weight="duotone" />
              <span>Smart Masjid Auto-Silent (Zero Paid Maps)</span>
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Automatically mutes Nimat audio during prayer windows at a Masjid using cached OpenStreetMap pins, personal GPS pins, Android Wi-Fi SSID, or a 1-tap timer.
            </p>
          </div>
          <Switch
            checked={Boolean(preferences.masjidQuietEnabled)}
            ariaLabel="Toggle Smart Masjid Auto-Silent"
            onChange={() => {
              const nextEnabled = !preferences.masjidQuietEnabled;
              onUpdatePreferences({ masjidQuietEnabled: nextEnabled });
              if (!nextEnabled) {
                void restoreDeviceSoundAfterMasjid();
              }
            }}
          />
        </div>

        {masjidEval.quietActive && (
          <AlertBanner tone="info" className="text-xs">
            <strong>Masjid Quiet Active:</strong> {masjidEval.matchedName ?? 'Quiet Timer'} (
            {masjidEval.reason === 'manual_timer'
              ? `${manualQuietRemainingMin}m remaining`
              : 'Inside prayer window'}
            ) — Chime &amp; Vocal Adhan muted.
          </AlertBanner>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={manualQuietRemainingMin > 0 ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => {
              const next = setManualMasjidQuietTimer(manualQuietRemainingMin > 0 ? null : 45);
              setMasjidVault(next);
              if (next.manualQuietUntilMs > Date.now()) {
                onUpdatePreferences({ masjidQuietEnabled: true });
                onShowToast('Masjid Quiet active for 45 minutes');
              } else {
                void restoreDeviceSoundAfterMasjid();
                onShowToast('Masjid Quiet timer cleared');
              }
            }}
          >
            <BellSlash className="w-4 h-4" />
            <span>
              {manualQuietRemainingMin > 0
                ? `Quiet Active (${manualQuietRemainingMin}m) · Tap to End`
                : 'Masjid Quiet (45m)'}
            </span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            disabled={osmBusy}
            onClick={() => void handleFetchNearbyMosques()}
          >
            <MapPin className="w-4 h-4 text-accent" />
            <span>
              {osmBusy
                ? 'Caching Nearby Masajid…'
                : `Cache Nearby Masajid (${masjidVault.osmCachedPins.length})`}
            </span>
          </Button>
        </div>

        {runtimePlatform === 'android' && (
          <div className="pt-2.5 border-t border-hairline space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink">
                  Auto-Silence Android Ringer at Masjid &amp; Restore After
                </p>
                <p className="type-micro leading-snug">
                  Switches Android ringer to Vibrate during congregation and restores your previous ringer afterward (requires DND Policy access).
                </p>
              </div>
              <Switch
                checked={Boolean(preferences.masjidAutoSilenceDevice)}
                ariaLabel="Toggle Android Masjid Auto-Silence Ringer"
                onChange={() => {
                  const nextAuto = !preferences.masjidAutoSilenceDevice;
                  onUpdatePreferences({ masjidAutoSilenceDevice: nextAuto });
                  if (!nextAuto) {
                    void restoreDeviceSoundAfterMasjid();
                  }
                }}
              />
            </div>
            {masjidVault.ringerSnapshot?.active && (
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await restoreDeviceSoundAfterMasjid();
                  const v = loadMasjidVault();
                  v.ringerSnapshot = null;
                  setMasjidVault(v);
                  onShowToast('Restored device sound');
                }}
              >
                Restore Device Sound Now
              </Button>
            )}
          </div>
        )}

        {runtimePlatform === 'ios' && (
          <div className="rounded-[var(--ds-radius-inset)] bg-subtle/60 border border-hairline p-2.5 space-y-1">
            <p className="text-xs font-medium text-ink">
              iOS Focus Automation Tip (Free Native Mute)
            </p>
            <p className="type-micro leading-snug">
              Apple does not let third-party apps flip the hardware Silent switch. Nimat automatically silences its own Chime &amp; Adhan inside a Masjid; to silence all other apps automatically on arrival, open <strong>Shortcuts → Automation → Arrive at Masjid → Set Focus (Do Not Disturb)</strong>.
            </p>
          </div>
        )}

        {/* Manual Masjid Pin Form */}
        <form
          onSubmit={(e) => void handleSaveManualPin(e)}
          className="pt-2.5 border-t border-hairline grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
        >
          <div className="sm:col-span-5">
            <FormField label="Save Personal Masjid Pin (Offline)">
              <Input
                surface="canvas"
                value={pinName}
                onChange={(e) => setPinName(e.target.value)}
                placeholder="e.g. Masjid Al-Noor"
                maxLength={80}
              />
            </FormField>
          </div>
          <div className="sm:col-span-4">
            <FormField label="Optional Masjid Wi-Fi SSID">
              <Input
                surface="canvas"
                value={pinWifi}
                onChange={(e) => setPinWifi(e.target.value)}
                placeholder="e.g. Masjid_Guest"
                maxLength={64}
              />
            </FormField>
          </div>
          <div className="sm:col-span-3">
            <Button type="submit" variant="secondary" fullWidth disabled={pinBusy}>
              {pinBusy ? 'Saving…' : 'Pin Current Spot'}
            </Button>
          </div>
        </form>

        {masjidVault.savedPins.length > 0 && (
          <div className="divide-y divide-hairline border-t border-hairline">
            {masjidVault.savedPins.map((pin) => (
              <div key={pin.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink truncate">{pin.name}</p>
                  <p className="type-micro tabular-nums">
                    {pin.latitude.toFixed(3)}°, {pin.longitude.toFixed(3)}° · {pin.radiusMeters}m
                    {pin.wifiSsid ? ` · Wi-Fi: ${pin.wifiSsid}` : ''}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove ${pin.name}`}
                  onClick={() => setMasjidVault(removeSavedMasjidPin(pin.id))}
                >
                  <Trash className="w-3.5 h-3.5 text-danger" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>

      {/* 5. OPTIONAL SUNNAH & ISLAMIC CALENDAR CATEGORIES */}
      <ReminderCategoriesCard />

      {/* 6. OFFLINE CALENDAR BACKUP (.ics) & WATCH SYNC */}
      <SurfaceCard
        padding="md"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
            <CalendarPlus className="w-4 h-4 text-accent" weight="duotone" />
            <span>Offline Calendar Backup (.ics) &amp; Watch Alerts</span>
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Download the next 7 days of Fard prayers, Ramadan &amp; calendar alerts to Apple, Google, or Outlook Calendar — works even if the browser is closed.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isNativeCapacitor() && (
            <Button variant="secondary" size="sm" onClick={() => void handleSyncWatchAlerts()}>
              <Watch className="w-4 h-4 text-accent" />
              <span>Sync Watch Alerts</span>
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={handleDownloadIcs}>
            <CloudArrowDown className="w-4 h-4 text-accent" />
            <span>Export .ics Backup</span>
          </Button>
        </div>
      </SurfaceCard>
    </div>
  );
};
