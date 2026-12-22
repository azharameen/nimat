import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellSlash,
  CalendarPlus,
  Check,
  Crosshair,
  Minus,
  Plus,
  SlidersHorizontal,
  SpeakerHigh,
} from '@phosphor-icons/react';
import { GLOBAL_CITIES } from '../data/islamicKnowledge';
import { useApp, type WorshipSubTab } from '../context/AppContext';
import { useFilteredList } from '../hooks/useReusableLogic';
import { clampHijriOffset, getHijriDate } from '../services/hijriCalendar';
import {
  evaluateDeviceMasjidQuiet,
  setManualMasjidQuietTimer,
} from '../services/masjidQuietService';
import { playPrayerAlertSound } from '../services/prayerAudioEngine';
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
import type { AsrMadhab, PrayerMethodKey, PrayerSoundMode, SalahPrayerKey } from '../types/app';
import { sanitizePrayerSoundMode } from '../utils/syncStateSanitizers';
import {
  AlertBanner,
  Button,
  FilterChip,
  FormField,
  PageHeader,
  ScrollArea,
  SearchBar,
  SegmentedTabs,
  Select,
  Slider,
  SurfaceCard,
} from './ui';
import { AsmaUlHusnaPanel } from './worship/AsmaUlHusnaPanel';
import { FastingAndQadaPanel } from './worship/FastingAndQadaPanel';
import { HijriAndJumuahSection } from './worship/HijriAndJumuahSection';
import { MasnoonDuaLibrary } from './worship/MasnoonDuaLibrary';
import { QiblaCompassPanel } from './worship/QiblaCompassPanel';
import { TasbeehAndAdhkarPanel } from './worship/TasbeehAndAdhkarPanel';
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

