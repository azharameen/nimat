import React, { useMemo } from 'react';
import { ArrowRight, SignIn, X } from '@phosphor-icons/react';
import { DAILY_HADITHS } from '../data/hadithBooks';
import {
  ASMA_UL_HUSNA,
  DAILY_ADHKAR,
  DAILY_LEARNING_LESSONS,
} from '../data/islamicKnowledge';
import { DAILY_VERSES } from '../data/surahs';
import { type LearnSubTab, type WorshipSubTab, useApp } from '../context/AppContext';
import { useRemoteConfig } from '../context/RemoteConfigContext';
import { useLivePrayerContext } from '../hooks/useLivePrayerContext';
import { useLocalStorageState } from '../hooks/useReusableLogic';
import { useSanctuaryProgress } from '../hooks/useSanctuaryProgress';
import {
  buildCompanionStream,
  buildCurrentNextPrayerSummary,
  type CompanionRouteAction,
} from '../utils/companionStream';
import { getHeroAtmosphere } from '../utils/companionSuggestions';
import { setPendingWorshipTarget } from '../utils/navigationRoutes';
import { sanitizePersonalProfile } from '../utils/syncStateSanitizers';
import { HomeDailyReflectionSection } from './home/HomeDailyReflectionSection';
import { HomeHeroSection } from './home/HomeHeroSection';
import { HomePersonalCompanion } from './home/HomePersonalCompanion';
import { HomeProgressStrip } from './home/HomeProgressStrip';
import { Button, IconButton, SurfaceCard } from './ui';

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
    openHubSection,
    signIn,
    openMembershipModal,
  } = useApp();
  const { config: remoteConfig, dismissedBannerIds, dismissBanner } = useRemoteConfig();

  const [guestNudgeDismissed, setGuestNudgeDismissed] = useLocalStorageState<boolean>(
    'noor_guest_sync_nudge_dismissed',
    false,
  );

  const live = useLivePrayerContext({
    preferences: state.preferences,
    completedJuzCount: state.progress.completedJuz?.length ?? 0,
    tickMs: 1000,
  });

  const progress = useSanctuaryProgress(state, todaySalah, live.now);

  const activeBanners = useMemo(() => {
    const candidates = [remoteConfig.announcementBanner, remoteConfig.seasonalBanner];
    return candidates.filter(
      (b): b is NonNullable<typeof b> =>
        Boolean(b && b.active && !dismissedBannerIds.includes(b.id)),
    );
  }, [remoteConfig.announcementBanner, remoteConfig.seasonalBanner, dismissedBannerIds]);

  const minuteBucket = Math.floor(live.now.getTime() / 60_000);

  const prayerSummary = useMemo(
    () =>
      buildCurrentNextPrayerSummary(
        live.prayerData,
        live.dailySchedule,
        state.preferences.asrMadhab,
        live.now.getTime(),
      ),
    [live.prayerData, live.dailySchedule, state.preferences.asrMadhab, live.now],
  );

  const { morningAdhkarDone, eveningAdhkarDone } = useMemo(() => {
    const completed = new Set(todayDhikr.completedAdhkarIds);
    return {
      morningAdhkarDone: DAILY_ADHKAR.some((item) => item.period === 'morning' && completed.has(item.id)),
      eveningAdhkarDone: DAILY_ADHKAR.some((item) => item.period === 'evening' && completed.has(item.id)),
    };
  }, [todayDhikr.completedAdhkarIds]);

  const personalProfile = useMemo(
    () => sanitizePersonalProfile(state.preferences.personalProfile),
    [state.preferences.personalProfile],
  );

  const companionStream = useMemo(
    () =>
      buildCompanionStream({
        prayerData: live.prayerData,
        dailySchedule: live.dailySchedule,
        hijriToday: live.hijriToday,
        asrMadhab: state.preferences.asrMadhab,
        isFriday: live.isFriday,
        isRamadan: Boolean(live.ramadanInfo?.isRamadan),
        dislikedWindow: live.dislikedWindow,
        todaySalah,
        completedAdhkarCount: todayDhikr.completedAdhkarIds.length,
        morningAdhkarDone,
        eveningAdhkarDone,
        dueHifzCount: progress.dueHifzCount,
        dailyGoalPercent: progress.dailyGoal.percent,
        hasRestDayToday: progress.hasRestDayToday,
        qadaCounts: state.progress.qadaCounts,
        nowMs: minuteBucket * 60_000,
        timeZone: live.prayerData.timeZone,
        wakeTime: personalProfile.wakeTime,
        sleepTime: personalProfile.sleepTime,
      }),
    [
      live.prayerData,
      live.dailySchedule,
      live.hijriToday,
      state.preferences.asrMadhab,
      live.isFriday,
      live.ramadanInfo?.isRamadan,
      live.dislikedWindow,
      todaySalah,
      todayDhikr.completedAdhkarIds.length,
      morningAdhkarDone,
      eveningAdhkarDone,
      progress.dueHifzCount,
      progress.dailyGoal.percent,
      progress.hasRestDayToday,
      state.progress.qadaCounts,
      minuteBucket,
      personalProfile.wakeTime,
      personalProfile.sleepTime,
    ],
  );

  const daySeed = useMemo(() => {
    const [year, month, day] = live.dayKey.split('-').map(Number);
    const today = new Date(year, (month || 1) - 1, day || 1);
    const start = new Date(today.getFullYear(), 0, 0);
    return Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  }, [live.dayKey]);

  const dailyVerse = DAILY_VERSES[daySeed % DAILY_VERSES.length];
  const dailyHadith = DAILY_HADITHS[daySeed % DAILY_HADITHS.length];
  const dailyName = ASMA_UL_HUSNA[daySeed % ASMA_UL_HUSNA.length];
  const dailyLesson = DAILY_LEARNING_LESSONS[daySeed % DAILY_LEARNING_LESSONS.length];

  const heroMood = useMemo(
    () => getHeroAtmosphere(live.prayerData.currentPrayerLabel),
    [live.prayerData.currentPrayerLabel],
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

  const showWelcomeSetupCard =
    personalProfile.setupCompletedAt === 0 && personalProfile.welcomeDismissedAt === 0;

  const showGuestSyncPrompt = !user && !guestNudgeDismissed && guestSavedParts.length > 0;

  const openWorshipDhikrMode = (mode: 'tasbeeh' | 'adhkar' | 'names') => {
    setPendingWorshipTarget({ tab: 'dhikr', dhikrMode: mode });
    setActiveTab('worship');
  };

  const handleNavigateAction = (action: CompanionRouteAction) => {
    switch (action.kind) {
      case 'surah':
        openSurahAtAyah(action.surahNumber, action.ayahNumber);
        break;
      case 'hifz':
        setActiveTab('hifz');
        break;
      case 'hadith':
        setActiveTab('hadith');
        break;
      case 'scholar':
        setActiveTab('scholar');
        break;
      case 'learn':
        onOpenLearnSection(action.section);
        break;
      case 'hub':
        openHubSection(action.section);
        break;
      case 'worship':
        setPendingWorshipTarget({
          tab: action.tab,
          prayerMode: action.prayerMode,
          dhikrMode: action.dhikrMode,
          fastingZakatMode: action.fastingZakatMode,
        });
        setActiveTab('worship');
        break;
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* BAND 1 — DYNAMIC SANCTUARY COMPANION HERO */}
      <HomeHeroSection
        periodName={heroMood.periodName}
        veilGradient={heroMood.veilGradient}
        accentTint={heroMood.accentTint}
        hijriFormatted={live.hijriToday.formatted}
        specialEvent={live.hijriToday.specialEvents[0]}
        locationName={state.preferences.location.name}
        timeZoneLabel={live.prayerData.timeZoneLabel}
        greetingName={personalProfile.preferredName}
        displayName={user?.displayName}
        nextPrayerLabel={live.prayerData.nextPrayer.label}
        nextPrayerTime={live.prayerData.nextPrayer.formattedTime}
        nextPrayerCountdown={live.prayerData.nextPrayer.countdownText}
        lastSurahName={progress.lastSurahName}
        lastSurahNumber={state.progress.lastSurahNumber}
        lastAyahNumber={state.progress.lastAyahNumber}
        qiblaDegrees={live.prayerData.qiblaDegrees}
        onContinueReading={() =>
          openSurahAtAyah(state.progress.lastSurahNumber, state.progress.lastAyahNumber)
        }
        onOpenCompass={() => onOpenWorshipSection('qibla')}
      />

      {/* BAND 2 — CONDITIONAL ACTIVE NOTICES (Hidden cleanly when nothing requires attention) */}
      {(activeBanners.length > 0 ||
        showWelcomeSetupCard ||
        live.ramadanInfo ||
        showGuestSyncPrompt) && (
        <div className="space-y-2.5">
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
                <h2 className="mt-0.5 text-sm font-semibold text-ink">{banner.title}</h2>
                <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">{banner.body}</p>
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

          {showWelcomeSetupCard && (
            <SurfaceCard
              as="aside"
              tone="subtle"
              padding="sm"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">Make Nimat yours</p>
                <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">
                  Set your greeting name, wake–sleep rhythm, city, Fiqh school, and reading goals
                  once inside Account &amp; Settings.
                </p>
              </div>
              <div className="flex items-center flex-wrap gap-2 shrink-0">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveTab('settings')}
                >
                  <span>Personalize Profile</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    updatePreferences({
                      personalProfile: {
                        ...personalProfile,
                        welcomeDismissedAt: Date.now(),
                        updatedAt: Date.now(),
                      },
                    })
                  }
                >
                  Later
                </Button>
              </div>
            </SurfaceCard>
          )}

          {live.ramadanInfo && (
            <SurfaceCard
              as="aside"
              tone="subtle"
              padding="sm"
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-semibold text-accent">
                  Ramadan Day {live.ramadanInfo.ramadanDay}
                  {live.ramadanInfo.isOddNight ? ' · Odd Night' : ''}
                </span>
                <span className="text-ink-muted tabular-nums">
                  {live.ramadanInfo.nextMilestoneLabel} in{' '}
                  {live.ramadanInfo.minutesRemaining >= 60
                    ? `${Math.floor(live.ramadanInfo.minutesRemaining / 60)}h ${live.ramadanInfo.minutesRemaining % 60}m`
                    : `${live.ramadanInfo.minutesRemaining}m`}
                </span>
                <span className="text-ink-muted">· {live.ramadanInfo.khatamStatusLabel}</span>
              </div>
            </SurfaceCard>
          )}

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
        </div>
      )}

      {/* BAND 3 — CURRENT & NEXT PRAYER + PERSONALIZED SCROLLABLE COMPANION STREAM */}
      <HomePersonalCompanion
        summary={prayerSummary}
        stream={companionStream}
        dislikedActive={live.dislikedWindow.active}
        dislikedTitle={live.dislikedWindow.title}
        dislikedGuidance={live.dislikedWindow.guidance}
        locationLabel={`${state.preferences.location.name}, ${state.preferences.location.country}`}
        timeZoneLabel={live.prayerData.timeZoneLabel}
        masjidQuietActive={live.masjidQuietEval.quietActive}
        masjidQuietReason={live.masjidQuietEval.reason}
        masjidQuietName={live.masjidQuietEval.matchedName ?? undefined}
        manualQuietRemainingMin={live.manualQuietRemainingMin}
        progress={progress}
        dailyName={dailyName}
        dailyLesson={dailyLesson}
        masteredNamesCount={state.progress.masteredNameIds.length}
        onNavigateAction={handleNavigateAction}
        onOpenNames={() => openWorshipDhikrMode('names')}
        onOpenLessons={() => onOpenLearnSection('lessons')}
        onOpenZakat={() => onOpenWorshipSection('zakat')}
        onOpenGuides={() => onOpenLearnSection('guides')}
        onOpenScholar={() => setActiveTab('scholar')}
        onOpenCalendar={() => onOpenWorshipSection('calendar')}
        onOpenRemindersSettings={() => openHubSection('reminders')}
        onOpenPrayerAndQibla={() => onOpenWorshipSection('prayer')}
      />

      {/* BAND 4 — FULL-WIDTH 4-COLUMN PROGRESS CARD STRIP */}
      <HomeProgressStrip
        progress={progress}
        dailyGoalUnit={state.preferences.dailyGoalUnit}
        dailyGoalTarget={state.preferences.dailyGoalTarget}
        currentStreak={state.progress.currentStreak}
        totalHasanatEstimate={state.progress.totalHasanatEstimate ?? 0}
        bookmarksCount={state.bookmarks.length}
        hifzCardsCount={state.hifzCards.length}
        todayTasbeehCount={todayDhikr.totalCount}
        completedAdhkarCount={todayDhikr.completedAdhkarIds.length}
        onUpdateGoal={(unit, target) =>
          updatePreferences({ dailyGoalUnit: unit, dailyGoalTarget: target })
        }
        onUseGraceDay={useGraceDayForToday}
        onContinueReading={() =>
          openSurahAtAyah(state.progress.lastSurahNumber, state.progress.lastAyahNumber)
        }
        onOpenKhatam={() => openHubSection('goals')}
        onOpenHifz={() => setActiveTab('hifz')}
        onOpenTasbeeh={() => openWorshipDhikrMode('tasbeeh')}
      />

      {/* BAND 5 — EDITORIAL DAILY SCRIPTURE REFLECTION */}
      <HomeDailyReflectionSection
        dailyVerse={dailyVerse}
        dailyHadith={dailyHadith}
        onOpenSurahAtAyah={openSurahAtAyah}
        onAskScholarWithContext={askScholarWithContext}
        onOpenShareCard={openShareCard}
        onBrowseHadith={() => setActiveTab('hadith')}
        onAddToHifz={addToHifz}
      />
    </div>
  );
};
