import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  ArrowClockwise,
  Bell,
  DownloadSimple,
  Drop,
  Fire,
  Footprints,
  Heartbeat,
  Lock,
  MoonStars,
  Pause,
  PencilSimple,
  Play,
  ShieldCheck,
  Trash,
} from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { useLivePrayerContext } from '../../hooks/useLivePrayerContext';
import {
  getHealthCapabilities,
  openPlatformHealthSettings,
  readTodayHealthSnapshot,
  requestHealthPermissions,
  sendLocalHealthNudgeNotification,
  writeHydrationToDeviceHealth,
} from '../../services/healthBridge';
import {
  clearLocalHealthVault,
  createEmptyDailyRecord,
  loadLocalHealthVault,
  saveLocalHealthVault,
  serializeHealthVaultExport,
  subscribeLocalHealthVault,
  upsertDailyHealthRecord,
} from '../../services/localHealthVault';
import { triggerNativeHaptic } from '../../services/nativePlatform';
import { getCityDateKey, resolveLocationTimeZone } from '../../services/prayerService';
import type {
  HealthCapabilities,
  HealthMetricKey,
  LocalHealthVault,
} from '../../types/health';
import {
  computeSittingStreakMinutes,
  evaluateFastingHydrationWindow,
  formatSittingDuration,
  formatSleepDuration,
  selectHealthDuaSuggestions,
} from '../../utils/healthHelpers';
import { sanitizePersonalProfile } from '../../utils/syncStateSanitizers';
import {
  AlertBanner,
  BottomSheet,
  Button,
  FilterChip,
  FormField,
  FormGrid,
  Input,
  InteractiveRow,
  ProgressTrack,
  RowList,
  SectionHeading,
  Select,
  SettingToggleRow,
  SurfaceCard,
} from '../ui';

const METRIC_LABELS: Record<HealthMetricKey, string> = {
  steps: 'Steps & Movement',
  hydration: 'Hydration & Water',
  sleep: 'Sleep & Rest',
  sitting: 'Sitting Break Timer',
  heartRate: 'Heart Rate',
  activeCalories: 'Active Calories',
};

const PERMISSION_LABELS: Record<string, string> = {
  granted: 'Ready',
  denied: 'Denied',
  not_determined: 'Permission needed',
  unavailable: 'Manual mode',
};

export interface SettingsHealthPanelProps {
  onOverlayOpenChange?: (open: boolean) => void;
}