const SALAH_PRAYER_LABELS: ReadonlyArray<{ key: SalahPrayerKey; label: string }> = [
  { key: 'fajr', label: 'Fajr' },
  { key: 'dhuhr', label: 'Dhuhr' },
  { key: 'asr', label: 'Asr' },
  { key: 'maghrib', label: 'Maghrib' },
  { key: 'isha', label: 'Isha' },
];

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
  const [masjidRevision, setMasjidRevision] = useState(0);
  const citySearchInputRef = useRef<HTMLInputElement | null>(null);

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

  const activeSoundMode = sanitizePrayerSoundMode(
    state.preferences.prayerSoundMode,
    state.preferences.prayerChimeEnabled,
    'chime',
  );
  const masjidQuietEval = useMemo(
    () =>
      evaluateDeviceMasjidQuiet(
        Boolean(state.preferences.masjidQuietEnabled),
        dailySchedule,
        undefined,
        now.getTime(),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.preferences.masjidQuietEnabled, dailySchedule, masjidRevision, Math.floor(now.getTime() / 15_000)],
  );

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
            <SurfaceCard tone="custom" padding="md" className="bg-accent dark:bg-surface border border-accent dark:border-accent/30 text-accent-ink dark:text-ink flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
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
                <p className="type-micro text-accent-ink/75 dark:text-ink-muted">Time Remaining</p>
                <p className="mt-0.5 font-display text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight">
                  {prayerData.nextPrayer.countdownText}
                </p>
                <p className="mt-1 type-micro text-accent-ink/80 dark:text-ink-muted">
                  Tahajjud (Last Third): {prayerData.lastThirdOfNight}
                </p>
              </div>
            </SurfaceCard>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {prayerData.items.map((item) => {
                const isNext = item.label === prayerData.nextPrayer.label;
                return (
                  <SurfaceCard
                    key={item.key}
                    tone={isNext ? 'custom' : 'default'}
                    padding="sm"
                    className={`transition-colors ${
                      isNext
                        ? 'bg-accent/10 border border-accent'
                        : ''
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
                    <p className="mt-0.5 type-micro">
                      {isNext ? 'Upcoming' : item.isObligatory ? 'Obligatory' : 'Fajr ends'}
                    </p>
                  </SurfaceCard>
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
                  <p className="type-micro">
                    {completedSalahCount} of 5 obligatory completed · {todaySalah.sunnahCount} Sunnah raka&apos;at logged
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="type-micro mr-1">Sunnah:</span>
                  <button
                    type="button"
                    onClick={() => adjustSunnahCount(-1)}
                    aria-label="Decrease Sunnah raka'at"
                    className="min-w-[var(--ds-control-h)] min-h-[var(--ds-control-h)] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-canvas hover:bg-subtle inline-flex items-center justify-center text-ink"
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
                    className="min-w-[var(--ds-control-h)] min-h-[var(--ds-control-h)] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-canvas hover:bg-subtle inline-flex items-center justify-center text-ink"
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
                      className={`min-h-[var(--ds-control-h)] px-1.5 py-2 rounded-[var(--ds-radius-control)] border text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors ${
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
                <span className="type-micro">7-Day Consistency</span>
                <div className="flex items-center gap-2">
                  {last7SalahDays.map((day) => (
                    <div key={day.key} className="flex flex-col items-center gap-1">
                      <span
                        title={`${day.count}/5 prayers`}
                        className={`w-5 h-5 rounded-[var(--ds-radius-inset)] type-micro font-semibold flex items-center justify-center border ${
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
                        className={`type-micro leading-none ${
                          day.isToday ? 'font-semibold text-ink' : ''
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
                <p className="type-micro">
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
              <AlertBanner tone="warning" className="type-micro text-warning">
                {locationStatusNote ||
                  (locationPermissionState === 'denied'
                    ? 'Location access is blocked in your browser. Please select one of the cities below for accurate prayer times.'
                    : 'Allow GPS above or select your city below to lock in your local prayer times and Qibla.')}
              </AlertBanner>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
              <FormField label="Calculation Method">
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
              </FormField>

              <FormField label="Asr Juristic Method">
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'shafi', label: 'Shafi / Maliki' },
                      { id: 'hanafi', label: 'Hanafi (Later)' },
                    ] as Array<{ id: AsrMadhab; label: string }>
                  ).map((m) => (
                    <FilterChip
                      key={m.id}
                      active={state.preferences.asrMadhab === m.id}
                      onClick={() => updatePreferences({ asrMadhab: m.id })}
                    >
                      {m.label}
                    </FilterChip>
                  ))}
                </div>
              </FormField>
            </div>

            {/* Unified Prayer Audio Mode & Masjid Quiet Quick Controls */}
            <div className="pt-3 border-t border-hairline space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-accent" />
                    <span>Prayer Audio &amp; Masjid Quiet</span>
                  </p>
                  <p className="type-micro">
                    {masjidQuietEval.quietActive
                      ? `Masjid Quiet active (${masjidQuietEval.matchedName ?? 'Muted'})`
                      : 'Global across Mobile, Desktop, and Web/PWA'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      void playPrayerAlertSound(activeSoundMode, {
                        isMasjidQuiet: masjidQuietEval.quietActive,
                        isPreview: true,
                      });
                      showToast(
                        masjidQuietEval.quietActive
                          ? 'Masjid Quiet is active — audio muted respectfully'
                          : `Previewed ${activeSoundMode} prayer sound`,
                      );
                    }}
                  >
                    <SpeakerHigh className="w-3.5 h-3.5 text-accent" />
                    <span>Test</span>
                  </Button>
                  <Button
                    variant={masjidQuietEval.reason === 'manual_timer' ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => {
                      const next = setManualMasjidQuietTimer(
                        masjidQuietEval.reason === 'manual_timer' ? null : 45,
                      );
                      setMasjidRevision((n) => n + 1);
                      if (next.manualQuietUntilMs > Date.now()) {
                        updatePreferences({ masjidQuietEnabled: true });
                        showToast('Masjid Quiet active for 45m');
                      } else {
                        showToast('Masjid Quiet cleared');
                      }
                    }}
                  >
                    <BellSlash className="w-3.5 h-3.5" />
                    <span>{masjidQuietEval.reason === 'manual_timer' ? 'Quiet On' : '45m Quiet'}</span>
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'system', label: 'System' },
                      { id: 'chime', label: 'Soft Chime' },
                      { id: 'adhan', label: 'Vocal Adhan' },
                      { id: 'silent', label: 'Silent' },
                    ] as Array<{ id: PrayerSoundMode; label: string }>
                  ).map((modeOpt) => (
                    <FilterChip
                      key={modeOpt.id}
                      size="sm"
                      active={activeSoundMode === modeOpt.id}
                      onClick={() =>
                        updatePreferences({
                          prayerSoundMode: modeOpt.id,
                          prayerChimeEnabled: modeOpt.id === 'chime' || modeOpt.id === 'adhan',
                        })
                      }
                    >
                      {modeOpt.label}
                    </FilterChip>
                  ))}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-accent"
                  onClick={() => {
                    setPendingHubTab('reminders');
                    setActiveTab('hub');
                  }}
                >
                  All Alert Settings
                </Button>
              </div>
            </div>

            {showPrayerSettings && (
              <div className="pt-3 border-t border-hairline">
                <p className="text-xs font-medium text-ink mb-2.5">
                  Manual Minute Adjustments (match local masjid)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-3 gap-2.5">
                  {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((k) => (
                    <FormField
                      key={k}
                      label={<span className="capitalize">{k}</span>}
                      labelTrailing={
                        <span className="tabular-nums">
                          {state.preferences.prayerOffsets[k] >= 0 ? '+' : ''}
                          {state.preferences.prayerOffsets[k]}m
                        </span>
                      }
                    >
                      <Slider
                        size="sm"
                        min={-15}
                        max={15}
                        step={1}
                        value={state.preferences.prayerOffsets[k]}
                        formatValue={(v) => `${v >= 0 ? '+' : ''}${v}m`}
                        aria-label={`${k} minute adjustment`}
                        onChange={(next) =>
                          updatePreferences({
                            prayerOffsets: {
                              ...state.preferences.prayerOffsets,
                              [k]: next,
                            },
                          })
                        }
                      />
                    </FormField>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-hairline space-y-2.5">
              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center lg:items-stretch xl:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-ink">Global city directory</span>
                  {!hasCityQuery && suggestedForTz.cities.length > 0 && (
                    <p className="type-micro text-accent">
                      Suggested for {suggestedForTz.browserTzLabel} shown first
                    </p>
                  )}
                </div>
                <SearchBar
                  inputRef={citySearchInputRef}
                  value={cityQuery}
                  onChange={setCityQuery}
                  placeholder="City or timezone…"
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
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCityQuery('')}
                    className="text-accent hover:underline"
                  >
                    Reset search
                  </Button>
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
                          className={`min-h-[var(--ds-control-h)] px-2.5 py-1.5 rounded-[var(--ds-radius-control)] text-left text-xs border transition-colors active:scale-[0.98] ${
                            selected
                              ? 'bg-accent text-accent-ink border-transparent'
                              : 'bg-canvas border-hairline hover:border-accent/40'
                          }`}
                        >
                          <p className="font-medium truncate">{city.name}</p>
                          <p
                            className={`type-micro truncate ${
                              selected ? 'text-accent-ink/80' : ''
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

          {/* QIBLA COMPASS (Extracted Panel) */}
          {prayerMode === 'qibla' && (
            <QiblaCompassPanel
              location={state.preferences.location}
              qiblaDegrees={prayerData.qiblaDegrees}
              locationLocating={locationLocating}
              onUseGps={() => detectGpsLocation({ openPickerOnFallback: true })}
              onChooseCity={() => openLocationPicker()}
            />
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
            <TasbeehAndAdhkarPanel
              mode={dhikrMode}
              todayDhikr={todayDhikr}
              onIncrementDhikr={incrementDhikr}
              onResetPresetDhikr={resetPresetDhikr}
              onToggleAdhkarComplete={toggleAdhkarComplete}
              onNotify={(msg) => showToast(msg)}
            />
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
              className="shrink-0"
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
                <FilterChip
                  key={item.id}
                  onClick={() => {
                    setPendingGuideTarget(item.id);
                    openLearnSection('guides');
                  }}
                >
                  {item.label}
                </FilterChip>
              ))}
            </div>
          </SurfaceCard>
        </div>
      )}
    </div>
  );
};
