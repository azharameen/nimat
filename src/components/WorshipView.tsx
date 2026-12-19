import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  Bell,
  CalendarPlus,
  Check,
  Compass,
  Crosshair,
  MapPin,
  Minus,
  Plus,
  SlidersHorizontal,
  SpeakerHigh,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { DAILY_ADHKAR, DHIKR_PRESETS, GLOBAL_CITIES } from '../data/islamicKnowledge';
import { useApp, type WorshipSubTab } from '../context/AppContext';
import { useFilteredList } from '../hooks/useReusableLogic';
import { clampHijriOffset, getHijriDate } from '../services/hijriCalendar';
import {
  computeDailyPrayerSchedule,
  formatTimeZoneShort,
  getCardinalDirection,
  getCityDateKey,
  getSuggestedCitiesForBrowserTimeZone,
  matchesCitySearchQuery,
  PRAYER_METHODS,
  resolveLocationTimeZone,
  resolvePrayerSnapshot,
} from '../services/prayerService';
import { getTodayDateKey } from '../services/syncRepository';
import type { AsrMadhab, PrayerMethodKey, SalahPrayerKey } from '../types/app';
import mushafStudyStillImg from '../assets/images/mushaf_study_still_1797237567626.webp';
import {
  AlertBanner,
  Button,
  COMPASS_SPRING,
  GENTLE_EASE,
  PageHeader,
  ScrollArea,
  SearchBar,
  SegmentedTabs,
  Select,
  SERENE_SPRING,
  SurfaceCard,
} from './ui';
import { AsmaUlHusnaPanel } from './worship/AsmaUlHusnaPanel';
import { FastingAndQadaPanel } from './worship/FastingAndQadaPanel';
import { HijriAndJumuahSection } from './worship/HijriAndJumuahSection';
import { MasnoonDuaLibrary } from './worship/MasnoonDuaLibrary';
import { ZakatCalculatorPanel } from './worship/ZakatCalculatorPanel';
import { IslamicCalendarEventsSection } from './worship/IslamicCalendarEventsSection';
import { setPendingGuideTarget } from '../utils/islamicContentHelpers';
import {
  consumePendingWorshipTarget,
  setPendingHubTab,
  type DhikrInlineMode,
  type FastingZakatInlineMode,
  type PrayerInlineMode,
  type WorshipPillarTab,
} from '../utils/navigationRoutes';

const WORSHIP_SECTIONS = [
  { id: 'prayer', label: 'Prayer' },
  { id: 'dhikr', label: 'Duas & Dhikr' },
  { id: 'fasting_zakat', label: 'Fasting & Zakat' },
  { id: 'calendar', label: 'Calendar' },
] as const;

const PRAYER_INLINE_MODES = [
  { id: 'times', label: 'Prayer Times' },
  { id: 'qibla', label: 'Qibla Compass' },
] as const;

const DHIKR_INLINE_MODES = [
  { id: 'tasbeeh', label: 'Tasbeeh' },
  { id: 'adhkar', label: 'Adhkar' },
  { id: 'duas', label: 'Duas (42)' },
  { id: 'names', label: '99 Names' },
] as const;

const FASTING_ZAKAT_MODES = [
  { id: 'fasting', label: 'Fasting & Qada' },
  { id: 'zakat', label: 'Zakat' },
] as const;

function mapLegacyWorshipSection(sec: WorshipSubTab): {
  tab: WorshipPillarTab;
  prayerMode?: PrayerInlineMode;
  dhikrMode?: DhikrInlineMode;
  fastingZakatMode?: FastingZakatInlineMode;
} {
  switch (sec) {
    case 'qibla':
      return { tab: 'prayer', prayerMode: 'qibla' };
    case 'tasbeeh':
      return { tab: 'dhikr', dhikrMode: 'tasbeeh' };
    case 'fasting':
      return { tab: 'fasting_zakat', fastingZakatMode: 'fasting' };
    case 'zakat':
      return { tab: 'fasting_zakat', fastingZakatMode: 'zakat' };
    case 'calendar':
      return { tab: 'calendar' };
    case 'prayer':
    default:
      return { tab: 'prayer', prayerMode: 'times' };
  }
}

const ADHKAR_PERIODS = [
  { id: 'morning', label: 'Morning' },
  { id: 'evening', label: 'Evening' },
  { id: 'afterSalah', label: 'After Salah' },
] as const;

const SALAH_PRAYER_LABELS: ReadonlyArray<{ key: SalahPrayerKey; label: string }> = [
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' },
];

function playGentlePrayerChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const nowTime = ctx.currentTime;

    const notes = [528, 660];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, nowTime + idx * 0.24);
      gain.gain.setValueAtTime(0.0001, nowTime + idx * 0.24);
      gain.gain.exponentialRampToValueAtTime(0.11, nowTime + idx * 0.24 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, nowTime + idx * 0.24 + 0.95);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(nowTime + idx * 0.24);
      osc.stop(nowTime + idx * 0.24 + 1.0);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1800);
  } catch {
    // Audio playback may be blocked until user interaction
  }
}

