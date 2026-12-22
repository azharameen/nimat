import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Reorder, useDragControls } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookmarkSimple,
  BookOpen,
  Brain,
  CaretRight,
  ChartBar,
  Compass,
  DeviceMobile,
  DotsSixVertical,
  FolderPlus,
  FolderSimple,
  GraduationCap,
  Lightbulb,
  LinkSimple,
  Microphone,
  NotePencil,
  PencilSimple,
  Sparkle,
  SpeakerHigh,
  Trash,
} from '@phosphor-icons/react';
import { useApp } from '../context/AppContext';
import { computeIbadahInsights } from '../services/ibadahInsights';
import {
  disableNotificationsAndPush,
  enableNotificationsAndPush,
  getPushSupportState,
} from '../services/messagingService';
import {
  computeDailyGoalProgress,
  DAILY_GOAL_UNIT_OPTIONS,
  getDailyGoalPresets,
  getDefaultDailyGoalTarget,
} from '../services/readingHelpers';
import type { BookmarkFolder, PushRegistrationState } from '../types/app';
import {
  consumePendingHubTab,
  type HubSubTab,
} from '../utils/navigationRoutes';
import { ReminderCategoriesCard } from './worship/ReminderCategoriesCard';
import { LinkedDevicesPanel } from './platforms/LinkedDevicesPanel';
import { PlatformsDownloadSheet } from './platforms/PlatformsDownloadSheet';
import {
  Button,
  IconButton,
  Input,
  ListContainer,
  ListItem,
  PageHeader,
  ProgressTrack,
  ScrollArea,
  SegmentedTabs,
  SettingToggleRow,
  SurfaceCard,
  Switch,
  Tooltip,
} from './ui';

