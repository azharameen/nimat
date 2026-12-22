import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Books,
  Brain,
  Compass,
  Flame,
  GraduationCap,
  Heart,
  ShareNetwork,
  SignIn,
  Sparkle,
  X,
} from '@phosphor-icons/react';
import sanctuaryHeroArchImg from '../assets/images/sanctuary_hero_arch_1797237567454.webp';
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
  getCardinalDirection,
  getCityDateKey,
  resolveLocationTimeZone,
  resolvePrayerSnapshot,
} from '../services/prayerService';
import { computeDailyGoalProgress } from '../services/readingHelpers';
import { getTodayDateKey } from '../services/syncRepository';
import {
  getDislikedPrayerWindow,
  getRamadanSanctuaryInfo,
} from '../utils/companionModes';
import {
  Button,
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
        veilGradient:
          'linear-gradient(180deg, rgba(24, 38, 62, 0.42) 0%, rgba(19, 32, 46, 0.62) 48%, rgba(11, 18, 16, 0.94) 100%)',
        accentTint: 'radial-gradient(ellipse 65% 50% at 80% 15%, rgba(214, 174, 94, 0.24), transparent 70%)',
      };
    case 'Sunrise':
    case 'Dhuhr':
      return {
        periodName: 'Dhuhr Daylight',
        veilGradient:
          'linear-gradient(180deg, rgba(16, 48, 38, 0.22) 0%, rgba(12, 26, 22, 0.56) 50%, rgba(11, 18, 16, 0.92) 100%)',
        accentTint: 'radial-gradient(ellipse 60% 45% at 75% 18%, rgba(250, 247, 242, 0.16), transparent 70%)',
      };
    case 'Asr':
      return {
        periodName: 'Asr Golden Hour',
        veilGradient:
          'linear-gradient(180deg, rgba(78, 52, 22, 0.30) 0%, rgba(32, 26, 18, 0.62) 52%, rgba(11, 18, 16, 0.94) 100%)',
        accentTint: 'radial-gradient(ellipse 68% 50% at 82% 20%, rgba(214, 162, 72, 0.30), transparent 72%)',
      };
    case 'Maghrib':
      return {
        periodName: 'Maghrib Dusk',
        veilGradient:
          'linear-gradient(180deg, rgba(72, 30, 32, 0.44) 0%, rgba(28, 22, 30, 0.68) 50%, rgba(11, 18, 16, 0.95) 100%)',
        accentTint: 'radial-gradient(ellipse 65% 48% at 78% 18%, rgba(217, 134, 82, 0.26), transparent 72%)',
      };
    default:
      return {
        periodName: 'Isha & Tahajjud Night',
        veilGradient:
          'linear-gradient(180deg, rgba(9, 17, 24, 0.58) 0%, rgba(10, 20, 18, 0.76) 52%, rgba(7, 13, 11, 0.96) 100%)',
        accentTint: 'radial-gradient(ellipse 60% 45% at 80% 15%, rgba(47, 166, 125, 0.20), transparent 70%)',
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
  } = useApp();
  const { config: remoteConfig, dismissedBannerIds, dismissBanner } = useRemoteConfig();

  const [now, setNow] = useState<Date>(() => new Date());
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
      <section className="relative rounded-[var(--ds-radius-card)] sm:rounded-[var(--ds-radius-sheet)] overflow-hidden border border-hairline bg-[#131E1A] min-h-[208px] sm:min-h-[228px] lg:min-h-[244px] flex flex-col justify-end">
        <img
          src={sanctuaryHeroArchImg}
          alt="Sunlit courtyard archway"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{ background: heroMood.veilGradient }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: heroMood.accentTint }}
          aria-hidden="true"
        />

        <div className="relative z-10 p-[var(--ds-card-pad-lg)] flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-5">
          <div className="max-w-2xl">
            <p className="text-[11px] sm:text-xs text-[#F3EFE6]/82">
              {heroMood.periodName} · {hijriToday.formatted}
              {hijriToday.specialEvents[0] ? ` (${hijriToday.specialEvents[0]})` : ''} ·{' '}
              {state.preferences.location.name} · {prayerData.timeZoneLabel}
            </p>
            <h1 className="mt-1 type-display font-semibold text-[#FAF7F2]">
              As-salamu alaykum{user?.displayName ? `, ${user.displayName.split(' ')[0]}` : ''}
            </h1>
            <p className="mt-1.5 text-sm text-[#F3EFE6]/88 leading-relaxed max-w-xl">
              Next prayer is <strong className="text-[#D6AE5E]">{prayerData.nextPrayer.label}</strong> at{' '}
              <span className="tabular-nums font-medium">{prayerData.nextPrayer.formattedTime}</span> — in{' '}
              <span className="tabular-nums font-semibold">{prayerData.nextPrayer.countdownText}</span>.
            </p>

            <div className="mt-3.5 flex flex-col sm:flex-row items-stretch sm:items-center">
              <button
                type="button"
                onClick={() =>
                  openSurahAtAyah(state.progress.lastSurahNumber, state.progress.lastAyahNumber)
                }
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[var(--ds-radius-control)] bg-[#FAF7F2] text-[#0F5C45] text-sm font-semibold hover:bg-white transition-all active:scale-[0.98] whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 shrink-0" weight="duotone" />
                <span className="truncate">
                  Continue {lastSurah.englishName} ({state.progress.lastSurahNumber}:
                  {state.progress.lastAyahNumber})
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between lg:block lg:text-right pt-3 border-t border-white/15 lg:border-0 lg:pt-0 shrink-0">
            <div>
              <p className="text-[11px] text-[#F3EFE6]/75">Qibla Bearing</p>
              <p className="mt-0.5 font-display text-xl sm:text-2xl font-semibold tabular-nums text-[#D6AE5E]">
                {prayerData.qiblaDegrees.toFixed(1)}° {getCardinalDirection(prayerData.qiblaDegrees)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenWorshipSection('qibla')}
              className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1 text-xs font-medium text-[#FAF7F2]/92 hover:text-white underline underline-offset-4"
            >
              <span>Open Compass</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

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
            <p className="text-[11px] font-medium text-accent">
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
            <button
              type="button"
              onClick={() => dismissBanner(banner.id)}
              aria-label={`Dismiss ${banner.title}`}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-[var(--ds-radius-control)] text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </SurfaceCard>
      ))}

      {/* TIER 2 — UNIFIED OPERATIONAL SALAH & DAILY RHYTHM RIBBON (Zero Nested Boxes) */}
      <SurfaceCard as="section" padding="none" className="overflow-hidden">
        {/* Upper Band: Salah Schedule */}
        <div className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="type-heading font-semibold text-ink truncate">Today’s Prayer Times</h2>
            <p className="mt-0.5 text-[11px] text-ink-muted truncate">
              {state.preferences.location.name}, {state.preferences.location.country} ·{' '}
              {prayerData.timeZoneLabel}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openLocationPicker()}
              className="min-h-[44px] sm:min-h-[36px] px-2.5 text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap"
            >
              Change City
            </button>
            <button
              type="button"
              onClick={() => onOpenWorshipSection('prayer')}
              className="min-h-[44px] sm:min-h-[36px] px-2.5 text-xs font-semibold text-accent hover:underline whitespace-nowrap"
            >
              All Times
            </button>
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
                  className={`text-[11px] font-medium ${
                    isNext ? 'text-accent-ink/85' : 'text-ink-muted'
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
        <div className="px-4 sm:px-5 py-2.5 border-t border-hairline bg-subtle/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <span className="font-semibold text-ink">Today&apos;s Salah</span>
            <span className="text-ink-muted tabular-nums">
              {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).filter((k) => todaySalah.prayers[k]).length}
              /5 Fard logged
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenWorshipSection('prayer')}
            className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-[var(--ds-radius-inset)] border border-hairline-strong bg-surface text-[11px] font-semibold text-accent hover:border-accent/50 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Log Salah</span>
            <ArrowRight className="w-3 h-3" />
          </button>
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
              <div className="text-[11px] text-warning leading-snug">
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
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                Best {bestStreak}d · {(state.progress.totalHasanatEstimate || 0).toLocaleString()} Hasanat est.
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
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
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      updatePreferences({
                        dailyGoalUnit: preset.unit,
                        dailyGoalTarget: preset.target,
                      })
                    }
                    className={`min-h-[44px] sm:min-h-[28px] px-2.5 sm:px-1.5 rounded-[var(--ds-radius-inset)] border text-xs sm:text-[10px] font-medium tabular-nums transition-colors ${
                      active
                        ? 'bg-accent text-accent-ink border-transparent'
                        : 'bg-canvas border-hairline text-ink-muted hover:text-ink'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
              {!(state.progress.graceDates ?? []).includes(dayKey) &&
                dailyGoal.percent < 100 && (
                  <button
                    type="button"
                    onClick={useGraceDayForToday}
                    title="Mark a merciful rest day so your consistency stays intact"
                    className="min-h-[44px] sm:min-h-[28px] px-2.5 sm:px-1.5 rounded-[var(--ds-radius-inset)] border border-hairline text-xs sm:text-[10px] font-medium text-ink-muted hover:text-accent hover:border-accent/45 inline-flex items-center gap-1 transition-colors"
                  >
                    <Heart className="w-3 h-3 sm:w-2.5 sm:h-2.5 text-accent" weight="fill" />
                    <span>Rest Day</span>
                  </button>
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
                    className={`text-[9px] leading-none tabular-nums ${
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
            <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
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
            <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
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
            <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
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
            <button
              type="button"
              onClick={() => setGuestNudgeDismissed(true)}
              aria-label="Dismiss backup reminder"
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-[var(--ds-radius-control)] text-ink-muted hover:text-ink hover:bg-surface inline-flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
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
            <button
              type="button"
              onClick={() => onOpenWorshipSection('fasting')}
              className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 rounded-[var(--ds-radius-inset)] border border-hairline bg-surface text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap"
            >
              Fasting &amp; Qada
            </button>
            <button
              type="button"
              onClick={() => onOpenWorshipSection('zakat')}
              className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 rounded-[var(--ds-radius-inset)] border border-hairline bg-surface text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap"
            >
              Zakat
            </button>
            <button
              type="button"
              onClick={() => onOpenLearnSection('guides')}
              className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 rounded-[var(--ds-radius-inset)] border border-hairline bg-surface text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap"
            >
              Wudu &amp; Umrah
            </button>
            <button
              type="button"
              onClick={() => onOpenLearnSection('insights')}
              className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 rounded-[var(--ds-radius-inset)] border border-hairline bg-surface text-xs font-medium text-accent hover:underline whitespace-nowrap"
            >
              Ibadah Insights
            </button>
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
                    className={`text-[10px] font-semibold leading-tight ${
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
                  <p className="text-[11px] text-ink-muted tabular-nums">
                    {item.surahNumber}:{item.ayahNumber}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </SectionContainer>

      {/* TIER 3A — EDITORIAL DAILY SCRIPTURE SPREAD */}
      <SectionContainer
        title="Daily Reflection"
        subtitle="Curated Quranic verse and authentic Prophetic narration for contemplation"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
          <SurfaceCard
            as="article"
            padding="md"
            className="lg:col-span-7 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs text-ink-muted tabular-nums">
                Daily Verse · Surah {dailyVerse.surahName} ({dailyVerse.surahNumber}:
                {dailyVerse.ayahNumber})
              </p>
              <p
                dir="rtl"
                className="mt-3 text-right font-uthmani elder-arabic text-2xl sm:text-[28px] leading-[2.15] text-ink"
              >
                {dailyVerse.arabic}
              </p>
              <p className="mt-3 font-display elder-body text-base sm:text-[17px] text-ink leading-relaxed max-w-[65ch]">
                “{dailyVerse.translation}”
              </p>
              <p className="mt-2 text-xs sm:text-sm elder-body text-ink-muted leading-relaxed max-w-[65ch]">
                {dailyVerse.reflection}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openSurahAtAyah(dailyVerse.surahNumber, dailyVerse.ayahNumber)}
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
              >
                <span>Read in Context</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <span className="text-hairline-strong" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() =>
                  askScholarWithContext(
                    `Share deeper tafsir and practical guidance for Surah ${dailyVerse.surahName} (${dailyVerse.surahNumber}:${dailyVerse.ayahNumber}).`,
                    `${dailyVerse.arabic}\n${dailyVerse.translation}`,
                    `Surah ${dailyVerse.surahName} ${dailyVerse.surahNumber}:${dailyVerse.ayahNumber}`,
                  )
                }
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
              >
                <Sparkle className="w-3.5 h-3.5" weight="duotone" />
                <span>Ask AI Scholar</span>
              </button>
              <span className="text-hairline-strong" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() =>
                  openShareCard({
                    kind: 'quran',
                    arabic: dailyVerse.arabic,
                    translation: dailyVerse.translation,
                    citation: `Surah ${dailyVerse.surahName} (${dailyVerse.surahNumber}:${dailyVerse.ayahNumber})`,
                    subtitle: 'Noble Quran · Daily Verse',
                  })
                }
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
              >
                <ShareNetwork className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </SurfaceCard>

          <SurfaceCard
            as="article"
            padding="md"
            className="lg:col-span-5 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs text-ink-muted">
                Daily Hadith · {dailyHadith.bookName} #{dailyHadith.hadithNumber} ·{' '}
                <span className="text-gold font-medium">{dailyHadith.grade}</span>
              </p>
              <p
                dir="rtl"
                className="mt-3 text-right font-uthmani elder-arabic text-xl sm:text-2xl leading-[2.1] text-ink"
              >
                {dailyHadith.arabic}
              </p>
              <p className="mt-3 text-sm sm:text-[15px] elder-body text-ink leading-relaxed max-w-[60ch]">
                “{dailyHadith.english}”
              </p>
              {dailyHadith.narrator && (
                <p className="mt-2 text-xs text-ink-muted">Narrated by {dailyHadith.narrator}</p>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('hadith')}
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
              >
                <Books className="w-3.5 h-3.5" weight="duotone" />
                <span>Browse Hadith</span>
              </button>
              <span className="text-hairline-strong" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() =>
                  addToHifz({
                    id: `hadith_${dailyHadith.id}`,
                    type: 'hadith',
                    referenceKey: dailyHadith.id,
                    title: `${dailyHadith.bookName} · #${dailyHadith.hadithNumber}`,
                    arabic: dailyHadith.arabic,
                    translation: dailyHadith.english,
                  })
                }
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
              >
                <Brain className="w-3.5 h-3.5" />
                <span>Add to Hifz</span>
              </button>
              <span className="text-hairline-strong" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() =>
                  openShareCard({
                    kind: 'hadith',
                    arabic: dailyHadith.arabic,
                    translation: dailyHadith.english,
                    citation: `${dailyHadith.bookName} #${dailyHadith.hadithNumber}`,
                    subtitle: dailyHadith.narrator
                      ? `Narrated by ${dailyHadith.narrator} · ${dailyHadith.grade}`
                      : dailyHadith.grade,
                  })
                }
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
              >
                <ShareNetwork className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </SurfaceCard>
        </div>
      </SectionContainer>

      {/* TIER 3B — KNOWLEDGE & COMPANION TRIO */}
      <SectionContainer
        title="Study & Spiritual Growth"
        subtitle="Names of Allah, classical learning notes, and source-cited research"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 items-stretch">
        <SurfaceCard as="article" padding="md" className="flex flex-col justify-between">
          <div>
            <p className="text-xs text-ink-muted tabular-nums">
              Asma ul Husna · Name #{dailyName.number} of 99
            </p>
            <p dir="rtl" className="mt-3 text-right font-uthmani elder-arabic text-3xl text-accent">
              {dailyName.arabic}
            </p>
            <h3 className="mt-2 type-heading font-semibold text-ink">
              {dailyName.transliteration}
            </h3>
            <p className="text-sm font-medium text-gold">{dailyName.meaning}</p>
            <p className="mt-2 text-xs elder-body text-ink-muted leading-relaxed">{dailyName.reflection}</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenLearnSection('names')}
            className="mt-4 min-h-[44px] sm:min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
          >
            <span>Explore All 99 Names ({state.progress.masteredNameIds.length}/99)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </SurfaceCard>

        <SurfaceCard as="article" padding="md" className="flex flex-col justify-between">
          <div>
            <p className="text-xs text-ink-muted">Daily Lesson · {dailyLesson.category}</p>
            <h3 className="mt-2 type-heading font-semibold text-ink">{dailyLesson.title}</h3>
            {dailyLesson.arabicTerm && (
              <p dir="rtl" className="mt-1.5 font-uthmani text-xl text-accent text-right">
                {dailyLesson.arabicTerm}
              </p>
            )}
            <p className="mt-2 text-xs text-ink-muted leading-relaxed">{dailyLesson.summary}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenLearnSection('lessons')}
              className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Read Lesson &amp; Practice</span>
            </button>
            <span className="text-hairline-strong" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLearnSection('topics')}
              className="min-h-[40px] inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-accent"
            >
              <span>Life Topics</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </SurfaceCard>

        <SurfaceCard
          as="article"
          tone="subtle"
          padding="md"
          className="md:col-span-2 lg:col-span-1 flex flex-col justify-between"
        >
          <div>
            <p className="text-xs text-accent font-medium">Source-Cited Guidance</p>
            <h3 className="mt-2 type-heading font-semibold text-ink">AI Scholar</h3>
            <p className="mt-2 text-xs text-ink-muted leading-relaxed">
              Ask questions grounded in the Holy Quran, authentic Hadith collections, and classical tafsir — with clear Surah and Hadith citations.
            </p>
          </div>
          <Button
            variant="primary"
            fullWidth
            className="mt-5"
            onClick={() => setActiveTab('scholar')}
          >
            <Sparkle className="w-4 h-4" weight="duotone" />
            <span>Open AI Scholar</span>
          </Button>
        </SurfaceCard>
        </div>
      </SectionContainer>
    </div>
  );
};