export const WorshipView: React.FC<{ initialSection?: WorshipSubTab }> = ({
  initialSection = 'prayer',
}) => {
  const {
    state,
    updatePreferences,
    todayDhikr,
    incrementDhikr,
    resetPresetDhikr,
    toggleAdhkarComplete,
    todaySalah,
    toggleSalahPrayer,
    adjustSunnahCount,
    toggleFastingDay,
    showToast,
    openLocationPicker,
    locationLocating,
    locationPermissionState,
    locationStatusNote,
    detectGpsLocation,
    selectCityLocation,
    openLearnSection,
    setActiveTab,
    targetWorshipSection,
  } = useApp();

  const initialMapped = useMemo(() => mapLegacyWorshipSection(initialSection), [initialSection]);
  const [section, setSection] = useState<WorshipPillarTab>(initialMapped.tab);
  const [prayerMode, setPrayerMode] = useState<PrayerInlineMode>(
    initialMapped.prayerMode ?? 'times',
  );
  const [dhikrMode, setDhikrMode] = useState<DhikrInlineMode>(
    initialMapped.dhikrMode ?? 'tasbeeh',
  );
  const [fastingZakatMode, setFastingZakatMode] = useState<FastingZakatInlineMode>(
    initialMapped.fastingZakatMode ?? 'fasting',
  );
  const [duaInitialQuery, setDuaInitialQuery] = useState<string>('');
  const [nameInitialQuery, setNameInitialQuery] = useState<string>('');
  const [now, setNow] = useState<Date>(() => new Date());
  const [cityQuery, setCityQuery] = useState('');
  const [showPrayerSettings, setShowPrayerSettings] = useState(false);
  const [addEventModalOpen, setAddEventModalOpen] = useState(false);
  const citySearchInputRef = useRef<HTMLInputElement | null>(null);

  // Qibla compass states (with continuous shortest-arc angle for smooth damped rotation)
  const [deviceHeading, setDeviceHeading] = useState<number>(0);
  const [smoothHeading, setSmoothHeading] = useState<number>(0);
  const smoothHeadingRef = useRef<number>(0);
  const [sensorActive, setSensorActive] = useState<boolean>(false);
  const [sensorNote, setSensorNote] = useState<string>(
    'Enable live magnetometer on mobile, or rotate the calibration dial below to align North.',
  );

  // Tasbeeh & Adhkar states (with expanding concentric tap ripples & milestone shimmer)
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DHIKR_PRESETS[0].id);
  const [customTarget, setCustomTarget] = useState<number>(33);
  const [adhkarPeriod, setAdhkarPeriod] = useState<'morning' | 'evening' | 'afterSalah'>('morning');
  const [ripples, setRipples] = useState<number[]>([]);
  const [celebratingMilestone, setCelebratingMilestone] = useState<boolean>(false);
  const milestoneTimerRef = useRef<number | null>(null);

  const updateCompassHeading = (nextRaw: number) => {
    const normalized = ((nextRaw % 360) + 360) % 360;
    const prev = smoothHeadingRef.current;
    const prevMod = ((prev % 360) + 360) % 360;
    let delta = normalized - prevMod;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const nextSmooth = prev + delta;
    smoothHeadingRef.current = nextSmooth;
    setDeviceHeading(normalized);
    setSmoothHeading(nextSmooth);
  };

  useEffect(() => {
    return () => {
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const pending = consumePendingWorshipTarget();
    if (pending) {
      setSection(pending.tab);
      if (pending.prayerMode) setPrayerMode(pending.prayerMode);
      if (pending.dhikrMode) setDhikrMode(pending.dhikrMode);
      if (pending.fastingZakatMode) setFastingZakatMode(pending.fastingZakatMode);
      if (pending.dhikrMode === 'duas' && pending.query !== undefined) {
        setDuaInitialQuery(pending.query);
      }
      if (pending.dhikrMode === 'names' && pending.query !== undefined) {
        setNameInitialQuery(pending.query);
      }
      return;
    }
    const mapped = mapLegacyWorshipSection(initialSection);
    setSection(mapped.tab);
    if (mapped.prayerMode) setPrayerMode(mapped.prayerMode);
    if (mapped.dhikrMode) setDhikrMode(mapped.dhikrMode);
    if (mapped.fastingZakatMode) setFastingZakatMode(mapped.fastingZakatMode);
  }, [initialSection, targetWorshipSection]);

  const didMountSectionRef = useRef(false);
  useEffect(() => {
    if (!didMountSectionRef.current) {
      didMountSectionRef.current = true;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [section]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const activeTimeZone = resolveLocationTimeZone(state.preferences.location);
  const dayKey = getCityDateKey(now, activeTimeZone);
  const dailySchedule = useMemo(
    () => computeDailyPrayerSchedule(state.preferences, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.preferences, dayKey],
  );

  const prayerData = useMemo(
    () => resolvePrayerSnapshot(dailySchedule, now),
    [dailySchedule, now],
  );

  const secondsToNextPrayer = Math.max(
    -1,
    Math.round((prayerData.nextPrayer.time.getTime() - now.getTime()) / 1000),
  );

  const chimedPrayerKeyRef = useRef<string>('');
  useEffect(() => {
    if (!state.preferences.prayerChimeEnabled) return;
    if (secondsToNextPrayer <= 1 && secondsToNextPrayer >= 0) {
      const eventKey = `${dayKey}_${prayerData.nextPrayer.label}`;
      if (chimedPrayerKeyRef.current !== eventKey) {
        chimedPrayerKeyRef.current = eventKey;
        playGentlePrayerChime();
        showToast({
          title: `${prayerData.nextPrayer.label} time entering`,
          description: `${prayerData.nextPrayer.formattedTime} · ${state.preferences.location.name}`,
          variant: 'info',
        });
      }
    }
  }, [
    dayKey,
    prayerData.nextPrayer.formattedTime,
    prayerData.nextPrayer.label,
    secondsToNextPrayer,
    showToast,
    state.preferences.location.name,
    state.preferences.prayerChimeEnabled,
  ]);

  const completedSalahCount = useMemo(
    () => SALAH_PRAYER_LABELS.filter((p) => todaySalah.prayers[p.key]).length,
    [todaySalah],
  );

  const last7SalahDays = useMemo(() => {
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const logs = state.progress.dailySalahLogs ?? {};
    const items: Array<{ key: string; shortLabel: string; count: number; isToday: boolean }> = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(now);
      d.setDate(d.getDate() - offset);
      const key = getTodayDateKey(d);
      const rec = logs[key];
      const count = rec
        ? SALAH_PRAYER_LABELS.filter((p) => rec.prayers?.[p.key]).length
        : 0;
      items.push({
        key,
        shortLabel: dayLetters[d.getDay()],
        count,
        isToday: offset === 0,
      });
    }
    return items;
  }, [now, state.progress.dailySalahLogs]);

  const { filtered: matchedCities, hasQuery: hasCityQuery } = useFilteredList(
    GLOBAL_CITIES,
    cityQuery,
    (c, q) => matchesCitySearchQuery(c, q, now),
  );

  const suggestedForTz = useMemo(
    () => getSuggestedCitiesForBrowserTimeZone(GLOBAL_CITIES, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dayKey],
  );

  const orderedCities = useMemo(() => {
    if (hasCityQuery || suggestedForTz.cities.length === 0) return matchedCities;
    const suggestedKeys = new Set(suggestedForTz.cities.map((c) => `${c.name}_${c.country}`));
    return [
      ...suggestedForTz.cities,
      ...matchedCities.filter((c) => !suggestedKeys.has(`${c.name}_${c.country}`)),
    ];
  }, [hasCityQuery, matchedCities, suggestedForTz.cities]);

  const filteredCities = orderedCities;

  const handleUseGpsFromPrayer = () => {
    detectGpsLocation({ openPickerOnFallback: false });
  };

  useEffect(() => {
    if (
      section === 'prayer' &&
      prayerMode === 'times' &&
      (locationStatusNote || locationPermissionState === 'denied')
    ) {
      const timer = window.setTimeout(() => {
        citySearchInputRef.current?.focus();
      }, 150);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [locationPermissionState, locationStatusNote, prayerMode, section]);

  const enableCompassSensor = async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSensorActive(false);
      setSensorNote('Compass orientation sensors are unavailable here. Use the calibration dial below.');
      return;
    }
    if (!window.isSecureContext) {
      setSensorActive(false);
      setSensorNote('Live compass requires a secure HTTPS connection. Use the calibration dial below.');
      return;
    }
    try {
      const DeviceOrientationEventTyped = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DeviceOrientationEventTyped?.requestPermission === 'function') {
        const perm = await DeviceOrientationEventTyped.requestPermission();
        if (perm !== 'granted') {
          setSensorActive(false);
          setSensorNote('Compass permission denied. Use the calibration dial below.');
          return;
        }
      }
      setSensorActive(true);
      setSensorNote('Connecting to live compass sensor… hold device flat.');
    } catch {
      setSensorActive(false);
      setSensorNote('Live magnetometer unavailable on this device. Use the calibration dial below.');
    }
  };

  useEffect(() => {
    if (!sensorActive) return;
    let receivedReading = false;
    const noSignalTimer = window.setTimeout(() => {
      if (!receivedReading) {
        setSensorActive(false);
        setSensorNote(
          'No live magnetometer readings detected on this device. Use the manual calibration dial below.',
        );
      }
    }, 1600);

    const handler = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        if (!receivedReading) {
          receivedReading = true;
          window.clearTimeout(noSignalTimer);
          setSensorNote('Live compass active — hold device flat away from magnetic interference.');
        }
        updateCompassHeading(webkitHeading);
      } else if (typeof event.alpha === 'number') {
        if (!receivedReading) {
          receivedReading = true;
          window.clearTimeout(noSignalTimer);
          setSensorNote('Live compass active — hold device flat away from magnetic interference.');
        }
        updateCompassHeading((360 - event.alpha) % 360);
      }
    };
    const eventName =
      'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(eventName, handler as EventListener, true);
    return () => {
      window.clearTimeout(noSignalTimer);
      window.removeEventListener(eventName, handler as EventListener, true);
    };
  }, [sensorActive]);

  const activePreset = useMemo(
    () => DHIKR_PRESETS.find((p) => p.id === selectedPresetId) ?? DHIKR_PRESETS[0],
    [selectedPresetId],
  );

  const currentPresetCount = todayDhikr.countsByPreset[activePreset.id] ?? 0;
  const ringProgress = Math.min(1, currentPresetCount / Math.max(1, customTarget));
  const ringCircumference = 2 * Math.PI * 102;

  const handleTapTasbeeh = () => {
    const nextCount = currentPresetCount + 1;
    incrementDhikr(activePreset.id, 1);

    // Trigger concentric tactile ripple
    const rippleId = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-3), rippleId]);

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(nextCount === customTarget ? [30, 50, 30] : 14);
      } catch {
        // Ignore on desktop browsers
      }
    }
    if (nextCount === customTarget) {
      setCelebratingMilestone(true);
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
      milestoneTimerRef.current = window.setTimeout(() => {
        setCelebratingMilestone(false);
      }, 1400);
      showToast(`Completed ${customTarget} × ${activePreset.title}`);
    }
  };

  const relativeQiblaAngle = (prayerData.qiblaDegrees - deviceHeading + 360) % 360;
  const alignedWithQibla = relativeQiblaAngle <= 8 || relativeQiblaAngle >= 352;

  const hijriToday = useMemo(
    () => getHijriDate(now, activeTimeZone, clampHijriOffset(state.preferences.hijriOffsetDays)),
    [activeTimeZone, now, state.preferences.hijriOffsetDays],
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker={`${hijriToday.formatted} · ${state.preferences.location.name}, ${state.preferences.location.country} · ${prayerData.timeZoneLabel}`}
        title="Worship & Prayer"
        actions={
          <SegmentedTabs
            ariaLabel="Worship workspace"
            options={WORSHIP_SECTIONS}
            value={section}
            onChange={setSection}
          />
        }
      />

      {/* SECTION 1: PRAYER TIMES & QIBLA COMPASS */}
      {section === 'prayer' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <SegmentedTabs
              ariaLabel="Prayer times or Qibla compass"
              options={PRAYER_INLINE_MODES}
              value={prayerMode}
              onChange={setPrayerMode}
            />
          </div>

          {prayerMode === 'times' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Next Prayer Banner + 6-Prayer Grid */}
          <div className="lg:col-span-7 space-y-3.5">
            <div className="rounded-[var(--ds-radius-card)] bg-accent dark:bg-surface border border-accent dark:border-accent/30 text-accent-ink dark:text-ink p-[var(--ds-card-pad-md)] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div>
                <p className="text-xs text-accent-ink/80 dark:text-ink-muted">
                  Next Obligatory Prayer · {prayerData.gregorianDate}
                </p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <h2 className="type-display font-semibold">{prayerData.nextPrayer.label}</h2>
                  <span dir="rtl" className="font-uthmani text-xl sm:text-2xl text-gold">
                    {prayerData.nextPrayer.arabicLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs sm:text-sm text-accent-ink/88 dark:text-ink-body tabular-nums">
                  Begins at <strong>{prayerData.nextPrayer.formattedTime}</strong> · Qibla{' '}
                  {prayerData.qiblaDegrees.toFixed(1)}° {getCardinalDirection(prayerData.qiblaDegrees)}
                </p>
              </div>

              <div className="pt-3 border-t border-accent-ink/20 dark:border-hairline sm:border-0 sm:pt-0 sm:text-right shrink-0">
                <p className="text-[11px] text-accent-ink/75 dark:text-ink-muted">Time Remaining</p>
                <p className="mt-0.5 font-display text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight">
                  {prayerData.nextPrayer.countdownText}
                </p>
                <p className="mt-1 text-[11px] text-accent-ink/80 dark:text-ink-muted tabular-nums">
                  Tahajjud (Last Third): {prayerData.lastThirdOfNight}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {prayerData.items.map((item) => {
                const isNext = item.label === prayerData.nextPrayer.label;
                return (
                  <div
                    key={item.key}
                    className={`rounded-[var(--ds-radius-card)] p-[var(--ds-card-pad-sm)] border transition-colors ${
                      isNext
                        ? 'bg-accent/10 border-accent'
                        : 'bg-surface border-hairline'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-medium text-ink-muted">{item.label}</span>
                      <span dir="rtl" className="font-uthmani text-base text-accent leading-none">
                        {item.arabicLabel}
                      </span>
                    </div>
                    <p className="mt-2 text-lg sm:text-xl font-semibold tabular-nums text-ink">
                      {item.formattedTime}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {isNext ? 'Upcoming' : item.isObligatory ? 'Obligatory' : 'Fajr ends'}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Daily 5-Prayer Salah & Sunnah Log (Inspired by Pillars) */}
            <SurfaceCard padding="md" className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="type-heading font-semibold text-ink">
                    Today’s Salah &amp; Sunnah Log
                  </h3>
                  <p className="text-[11px] text-ink-muted tabular-nums">
                    {completedSalahCount} of 5 obligatory completed · {todaySalah.sunnahCount} Sunnah raka&apos;at logged
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-ink-muted mr-1">Sunnah:</span>
                  <button
                    type="button"
                    onClick={() => adjustSunnahCount(-1)}
                    aria-label="Decrease Sunnah raka'at"
                    className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-canvas hover:bg-subtle inline-flex items-center justify-center text-ink"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="min-w-[24px] text-center text-xs font-semibold tabular-nums text-ink">
                    {todaySalah.sunnahCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustSunnahCount(1)}
                    aria-label="Increase Sunnah raka'at"
                    className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-canvas hover:bg-subtle inline-flex items-center justify-center text-ink"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {SALAH_PRAYER_LABELS.map((p) => {
                  const done = todaySalah.prayers[p.key];
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => toggleSalahPrayer(p.key)}
                      aria-pressed={done}
                      className={`min-h-[44px] px-1.5 py-2 rounded-[var(--ds-radius-control)] border text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors ${
                        done
                          ? 'bg-accent text-accent-ink border-transparent'
                          : 'bg-canvas border-hairline-strong text-ink hover:border-accent/45'
                      }`}
                    >
                      <Check
                        className={`w-3.5 h-3.5 ${done ? 'opacity-100' : 'opacity-25'}`}
                        weight="bold"
                      />
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2.5 border-t border-hairline flex items-center justify-between gap-3">
                <span className="text-[11px] text-ink-muted">7-Day Consistency</span>
                <div className="flex items-center gap-2">
                  {last7SalahDays.map((day) => (
                    <div key={day.key} className="flex flex-col items-center gap-1">
                      <span
                        title={`${day.count}/5 prayers`}
                        className={`w-5 h-5 rounded-[var(--ds-radius-inset)] text-[10px] font-semibold tabular-nums flex items-center justify-center border ${
                          day.count === 5
                            ? 'bg-accent text-accent-ink border-transparent'
                            : day.count > 0
                              ? 'bg-accent-soft text-accent border-accent/35'
                              : day.isToday
                                ? 'bg-canvas border-accent/45 text-ink'
                                : 'bg-subtle border-hairline text-ink-muted'
                        }`}
                      >
                        {day.count}
                      </span>
                      <span
                        className={`text-[9px] leading-none ${
                          day.isToday ? 'font-semibold text-ink' : 'text-ink-muted'
                        }`}
                      >
                        {day.shortLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </SurfaceCard>
          </div>

          {/* Right Column: Location & Calculation Authority */}
          <SurfaceCard padding="md" className="lg:col-span-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center lg:items-start xl:items-center justify-between gap-2.5">
              <div>
                <h3 className="type-heading font-semibold text-ink">
                  Location &amp; Calculation Method
                </h3>
                <p className="text-[11px] text-ink-muted">
                  Calculated locally for any city or GPS coordinates.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleUseGpsFromPrayer}
                  disabled={locationLocating}
                >
                  <Crosshair className="w-4 h-4" />
                  <span>{locationLocating ? 'Locating…' : 'Use GPS'}</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowPrayerSettings((v) => !v)}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>{showPrayerSettings ? 'Hide Adjustments' : 'Adjust Times'}</span>
                </Button>
              </div>
            </div>

            {(locationStatusNote ||
              locationPermissionState === 'denied' ||
              !state.preferences.locationConfirmed) && (
              <AlertBanner tone="warning" className="text-[11px]">
                {locationStatusNote ||
                  (locationPermissionState === 'denied'
                    ? 'Location access is blocked in your browser. Please select one of the cities below for accurate prayer times.'
                    : 'Allow GPS above or select your city below to lock in your local prayer times and Qibla.')}
              </AlertBanner>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-ink-muted mb-1">
                  Calculation Method
                </label>
                <Select
                  surface="canvas"
                  value={state.preferences.prayerMethod}
                  onChange={(e) =>
                    updatePreferences({ prayerMethod: e.target.value as PrayerMethodKey })
                  }
                >
                  {PRAYER_METHODS.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label} ({m.region})
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-muted mb-1">
                  Asr Juristic Method
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'shafi', label: 'Shafi / Maliki' },
                      { id: 'hanafi', label: 'Hanafi (Later)' },
                    ] as Array<{ id: AsrMadhab; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updatePreferences({ asrMadhab: m.id })}
                      className={`min-h-[42px] px-2.5 py-1.5 rounded-[var(--ds-radius-control)] border text-xs font-medium transition-colors ${
                        state.preferences.asrMadhab === m.id
                          ? 'bg-accent/10 border-accent text-accent'
                          : 'border-hairline-strong text-ink-muted hover:text-ink'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Opt-In Gentle Web Audio Prayer Chime */}
            <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-accent" />
                  <span>Gentle Prayer Arrival Chime</span>
                </p>
                <p className="text-[11px] text-ink-muted">
                  Synthesized calm chime when a prayer starts while open (no external audio ads)
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playGentlePrayerChime();
                    showToast('Played gentle prayer arrival chime');
                  }}
                  className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-[var(--ds-radius-control)] border border-hairline bg-canvas hover:border-accent/45 text-[11px] font-medium text-ink inline-flex items-center gap-1 transition-colors"
                >
                  <SpeakerHigh className="w-3.5 h-3.5 text-accent" />
                  <span>Test</span>
                </button>
                <button
                  type="button"
                  aria-pressed={Boolean(state.preferences.prayerChimeEnabled)}
                  onClick={() =>
                    updatePreferences({
                      prayerChimeEnabled: !state.preferences.prayerChimeEnabled,
                    })
                  }
                  className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-1 rounded-[var(--ds-radius-control)] border text-xs font-semibold transition-colors ${
                    state.preferences.prayerChimeEnabled
                      ? 'bg-accent text-accent-ink border-transparent'
                      : 'bg-surface border-hairline-strong text-ink-muted hover:text-ink'
                  }`}
                >
                  {state.preferences.prayerChimeEnabled ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            {showPrayerSettings && (
              <div className="pt-3 border-t border-hairline">
                <p className="text-xs font-medium text-ink mb-2.5">
                  Manual Minute Adjustments (match local masjid)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-3 gap-2.5">
                  {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((k) => (
                    <div key={k} className="space-y-1">
                      <label className="block text-[11px] capitalize text-ink-muted tabular-nums">
                        {k} ({state.preferences.prayerOffsets[k] >= 0 ? '+' : ''}
                        {state.preferences.prayerOffsets[k]}m)
                      </label>
                      <input
                        type="range"
                        min={-15}
                        max={15}
                        value={state.preferences.prayerOffsets[k]}
                        onChange={(e) =>
                          updatePreferences({
                            prayerOffsets: {
                              ...state.preferences.prayerOffsets,
                              [k]: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full h-2 accent-accent"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-hairline space-y-2.5">
              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center lg:items-stretch xl:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-ink">Global city directory</span>
                  {!hasCityQuery && suggestedForTz.cities.length > 0 && (
                    <p className="text-[10px] text-accent">
                      Suggested for {suggestedForTz.browserTzLabel} shown first
                    </p>
                  )}
                </div>
                <SearchBar
                  inputRef={citySearchInputRef}
                  value={cityQuery}
                  onChange={setCityQuery}
                  placeholder="City, country, or timezone…"
                  primaryShortcutTarget
                  shortcutHint="/"
                  resultCount={hasCityQuery ? filteredCities.length : undefined}
                  totalCount={GLOBAL_CITIES.length}
                  size="sm"
                  className="sm:w-56 lg:w-full xl:w-52"
                />
              </div>
              {filteredCities.length === 0 ? (
                <div className="rounded-[var(--ds-radius-control)] border border-hairline bg-canvas px-3 py-5 text-center space-y-2">
                  <p className="text-xs text-ink-muted">
                    No matching city found. Try another nearby city, country, or timezone.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCityQuery('')}
                    className="min-h-[44px] sm:min-h-[36px] px-3 text-xs font-semibold text-accent hover:underline"
                  >
                    Reset search
                  </button>
                </div>
              ) : (
                <ScrollArea className="max-h-[212px]" fadeSize={16}>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5 py-0.5">
                    {filteredCities.map((city) => {
                      const selected =
                        Boolean(state.preferences.locationConfirmed) &&
                        city.name === state.preferences.location.name &&
                        city.country === state.preferences.location.country;
                      return (
                        <button
                          key={`${city.name}_${city.country}`}
                          type="button"
                          onClick={() => selectCityLocation(city)}
                          className={`min-h-[44px] px-2.5 py-1.5 rounded-[var(--ds-radius-control)] text-left text-xs border transition-colors active:scale-[0.98] ${
                            selected
                              ? 'bg-accent text-accent-ink border-transparent'
                              : 'bg-canvas border-hairline hover:border-accent/40'
                          }`}
                        >
                          <p className="font-medium truncate">{city.name}</p>
                          <p
                            className={`text-[10px] truncate tabular-nums ${
                              selected ? 'text-accent-ink/80' : 'text-ink-muted'
                            }`}
                          >
                            {city.country} · {formatTimeZoneShort(city.timeZone, now)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}
            </div>
          </SurfaceCard>

          <div className="lg:col-span-12">
            <HijriAndJumuahSection now={now} mode="jumuah" />
          </div>
        </div>
          )}

          {/* QIBLA COMPASS (Dual-Pane on md+) */}
          {prayerMode === 'qibla' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 items-stretch">
          <SurfaceCard
            padding="md"
            className="md:col-span-7 flex flex-col items-center justify-center text-center"
          >
            <div className="text-xs text-ink-muted flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {state.preferences.location.name} ({state.preferences.location.latitude.toFixed(2)}°,{' '}
                {state.preferences.location.longitude.toFixed(2)}°)
              </span>
            </div>

            <div className="relative my-4 w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
              {/* Subtle alignment lock halo when facing the Kaaba */}
              <motion.div
                aria-hidden="true"
                animate={{
                  opacity: alignedWithQibla ? 1 : 0,
                  scale: alignedWithQibla ? 1.03 : 0.94,
                }}
                transition={SERENE_SPRING}
                style={{
                  boxShadow: '0 0 28px color-mix(in srgb, var(--ds-gold) 30%, transparent)',
                }}
                className="pointer-events-none absolute inset-1 rounded-full border-2 border-gold/60"
              />

              <svg viewBox="0 0 260 260" className="w-full h-full relative z-10">
                <circle
                  cx="130"
                  cy="130"
                  r="120"
                  fill="none"
                  stroke="currentColor"
                  className={alignedWithQibla ? 'text-accent/45 transition-colors' : 'text-ink/12 transition-colors'}
                  strokeWidth="2"
                />
                <circle
                  cx="130"
                  cy="130"
                  r="100"
                  fill="none"
                  stroke="currentColor"
                  className="text-ink/8"
                  strokeDasharray="4 6"
                  strokeWidth="1.5"
                />
                {/* Fixed top device-heading index tick */}
                <polygon points="130,6 125,15 135,15" className="fill-accent" />

                <motion.g
                  animate={{ rotate: -smoothHeading }}
                  transition={COMPASS_SPRING}
                  style={{ originX: '130px', originY: '130px' }}
                >
                  <text x="130" y="28" textAnchor="middle" className="fill-gold text-xs font-bold">
                    N
                  </text>
                  <text
                    x="234"
                    y="134"
                    textAnchor="middle"
                    className="fill-ink-muted text-xs font-medium"
                  >
                    E
                  </text>
                  <text
                    x="130"
                    y="242"
                    textAnchor="middle"
                    className="fill-ink-muted text-xs font-medium"
                  >
                    S
                  </text>
                  <text
                    x="26"
                    y="134"
                    textAnchor="middle"
                    className="fill-ink-muted text-xs font-medium"
                  >
                    W
                  </text>

                  <g transform={`rotate(${prayerData.qiblaDegrees} 130 130)`}>
                    <line
                      x1="130"
                      y1="130"
                      x2="130"
                      y2="38"
                      stroke={alignedWithQibla ? '#D6AE5E' : 'var(--ds-accent)'}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <polygon
                      points="130,26 121,44 139,44"
                      fill={alignedWithQibla ? '#D6AE5E' : 'var(--ds-accent)'}
                    />
                    <rect
                      x="123"
                      y="52"
                      width="14"
                      height="14"
                      rx="2"
                      fill="#18221D"
                      stroke="#D6AE5E"
                      strokeWidth="1.5"
                    />
                  </g>
                </motion.g>

                <circle cx="130" cy="130" r="6" className="fill-accent" />
              </svg>
            </div>

            <p className="font-display text-2xl sm:text-3xl font-semibold tabular-nums text-ink">
              {prayerData.qiblaDegrees.toFixed(1)}° {getCardinalDirection(prayerData.qiblaDegrees)}
            </p>
            <p
              className={`mt-1 text-xs font-medium ${
                alignedWithQibla ? 'text-accent' : 'text-ink-muted'
              }`}
            >
              {alignedWithQibla
                ? 'Aligned with the Kaaba in Makkah'
                : relativeQiblaAngle <= 180
                  ? `Turn ${Math.round(relativeQiblaAngle)}° clockwise`
                  : `Turn ${Math.round(360 - relativeQiblaAngle)}° counter-clockwise`}
            </p>
          </SurfaceCard>

          <SurfaceCard padding="md" className="md:col-span-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="aspect-[16/9] rounded-[var(--ds-radius-inset)] overflow-hidden bg-subtle">
                <img
                  src={mushafStudyStillImg}
                  alt="Brass pocket compass and handmade parchment in calm daylight"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <h3 className="type-heading font-semibold text-ink">Qibla Calibration</h3>
              <p className="text-xs text-ink-muted leading-relaxed">{sensorNote}</p>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  className="flex-1 min-w-[160px]"
                  onClick={() => void enableCompassSensor()}
                >
                  <Compass className="w-4 h-4" weight="duotone" />
                  <span>{sensorActive ? 'Sensor Active' : 'Enable Live Sensor'}</span>
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => detectGpsLocation({ openPickerOnFallback: true })}
                  disabled={locationLocating}
                >
                  {locationLocating ? 'Locating…' : 'Use GPS'}
                </Button>
                <Button variant="secondary" onClick={() => openLocationPicker()}>
                  Choose City
                </Button>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-ink-muted tabular-nums">
                  <span>Manual Compass Alignment</span>
                  <span>{Math.round(deviceHeading)}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={359}
                  value={Math.round(deviceHeading)}
                  onChange={(e) => {
                    setSensorActive(false);
                    updateCompassHeading(Number(e.target.value));
                  }}
                  className="w-full h-2 accent-accent"
                />
              </div>
            </div>
          </SurfaceCard>
        </div>
          )}
        </div>
      )}

      {/* SECTION 2: DUAS, ADHKAR, TASBEEH & 99 NAMES */}
      {section === 'dhikr' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <SegmentedTabs
              ariaLabel="Duas, Adhkar, Tasbeeh, or 99 Names"
              options={DHIKR_INLINE_MODES}
              value={dhikrMode}
              onChange={setDhikrMode}
            />
          </div>

          {dhikrMode === 'duas' && <MasnoonDuaLibrary initialQuery={duaInitialQuery} />}
          {dhikrMode === 'names' && <AsmaUlHusnaPanel initialQuery={nameInitialQuery} />}

          {(dhikrMode === 'tasbeeh' || dhikrMode === 'adhkar') && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 items-start">
              {/* Oversized Thumb-Zone Tasbeeh Counter */}
              <SurfaceCard
                padding="md"
                className={`${dhikrMode === 'adhkar' ? 'hidden md:flex md:col-span-5' : 'md:col-span-6 flex'} flex-col items-center text-center`}
              >
            <p className="text-xs text-ink-muted tabular-nums">
              Today’s Total Dhikr: <strong className="text-ink">{todayDhikr.totalCount}</strong>
            </p>

            <ScrollArea
              orientation="horizontal"
              hideScrollbar
              fadeSize={16}
              className="mt-3 w-full pb-1"
            >
              <div className="flex gap-1.5">
                {DHIKR_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPresetId(p.id);
                      setCustomTarget(p.defaultTarget);
                    }}
                    className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-[var(--ds-radius-control)] text-xs font-medium whitespace-nowrap shrink-0 transition-colors active:scale-[0.97] ${
                      p.id === activePreset.id
                        ? 'bg-accent text-accent-ink'
                        : 'bg-subtle text-ink-muted hover:text-ink'
                    }`}
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            </ScrollArea>

            <p dir="rtl" className="mt-4 font-uthmani elder-arabic text-2xl sm:text-[28px] text-ink">
              {activePreset.arabic}
            </p>
            <p className="mt-1 text-xs sm:text-sm font-medium text-accent">{activePreset.transliteration}</p>
            <p className="mt-0.5 text-xs elder-body text-ink-muted max-w-md">{activePreset.meaning}</p>

            {/* Oversized Tactile Thumb-Zone Ring Button with Expanding Ripples & Brass Shimmer */}
            <motion.button
              type="button"
              onClick={handleTapTasbeeh}
              whileTap={{ scale: 0.965 }}
              transition={SERENE_SPRING}
              aria-label={`Count ${activePreset.title}`}
              className="mt-5 relative w-56 h-56 sm:w-60 sm:h-60 rounded-full flex items-center justify-center bg-canvas/70 focus-visible:outline-offset-4 select-none touch-manipulation"
            >
              {/* Expanding Concentric Tap Ripples */}
              <AnimatePresence>
                {ripples.map((id) => (
                  <motion.span
                    key={id}
                    aria-hidden="true"
                    initial={{ scale: 0.72, opacity: 0.36 }}
                    animate={{ scale: 1.18, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.62, ease: GENTLE_EASE }}
                    onAnimationComplete={() =>
                      setRipples((prev) => prev.filter((item) => item !== id))
                    }
                    className={`pointer-events-none absolute inset-3 rounded-full border-2 ${
                      celebratingMilestone ? 'border-gold' : 'border-accent/60'
                    }`}
                  />
                ))}
              </AnimatePresence>

              {/* Celebratory Brass Ring Halo on Target Completion */}
              <motion.span
                aria-hidden="true"
                animate={{
                  opacity: celebratingMilestone ? 1 : 0,
                  scale: celebratingMilestone ? 1.05 : 0.94,
                }}
                transition={SERENE_SPRING}
                style={{
                  boxShadow: '0 0 32px color-mix(in srgb, var(--ds-gold) 36%, transparent)',
                }}
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-gold"
              />

              <svg viewBox="0 0 230 230" className="w-full h-full -rotate-90 relative z-10">
                <circle
                  cx="115"
                  cy="115"
                  r="102"
                  fill="none"
                  stroke="currentColor"
                  className="text-subtle"
                  strokeWidth="12"
                />
                <circle
                  cx="115"
                  cy="115"
                  r="102"
                  fill="none"
                  stroke="currentColor"
                  className={`${
                    celebratingMilestone || currentPresetCount >= customTarget
                      ? 'text-gold'
                      : 'text-accent'
                  } transition-all duration-200`}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringCircumference * (1 - ringProgress)}
                />
              </svg>
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center">
                <motion.span
                  key={currentPresetCount}
                  initial={{ scale: 0.9, opacity: 0.72 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={SERENE_SPRING}
                  className="font-display text-5xl font-semibold tabular-nums text-ink"
                >
                  {currentPresetCount}
                </motion.span>
                <span className="mt-1 text-[11px] text-ink-muted tabular-nums">
                  Target {customTarget} · Tap circle
                </span>
              </div>
            </motion.button>

            {/* Generously Spaced Target & Reset Row */}
            <div className="mt-4 w-full flex items-center justify-between gap-2 pt-2">
              <div className="flex items-center gap-1.5">
                {[33, 99, 100].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setCustomTarget(t)}
                    className={`min-w-[46px] min-h-[44px] sm:min-h-[38px] px-2.5 rounded-[var(--ds-radius-control)] text-xs font-semibold tabular-nums border transition-colors ${
                      customTarget === t
                        ? 'border-accent text-accent bg-accent/10'
                        : 'border-hairline-strong text-ink-muted'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => resetPresetDhikr(activePreset.id)}
              >
                <ArrowCounterClockwise className="w-4 h-4" />
                <span>Reset</span>
              </Button>
            </div>

            <p className="mt-4 pt-3.5 border-t border-hairline text-xs text-ink-muted leading-relaxed">
              {activePreset.virtue}
            </p>
          </SurfaceCard>

          {/* Morning, Evening & Post-Salah Adhkar Checklist (flat hairline-divided rows) */}
          <SurfaceCard
            padding="md"
            className={`${dhikrMode === 'adhkar' ? 'md:col-span-7' : 'md:col-span-6'} space-y-3.5`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="type-heading font-semibold text-ink">Daily Adhkar</h2>
              <SegmentedTabs
                ariaLabel="Adhkar period"
                options={ADHKAR_PERIODS}
                value={adhkarPeriod}
                onChange={setAdhkarPeriod}
              />
            </div>

            <div className="divide-y divide-hairline">
              {DAILY_ADHKAR.filter((a) => a.period === adhkarPeriod).map((item) => {
                const done = todayDhikr.completedAdhkarIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`py-3.5 px-3 first:mt-0 transition-colors rounded-[var(--ds-radius-control)] ${
                      done ? 'bg-accent/6' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">{item.title}</p>
                        <p className="text-[11px] text-ink-muted">
                          Recite {item.repeatCount}× · {item.source}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleAdhkarComplete(item.id)}
                        aria-label={`Mark ${item.title} complete`}
                        className={`min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] rounded-[var(--ds-radius-control)] flex items-center justify-center border transition-colors shrink-0 active:scale-[0.95] ${
                          done
                            ? 'bg-accent text-accent-ink border-transparent'
                            : 'bg-canvas border-hairline-strong text-transparent hover:border-accent/50'
                        }`}
                      >
                        <Check className="w-4 h-4" weight="bold" />
                      </button>
                    </div>

                    <p dir="rtl" className="mt-2.5 text-right font-uthmani elder-arabic text-xl sm:text-2xl text-ink">
                      {item.arabic}
                    </p>
                    <p className="mt-1.5 text-xs font-medium text-accent">{item.transliteration}</p>
                    <p className="mt-0.5 text-xs elder-body text-ink-muted leading-relaxed max-w-[65ch]">
                      {item.translation}
                    </p>
                  </div>
                );
              })}
            </div>
          </SurfaceCard>
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: FASTING & QADA + ZAKAT */}
      {section === 'fasting_zakat' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <SegmentedTabs
              ariaLabel="Fasting and Qada or Zakat calculator"
              options={FASTING_ZAKAT_MODES}
              value={fastingZakatMode}
              onChange={setFastingZakatMode}
            />
          </div>
          {fastingZakatMode === 'fasting' ? (
            <FastingAndQadaPanel now={now} />
          ) : (
            <ZakatCalculatorPanel now={now} />
          )}
        </div>
      )}

      {/* SECTION 6: ISLAMIC CALENDAR, EVENTS & TASKS */}
      {section === 'calendar' && (
        <div className="space-y-4">
          <HijriAndJumuahSection
            now={now}
            mode="calendar"
            onLogFastDate={(dateKey) => {
              toggleFastingDay(dateKey, 'voluntary');
              showToast(`Updated fast log for ${dateKey}`);
            }}
            headerExtra={
              <Button
                variant="primary"
                size="sm"
                className="min-h-[40px]"
                onClick={() => setAddEventModalOpen(true)}
              >
                <CalendarPlus className="w-4 h-4" />
                <span>Add Event / Task</span>
              </Button>
            }
          />
          <IslamicCalendarEventsSection
            addModalOpen={addEventModalOpen}
            onAddModalOpenChange={setAddEventModalOpen}
            hideAddButton
          />
          <SurfaceCard padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-ink">Unified Reminders &amp; Event Alerts</h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Configure prayer, Hifz, fasting, Jumu&apos;ah, and special event alerts inside Hub → Alerts.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="shrink-0 min-h-[44px] sm:min-h-[38px]"
              onClick={() => {
                setPendingHubTab('reminders');
                setActiveTab('hub');
              }}
            >
              <Bell className="w-4 h-4 text-accent" weight="duotone" />
              <span>Manage Reminders</span>
            </Button>
          </SurfaceCard>
          <SurfaceCard padding="md" className="space-y-2.5 min-w-0">
            <div>
              <h3 className="text-sm font-semibold text-ink">Quick Worship &amp; Fiqh Guides</h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Jump straight to step-by-step Hanafi &amp; Majority guides inside Hub → Study.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'wudu', label: 'Wudu' },
                { id: 'ghusl', label: 'Ghusl' },
                { id: 'tayammum', label: 'Tayammum' },
                { id: 'salah', label: '5 Daily Prayers' },
                { id: 'voluntary_prayers', label: "Jumu'ah & Nafl" },
                { id: 'janazah_salah', label: 'Janazah Prayer' },
                { id: 'janazah_ghusl', label: 'Janazah Ghusl & Kafan' },
                { id: 'fasting', label: 'Fasting & Qada' },
                { id: 'umrah', label: 'Umrah' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPendingGuideTarget(item.id);
                    openLearnSection('guides');
                  }}
                  className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[var(--ds-radius-control)] border border-hairline bg-canvas text-xs font-medium text-ink hover:border-accent/50 hover:text-accent transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </SurfaceCard>
        </div>
      )}
    </div>
  );
};