const SortableBookmarkFolderItem: React.FC<{
  folder: BookmarkFolder;
  count: number;
  active: boolean;
  onSelect: () => void;
}> = ({ folder, count, active, onSelect }) => {
  const dragControls = useDragControls();

  return (
    <Reorder.Item
      value={folder}
      dragListener={false}
      dragControls={dragControls}
      as="div"
      className={`min-h-[44px] rounded-[var(--ds-radius-control)] border flex items-center justify-between gap-2 transition-colors ${
        active
          ? 'bg-accent/10 border-accent/40 text-accent'
          : 'bg-canvas border-hairline text-ink'
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-left flex items-center gap-2 text-xs font-medium"
      >
        <FolderSimple className="w-4 h-4 shrink-0" weight={active ? 'fill' : 'regular'} />
        <span className="truncate">{folder.name}</span>
        <span className="text-[11px] opacity-75 tabular-nums shrink-0">({count})</span>
      </button>
      <Tooltip content="Drag to reorder folder" side="left">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            dragControls.start(e);
          }}
          aria-label={`Drag to reorder folder ${folder.name}`}
          className="shrink-0 w-11 min-h-[44px] flex items-center justify-center text-ink-muted hover:text-ink touch-none select-none cursor-grab active:cursor-grabbing border-l border-hairline"
        >
          <DotsSixVertical className="w-4 h-4" weight="bold" />
        </button>
      </Tooltip>
    </Reorder.Item>
  );
};

export interface HubViewProps {
  initialSection?: HubSubTab;
  resetSignal?: number;
}

type LocalHubView = 'overview' | 'saved' | 'goals' | 'stats' | 'reminders' | 'devices';

function toLocalHubView(tab: HubSubTab): LocalHubView {
  if (
    tab === 'saved' ||
    tab === 'goals' ||
    tab === 'stats' ||
    tab === 'reminders' ||
    tab === 'devices'
  ) {
    return tab;
  }
  return 'overview';
}

export const HubView: React.FC<HubViewProps> = ({
  initialSection = 'overview',
  resetSignal = 0,
}) => {
  const {
    state,
    user,
    updatePreferences,
    toggleJuzComplete,
    openSurahAtAyah,
    openHadithBook,
    toggleBookmark,
    createBookmarkFolder,
    renameBookmarkFolder,
    deleteBookmarkFolder,
    assignBookmarkToFolder,
    reorderBookmarkFolders,
    removeReflectionNote,
    setActiveTab,
    openWorshipSection,
    openLearnSection,
    showToast,
    cloudPagination,
    loadingMoreBookmarks,
    loadingMoreNotes,
    loadingDhikr30,
    loadMoreBookmarks,
    loadMoreNotes,
    ensureDhikr30DayWindow,
  } = useApp();

  const [section, setSection] = useState<LocalHubView>(() => {
    const pending = consumePendingHubTab();
    return toLocalHubView(pending ?? initialSection);
  });
  const [insightsWindow, setInsightsWindow] = useState<7 | 30>(7);
  const [activeFolderId, setActiveFolderId] = useState<string>('all');
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [reorderingFolders, setReorderingFolders] = useState(false);

  const [pushState, setPushState] = useState<PushRegistrationState | null>(null);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [showPlatformsSheet, setShowPlatformsSheet] = useState(false);

  const didMountSectionRef = useRef(false);

  useEffect(() => {
    const pending = consumePendingHubTab();
    setSection(toLocalHubView(pending ?? initialSection));
  }, [initialSection, resetSignal]);

  useEffect(() => {
    if (!didMountSectionRef.current) {
      didMountSectionRef.current = true;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [section]);

  useEffect(() => {
    if (section === 'stats' && insightsWindow === 30) {
      void ensureDhikr30DayWindow();
    }
  }, [section, insightsWindow, ensureDhikr30DayWindow]);

  useEffect(() => {
    if (section !== 'reminders') return;
    let active = true;
    void getPushSupportState().then((res) => {
      if (active) setPushState(res);
    });
    return () => {
      active = false;
    };
  }, [section]);

  const completedJuzCount = state.progress.completedJuz.length;
  const khatamPercent = Math.round((completedJuzCount / 30) * 100);
  const remainingJuz = Math.max(0, 30 - completedJuzCount);
  const pagesPerDay =
    remainingJuz === 0
      ? 0
      : Math.max(1, Math.ceil((remainingJuz * 20) / Math.max(1, state.preferences.khatamTargetDays)));

  const dailyGoal = useMemo(
    () => computeDailyGoalProgress(state.preferences, state.progress),
    [state.preferences, state.progress],
  );

  const folders = state.preferences.bookmarkFolders ?? [];
  const activeFolder = folders.find((f) => f.id === activeFolderId) ?? null;

  const visibleBookmarks = useMemo(() => {
    if (activeFolderId === 'all' || !activeFolder) return state.bookmarks;
    const set = new Set(activeFolder.bookmarkIds);
    return state.bookmarks.filter((b) => set.has(b.id));
  }, [activeFolder, activeFolderId, state.bookmarks]);

  const getBookmarkFolderId = (bookmarkId: string): string => {
    const found = folders.find((f) => f.bookmarkIds.includes(bookmarkId));
    return found ? found.id : '';
  };

  const ibadahInsights = useMemo(
    () => computeIbadahInsights(state, insightsWindow),
    [state, insightsWindow],
  );

  const mistakeCount = state.progress.recitationMistakeLog?.length ?? 0;
  const dueHifzCount = useMemo(() => {
    const now = Date.now();
    return state.hifzCards.filter((c) => c.nextReviewAt <= now).length;
  }, [state.hifzCards]);
  const savedTotalCount = state.bookmarks.length + state.notes.length;

  const libraryTabs = useMemo(
    () =>
      [
        {
          id: 'saved',
          label: 'Saved',
          count: savedTotalCount,
        },
        { id: 'goals', label: 'Goals' },
        { id: 'stats', label: 'Stats' },
      ] as const,
    [savedTotalCount],
  );

  const alertSummaryText = state.preferences.notificationsEnabled
    ? `Active · ${state.preferences.prayerReminderMinutes === 0 ? 'At prayer time' : `${state.preferences.prayerReminderMinutes}m early`}`
    : 'Paused';

  const isLibraryView = section === 'saved' || section === 'goals' || section === 'stats';

  const headerMeta =
    section === 'overview'
      ? { kicker: 'Study · Practice · Library · Alerts', title: 'Hub' }
      : section === 'reminders'
        ? { kicker: 'Hub · Alerts', title: 'Reminders & Alerts' }
        : { kicker: 'Hub · Library', title: 'Library & Progress' };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker={headerMeta.kicker}
        title={headerMeta.title}
        actions={
          section === 'overview' ? undefined : (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setSection('overview')}
                className="min-h-[40px] px-3 rounded-[var(--ds-radius-control)] border border-hairline bg-surface text-xs font-medium text-ink-muted hover:text-ink hover:border-hairline-strong inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors active:scale-[0.98]"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>Hub</span>
              </button>
              {isLibraryView && (
                <SegmentedTabs
                  ariaLabel="Library sections"
                  options={libraryTabs}
                  value={section}
                  onChange={(val) => setSection(val as LocalHubView)}
                />
              )}
            </div>
          )
        }
      />

      {/* OVERVIEW GRID: 4-GROUP HUB LAUNCHPAD */}
      {section === 'overview' && (
        <div className="space-y-4 sm:space-y-5">
          {/* Calm single-row live summary strip (unboxed metadata, tabular-nums) */}
          <SurfaceCard padding="md">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              <button
                type="button"
                onClick={() => setActiveTab('hifz')}
                className="text-left min-w-0 hover:opacity-85 transition-opacity"
              >
                <p className="text-xs text-ink-muted">Hifz Due</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-accent">
                  {dueHifzCount}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                  {state.hifzCards.length} total · Q + H
                </p>
              </button>
              <button
                type="button"
                onClick={() => setSection('stats')}
                className="text-left min-w-0 hover:opacity-85 transition-opacity"
              >
                <p className="text-xs text-ink-muted">Reading Streak</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">
                  {state.progress.currentStreak}d
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                  {dailyGoal.current}/{dailyGoal.target} {dailyGoal.unit} today
                </p>
              </button>
              <button
                type="button"
                onClick={() => setSection('goals')}
                className="text-left min-w-0 hover:opacity-85 transition-opacity"
              >
                <p className="text-xs text-ink-muted">Khatam Progress</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">
                  {khatamPercent}%
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                  {completedJuzCount}/30 Juz complete
                </p>
              </button>
              <button
                type="button"
                onClick={() => setSection('reminders')}
                className="text-left min-w-0 hover:opacity-85 transition-opacity"
              >
                <p className="text-xs text-ink-muted">Alerts</p>
                <p className="mt-1 font-display text-2xl font-semibold text-ink">
                  {state.preferences.notificationsEnabled ? 'Active' : 'Paused'}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                  {alertSummaryText}
                </p>
              </button>
            </div>
          </SurfaceCard>

          {/* 2x2 Grouped Workspace Grid: Study, Practice, Library, Alerts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {/* Group 1: Study */}
            <SurfaceCard padding="md" className="flex flex-col min-w-0">
              <div className="pb-3 border-b border-hairline">
                <h2 className="type-heading font-semibold text-ink">Study</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Fiqh guides, daily lessons, topics, and source-cited Q&amp;A.
                </p>
              </div>
              <div className="divide-y divide-hairline mt-1 flex-1">
                {[
                  {
                    title: 'Practice & Fiqh Guides',
                    meta: '9 guides · Hanafi & Majority',
                    icon: BookOpen,
                    onClick: () => openLearnSection('guides'),
                  },
                  {
                    title: 'Daily Lessons',
                    meta: '6 lessons · Tajweed, Roots & Seerah',
                    icon: GraduationCap,
                    onClick: () => openLearnSection('lessons'),
                  },
                  {
                    title: 'Life Topics',
                    meta: '8 topics · Quran, Hadith & Names',
                    icon: Lightbulb,
                    onClick: () => openLearnSection('topics'),
                  },
                  {
                    title: 'AI Scholar',
                    meta: 'Streaming cited Islamic Q&A',
                    icon: Sparkle,
                    onClick: () => setActiveTab('scholar'),
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={item.onClick}
                      className="w-full min-h-[54px] py-2.5 flex items-center justify-between gap-3 text-left hover:text-accent transition-colors group"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="w-[18px] h-[18px] text-accent shrink-0" weight="duotone" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-ink group-hover:text-accent truncate">
                            {item.title}
                          </span>
                          <span className="block text-[11px] text-ink-muted truncate tabular-nums">
                            {item.meta}
                          </span>
                        </span>
                      </span>
                      <CaretRight className="w-4 h-4 text-ink-muted shrink-0 group-hover:text-accent" />
                    </button>
                  );
                })}
              </div>
            </SurfaceCard>

            {/* Group 2: Practice */}
            <SurfaceCard padding="md" className="flex flex-col min-w-0">
              <div className="pb-3 border-b border-hairline">
                <h2 className="type-heading font-semibold text-ink">Practice</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Memorize both Quran and Hadith and sharpen recitation.
                </p>
              </div>
              <div className="divide-y divide-hairline mt-1 flex-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('hifz')}
                  className="w-full min-h-[60px] py-3 flex items-center justify-between gap-3 text-left group"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Brain className="w-[18px] h-[18px] text-accent shrink-0" weight="duotone" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink group-hover:text-accent truncate">
                        Hifz Studio
                      </span>
                      <span className="block text-[11px] text-ink-muted truncate tabular-nums">
                        {dueHifzCount} due · {state.hifzCards.length} Quran &amp; Hadith cards
                      </span>
                    </span>
                  </span>
                  <CaretRight className="w-4 h-4 text-ink-muted shrink-0 group-hover:text-accent" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('recitation')}
                  className="w-full min-h-[60px] py-3 flex items-center justify-between gap-3 text-left group"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Microphone className="w-[18px] h-[18px] text-accent shrink-0" weight="duotone" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink group-hover:text-accent truncate">
                        AI Recitation Tutor
                      </span>
                      <span className="block text-[11px] text-ink-muted truncate tabular-nums">
                        {mistakeCount > 0
                          ? `Tajweed & Makharij · ${mistakeCount} notes logged`
                          : 'Tajweed, Makharij & voice feedback'}
                      </span>
                    </span>
                  </span>
                  <CaretRight className="w-4 h-4 text-ink-muted shrink-0 group-hover:text-accent" />
                </button>
                <button
                  type="button"
                  onClick={() => setSection('devices')}
                  className="w-full min-h-[54px] py-2.5 border-t border-hairline flex items-center justify-between gap-3 text-left group"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <LinkSimple className="w-[18px] h-[18px] text-accent shrink-0" weight="duotone" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink group-hover:text-accent truncate">
                        Linked Devices &amp; Sync
                      </span>
                      <span className="block text-[11px] text-ink-muted truncate">
                        Primary hubs, Watch bridges &amp; TV Masjid pairing
                      </span>
                    </span>
                  </span>
                  <CaretRight className="w-4 h-4 text-ink-muted shrink-0 group-hover:text-accent" />
                </button>
              </div>
            </SurfaceCard>

            {/* Group 3: Library */}
            <SurfaceCard padding="md" className="flex flex-col min-w-0">
              <div className="pb-3 border-b border-hairline">
                <h2 className="type-heading font-semibold text-ink">Library</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Personal bookmarks, folders, notes, goals, and insights.
                </p>
              </div>
              <div className="divide-y divide-hairline mt-1 flex-1">
                {[
                  {
                    title: 'Saved',
                    meta: `${state.bookmarks.length} bookmarks · ${state.notes.length} notes · ${folders.length} folders`,
                    icon: BookmarkSimple,
                    target: 'saved' as const,
                  },
                  {
                    title: 'Goals',
                    meta: `${khatamPercent}% Khatam · ${dailyGoal.current}/${dailyGoal.target} ${dailyGoal.unit}`,
                    icon: Compass,
                    target: 'goals' as const,
                  },
                  {
                    title: 'Stats',
                    meta: `7d / 30d insights · ${ibadahInsights.salahCompletionPercent}% Salah`,
                    icon: ChartBar,
                    target: 'stats' as const,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => setSection(item.target)}
                      className="w-full min-h-[54px] py-2.5 flex items-center justify-between gap-3 text-left group"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="w-[18px] h-[18px] text-gold shrink-0" weight="duotone" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-ink group-hover:text-accent truncate">
                            {item.title}
                          </span>
                          <span className="block text-[11px] text-ink-muted truncate tabular-nums">
                            {item.meta}
                          </span>
                        </span>
                      </span>
                      <CaretRight className="w-4 h-4 text-ink-muted shrink-0 group-hover:text-accent" />
                    </button>
                  );
                })}
              </div>
            </SurfaceCard>

            {/* Group 4: Alerts */}
            <SurfaceCard padding="md" className="flex flex-col justify-between min-w-0">
              <div>
                <div className="pb-3 border-b border-hairline">
                  <h2 className="type-heading font-semibold text-ink">Alerts</h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Single control center for every prayer, study, and calendar alert.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection('reminders')}
                  className="w-full min-h-[60px] py-3 mt-1 flex items-center justify-between gap-3 text-left group"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Bell className="w-[18px] h-[18px] text-accent shrink-0" weight="duotone" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink group-hover:text-accent truncate">
                        Reminders &amp; Alerts
                      </span>
                      <span className="block text-[11px] text-ink-muted truncate tabular-nums">
                        {alertSummaryText} · Prayer, Hifz, Fasting &amp; Events
                      </span>
                    </span>
                  </span>
                  <CaretRight className="w-4 h-4 text-ink-muted shrink-0 group-hover:text-accent" />
                </button>
                <button
                  type="button"
                  onClick={() => setSection('devices')}
                  className="w-full min-h-[54px] py-2.5 border-t border-hairline flex items-center justify-between gap-3 text-left group"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <LinkSimple className="w-[18px] h-[18px] text-accent shrink-0" weight="duotone" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink group-hover:text-accent truncate">
                        Linked Devices &amp; Sync
                      </span>
                      <span className="block text-[11px] text-ink-muted truncate">
                        Primary hubs, Watch bridges &amp; TV Masjid pairing
                      </span>
                    </span>
                  </span>
                  <CaretRight className="w-4 h-4 text-ink-muted shrink-0 group-hover:text-accent" />
                </button>
              </div>
              <p className="pt-3 mt-3 border-t border-hairline text-[11px] text-ink-muted leading-relaxed">
                Optional categories include White Days (13–15), Friday Surah Al-Kahf, Daily Adhkar, and historical milestones.
              </p>
            </SurfaceCard>
          </div>

          <SurfaceCard padding="sm" className="min-w-0">
            <button
              type="button"
              onClick={() => setShowPlatformsSheet(true)}
              className="w-full min-h-[48px] flex items-center justify-between gap-3 text-left group cursor-pointer"
            >
              <span className="flex items-center gap-3 min-w-0">
                <DeviceMobile className="w-[18px] h-[18px] text-accent shrink-0" weight="duotone" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-ink group-hover:text-accent truncate">
                    Get Nimat on All Devices
                  </span>
                  <span className="block text-[11px] text-ink-muted truncate">
                    Web PWA · Android, iOS, Desktop, Watch &amp; TV
                  </span>
                </span>
              </span>
              <CaretRight className="w-4 h-4 text-ink-muted shrink-0 group-hover:text-accent" />
            </button>
          </SurfaceCard>
        </div>
      )}

      {/* SECTION 1: SAVED BOOKMARKS, FOLDERS & REFLECTION NOTES */}
      {section === 'saved' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <SurfaceCard padding="md" className="space-y-3.5 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <BookmarkSimple className="w-[18px] h-[18px] text-gold" weight="duotone" />
                <h2 className="type-heading font-semibold text-ink tabular-nums">
                  Bookmarks ({visibleBookmarks.length})
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {folders.length > 1 && (
                  <Button
                    variant={reorderingFolders ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setReorderingFolders((v) => !v)}
                  >
                    <DotsSixVertical className="w-4 h-4" weight="bold" />
                    <span>{reorderingFolders ? 'Done' : 'Reorder'}</span>
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setCreatingFolder((v) => !v)}
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>New Folder</span>
                </Button>
              </div>
            </div>

            {creatingFolder && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const created = createBookmarkFolder(newFolderName);
                  if (created) {
                    setActiveFolderId(created.id);
                    setNewFolderName('');
                    setCreatingFolder(false);
                  }
                }}
                className="flex items-center gap-2"
              >
                <Input
                  surface="canvas"
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Folder name (e.g. Duas, Patience, Friday)…"
                  maxLength={48}
                  className="flex-1"
                />
                <Button type="submit" variant="primary" size="sm" disabled={!newFolderName.trim()}>
                  Add
                </Button>
              </form>
            )}

            {reorderingFolders && folders.length > 1 ? (
              <div className="space-y-2 rounded-[var(--ds-radius-control)] bg-subtle/40 p-2.5 border border-hairline">
                <p className="text-[11px] text-ink-muted px-1">
                  Drag the grip handle on the right to reorder your folders:
                </p>
                <Reorder.Group
                  axis="y"
                  values={folders}
                  onReorder={(next) => reorderBookmarkFolders(next.map((f) => f.id))}
                  as="div"
                  className="space-y-1.5"
                >
                  {folders.map((folder) => {
                    const count = state.bookmarks.filter((b) =>
                      folder.bookmarkIds.includes(b.id),
                    ).length;
                    return (
                      <SortableBookmarkFolderItem
                        key={folder.id}
                        folder={folder}
                        count={count}
                        active={activeFolderId === folder.id}
                        onSelect={() => setActiveFolderId(folder.id)}
                      />
                    );
                  })}
                </Reorder.Group>
              </div>
            ) : (
              <ScrollArea orientation="horizontal" hideScrollbar fadeSize={14}>
                <div className="flex items-center gap-1.5 pb-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveFolderId('all')}
                    className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-[var(--ds-radius-control)] text-xs font-medium border whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                      activeFolderId === 'all'
                        ? 'bg-accent text-accent-ink border-transparent'
                        : 'bg-canvas border-hairline text-ink-muted hover:text-ink'
                    }`}
                  >
                    All ({state.bookmarks.length})
                  </button>
                  {folders.map((folder) => {
                    const count = state.bookmarks.filter((b) =>
                      folder.bookmarkIds.includes(b.id),
                    ).length;
                    const active = activeFolderId === folder.id;
                    return (
                      <button
                        key={folder.id}
                        type="button"
                        onClick={() => setActiveFolderId(folder.id)}
                        className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-[var(--ds-radius-control)] text-xs font-medium border whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors tabular-nums ${
                          active
                            ? 'bg-accent text-accent-ink border-transparent'
                            : 'bg-canvas border-hairline text-ink-muted hover:text-ink'
                        }`}
                      >
                        <FolderSimple className="w-3.5 h-3.5" weight={active ? 'fill' : 'regular'} />
                        <span>
                          {folder.name} ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            )}

            {activeFolder && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--ds-radius-control)] bg-subtle/45 text-xs">
                {renamingFolderId === activeFolder.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      renameBookmarkFolder(activeFolder.id, renameDraft);
                      setRenamingFolderId(null);
                    }}
                    className="flex-1 flex items-center gap-2"
                  >
                    <Input
                      type="text"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      maxLength={48}
                      className="flex-1 sm:min-h-[34px] rounded-[var(--ds-radius-inset)]"
                    />
                    <Button type="submit" variant="primary" size="sm">
                      Save
                    </Button>
                  </form>
                ) : (
                  <>
                    <span className="font-medium text-ink truncate">
                      Folder: {activeFolder.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingFolderId(activeFolder.id);
                          setRenameDraft(activeFolder.name);
                        }}
                        className="min-h-[44px] sm:min-h-[34px] px-2.5 sm:px-2 rounded-[var(--ds-radius-inset)] text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center gap-1"
                      >
                        <PencilSimple className="w-3.5 h-3.5" />
                        <span>Rename</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteBookmarkFolder(activeFolder.id);
                          setActiveFolderId('all');
                        }}
                        className="min-h-[44px] sm:min-h-[34px] px-2.5 sm:px-2 rounded-[var(--ds-radius-inset)] text-danger hover:bg-danger/10 inline-flex items-center gap-1"
                      >
                        <Trash className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {visibleBookmarks.length === 0 ? (
              <p className="text-sm text-ink-muted py-5">
                {state.bookmarks.length === 0
                  ? 'No bookmarks yet. Tap the bookmark icon on any Quran verse or Hadith to save it here.'
                  : 'No bookmarks in this folder yet. Use the folder menu on any bookmark to organize it here.'}
              </p>
            ) : (
              <ListContainer variant="divided">
                {visibleBookmarks.map((b) => (
                  <ListItem
                    key={b.id}
                    variant="flat"
                    className="items-start"
                    title={<span className="text-accent">{b.title}</span>}
                    subtitle={
                      <div className="space-y-1.5 mt-1 whitespace-normal">
                        {b.arabicSnippet && (
                          <p
                            dir="rtl"
                            className="font-uthmani text-base text-right text-ink line-clamp-2"
                          >
                            {b.arabicSnippet}
                          </p>
                        )}
                        <p className="text-xs text-ink-muted line-clamp-2 leading-relaxed">
                          {b.englishSnippet}
                        </p>
                        {folders.length > 0 && (
                          <div
                            className="pt-1 flex items-center gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <FolderSimple className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                            <select
                              aria-label={`Assign folder for ${b.title}`}
                              value={getBookmarkFolderId(b.id)}
                              onChange={(e) =>
                                assignBookmarkToFolder(b.id, e.target.value || null)
                              }
                              className="h-8 rounded-[var(--ds-radius-inset)] border border-hairline bg-surface px-2 text-[11px] text-ink"
                            >
                              <option value="">No folder</option>
                              {folders.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    }
                    onClick={() => {
                      if (b.type === 'quran' && b.surahNumber) {
                        openSurahAtAyah(b.surahNumber, b.ayahNumber ?? 1);
                      } else if (b.type === 'hadith') {
                        if (b.bookId) openHadithBook(b.bookId);
                        else setActiveTab('hadith');
                      }
                    }}
                    secondaryAction={
                      <div className="flex items-center gap-0.5">
                        <IconButton
                          tooltip={
                            b.type === 'quran' ? 'Open in Quran Reader' : 'Open in Hadith Library'
                          }
                          onClick={() => {
                            if (b.type === 'quran' && b.surahNumber) {
                              openSurahAtAyah(b.surahNumber, b.ayahNumber ?? 1);
                            } else if (b.type === 'hadith') {
                              if (b.bookId) openHadithBook(b.bookId);
                              else setActiveTab('hadith');
                            }
                          }}
                          aria-label={`Open ${b.title}`}
                        >
                          <ArrowRight className="w-4 h-4" />
                        </IconButton>
                        <IconButton
                          tone="danger"
                          tooltip="Remove bookmark"
                          onClick={() => toggleBookmark(b)}
                          aria-label={`Delete bookmark ${b.title}`}
                        >
                          <Trash className="w-4 h-4" />
                        </IconButton>
                      </div>
                    }
                  />
                ))}
              </ListContainer>
            )}
            {cloudPagination.bookmarksHasMore && (
              <div className="pt-2 border-t border-hairline flex justify-center">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={loadingMoreBookmarks}
                  onClick={() => void loadMoreBookmarks()}
                >
                  <span>
                    {loadingMoreBookmarks ? 'Loading older bookmarks…' : 'Load more bookmarks'}
                  </span>
                </Button>
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard padding="md" className="space-y-3.5 min-w-0">
            <div className="flex items-center justify-between">
              <h2 className="type-heading font-semibold text-ink">
                Reflection Notes ({state.notes.length})
              </h2>
              <NotePencil className="w-[18px] h-[18px] text-accent" weight="duotone" />
            </div>

            {state.notes.length === 0 ? (
              <p className="text-sm text-ink-muted py-5">
                No reflection notes yet. Tap the note icon on any Quran verse or Hadith to record personal study reflections.
              </p>
            ) : (
              <ListContainer variant="divided">
                {state.notes.map((n) => {
                  const verseMatch = n.referenceKey.match(/^(\d{1,3}):(\d{1,3})$/);
                  const hadithMatch = n.referenceKey.match(/^hadith:([a-z0-9_-]+):/i);
                  const openNoteTarget = verseMatch
                    ? () => openSurahAtAyah(Number(verseMatch[1]), Number(verseMatch[2]))
                    : hadithMatch
                      ? () => openHadithBook(hadithMatch[1])
                      : undefined;
                  return (
                    <ListItem
                      key={n.id}
                      variant="flat"
                      className="items-start"
                      title={<span className="text-accent">{n.title}</span>}
                      subtitle={
                        <p className="mt-1 text-xs sm:text-sm text-ink-body whitespace-pre-wrap leading-relaxed">
                          {n.content}
                        </p>
                      }
                      onClick={openNoteTarget}
                      secondaryAction={
                        <div className="flex items-center gap-0.5">
                          {openNoteTarget && (
                            <IconButton
                              tooltip={verseMatch ? 'Jump to verse' : 'Open Hadith book'}
                              onClick={openNoteTarget}
                              aria-label={`Open ${n.title}`}
                            >
                              <ArrowRight className="w-4 h-4" />
                            </IconButton>
                          )}
                          <IconButton
                            tone="danger"
                            tooltip="Delete reflection note"
                            onClick={() => removeReflectionNote(n.id)}
                            aria-label={`Delete reflection note for ${n.title}`}
                          >
                            <Trash className="w-4 h-4" />
                          </IconButton>
                        </div>
                      }
                    />
                  );
                })}
              </ListContainer>
            )}
            {cloudPagination.notesHasMore && (
              <div className="pt-2 border-t border-hairline flex justify-center">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={loadingMoreNotes}
                  onClick={() => void loadMoreNotes()}
                >
                  <span>{loadingMoreNotes ? 'Loading older notes…' : 'Load more notes'}</span>
                </Button>
              </div>
            )}
          </SurfaceCard>
        </div>
      )}

      {/* SECTION 2: KHATAM 30-JUZ PLANNER & DAILY READING GOAL */}
      {section === 'goals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <SurfaceCard padding="md" className="lg:col-span-5 space-y-3.5 min-w-0">
            <div className="space-y-2.5">
              <div>
                <p className="text-[11px] text-ink-muted">Daily Reading Goal</p>
                <h2 className="mt-0.5 type-heading font-semibold text-ink tabular-nums">
                  {dailyGoal.current} / {dailyGoal.target} {dailyGoal.unit} today ({dailyGoal.percent}%)
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Track daily verses read, Madani Mushaf pages, or quiet reading minutes.
                </p>
              </div>
              <SegmentedTabs
                ariaLabel="Daily reading goal unit"
                options={DAILY_GOAL_UNIT_OPTIONS}
                value={dailyGoal.unit}
                onChange={(unit) => {
                  updatePreferences({
                    dailyGoalUnit: unit,
                    dailyGoalTarget: getDefaultDailyGoalTarget(unit),
                  });
                }}
              />
            </div>

            <ProgressTrack value={dailyGoal.percent} className="h-2" />

            <div className="flex items-center flex-wrap gap-1.5">
              <span className="text-xs text-ink-muted mr-1">Daily Target:</span>
              {getDailyGoalPresets(dailyGoal.unit).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => updatePreferences({ dailyGoalTarget: val })}
                  className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-[var(--ds-radius-control)] text-xs font-semibold tabular-nums border transition-colors ${
                    dailyGoal.target === val
                      ? 'bg-accent text-accent-ink border-transparent'
                      : 'border-hairline-strong text-ink-muted hover:text-ink'
                  }`}
                >
                  {val} {dailyGoal.unit}
                </button>
              ))}
            </div>
          </SurfaceCard>

          <SurfaceCard padding="md" className="lg:col-span-7 space-y-3.5 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-ink-muted">
                  Quran Completion Goal (30 Juz · 604 Pages)
                </p>
                <h2 className="mt-0.5 type-heading font-semibold text-ink tabular-nums">
                  {completedJuzCount} of 30 Juz Complete ({khatamPercent}%)
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-ink-muted tabular-nums">
                  {remainingJuz === 0 ? (
                    <strong className="text-accent">
                      Alhamdulillah — All 30 Juz completed! Tap any Juz to start your next Khatam cycle.
                    </strong>
                  ) : (
                    <>
                      Recommended pace:{' '}
                      <strong className="text-accent">
                        {pagesPerDay} {pagesPerDay === 1 ? 'page' : 'pages'}/day
                      </strong>{' '}
                      (≈ {Math.ceil(pagesPerDay / 5)} after each Salah)
                    </>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                <span className="text-xs text-ink-muted mr-0.5">Target:</span>
                {[30, 60, 90, 180].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => updatePreferences({ khatamTargetDays: d })}
                    className={`min-w-[46px] min-h-[44px] sm:min-h-[38px] px-2.5 rounded-[var(--ds-radius-control)] text-xs font-semibold tabular-nums border transition-colors ${
                      state.preferences.khatamTargetDays === d
                        ? 'bg-accent text-accent-ink border-transparent'
                        : 'border-hairline-strong text-ink-muted hover:text-ink'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>

            <ProgressTrack value={khatamPercent} className="h-2" />

            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2 pt-1">
              {Array.from({ length: 30 }, (_, idx) => idx + 1).map((juz) => {
                const done = state.progress.completedJuz.includes(juz);
                return (
                  <button
                    key={juz}
                    type="button"
                    onClick={() => toggleJuzComplete(juz)}
                    className={`min-h-[54px] p-2.5 rounded-[var(--ds-radius-control)] border text-center transition-all active:scale-[0.97] ${
                      done
                        ? 'bg-accent text-accent-ink border-transparent'
                        : 'bg-canvas border-hairline hover:border-accent/40'
                    }`}
                  >
                    <p className="text-xs font-semibold tabular-nums">Juz {juz}</p>
                    <p
                      className={`mt-0.5 text-[10px] ${
                        done ? 'text-accent-ink/82' : 'text-ink-muted'
                      }`}
                    >
                      {done ? 'Completed' : 'Mark done'}
                    </p>
                  </button>
                );
              })}
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* SECTION 3: UNIFIED 7d/30d IBADAH STATS & RECITATION SUMMARY */}
      {section === 'stats' && (
        <div className="space-y-4">
          <SurfaceCard
            padding="md"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <h2 className="text-sm font-semibold text-ink">Private Worship &amp; Study Insights</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Summarized privately from your Salah logs, fasting ledger, Quran reading, Dhikr, Hifz (Quran &amp; Hadith), and recitation practice.
                {loadingDhikr30 ? ' Syncing 30-day Dhikr history…' : ''}
              </p>
            </div>
            <SegmentedTabs
              ariaLabel="Insights time window"
              options={[
                { id: '7', label: '7 Days' },
                { id: '30', label: '30 Days' },
              ]}
              value={String(insightsWindow)}
              onChange={(val) => setInsightsWindow(val === '30' ? 30 : 7)}
            />
          </SurfaceCard>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <SurfaceCard padding="md">
              <p className="text-xs text-ink-muted">Salah Consistency</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-accent">
                {ibadahInsights.salahCompletionPercent}%
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {ibadahInsights.prayersCompleted}/{ibadahInsights.prayersPossible} Fard ·{' '}
                {ibadahInsights.totalSunnahPrayers} Sunnah
              </p>
            </SurfaceCard>

            <SurfaceCard padding="md">
              <p className="text-xs text-ink-muted">Quran &amp; Streak</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">
                {ibadahInsights.currentStreak}d
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {ibadahInsights.todayVersesRead}v today ·{' '}
                {ibadahInsights.totalHasanatEstimate.toLocaleString()} Hasanat est.
              </p>
            </SurfaceCard>

            <SurfaceCard padding="md">
              <p className="text-xs text-ink-muted">Fasting &amp; Dhikr</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">
                {ibadahInsights.fastingDaysCount}{' '}
                <span className="text-sm font-normal text-ink-muted">fasts</span>
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {ibadahInsights.totalDhikrCount.toLocaleString()} Dhikr in {insightsWindow}d
              </p>
            </SurfaceCard>

            <SurfaceCard padding="md">
              <p className="text-xs text-ink-muted">Hifz Retention</p>
              <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">
                {ibadahInsights.hifzRetentionPercent}%
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                {ibadahInsights.hifzCardCount} cards · {ibadahInsights.hifzDueCount} due now
              </p>
            </SurfaceCard>
          </div>

          <SurfaceCard padding="md" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ChartBar className="w-[18px] h-[18px] text-accent" weight="duotone" />
                <h3 className="text-sm font-semibold text-ink">
                  Daily Salah &amp; Remembrance ({insightsWindow}-Day View)
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-accent" />
                  Prayers (0–5)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-gold" />
                  Fasted
                </span>
              </div>
            </div>

            <div
              className={`grid gap-1.5 items-end pt-2 ${
                insightsWindow === 7 ? 'grid-cols-7' : 'grid-cols-15 sm:grid-cols-30'
              }`}
            >
              {ibadahInsights.dailyPoints.map((pt) => {
                const heightPct = Math.max(8, Math.round((pt.prayersLogged / 5) * 100));
                return (
                  <div
                    key={pt.dateKey}
                    title={`${pt.dateKey}: ${pt.prayersLogged}/5 Salah · ${pt.dhikrCount} Dhikr${
                      pt.fasted ? ' · Fasted' : ''
                    }`}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <div className="w-full h-24 rounded-[var(--ds-radius-inset)] bg-subtle/50 flex items-end overflow-hidden p-0.5">
                      <div
                        className={`w-full rounded-xs transition-all ${
                          pt.prayersLogged === 5
                            ? 'bg-accent'
                            : pt.prayersLogged > 0
                              ? 'bg-accent/65'
                              : 'bg-hairline'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <div className="flex flex-col items-center gap-0.5 min-h-[24px]">
                      {pt.fasted && <span className="w-1.5 h-1.5 rounded-full bg-gold" />}
                      {insightsWindow === 7 && (
                        <span className="text-[10px] font-medium text-ink-muted tabular-nums">
                          {pt.label}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-3 text-xs">
              <button
                type="button"
                onClick={() => openWorshipSection('prayer')}
                className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline min-h-[44px] sm:min-h-[36px]"
              >
                <Compass className="w-3.5 h-3.5" weight="duotone" />
                <span>Log Prayers, Fasting &amp; Duas</span>
              </button>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('recitation')}
                  className="inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-ink min-h-[44px] sm:min-h-[36px]"
                >
                  <Microphone className="w-3.5 h-3.5" weight="duotone" />
                  <span>Recitation log ({mistakeCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('hifz')}
                  className="inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-ink min-h-[44px] sm:min-h-[36px]"
                >
                  <span>Open Hifz (Quran &amp; Hadith)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* SECTION 4: UNIFIED REMINDERS & NOTIFICATIONS CENTER */}
      {section === 'reminders' && (
        <div className="space-y-4">
          <SurfaceCard padding="md" className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-ink">Master Alert Controls</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Single source of truth for Prayer alerts, Hifz review reminders, chimes, and optional Islamic categories.
              </p>
            </div>

            <SettingToggleRow
              leading={<Bell className="w-4 h-4 text-accent" weight="duotone" />}
              label="Prayer & Hifz Notifications"
              description={
                pushState?.permission === 'denied'
                  ? 'Browser notifications are blocked in your device or site settings.'
                  : pushState?.vapidConfigured
                    ? 'Push & local reminders before prayer and daily Hifz review.'
                    : 'Local reminders before prayer and daily Hifz review.'
              }
              checked={state.preferences.notificationsEnabled}
              disabled={reminderBusy || pushState?.supported === false}
              onToggle={async () => {
                setReminderBusy(true);
                try {
                  if (!state.preferences.notificationsEnabled) {
                    const res = await enableNotificationsAndPush(
                      user?.uid ?? null,
                      state.preferences,
                      (title, body) =>
                        showToast({ title, description: body, variant: 'info', durationMs: 6000 }),
                    );
                    if (!res.granted) {
                      updatePreferences({ notificationsEnabled: false });
                      showToast({
                        title: 'Notifications not enabled',
                        description:
                          res.reason ?? 'Allow notifications in your browser site settings.',
                        variant: 'warning',
                      });
                    } else {
                      updatePreferences({ notificationsEnabled: true });
                      showToast({
                        title: res.fcmRegistered
                          ? 'Push & local reminders enabled'
                          : 'Local prayer & Hifz reminders enabled',
                        variant: 'success',
                      });
                    }
                  } else {
                    await disableNotificationsAndPush(user?.uid ?? null);
                    updatePreferences({ notificationsEnabled: false });
                    showToast('Reminders paused');
                  }
                  const refreshed = await getPushSupportState();
                  setPushState(refreshed);
                } finally {
                  setReminderBusy(false);
                }
              }}
            />

            <div className="pt-2 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-ink-muted">Prayer reminder lead time</span>
              <div className="flex items-center gap-1.5">
                {([0, 10, 15] as const).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => updatePreferences({ prayerReminderMinutes: mins })}
                    className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-[var(--ds-radius-inset)] text-xs font-medium border transition-colors whitespace-nowrap ${
                      state.preferences.prayerReminderMinutes === mins
                        ? 'bg-accent text-accent-ink border-transparent'
                        : 'bg-canvas border-hairline-strong text-ink-muted hover:text-ink'
                    }`}
                  >
                    {mins === 0 ? 'At time' : `${mins}m early`}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-hairline flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink">Daily Hifz review reminder</p>
                <p className="text-[11px] text-ink-muted">
                  Gentle nudge after 9:00 AM when Quran or Hadith cards are due.
                </p>
              </div>
              <Switch
                checked={state.preferences.hifzReminderEnabled}
                ariaLabel="Toggle daily Hifz review reminder"
                onChange={() =>
                  updatePreferences({
                    hifzReminderEnabled: !state.preferences.hifzReminderEnabled,
                  })
                }
              />
            </div>

            <div className="pt-2 border-t border-hairline flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <SpeakerHigh className="w-4 h-4 text-accent shrink-0" weight="duotone" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink">Gentle prayer entry chime</p>
                  <p className="text-[11px] text-ink-muted">
                    Plays a soft two-tone chime while the app is open at prayer time.
                  </p>
                </div>
              </div>
              <Switch
                checked={Boolean(state.preferences.prayerChimeEnabled)}
                ariaLabel="Toggle gentle prayer entry chime"
                onChange={() =>
                  updatePreferences({
                    prayerChimeEnabled: !state.preferences.prayerChimeEnabled,
                  })
                }
              />
            </div>
          </SurfaceCard>

          <ReminderCategoriesCard />
        </div>
      )}

      {section === 'devices' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSection('overview')}
              className="min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Hub</span>
            </Button>
          </div>
          <LinkedDevicesPanel />
        </div>
      )}

      <PlatformsDownloadSheet
        open={showPlatformsSheet}
        onClose={() => setShowPlatformsSheet(false)}
      />
    </div>
  );
};
