import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BellSlash,
  BookOpen,
  Brain,
  Check,
  Compass,
  Flame,
  Heart,
  SignIn,
  X,
} from '@phosphor-icons/react';
import { DAILY_HADITHS } from '../data/hadithBooks';
import {
  ASMA_UL_HUSNA,
  DAILY_LEARNING_LESSONS,
  SUNNAH_QUICK_SURAHS,
} from '../data/islamicKnowledge';
import { DAILY_VERSES, SURAHS } from '../data/surahs';
import { type LearnSubTab, type WorshipSubTab, useApp } from '../context/AppContext';
import { useRemoteConfig } from '../context/RemoteConfigContext';
import { useLocalStorageState } from '../hooks/useReusableLogic';
import { getHijriDate } from '../services/hijriCalendar';
import {
  computeDailyPrayerSchedule,
  getCityDateKey,
  resolveLocationTimeZone,
  resolvePrayerSnapshot,
} from '../services/prayerService';
import { HomeHeroSection } from './home/HomeHeroSection';
import { HomeDailyReflectionSection } from './home/HomeDailyReflectionSection';
import { HomeStudyTrioSection } from './home/HomeStudyTrioSection';
import { computeDailyGoalProgress } from '../services/readingHelpers';
import { getTodayDateKey } from '../services/syncRepository';
import {
  evaluateDeviceMasjidQuiet,
  setManualMasjidQuietTimer,
} from '../services/masjidQuietService';
import { restoreDeviceSoundAfterMasjid } from '../services/nativePlatform';
import { computeActiveDueAlerts } from '../utils/alertInboxHelpers';
import {
  getDislikedPrayerWindow,
  getRamadanSanctuaryInfo,
} from '../utils/companionModes';
import {
  Button,
  FilterChip,
  IconButton,
  ProgressTrack,
  SectionContainer,
  SurfaceCard,
} from './ui';

interface HeroAtmosphere {
  periodName: string;
  veilGradient: string;
  accentTint: string;
}

function getHeroAtmosphere(currentPrayerLabel: string): HeroAtmosphere {
  switch (currentPrayerLabel) {
    case 'Fajr':
      return {
        periodName: 'Fajr Dawn',
        veilGradient: 'var(--ds-hero-veil-fajr)',
        accentTint: 'var(--ds-hero-tint-fajr)',
      };
    case 'Sunrise':
    case 'Dhuhr':
      return {
        periodName: 'Dhuhr Daylight',
        veilGradient: 'var(--ds-hero-veil-day)',
        accentTint: 'var(--ds-hero-tint-day)',
      };
    case 'Asr':
      return {
        periodName: 'Asr Golden Hour',
        veilGradient: 'var(--ds-hero-veil-asr)',
        accentTint: 'var(--ds-hero-tint-asr)',
      };
    case 'Maghrib':
      return {
        periodName: 'Maghrib Dusk',
        veilGradient: 'var(--ds-hero-veil-maghrib)',
        accentTint: 'var(--ds-hero-tint-maghrib)',
      };
    default:
      return {
        periodName: 'Isha & Tahajjud Night',
        veilGradient: 'var(--ds-hero-veil-night)',
        accentTint: 'var(--ds-hero-tint-night)',
      };
  }
}