export const SettingsHealthPanel: React.FC<SettingsHealthPanelProps> = ({
  onOverlayOpenChange,
}) => {
  const { state, showToast, openWorshipSection, updatePreferences } = useApp();
  const livePrayer = useLivePrayerContext({ preferences: state.preferences, tickMs: 60_000 });
  const prefs = state.preferences;
  const profile = sanitizePersonalProfile(prefs.personalProfile);
  const timeZone = resolveLocationTimeZone(prefs.location);

  const [vault, setVault] = useState<LocalHealthVault>(() => loadLocalHealthVault());
  const [capabilities, setCapabilities] = useState<HealthCapabilities | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [showLogSheet, setShowLogSheet] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Manual entry drafts
  const [stepsDraft, setStepsDraft] = useState('0');
  const [sleepHoursDraft, setSleepHoursDraft] = useState('0');
  const [heartRateDraft, setHeartRateDraft] = useState('');
  const [caloriesDraft, setCaloriesDraft] = useState('0');

  // Biometrics drafts (synced whenever profile updates from cloud merge or other views)
  const [heightDraft, setHeightDraft] = useState(String(profile.heightCm));
  const [weightDraft, setWeightDraft] = useState(String(profile.weightKg));
  const [ageDraft, setAgeDraft] = useState(String(profile.age));
  const [genderDraft, setGenderDraft] = useState<'male' | 'female' | 'unspecified'>(profile.gender);
  const [activityDraft, setActivityDraft] = useState<'sedentary' | 'light' | 'moderate' | 'active'>(
    profile.activityLevel,
  );

  useEffect(() => {
    setHeightDraft(String(profile.heightCm));
    setWeightDraft(String(profile.weightKg));
    setAgeDraft(String(profile.age));
    setGenderDraft(profile.gender);
    setActivityDraft(profile.activityLevel);
  }, [
    profile.heightCm,
    profile.weightKg,
    profile.age,
    profile.gender,
    profile.activityLevel,
  ]);

  const handleSaveBiometrics = () => {
    const rawHeight = Number(heightDraft);
    const rawWeight = Number(weightDraft);
    const rawAge = Number(ageDraft);

    const heightCm =
      heightDraft.trim() !== '' && Number.isFinite(rawHeight) && rawHeight > 0
        ? Math.max(50, Math.min(250, Math.round(rawHeight)))
        : profile.heightCm;
    const weightKg =
      weightDraft.trim() !== '' && Number.isFinite(rawWeight) && rawWeight > 0
        ? Math.max(20, Math.min(300, Math.round(rawWeight)))
        : profile.weightKg;
    const age =
      ageDraft.trim() !== '' && Number.isFinite(rawAge) && rawAge > 0
        ? Math.max(5, Math.min(120, Math.round(rawAge)))
        : profile.age;

    setHeightDraft(String(heightCm));
    setWeightDraft(String(weightKg));
    setAgeDraft(String(age));

    updatePreferences({
      personalProfile: {
        ...profile,
        heightCm,
        weightKg,
        age,
        gender: genderDraft,
        activityLevel: activityDraft,
        updatedAt: Date.now(),
      },
    });
    void triggerNativeHaptic('success');
    showToast('Physical profile & biometrics saved successfully');
  };

  useEffect(() => {
    onOverlayOpenChange?.(showLogSheet || showClearConfirm);
  }, [onOverlayOpenChange, showLogSheet, showClearConfirm]);

  useEffect(() => {
    const unsub = subscribeLocalHealthVault(() => {
      setVault(loadLocalHealthVault());
    });
    return unsub;
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const todayKey = useMemo(
    () => getCityDateKey(new Date(nowMs), timeZone),
    [nowMs, timeZone],
  );

  const todayRecord = useMemo(
    () => vault.recordsByDate[todayKey] ?? createEmptyDailyRecord(todayKey, nowMs),
    [vault.recordsByDate, todayKey, nowMs],
  );

  const refreshFromNative = useCallback(
    async (currentCaps?: HealthCapabilities, silent = false) => {
      const caps = currentCaps ?? capabilities;
      if (!caps || !caps.available) return;
      setSyncing(true);
      try {
        const snapshot = await readTodayHealthSnapshot(todayKey);
        if (snapshot && Object.keys(snapshot).length > 1) {
          const latest = loadLocalHealthVault();
          const updated = upsertDailyHealthRecord(latest, todayKey, snapshot, Date.now());
          saveLocalHealthVault({
            ...updated,
            lastSyncedAtMs: Date.now(),
            connectedProvider:
              caps.provider === 'health_connect' || caps.provider === 'healthkit'
                ? caps.provider
                : 'none',
          });
          if (!silent) showToast('Synced today’s records from your device');
        } else if (!silent) {
          showToast('No new device health records found yet today');
        }
      } finally {
        setSyncing(false);
      }
    },
    [capabilities, showToast, todayKey],
  );

  useEffect(() => {
    let active = true;
    void getHealthCapabilities().then((caps) => {
      if (!active) return;
      setCapabilities(caps);
      const latestVault = loadLocalHealthVault();
      if (caps.connected && latestVault.alerts.syncOnOpen) {
        void refreshFromNative(caps, true);
      }
    });
    return () => {
      active = false;
    };
    // Only run capability check on mount / day rollover
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayKey]);

  const fajrMs = useMemo(() => {
    const item = livePrayer.dailySchedule.items.find((i) => i.key === 'fajr');
    return item ? item.time.getTime() : null;
  }, [livePrayer.dailySchedule]);

  const maghribMs = useMemo(() => {
    const item = livePrayer.dailySchedule.items.find((i) => i.key === 'maghrib');
    return item ? item.time.getTime() : null;
  }, [livePrayer.dailySchedule]);

  const isTodayFastLogged = Boolean(state.progress.fastingLog?.[todayKey]);
  const isRamadanToday = livePrayer.hijriToday.isRamadan;

  const fastingHydration = useMemo(
    () =>
      evaluateFastingHydrationWindow({
        nowMs,
        alerts: vault.alerts,
        isRamadan: isRamadanToday,
        isTodayFastLogged,
        fajrMs,
        maghribMs,
        wakeTime: profile.wakeTime,
        sleepTime: profile.sleepTime,
        timeZone,
      }),
    [
      nowMs,
      vault.alerts,
      isRamadanToday,
      isTodayFastLogged,
      fajrMs,
      maghribMs,
      profile.wakeTime,
      profile.sleepTime,
      timeZone,
    ],
  );

  const isManualPlatform = !capabilities || capabilities.provider === 'manual';

  const sittingStreakMinutes = computeSittingStreakMinutes(
    vault.sitting.anchorAtMs,
    nowMs,
    vault.sitting.isTracking,
  );
  const sittingOverdue =
    vault.sitting.isTracking &&
    vault.alerts.sittingAlertsEnabled &&
    sittingStreakMinutes >= vault.alerts.sittingAlertThresholdMinutes;

  const duaSuggestions = useMemo(
    () =>
      selectHealthDuaSuggestions({
        record: todayRecord,
        goals: vault.goals,
        sittingStreakMinutes,
        isFastingActiveNow: fastingHydration.isFastingActiveNow,
      }),
    [todayRecord, vault.goals, sittingStreakMinutes, fastingHydration.isFastingActiveNow],
  );

  const handleConnectHealth = async () => {
    setConnecting(true);
    try {
      const caps = await requestHealthPermissions();
      setCapabilities(caps);
      if (caps.connected) {
        const latest = loadLocalHealthVault();
        saveLocalHealthVault({
          ...latest,
          connectedProvider:
            caps.provider === 'health_connect' || caps.provider === 'healthkit'
              ? caps.provider
              : 'none',
        });
        await refreshFromNative(caps, false);
      } else if (caps.available) {
        showToast('Open system health settings to grant permissions');
      } else {
        showToast('Use manual tracking here, or connect on Nimat for Android/iOS');
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleAdjustWater = async (deltaMl: number) => {
    const latest = loadLocalHealthVault();
    const currentRecord = latest.recordsByDate[todayKey] ?? createEmptyDailyRecord(todayKey);
    const nextMl = Math.max(0, Math.min(15_000, currentRecord.hydrationMl + deltaMl));
    upsertDailyHealthRecord(latest, todayKey, {
      hydrationMl: nextMl,
      source: currentRecord.source === 'none' ? 'manual' : currentRecord.source,
    });
    void triggerNativeHaptic('light');
    let syncedToDevice = true;
    if (deltaMl > 0 && capabilities?.connected) {
      syncedToDevice = await writeHydrationToDeviceHealth(deltaMl);
    }
    showToast(
      deltaMl > 0
        ? syncedToDevice
          ? `Logged +${deltaMl} ml water · ${nextMl} ml today`
          : `Saved +${deltaMl} ml locally · device sync unavailable`
        : `Updated water intake to ${nextMl} ml`,
    );
  };

  const handleStartSittingTimer = () => {
    const currentMs = Date.now();
    const latest = loadLocalHealthVault();
    saveLocalHealthVault({
      ...latest,
      sitting: {
        anchorAtMs: currentMs,
        isTracking: true,
        lastBreakAtMs: currentMs,
      },
    });
    setNowMs(currentMs);
    void triggerNativeHaptic('light');
    showToast('Desk sitting timer started');
  };

  const handlePauseSittingTimer = () => {
    const currentMs = Date.now();
    const latest = loadLocalHealthVault();
    const currentRecord =
      latest.recordsByDate[todayKey] ?? createEmptyDailyRecord(todayKey, currentMs);
    const elapsedMinutes = computeSittingStreakMinutes(
      latest.sitting.anchorAtMs,
      currentMs,
      latest.sitting.isTracking,
    );
    const updated = upsertDailyHealthRecord(
      latest,
      todayKey,
      { sittingMinutesToday: currentRecord.sittingMinutesToday + elapsedMinutes },
      currentMs,
    );
    saveLocalHealthVault({
      ...updated,
      sitting: {
        anchorAtMs: currentMs,
        isTracking: false,
        lastBreakAtMs: currentMs,
      },
    });
    setNowMs(currentMs);
    void triggerNativeHaptic('light');
    showToast(
      elapsedMinutes > 0
        ? `Timer paused · added ${formatSittingDuration(elapsedMinutes)} to today`
        : 'Desk sitting timer paused',
    );
  };

  const handleLogStandBreak = () => {
    const currentMs = Date.now();
    const latest = loadLocalHealthVault();
    const currentRecord =
      latest.recordsByDate[todayKey] ?? createEmptyDailyRecord(todayKey, currentMs);
    const addedMinutes = computeSittingStreakMinutes(
      latest.sitting.anchorAtMs,
      currentMs,
      latest.sitting.isTracking,
    );
    const updated = upsertDailyHealthRecord(
      latest,
      todayKey,
      { sittingMinutesToday: currentRecord.sittingMinutesToday + addedMinutes },
      currentMs,
    );
    saveLocalHealthVault({
      ...updated,
      sitting: {
        anchorAtMs: currentMs,
        isTracking: !isManualPlatform,
        lastBreakAtMs: currentMs,
      },
    });
    setNowMs(currentMs);
    void triggerNativeHaptic('success');
    showToast(
      isManualPlatform
        ? 'Stand break logged — start timer again when seated'
        : 'Stand break logged — sitting timer reset',
    );
  };

  const openManualLogSheet = () => {
    setStepsDraft(String(todayRecord.steps));
    setSleepHoursDraft(
      todayRecord.sleepMinutes > 0
        ? String(Math.round((todayRecord.sleepMinutes / 60) * 2) / 2)
        : '',
    );
    setHeartRateDraft(todayRecord.heartRateBpm ? String(todayRecord.heartRateBpm) : '');
    setCaloriesDraft(String(todayRecord.activeCaloriesKcal));
    setShowLogSheet(true);
  };

  const handleSaveManualLog = () => {
    const latest = loadLocalHealthVault();
    const currentRecord = latest.recordsByDate[todayKey] ?? createEmptyDailyRecord(todayKey);
    const parsedSteps = Math.max(0, Math.round(Number(stepsDraft) || 0));
    const parsedSleepHours = Number(sleepHoursDraft);
    const parsedSleepMinutes =
      sleepHoursDraft.trim() !== '' && Number.isFinite(parsedSleepHours)
        ? Math.max(0, Math.round(parsedSleepHours * 60))
        : currentRecord.sleepMinutes;
    const parsedHr = heartRateDraft.trim() === '' ? null : Math.round(Number(heartRateDraft));
    const parsedCalories = Math.max(0, Math.round(Number(caloriesDraft) || 0));

    upsertDailyHealthRecord(latest, todayKey, {
      steps: parsedSteps,
      sleepMinutes: parsedSleepMinutes,
      heartRateBpm: parsedHr && parsedHr >= 30 && parsedHr <= 240 ? parsedHr : null,
      activeCaloriesKcal: parsedCalories,
      source: currentRecord.source === 'none' ? 'manual' : currentRecord.source,
    });
    setShowLogSheet(false);
    void triggerNativeHaptic('success');
    showToast('Today’s health records saved on this device');
  };

  const handlePatchAlerts = (patch: Partial<LocalHealthVault['alerts']>, toast?: string) => {
    const latest = loadLocalHealthVault();
    saveLocalHealthVault({
      ...latest,
      alerts: {
        ...latest.alerts,
        ...patch,
      },
    });
    if (toast) showToast(toast);
  };

  const handlePatchGoals = (patch: Partial<LocalHealthVault['goals']>, toast?: string) => {
    const latest = loadLocalHealthVault();
    saveLocalHealthVault({
      ...latest,
      goals: {
        ...latest.goals,
        ...patch,
      },
    });
    if (toast) showToast(toast);
  };

  const handleTestHealthNudge = async () => {
    if (fastingHydration.hydrationAlertsPaused && fastingHydration.reason === 'active_fast') {
      const sent = await sendLocalHealthNudgeNotification(
        'Nimat · Movement & Stretch Break',
        'Hydration alerts stay paused while you fast. Take a calm stand & stretch break.',
      );
      showToast(
        sent
          ? 'Sent fasting-safe stand-break test notification'
          : 'Fasting active: hydration nudges stay paused until Maghrib',
      );
      return;
    }

    const sent = await sendLocalHealthNudgeNotification(
      'Nimat · Health Check-In',
      'Take 3 seated sips of water with Bismillah and stretch for a minute.',
    );
    showToast(
      sent
        ? 'Sent local health reminder notification'
        : 'Enable browser notifications to receive local health nudges',
    );
  };

  const handleExportLocalData = () => {
    try {
      const payload = serializeHealthVaultExport(loadLocalHealthVault());
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `nimat-health-local-${todayKey}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Exported local health backup (JSON)');
    } catch {
      showToast('Unable to export local health data');
    }
  };

  const handleConfirmClearData = () => {
    const fresh = clearLocalHealthVault();
    setVault(fresh);
    setShowClearConfirm(false);
    showToast('All local health data cleared from this device');
  };

  const providerLabel =
    capabilities?.provider === 'health_connect'
      ? 'Android Health Connect'
      : capabilities?.provider === 'healthkit'
        ? 'Apple HealthKit'
        : 'Local Device Tracking';

  const stepsPct = Math.min(100, Math.round((todayRecord.steps / vault.goals.dailySteps) * 100));
  const waterPct = Math.min(
    100,
    Math.round((todayRecord.hydrationMl / vault.goals.dailyWaterMl) * 100),
  );
  const sleepPct = Math.min(
    100,
    Math.round((todayRecord.sleepMinutes / (vault.goals.dailySleepHours * 60)) * 100),
  );
  const sitPct = Math.min(
    100,
    Math.round((sittingStreakMinutes / vault.alerts.sittingAlertThresholdMinutes) * 100),
  );

  return (
    <div className="space-y-6">
      {/* Privacy & Fasting Banners */}
      <div className="space-y-2.5">
        <AlertBanner tone="info" className="flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-accent shrink-0 mt-0.5" weight="duotone" />
          <span>
            Stored strictly on this device. Your health records, water logs, and sitting timers are
            never uploaded to Firebase or any external server.
          </span>
        </AlertBanner>

        {fastingHydration.reason === 'active_fast' && (
          <AlertBanner tone="warning" className="flex items-start gap-2.5">
            <MoonStars className="w-4 h-4 shrink-0 mt-0.5" weight="duotone" />
            <span>{fastingHydration.message}</span>
          </AlertBanner>
        )}

        {sittingOverdue && (
          <AlertBanner tone="warning" className="flex items-start justify-between gap-3">
            <span className="flex items-start gap-2">
              <Armchair className="w-4 h-4 shrink-0 mt-0.5" weight="duotone" />
              <span>
                {isManualPlatform ? 'Your desk timer has reached ' : 'You have been sitting for '}
                <strong className="tabular-nums">{formatSittingDuration(sittingStreakMinutes)}</strong>
                . Stand up, stretch, and take a calm walking break.
              </span>
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLogStandBreak}
              className="shrink-0 whitespace-nowrap"
            >
              Stand Break
            </Button>
          </AlertBanner>
        )}
      </div>

      {/* 1. Device Health Connection & Permissions */}
      <div className="space-y-2">
        <SectionHeading
          title="Device Health Connection"
          subtitle={`${providerLabel} · ${capabilities?.connected ? 'Connected' : capabilities?.available ? 'Ready to connect' : 'Manual local mode'}`}
        />
        <SurfaceCard padding="md" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-ink">
                {capabilities?.connected
                  ? `Connected to ${providerLabel}`
                  : providerLabel}
              </p>
              <p className="text-xs text-ink-muted leading-relaxed">
                {capabilities?.unavailableReason ??
                  (capabilities?.connected
                    ? 'Reading authorized wellness records directly on your device.'
                    : 'Grant permission to read steps, hydration, sleep, heart rate, and active calories.')}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {capabilities?.connected ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={syncing}
                    onClick={() => void refreshFromNative(capabilities, false)}
                    className="min-h-[44px] sm:min-h-[36px]"
                  >
                    <ArrowClockwise className="w-4 h-4" />
                    <span>{syncing ? 'Syncing…' : 'Refresh'}</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void openPlatformHealthSettings()}
                    className="min-h-[44px] sm:min-h-[36px]"
                  >
                    Permissions
                  </Button>
                </>
              ) : capabilities?.available ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={connecting}
                  onClick={() => void handleConnectHealth()}
                  className="min-h-[44px] sm:min-h-[36px]"
                >
                  <Heartbeat className="w-4 h-4" weight="duotone" />
                  <span>{connecting ? 'Connecting…' : 'Connect Account'}</span>
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={openManualLogSheet}
                  className="min-h-[44px] sm:min-h-[36px]"
                >
                  <PencilSimple className="w-4 h-4" />
                  <span>Log Manually</span>
                </Button>
              )}
            </div>
          </div>

          {capabilities && (
            <div className="pt-3 border-t border-hairline grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
              {(Object.keys(METRIC_LABELS) as HealthMetricKey[]).map((key) => {
                const perm = capabilities.permissions[key];
                return (
                  <div key={key} className="flex items-center justify-between gap-2 py-0.5">
                    <span className="text-ink-muted truncate">{METRIC_LABELS[key]}</span>
                    <span
                      className={`font-medium shrink-0 ${
                        perm === 'granted' ? 'text-accent' : 'text-ink-muted'
                      }`}
                    >
                      {PERMISSION_LABELS[perm] ?? perm}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        {capabilities && isManualPlatform && (
          <AlertBanner tone="info" className="mt-2.5 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" weight="duotone" />
            <span>
              <strong>Web &amp; Desktop Companion Mode:</strong> Browsers and desktop windows cannot passively detect steps, walking, or sitting duration without native mobile hardware (Android Health Connect or iOS HealthKit). Use optional manual logging or start the desk timer explicitly when you sit down.
            </span>
          </AlertBanner>
        )}
      </div>

      {/* 1.5 User Biometrics & Physical Profile */}
      <div className="space-y-2">
        <SectionHeading
          title="User Biometrics &amp; Physical Profile"
          subtitle="Height, weight, age, gender, and activity level used for personal health calculations."
        />
        <SurfaceCard padding="md" className="space-y-4">
          <FormGrid columns={2}>
            <FormField label="Height (cm)" htmlFor="nimat-bio-height">
              <Input
                id="nimat-bio-height"
                surface="canvas"
                type="number"
                min={50}
                max={250}
                value={heightDraft}
                onChange={(e) => setHeightDraft(e.target.value)}
              />
            </FormField>
            <FormField label="Weight (kg)" htmlFor="nimat-bio-weight">
              <Input
                id="nimat-bio-weight"
                surface="canvas"
                type="number"
                min={20}
                max={300}
                value={weightDraft}
                onChange={(e) => setWeightDraft(e.target.value)}
              />
            </FormField>
            <FormField label="Age" htmlFor="nimat-bio-age">
              <Input
                id="nimat-bio-age"
                surface="canvas"
                type="number"
                min={5}
                max={120}
                value={ageDraft}
                onChange={(e) => setAgeDraft(e.target.value)}
              />
            </FormField>
            <FormField label="Gender" htmlFor="nimat-bio-gender">
              <Select
                id="nimat-bio-gender"
                surface="canvas"
                aria-label="Gender"
                value={genderDraft}
                onChange={(e) =>
                  setGenderDraft(e.target.value as 'male' | 'female' | 'unspecified')
                }
                options={[
                  { value: 'unspecified', label: 'Prefer not to say' },
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                ]}
              />
            </FormField>
          </FormGrid>

          <div className="space-y-2">
            <p className="type-micro text-ink-muted">Activity Level</p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'sedentary', label: 'Sedentary (Little/no exercise)' },
                { id: 'light', label: 'Light (1–3 days/week)' },
                { id: 'moderate', label: 'Moderate (3–5 days/week)' },
                { id: 'active', label: 'Active (6–7 days/week)' },
              ].map((lvl) => (
                <FilterChip
                  key={lvl.id}
                  size="sm"
                  active={activityDraft === lvl.id}
                  onClick={() => setActivityDraft(lvl.id as 'sedentary' | 'light' | 'moderate' | 'active')}
                >
                  {lvl.label}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button variant="primary" size="sm" onClick={handleSaveBiometrics}>
              Save Physical Profile
            </Button>
          </div>
        </SurfaceCard>
      </div>

      {/* 2. Today's Wellness Snapshot */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeading
            title="Today’s Snapshot"
            subtitle={`Local date ${todayKey} · Saved privately on device`}
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={openManualLogSheet}
            className="min-h-[44px] sm:min-h-[36px] shrink-0"
          >
            <PencilSimple className="w-4 h-4" />
            <span>Update Records</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch">
          {/* Steps */}
          <SurfaceCard padding="md" className="space-y-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-muted">Steps &amp; Movement</span>
              <Footprints className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-ink tabular-nums">
                {todayRecord.steps.toLocaleString()}
              </p>
              <p className="type-micro text-ink-muted tabular-nums">
                Goal {vault.goals.dailySteps.toLocaleString()} steps · {stepsPct}%
              </p>
            </div>
            <ProgressTrack value={stepsPct} />
          </SurfaceCard>

          {/* Hydration */}
          <SurfaceCard padding="md" className="space-y-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-muted">Hydration</span>
              <Drop className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-ink tabular-nums">
                {todayRecord.hydrationMl.toLocaleString()} ml
              </p>
              <p className="type-micro text-ink-muted tabular-nums">
                Goal {vault.goals.dailyWaterMl.toLocaleString()} ml · {waterPct}%
                {fastingHydration.isFastingActiveNow ? ' · Fasting' : ''}
              </p>
            </div>
            <div className="space-y-2">
              <ProgressTrack value={waterPct} />
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleAdjustWater(250)}
                  className="flex-1 min-h-[44px] sm:min-h-[34px] text-xs"
                >
                  +250 ml
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={todayRecord.hydrationMl <= 0}
                  onClick={() => void handleAdjustWater(-250)}
                  className="min-h-[44px] sm:min-h-[34px] text-xs"
                >
                  −250
                </Button>
              </div>
            </div>
          </SurfaceCard>

          {/* Sleep */}
          <SurfaceCard padding="md" className="space-y-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-muted">Sleep &amp; Rest</span>
              <MoonStars className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-ink tabular-nums">
                {formatSleepDuration(todayRecord.sleepMinutes)}
              </p>
              <p className="type-micro text-ink-muted tabular-nums">
                Target {vault.goals.dailySleepHours}h · Sleep {profile.sleepTime}
              </p>
            </div>
            <ProgressTrack value={todayRecord.sleepMinutes > 0 ? sleepPct : 0} />
          </SurfaceCard>

          {/* Sitting Timer (opt-in desk timer on web/desktop) */}
          <SurfaceCard padding="md" className="space-y-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-muted">
                {isManualPlatform ? 'Desk Sitting Timer' : 'Current Sitting'}
              </span>
              <Armchair className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-ink tabular-nums">
                {vault.sitting.isTracking
                  ? formatSittingDuration(sittingStreakMinutes)
                  : 'Off'}
              </p>
              <p className="type-micro text-ink-muted tabular-nums">
                {vault.sitting.isTracking
                  ? `Running · break every ${vault.alerts.sittingAlertThresholdMinutes}m · ${formatSittingDuration(todayRecord.sittingMinutesToday)} logged`
                  : `${isManualPlatform ? 'Manual only · ' : ''}${formatSittingDuration(todayRecord.sittingMinutesToday)} logged today`}
              </p>
            </div>
            <div className="space-y-2">
              <ProgressTrack value={vault.sitting.isTracking ? sitPct : 0} />
              {vault.sitting.isTracking ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleLogStandBreak}
                    className="flex-1 min-h-[44px] sm:min-h-[34px] text-xs"
                  >
                    Stand Break
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handlePauseSittingTimer}
                    className="min-h-[44px] sm:min-h-[34px] text-xs"
                  >
                    <Pause className="w-3.5 h-3.5" weight="fill" />
                    <span>Pause</span>
                  </Button>
                </div>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  onClick={handleStartSittingTimer}
                  className="min-h-[44px] sm:min-h-[34px] text-xs"
                >
                  <Play className="w-3.5 h-3.5" weight="fill" />
                  <span>Start Timer</span>
                </Button>
              )}
            </div>
          </SurfaceCard>

          {/* Heart Rate */}
          <SurfaceCard padding="md" className="space-y-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-muted">Heart Rate</span>
              <Heartbeat className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-ink tabular-nums">
                {todayRecord.heartRateBpm ? `${todayRecord.heartRateBpm} bpm` : '—'}
              </p>
              <p className="type-micro text-ink-muted">
                {todayRecord.heartRateBpm
                  ? 'Latest recorded reading'
                  : 'Connect Health or log manually'}
              </p>
            </div>
          </SurfaceCard>

          {/* Active Calories */}
          <SurfaceCard padding="md" className="space-y-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-muted">Active Calories</span>
              <Fire className="w-4 h-4 text-accent shrink-0" weight="duotone" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-ink tabular-nums">
                {todayRecord.activeCaloriesKcal.toLocaleString()} kcal
              </p>
              <p className="type-micro text-ink-muted">
                {todayRecord.activeCaloriesKcal > 0
                  ? 'Estimated active energy today'
                  : 'No energy logged yet'}
              </p>
            </div>
          </SurfaceCard>
        </div>
      </div>

      {/* 3. Authentic Dua & Tasbeeh Suggestions */}
      <div className="space-y-2">
        <SectionHeading
          title="Recommended Duas &amp; Tasbeeh"
          subtitle="Authentic prophetic supplications matched to your well-being today."
        />
        <div className="space-y-3">
          {duaSuggestions.map((item) => (
            <SurfaceCard key={item.id} padding="md" className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <p className="type-micro text-accent font-medium">{item.reasonLabel}</p>
                  <h3 className="mt-0.5 text-sm font-semibold text-ink">{item.title}</h3>
                </div>
                <span className="type-micro text-ink-muted shrink-0">
                  {item.source} · {item.grade}
                </span>
              </div>

              <p
                dir="rtl"
                lang="ar"
                className="font-arabic text-xl sm:text-2xl leading-loose text-ink text-right"
              >
                {item.arabic}
              </p>

              <p className="text-xs text-ink-muted italic leading-relaxed">
                {item.transliteration}
              </p>
              <p className="text-xs sm:text-sm text-ink leading-relaxed">{item.translation}</p>

              <div className="pt-3 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink">
                    Suggested Tasbeeh · {item.tasbeeh.targetCount}×
                  </p>
                  <p className="type-micro text-ink-muted truncate">
                    {item.tasbeeh.label} · {item.tasbeeh.source}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openWorshipSection('tasbeeh')}
                  className="min-h-[44px] sm:min-h-[36px] shrink-0 whitespace-nowrap"
                >
                  Open Tasbeeh
                </Button>
              </div>
            </SurfaceCard>
          ))}
        </div>
      </div>

      {/* 4. Fasting-Aware Alerts & Daily Targets */}
      <div className="space-y-2">
        <SectionHeading
          title="Health Alerts &amp; Targets"
          subtitle="Respects your wake–sleep schedule and pauses water nudges while fasting."
        />
        <RowList framed>
          <SettingToggleRow
            variant="flush"
            leading={<Drop className="w-4 h-4 text-accent" weight="duotone" />}
            label="Hydration Reminders"
            description={fastingHydration.message}
            checked={vault.alerts.hydrationAlertsEnabled}
            onToggle={() => {
              const next = !vault.alerts.hydrationAlertsEnabled;
              handlePatchAlerts(
                { hydrationAlertsEnabled: next },
                next ? 'Hydration alerts enabled' : 'Hydration alerts paused',
              );
            }}
          />
          <SettingToggleRow
            variant="flush"
            leading={<MoonStars className="w-4 h-4 text-accent" weight="duotone" />}
            label="Auto-Pause Water Alerts While Fasting"
            description="Suppresses hydration nudges between Fajr and Maghrib during Ramadan or logged fasts."
            checked={vault.alerts.pauseHydrationDuringFast}
            onToggle={() => {
              const next = !vault.alerts.pauseHydrationDuringFast;
              handlePatchAlerts(
                { pauseHydrationDuringFast: next },
                next
                  ? 'Water alerts will pause automatically while fasting'
                  : 'Automatic fasting pause disabled',
              );
            }}
          />
          <SettingToggleRow
            variant="flush"
            leading={<Armchair className="w-4 h-4 text-accent" weight="duotone" />}
            label="Sitting-Too-Long Alerts"
            description="Gently reminds you to stand, stretch, and take a brief walking break."
            checked={vault.alerts.sittingAlertsEnabled}
            onToggle={() => {
              const next = !vault.alerts.sittingAlertsEnabled;
              handlePatchAlerts(
                { sittingAlertsEnabled: next },
                next ? 'Sitting break alerts enabled' : 'Sitting break alerts paused',
              );
            }}
          />
          <InteractiveRow
            variant="flush"
            leading={<Bell className="w-4 h-4 text-accent" weight="duotone" />}
            title="Send Test Health Reminder"
            subtitle="Verifies local notifications and respects active fasting rules"
            showChevron
            onClick={() => void handleTestHealthNudge()}
          />
        </RowList>

        <SurfaceCard padding="md" className="space-y-4">
          <div className="space-y-2">
            <p className="type-micro text-ink-muted">Hydration Reminder Interval</p>
            <div className="flex flex-wrap gap-1.5">
              {[60, 90, 120].map((mins) => (
                <FilterChip
                  key={mins}
                  size="sm"
                  active={vault.alerts.hydrationIntervalMinutes === mins}
                  onClick={() =>
                    handlePatchAlerts(
                      { hydrationIntervalMinutes: mins },
                      `Hydration interval set to every ${mins} minutes`,
                    )
                  }
                  className="tabular-nums"
                >
                  Every {mins}m
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="type-micro text-ink-muted">Sitting Break Threshold</p>
            <div className="flex flex-wrap gap-1.5">
              {[45, 60, 90].map((mins) => (
                <FilterChip
                  key={mins}
                  size="sm"
                  active={vault.alerts.sittingAlertThresholdMinutes === mins}
                  onClick={() =>
                    handlePatchAlerts(
                      { sittingAlertThresholdMinutes: mins },
                      `Sitting break threshold set to ${mins} minutes`,
                    )
                  }
                  className="tabular-nums"
                >
                  {mins} min
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="type-micro text-ink-muted">Daily Step Goal</p>
            <div className="flex flex-wrap gap-1.5">
              {[5000, 8000, 10000, 12000].map((steps) => (
                <FilterChip
                  key={steps}
                  size="sm"
                  active={vault.goals.dailySteps === steps}
                  onClick={() =>
                    handlePatchGoals(
                      { dailySteps: steps },
                      `Daily step goal set to ${steps.toLocaleString()}`,
                    )
                  }
                  className="tabular-nums"
                >
                  {steps.toLocaleString()}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="type-micro text-ink-muted">Daily Water Goal</p>
            <div className="flex flex-wrap gap-1.5">
              {[1500, 2000, 2500, 3000].map((ml) => (
                <FilterChip
                  key={ml}
                  size="sm"
                  active={vault.goals.dailyWaterMl === ml}
                  onClick={() =>
                    handlePatchGoals(
                      { dailyWaterMl: ml },
                      `Daily water goal set to ${ml.toLocaleString()} ml`,
                    )
                  }
                  className="tabular-nums"
                >
                  {(ml / 1000).toFixed(1)} L
                </FilterChip>
              ))}
            </div>
          </div>
        </SurfaceCard>
      </div>

      {/* 5. Local Privacy Controls & Disclaimer */}
      <div className="space-y-2">
        <SectionHeading
          title="Local Health Data &amp; Privacy"
          subtitle="You own every record stored on this device."
        />
        <RowList framed>
          <InteractiveRow
            variant="flush"
            leading={<DownloadSimple className="w-4 h-4 text-accent" weight="duotone" />}
            title="Export Local Health Data"
            subtitle="Download a private JSON backup of your on-device records"
            showChevron
            onClick={handleExportLocalData}
          />
          <InteractiveRow
            variant="flush"
            leading={<Trash className="w-4 h-4 text-danger" weight="duotone" />}
            title="Clear All Local Health Data"
            subtitle="Removes all cached records, water logs, and health settings from this device"
            showChevron
            onClick={() => setShowClearConfirm(true)}
          />
        </RowList>

        <p className="px-1 pt-1 type-micro text-ink-muted leading-relaxed flex items-start gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-ink-muted" weight="duotone" />
          <span>
            Educational well-being guidance only — Nimat does not provide medical diagnoses or
            replace qualified healthcare professionals.
          </span>
        </p>
      </div>

      {/* Manual Health Record Update Sheet */}
      <BottomSheet
        open={showLogSheet}
        onClose={() => setShowLogSheet(false)}
        title="Update Today’s Records"
        subtitle="Saved strictly on this device — never uploaded to the cloud."
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" size="md" onClick={() => setShowLogSheet(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="md" onClick={handleSaveManualLog}>
              Save Records
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <FormGrid columns={2}>
            <FormField label="Steps" htmlFor="nimat-health-steps">
              <Input
                id="nimat-health-steps"
                surface="canvas"
                type="number"
                min={0}
                max={200000}
                value={stepsDraft}
                onChange={(e) => setStepsDraft(e.target.value)}
              />
            </FormField>
            <FormField label="Sleep (hours)" htmlFor="nimat-health-sleep">
              <Input
                id="nimat-health-sleep"
                surface="canvas"
                type="number"
                min={0}
                max={24}
                step={0.5}
                placeholder="e.g. 7.5"
                value={sleepHoursDraft}
                onChange={(e) => setSleepHoursDraft(e.target.value)}
              />
            </FormField>
            <FormField label="Heart Rate (bpm)" htmlFor="nimat-health-hr">
              <Input
                id="nimat-health-hr"
                surface="canvas"
                type="number"
                min={30}
                max={240}
                placeholder="Optional"
                value={heartRateDraft}
                onChange={(e) => setHeartRateDraft(e.target.value)}
              />
            </FormField>
            <FormField label="Active Calories (kcal)" htmlFor="nimat-health-kcal">
              <Input
                id="nimat-health-kcal"
                surface="canvas"
                type="number"
                min={0}
                max={20000}
                value={caloriesDraft}
                onChange={(e) => setCaloriesDraft(e.target.value)}
              />
            </FormField>
          </FormGrid>
        </div>
      </BottomSheet>

      {/* Clear Local Health Data Confirmation Sheet */}
      <BottomSheet
        open={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        title="Clear Local Health Data?"
        subtitle="This cannot be undone."
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" size="md" onClick={() => setShowClearConfirm(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="md" onClick={handleConfirmClearData}>
              <Trash className="w-4 h-4" />
              <span>Clear Data</span>
            </Button>
          </div>
        }
      >
        <p className="text-sm text-ink-muted leading-relaxed">
          All locally stored steps, hydration logs, sleep entries, sitting timers, heart rate
          readings, and health alert preferences on this device will be permanently removed.
        </p>
      </BottomSheet>
    </div>
  );
};