export const HomeDashboard: React.FC<{
  onOpenWorshipSection: (section: WorshipSubTab) => void;
  onOpenLearnSection: (section: LearnSubTab) => void;
}> = ({ onOpenWorshipSection, onOpenLearnSection }) => {
  const {
    state,
    user,
    setActiveTab,
    openSurahAtAyah,
    addToHifz,
    todayDhikr,
    todaySalah,
    toggleSalahPrayer,
    useGraceDayForToday,
    updatePreferences,
    askScholarWithContext,
    openShareCard,
    signIn,
    openMembershipModal,
    openLocationPicker,
    detectGpsLocation,
    locationLocating,
    locationPermissionState,
    locationStatusNote,
    showToast,
  } = useApp();
  const { config: remoteConfig, dismissedBannerIds, dismissBanner } = useRemoteConfig();

  const [now, setNow] = useState<Date>(() => new Date());
  const [masjidRevision, setMasjidRevision] = useState(0);
  const [guestNudgeDismissed, setGuestNudgeDismissed] = useLocalStorageState<boolean>(
    'noor_guest_sync_nudge_dismissed',
    false,
  );

  const activeBanners = useMemo(() => {
    const candidates = [remoteConfig.announcementBanner, remoteConfig.seasonalBanner];
    return candidates.filter(
      (b): b is NonNullable<typeof b> =>
        Boolean(b && b.active && !dismissedBannerIds.includes(b.id)),
    );
  }, [remoteConfig.announcementBanner, remoteConfig.seasonalBanner, dismissedBannerIds]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const dayKey = getTodayDateKey(now);
  const activeTimeZone = resolveLocationTimeZone(state.preferences.location);
  const cityDayKey = getCityDateKey(now, activeTimeZone);

  const hijriToday = useMemo(
    () => getHijriDate(now, activeTimeZone, state.preferences.hijriOffsetDays ?? 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cityDayKey, activeTimeZone, state.preferences.hijriOffsetDays],
  );
  const isFriday = now.getDay() === 5;

  const dailySchedule = useMemo(
    () => computeDailyPrayerSchedule(state.preferences, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.preferences, cityDayKey],
  );

  const prayerData = useMemo(
    () => resolvePrayerSnapshot(dailySchedule, now),
    [dailySchedule, now],
  );

  const ramadanInfo = useMemo(
    () =>
      getRamadanSanctuaryInfo(
        hijriToday,
        dailySchedule,
        state.progress.completedJuz?.length ?? 0,
        now,
      ),
    [hijriToday, dailySchedule, state.progress.completedJuz, now],
  );

  const dislikedWindow = useMemo(
    () => getDislikedPrayerWindow(dailySchedule, now),
    [dailySchedule, now],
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
    [state.preferences.masjidQuietEnabled, dailySchedule, masjidRevision, Math.floor(now.getTime() / 30_000)],
  );

  const nextDueSalahAlert = useMemo(() => {
    const due = computeActiveDueAlerts({
      state,
      masjidQuietActive: masjidQuietEval.quietActive,
      masjidName: masjidQuietEval.matchedName,
      now,
    });
    return due.find((item) => item.actionType === 'mark_salah' && item.prayerKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, masjidQuietEval.quietActive, masjidQuietEval.matchedName, Math.floor(now.getTime() / 30_000)]);

  const daySeed = useMemo(() => {
    const today = new Date();
    const start = new Date(today.getFullYear(), 0, 0);
    return Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey]);

  const dailyVerse = DAILY_VERSES[daySeed % DAILY_VERSES.length];
  const dailyHadith = DAILY_HADITHS[daySeed % DAILY_HADITHS.length];
  const dailyName = ASMA_UL_HUSNA[daySeed % ASMA_UL_HUSNA.length];
  const dailyLesson = DAILY_LEARNING_LESSONS[daySeed % DAILY_LEARNING_LESSONS.length];

  const lastSurah = useMemo(
    () => SURAHS.find((s) => s.number === state.progress.lastSurahNumber) ?? SURAHS[0],
    [state.progress.lastSurahNumber],
  );

  const dueHifzCount = useMemo(
    () => state.hifzCards.filter((c) => c.nextReviewAt <= now.getTime()).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.hifzCards, Math.floor(now.getTime() / 60000)],
  );

  const dailyGoal = useMemo(
    () => computeDailyGoalProgress(state.preferences, state.progress),
    [state.preferences, state.progress],
  );

  const bestStreak = Math.max(
    state.progress.longestStreak || 0,
    state.progress.currentStreak || 0,
  );

  const last7Days = useMemo(() => {
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const recentSet = new Set(state.progress.recentReadDates ?? []);
    const items: Array<{ key: string; shortLabel: string; active: boolean; isToday: boolean }> =
      [];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(now);
      d.setDate(d.getDate() - offset);
      const key = getTodayDateKey(d);
      const isToday = offset === 0;
      const active =
        recentSet.has(key) ||
        (isToday && (state.progress.lastReadDate === dayKey || dailyGoal.current > 0));
      items.push({
        key,
        shortLabel: dayLetters[d.getDay()],
        active,
        isToday,
      });
    }
    return items;
  }, [dayKey, dailyGoal.current, now, state.progress.lastReadDate, state.progress.recentReadDates]);

  const activeDaysLast7 = useMemo(
    () => last7Days.filter((day) => day.active).length,
    [last7Days],
  );

  const heroMood = useMemo(
    () => getHeroAtmosphere(prayerData.currentPrayerLabel),
    [prayerData.currentPrayerLabel],
  );

  const guestSavedParts = useMemo(() => {
    const parts: string[] = [];
    if (state.bookmarks.length > 0) {
      parts.push(`${state.bookmarks.length} bookmark${state.bookmarks.length === 1 ? '' : 's'}`);
    }
    if (state.hifzCards.length > 0) {
      parts.push(`${state.hifzCards.length} Hifz card${state.hifzCards.length === 1 ? '' : 's'}`);
    }
    if (state.notes.length > 0) {
      parts.push(`${state.notes.length} note${state.notes.length === 1 ? '' : 's'}`);
    }
    if (state.progress.currentStreak > 1) {
      parts.push(`${state.progress.currentStreak}d streak`);
    }
    return parts;
  }, [
    state.bookmarks.length,
    state.hifzCards.length,
    state.notes.length,
    state.progress.currentStreak,
  ]);

  const showGuestSyncPrompt =
    !user && !guestNudgeDismissed && guestSavedParts.length > 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* TIER 1 — DOMINANT FOCAL HERO (Dynamic Fajr-to-Isha Atmospheric Lighting) */}
      <HomeHeroSection
        periodName={heroMood.periodName}
        veilGradient={heroMood.veilGradient}
        accentTint={heroMood.accentTint}
        hijriFormatted={hijriToday.formatted}
        specialEvent={hijriToday.specialEvents[0]}
        locationName={state.preferences.location.name}
        timeZoneLabel={prayerData.timeZoneLabel}
        displayName={user?.displayName}
        nextPrayerLabel={prayerData.nextPrayer.label}
        nextPrayerTime={prayerData.nextPrayer.formattedTime}
        nextPrayerCountdown={prayerData.nextPrayer.countdownText}
        lastSurahName={lastSurah.englishName}
        lastSurahNumber={state.progress.lastSurahNumber}
        lastAyahNumber={state.progress.lastAyahNumber}
        qiblaDegrees={prayerData.qiblaDegrees}
        onContinueReading={() =>
          openSurahAtAyah(state.progress.lastSurahNumber, state.progress.lastAyahNumber)
        }
        onOpenCompass={() => onOpenWorshipSection('qibla')}
      />

      {/* REMOTE CONFIG SEASONAL / ANNOUNCEMENT BANNERS (Editorial, Zero Left Accent Border) */}
      {activeBanners.map((banner) => (
        <SurfaceCard
          key={banner.id}
          as="aside"
          tone="subtle"
          padding="sm"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="type-micro font-medium text-accent">
              {banner.kind === 'seasonal' ? 'Seasonal Reflection' : 'Announcement'}
            </p>
            <h2 className="mt-0.5 text-sm font-semibold text-ink">
              {banner.title}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">
              {banner.body}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {banner.ctaLabel && (banner.ctaSurah || banner.ctaTab) && (
              <Button
                variant="accent-subtle"
                size="sm"
                onClick={() => {
                  if (banner.ctaSurah) {
                    openSurahAtAyah(banner.ctaSurah, 1);
                  } else if (banner.ctaTab) {
                    setActiveTab(banner.ctaTab);
                  }
                }}
              >
                <span>{banner.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            )}
            <IconButton
              aria-label={`Dismiss ${banner.title}`}
              onClick={() => dismissBanner(banner.id)}
              className="text-ink-muted hover:text-ink hover:bg-subtle"
            >
              <X className="w-4 h-4" />
            </IconButton>
          </div>
        </SurfaceCard>
      ))}

      {/* TIER 2 — UNIFIED OPERATIONAL SALAH & DAILY RHYTHM RIBBON (Zero Nested Boxes) */}
      <SurfaceCard as="section" padding="none" className="overflow-hidden">
        {/* Upper Band: Salah Schedule */}
        <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <div className="min-w-0">
            <h2 className="type-heading font-semibold text-ink">Today’s Prayer Times</h2>
            <p className="mt-0.5 type-micro">
              {state.preferences.location.name}, {state.preferences.location.country} ·{' '}
              {prayerData.timeZoneLabel}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button variant="ghost" size="sm" onClick={() => openLocationPicker()}>
              Change City
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-accent hover:text-accent hover:underline"
              onClick={() => onOpenWorshipSection('prayer')}
            >
              All Times
            </Button>
          </div>
        </div>

        {(!state.preferences.locationConfirmed ||
          locationPermissionState === 'denied' ||
          Boolean(locationStatusNote)) && (
          <div className="px-4 sm:px-5 py-2.5 border-t border-hairline bg-subtle/55 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="text-xs text-ink-muted leading-relaxed">
              {locationStatusNote ||
                (locationPermissionState === 'denied'
                  ? 'GPS access is blocked. Please select your city for accurate Salah & Qibla times.'
                  : 'Showing Makkah times by default. Allow GPS or select your city for local Salah & Qibla.')}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant={locationPermissionState === 'denied' ? 'secondary' : 'primary'}
                size="sm"
                onClick={() => detectGpsLocation({ openPickerOnFallback: true })}
                disabled={locationLocating}
              >
                {locationLocating ? 'Locating…' : 'Use GPS'}
              </Button>
              <Button
                variant={locationPermissionState === 'denied' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => openLocationPicker()}
              >
                Choose City
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 sm:grid-cols-6 border-t border-hairline">
          {prayerData.items.map((item, idx) => {
            const isNext = item.label === prayerData.nextPrayer.label;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onOpenWorshipSection('prayer')}
                className={`px-2.5 py-2.5 sm:py-3 text-center transition-colors border-hairline ${
                  idx % 3 !== 0 ? 'border-l' : ''
                } ${idx >= 3 ? 'border-t sm:border-t-0' : ''} ${
                  idx > 0 ? 'sm:border-l' : ''
                } ${
                  isNext
                    ? 'bg-accent text-accent-ink'
                    : 'hover:bg-subtle/60 text-ink'
                }`}
              >
                <p
                  className={`type-micro font-medium ${
                    isNext ? 'text-accent-ink/85' : ''
                  }`}
                >
                  {item.label}
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {item.formattedTime}
                </p>
              </button>
            );
          })}
        </div>

        {/* Today's Salah Progress Summary (full interactive log lives in Worship -> Prayer) */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-hairline bg-subtle/35 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
            <span className="font-semibold text-ink">Today&apos;s Salah</span>
            <span className="text-ink-muted tabular-nums">
              {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).filter((k) => todaySalah.prayers[k]).length}
              /5 Fard logged
            </span>
            {masjidQuietEval.quietActive && (
              <span className="inline-flex items-center gap-1 text-accent font-medium">
                <BellSlash className="w-3.5 h-3.5" weight="duotone" />
                <span>Masjid Quiet</span>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <Button
              variant={masjidQuietEval.reason === 'manual_timer' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                const turningOff = masjidQuietEval.reason === 'manual_timer';
                const nextVault = setManualMasjidQuietTimer(turningOff ? null : 45);
                setMasjidRevision((v) => v + 1);
                if (nextVault.manualQuietUntilMs > Date.now()) {
                  updatePreferences({ masjidQuietEnabled: true });
                  showToast('Masjid Quiet active for 45 minutes');
                } else {
                  void restoreDeviceSoundAfterMasjid();
                  showToast('Masjid Quiet cleared');
                }
              }}
            >
              <BellSlash className="w-3.5 h-3.5" />
              <span>
                {masjidQuietEval.reason === 'manual_timer' ? 'Quiet On' : '45m Quiet'}
              </span>
            </Button>
            {nextDueSalahAlert?.prayerKey && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => toggleSalahPrayer(nextDueSalahAlert.prayerKey!)}
                className="text-accent border-accent/35 hover:border-accent/60"
              >
                <Check className="w-3.5 h-3.5" weight="bold" />
                <span>Mark {nextDueSalahAlert.prayerKey.charAt(0).toUpperCase() + nextDueSalahAlert.prayerKey.slice(1)}</span>
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenWorshipSection('prayer')}
              className="text-accent hover:border-accent/50 shrink-0"
            >
              <span>Log Salah</span>
              <ArrowRight className="w-3 h-3" />
            </Button>
          </div>
        </div>

        {(ramadanInfo || dislikedWindow.active) && (
          <div className="px-4 sm:px-5 py-2.5 border-t border-hairline bg-subtle/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
            {ramadanInfo && (
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-semibold text-accent">
                  Ramadan Day {ramadanInfo.ramadanDay}
                  {ramadanInfo.isOddNight ? ' · Odd Night' : ''}
                </span>
                <span className="text-ink-muted tabular-nums">
                  {ramadanInfo.nextMilestoneLabel} in{' '}
                  {ramadanInfo.minutesRemaining >= 60
                    ? `${Math.floor(ramadanInfo.minutesRemaining / 60)}h ${ramadanInfo.minutesRemaining % 60}m`
                    : `${ramadanInfo.minutesRemaining}m`}
                </span>
                <span className="text-ink-muted">· {ramadanInfo.khatamStatusLabel}</span>
              </div>
            )}
            {dislikedWindow.active && (
              <div className="type-micro text-warning leading-snug">
                <strong className="font-semibold">{dislikedWindow.title}:</strong>{' '}
                {dislikedWindow.guidance}
              </div>
            )}
          </div>
        )}

        {/* Lower Band: Daily Sanctuary Rhythm Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-hairline">
          <div className="px-4 sm:px-5 py-3 sm:py-3.5 flex flex-col justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                openSurahAtAyah(state.progress.lastSurahNumber, state.progress.lastAyahNumber)
              }
              aria-label={`Reading streak ${state.progress.currentStreak} days, personal best ${bestStreak} days, ${activeDaysLast7} of 7 recent days active, ${dailyGoal.current} of ${dailyGoal.target} ${dailyGoal.unit} today. Tap to continue reading.`}
              className="text-left hover:opacity-85 transition-opacity"
            >
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Reading Streak</span>
                <Flame className="w-[17px] h-[17px] text-gold shrink-0" weight="duotone" />
              </div>
              <p className="mt-1 font-display text-xl sm:text-2xl font-semibold tabular-nums text-ink leading-tight">
                {state.progress.currentStreak}{' '}
                {state.progress.currentStreak === 1 ? 'Day' : 'Days'}
              </p>
              <p className="mt-0.5 type-micro">
                Best {bestStreak}d · {(state.progress.totalHasanatEstimate || 0).toLocaleString()} Hasanat est.
              </p>
              <p className="mt-0.5 type-micro">
                {dailyGoal.percent >= 100 ? (
                  <span className="font-medium text-accent">Goal met today</span>
                ) : (
                  <span>
                    {dailyGoal.current}/{dailyGoal.target} {dailyGoal.unit} today
                  </span>
                )}
              </p>
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: '2m', unit: 'minutes' as const, target: 2 },
                { label: '10m', unit: 'minutes' as const, target: 10 },
                { label: '20v', unit: 'verses' as const, target: 20 },
              ].map((preset) => {
                const active =
                  state.preferences.dailyGoalUnit === preset.unit &&
                  state.preferences.dailyGoalTarget === preset.target;
                return (
                  <FilterChip
                    key={preset.label}
                    size="sm"
                    active={active}
                    onClick={() =>
                      updatePreferences({
                        dailyGoalUnit: preset.unit,
                        dailyGoalTarget: preset.target,
                      })
                    }
                    className="tabular-nums"
                  >
                    {preset.label}
                  </FilterChip>
                );
              })}
              {!(state.progress.graceDates ?? []).includes(dayKey) &&
                dailyGoal.percent < 100 && (
                  <FilterChip
                    size="sm"
                    active={false}
                    onClick={useGraceDayForToday}
                    title="Mark a merciful rest day so your consistency stays intact"
                    icon={<Heart className="w-3 h-3 sm:w-2.5 sm:h-2.5 text-accent" weight="fill" />}
                  >
                    Rest Day
                  </FilterChip>
                )}
            </div>

            <div className="flex items-center gap-1" aria-hidden="true">
              {last7Days.map((day) => (
                <div key={day.key} className="flex-1 flex flex-col items-center gap-0.5">
                  <span
                    className={`w-full h-1.5 rounded-full transition-colors ${
                      day.active
                        ? 'bg-accent'
                        : day.isToday
                          ? 'bg-accent/20 ring-1 ring-inset ring-accent/50'
                          : 'bg-subtle'
                    }`}
                  />
                  <span
                    className={`type-micro leading-none ${
                      day.isToday ? 'font-semibold text-ink' : 'text-ink-muted/75'
                    }`}
                  >
                    {day.shortLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenLearnSection('khatam')}
            className="text-left px-4 sm:px-5 py-3 sm:py-3.5 border-l border-hairline hover:bg-subtle/55 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Khatam Planner</span>
              <BookOpen className="w-[17px] h-[17px] text-accent shrink-0" weight="duotone" />
            </div>
            <p className="mt-1 font-display text-xl sm:text-2xl font-semibold tabular-nums text-ink leading-tight">
              {state.progress.completedJuz.length} / 30
            </p>
            <p className="mt-0.5 type-micro">
              Juz done · {state.bookmarks.length} bookmarks
            </p>
            <ProgressTrack
              value={(state.progress.completedJuz.length / 30) * 100}
              className="mt-2 h-1"
            />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('hifz')}
            className="text-left px-4 sm:px-5 py-3 sm:py-3.5 border-t lg:border-t-0 lg:border-l border-hairline hover:bg-subtle/55 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Hifz Studio</span>
              <Brain className="w-[17px] h-[17px] text-accent shrink-0" weight="duotone" />
            </div>
            <p className="mt-1 font-display text-xl sm:text-2xl font-semibold tabular-nums text-ink leading-tight">
              {dueHifzCount} Due
            </p>
            <p className="mt-0.5 type-micro">
              {state.hifzCards.length} cards in deck
            </p>
          </button>

          <button
            type="button"
            onClick={() => onOpenWorshipSection('tasbeeh')}
            className="text-left px-4 sm:px-5 py-3 sm:py-3.5 border-t border-l lg:border-t-0 border-hairline hover:bg-subtle/55 transition-colors"
          >
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Today’s Tasbeeh</span>
              <Compass className="w-[17px] h-[17px] text-gold shrink-0" weight="duotone" />
            </div>
            <p className="mt-1 font-display text-xl sm:text-2xl font-semibold tabular-nums text-ink leading-tight">
              {todayDhikr.totalCount}
            </p>
            <p className="mt-0.5 type-micro">
              {todayDhikr.completedAdhkarIds.length} Adhkar completed
            </p>
          </button>
        </div>
      </SurfaceCard>

      {/* SUBTLE CONTEXTUAL GUEST CLOUD-BACKUP NUDGE (Only after guest saves local progress) */}
      {showGuestSyncPrompt && (
        <SurfaceCard
          as="aside"
          tone="subtle"
          padding="sm"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink tabular-nums">
              Saved on this device · {guestSavedParts.join(' · ')}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">
              Sign in with Google anytime to back up across devices and unlock free daily AI Scholar &amp; Recitation Tutor checks.
            </p>
          </div>
          <div className="flex items-center flex-wrap gap-2 shrink-0">
            <Button variant="primary" size="sm" onClick={() => void signIn()}>
              <SignIn className="w-3.5 h-3.5" />
              <span>Sign In to Sync</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={() => openMembershipModal()}>
              <span>See Benefits</span>
            </Button>
            <IconButton
              aria-label="Dismiss backup reminder"
              onClick={() => setGuestNudgeDismissed(true)}
              className="text-ink-muted hover:text-ink hover:bg-surface"
            >
              <X className="w-4 h-4" />
            </IconButton>
          </div>
        </SurfaceCard>
      )}

      {/* TIER 2B — SUNNAH QUICK-PLAY SURAHS & DAILY UTILITIES */}
      <SectionContainer
        title={isFriday ? 'Jumu’ah & Sunnah Quick Surahs' : 'Sunnah Quick Surahs & Daily Tools'}
        subtitle={
          isFriday
            ? 'Friday blessed reading (Al-Kahf) along with daily protection Surahs and practice tools'
            : 'One-tap access to recommended daily Surahs, Duas, Fasting log, Zakat, and Guides'
        }
        action={
          <div className="flex items-center gap-2 flex-wrap xl:justify-end min-w-0 max-w-full">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenWorshipSection('fasting')}
              className="whitespace-nowrap"
            >
              Fasting &amp; Qada
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenWorshipSection('zakat')}
              className="whitespace-nowrap"
            >
              Zakat
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenLearnSection('guides')}
              className="whitespace-nowrap"
            >
              Wudu &amp; Umrah
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenLearnSection('insights')}
              className="whitespace-nowrap text-accent hover:text-accent hover:underline"
            >
              Ibadah Insights
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {SUNNAH_QUICK_SURAHS.map((item) => {
            const highlightFriday = isFriday && item.fridayHighlight;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openSurahAtAyah(item.surahNumber, item.ayahNumber)}
                className={`min-w-0 min-h-[86px] overflow-hidden rounded-[var(--ds-radius-control)] border p-3 text-left flex flex-col justify-between transition-colors ${
                  highlightFriday
                    ? 'bg-accent/10 border-accent/40 hover:bg-accent/15'
                    : 'bg-surface border-hairline hover:border-accent/45 hover:bg-subtle/40'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 min-w-0">
                  <span
                    className={`type-micro font-semibold leading-tight ${
                      highlightFriday ? 'text-accent' : 'text-gold'
                    }`}
                  >
                    {item.badge}
                  </span>
                  <span dir="rtl" className="font-uthmani text-sm text-ink-muted shrink-0 leading-snug">
                    {item.arabicTitle}
                  </span>
                </div>
                <div className="mt-2 min-w-0">
                  <p className="text-xs font-semibold text-ink truncate">{item.title}</p>
                  <p className="type-micro">
                    {item.surahNumber}:{item.ayahNumber}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </SectionContainer>

      {/* TIER 3A — EDITORIAL DAILY SCRIPTURE SPREAD */}
      <HomeDailyReflectionSection
        dailyVerse={dailyVerse}
        dailyHadith={dailyHadith}
        onOpenSurahAtAyah={openSurahAtAyah}
        onAskScholarWithContext={askScholarWithContext}
        onOpenShareCard={openShareCard}
        onBrowseHadith={() => setActiveTab('hadith')}
        onAddToHifz={addToHifz}
      />

      {/* TIER 3B — KNOWLEDGE & COMPANION TRIO */}
      <HomeStudyTrioSection
        dailyName={dailyName}
        masteredNamesCount={state.progress.masteredNameIds.length}
        dailyLesson={dailyLesson}
        onOpenLearnSection={onOpenLearnSection}
        onOpenScholar={() => setActiveTab('scholar')}
      />
    </div>
  );
};
