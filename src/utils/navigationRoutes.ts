import type { AppTab, PendingTvPairTarget } from '../types/app';

export type PillarId = 'home' | 'quran' | 'hadith' | 'worship' | 'hub' | 'settings' | 'admin';

export type HubGroupId = 'overview' | 'study' | 'practice' | 'library' | 'alerts';

export type HubSubTab =
  | 'overview'
  | 'saved'
  | 'goals'
  | 'stats'
  | 'reminders'
  | 'devices'
  | 'guides'
  | 'lessons'
  | 'topics'
  | 'scholar'
  | 'hifz'
  | 'tutor';

export type WorshipPillarTab = 'prayer' | 'dhikr' | 'fasting_zakat' | 'calendar';
export type PrayerInlineMode = 'times' | 'qibla';
export type DhikrInlineMode = 'tasbeeh' | 'adhkar' | 'duas' | 'names';
export type FastingZakatInlineMode = 'fasting' | 'zakat';
export type LearnStudySubTab = 'guides' | 'lessons' | 'topics';

export type LegacyWorshipSection =
  | 'prayer'
  | 'qibla'
  | 'tasbeeh'
  | 'fasting'
  | 'zakat'
  | 'calendar';

export type LegacyLearnSection =
  | 'lessons'
  | 'topics'
  | 'guides'
  | 'insights'
  | 'names'
  | 'khatam'
  | 'bookmarks';

export interface ResolvedRoute {
  tab: AppTab;
  pillar: PillarId;
  worshipTab?: WorshipPillarTab;
  prayerMode?: PrayerInlineMode;
  dhikrMode?: DhikrInlineMode;
  fastingZakatMode?: FastingZakatInlineMode;
  hubGroup?: HubGroupId;
  hubTab?: HubSubTab;
  /** Back-compat legacy worship section for WorshipView props */
  legacyWorshipSection?: LegacyWorshipSection;
  /** Back-compat legacy learn section for DailyLearningView props */
  legacyLearnSection?: LegacyLearnSection;
}

const VALID_APP_TABS: ReadonlySet<string> = new Set<AppTab>([
  'home',
  'read',
  'quran',
  'hadith',
  'hifz',
  'recitation',
  'worship',
  'learn',
  'scholar',
  'hub',
  'settings',
  'admin',
]);

const VALID_HUB_SUBTABS: ReadonlySet<string> = new Set<HubSubTab>([
  'overview',
  'saved',
  'goals',
  'stats',
  'reminders',
  'devices',
  'guides',
  'lessons',
  'topics',
  'scholar',
  'hifz',
  'tutor',
]);

/**
 * Maps any internal AppTab (including legacy tab IDs) to its visible 5-pillar destination:
 * Home, Quran, Hadith, Worship, Hub (plus verified Super Admin via Account & Settings).
 */
export function getPillarForAppTab(tab: AppTab): PillarId {
  switch (tab) {
    case 'home':
      return 'home';
    case 'read':
    case 'quran':
      return 'quran';
    case 'hadith':
      return 'hadith';
    case 'worship':
      return 'worship';
    case 'hifz':
    case 'recitation':
    case 'learn':
    case 'scholar':
    case 'hub':
      return 'hub';
    case 'settings':
      return 'settings';
    case 'admin':
      return 'admin';
  }
}

/**
 * Maps a Hub sub-tab to its parent Hub group.
 */
export function getHubGroupForSubTab(sub: HubSubTab): HubGroupId {
  switch (sub) {
    case 'guides':
    case 'lessons':
    case 'topics':
    case 'scholar':
      return 'study';
    case 'hifz':
    case 'tutor':
      return 'practice';
    case 'saved':
    case 'goals':
    case 'stats':
      return 'library';
    case 'reminders':
    case 'devices':
      return 'alerts';
    case 'overview':
    default:
      return 'overview';
  }
}

/**
 * Maps any 5-pillar click to its sensible default AppTab.
 */
export function pillarToDefaultAppTab(pillar: PillarId): AppTab {
  switch (pillar) {
    case 'home':
      return 'home';
    case 'quran':
      return 'quran';
    case 'hadith':
      return 'hadith';
    case 'worship':
      return 'worship';
    case 'hub':
      return 'hub';
    case 'settings':
      return 'settings';
    case 'admin':
      return 'admin';
  }
}

/**
 * Pure Legacy Route Adapter: translates any old or new `?tab=...&section=...` query
 * into a fully normalized 5-pillar destination with zero broken links.
 */
export function resolveLegacyRoute(
  tabParam: string | null | undefined,
  sectionParam?: string | null | undefined,
): ResolvedRoute | null {
  if (!tabParam) return null;
  const rawNormalized = tabParam.trim().toLowerCase();
  if (rawNormalized === 'reminders' || rawNormalized === 'alerts') {
    return { tab: 'hub', pillar: 'hub', hubGroup: 'alerts', hubTab: 'reminders' };
  }
  if (rawNormalized === 'devices' || rawNormalized === 'linked-devices') {
    return { tab: 'hub', pillar: 'hub', hubGroup: 'alerts', hubTab: 'devices' };
  }
  if (rawNormalized === 'saved' || rawNormalized === 'bookmarks') {
    return { tab: 'hub', pillar: 'hub', hubGroup: 'library', hubTab: 'saved' };
  }
  if (rawNormalized === 'goals' || rawNormalized === 'khatam') {
    return { tab: 'hub', pillar: 'hub', hubGroup: 'library', hubTab: 'goals' };
  }
  if (rawNormalized === 'stats' || rawNormalized === 'insights') {
    return { tab: 'hub', pillar: 'hub', hubGroup: 'library', hubTab: 'stats' };
  }
  if (rawNormalized === 'delete-account' || rawNormalized === 'delete_account') {
    return { tab: 'settings', pillar: 'settings' };
  }
  const rawTab = rawNormalized === 'account' ? 'settings' : rawNormalized;
  if (!VALID_APP_TABS.has(rawTab)) return null;
  const section = (sectionParam ?? '').trim().toLowerCase();

  switch (rawTab as AppTab) {
    case 'home':
      return { tab: 'home', pillar: 'home' };

    case 'read': {
      if (section === 'hadith') {
        return { tab: 'hadith', pillar: 'hadith' };
      }
      if (section === 'hifz') {
        return { tab: 'hifz', pillar: 'hub', hubGroup: 'practice', hubTab: 'hifz' };
      }
      if (section === 'tutor' || section === 'recitation') {
        return { tab: 'recitation', pillar: 'hub', hubGroup: 'practice', hubTab: 'tutor' };
      }
      return { tab: 'quran', pillar: 'quran' };
    }

    case 'quran':
      return { tab: 'quran', pillar: 'quran' };
    case 'hadith':
      return { tab: 'hadith', pillar: 'hadith' };
    case 'hifz':
      return { tab: 'hifz', pillar: 'hub', hubGroup: 'practice', hubTab: 'hifz' };
    case 'recitation':
      return { tab: 'recitation', pillar: 'hub', hubGroup: 'practice', hubTab: 'tutor' };

    case 'worship': {
      if (section === 'qibla') {
        return {
          tab: 'worship',
          pillar: 'worship',
          worshipTab: 'prayer',
          prayerMode: 'qibla',
          legacyWorshipSection: 'qibla',
        };
      }
      if (
        section === 'tasbeeh' ||
        section === 'dhikr' ||
        section === 'adhkar' ||
        section === 'duas' ||
        section === 'names'
      ) {
        const dhikrMode: DhikrInlineMode =
          section === 'adhkar' || section === 'duas' || section === 'names' ? section : 'tasbeeh';
        return {
          tab: 'worship',
          pillar: 'worship',
          worshipTab: 'dhikr',
          dhikrMode,
          legacyWorshipSection: 'tasbeeh',
        };
      }
      if (section === 'fasting' || section === 'fasting_zakat' || section === 'qada') {
        return {
          tab: 'worship',
          pillar: 'worship',
          worshipTab: 'fasting_zakat',
          fastingZakatMode: 'fasting',
          legacyWorshipSection: 'fasting',
        };
      }
      if (section === 'zakat') {
        return {
          tab: 'worship',
          pillar: 'worship',
          worshipTab: 'fasting_zakat',
          fastingZakatMode: 'zakat',
          legacyWorshipSection: 'zakat',
        };
      }
      if (section === 'calendar' || section === 'events') {
        return {
          tab: 'worship',
          pillar: 'worship',
          worshipTab: 'calendar',
          legacyWorshipSection: 'calendar',
        };
      }
      return {
        tab: 'worship',
        pillar: 'worship',
        worshipTab: 'prayer',
        prayerMode: 'times',
        legacyWorshipSection: 'prayer',
      };
    }

    case 'learn': {
      // Legacy Learn sub-sections mapped cleanly to Worship or Hub groups
      if (section === 'names') {
        return {
          tab: 'worship',
          pillar: 'worship',
          worshipTab: 'dhikr',
          dhikrMode: 'names',
          legacyWorshipSection: 'tasbeeh',
        };
      }
      if (section === 'khatam' || section === 'goals') {
        return {
          tab: 'hub',
          pillar: 'hub',
          hubGroup: 'library',
          hubTab: 'goals',
          legacyLearnSection: 'khatam',
        };
      }
      if (section === 'insights' || section === 'stats') {
        return {
          tab: 'hub',
          pillar: 'hub',
          hubGroup: 'library',
          hubTab: 'stats',
          legacyLearnSection: 'insights',
        };
      }
      if (section === 'bookmarks' || section === 'saved') {
        return {
          tab: 'hub',
          pillar: 'hub',
          hubGroup: 'library',
          hubTab: 'saved',
          legacyLearnSection: 'bookmarks',
        };
      }
      if (section === 'reminders' || section === 'alerts') {
        return {
          tab: 'hub',
          pillar: 'hub',
          hubGroup: 'alerts',
          hubTab: 'reminders',
        };
      }
      if (section === 'scholar') {
        return { tab: 'scholar', pillar: 'hub', hubGroup: 'study', hubTab: 'scholar' };
      }
      if (section === 'topics') {
        return {
          tab: 'learn',
          pillar: 'hub',
          hubGroup: 'study',
          hubTab: 'topics',
          legacyLearnSection: 'topics',
        };
      }
      if (section === 'lessons') {
        return {
          tab: 'learn',
          pillar: 'hub',
          hubGroup: 'study',
          hubTab: 'lessons',
          legacyLearnSection: 'lessons',
        };
      }
      return {
        tab: 'learn',
        pillar: 'hub',
        hubGroup: 'study',
        hubTab: 'guides',
        legacyLearnSection: 'guides',
      };
    }

    case 'scholar':
      return { tab: 'scholar', pillar: 'hub', hubGroup: 'study', hubTab: 'scholar' };

    case 'hub': {
      if (section === 'study' || section === 'guides') {
        return {
          tab: 'learn',
          pillar: 'hub',
          hubGroup: 'study',
          hubTab: 'guides',
          legacyLearnSection: 'guides',
        };
      }
      if (section === 'lessons') {
        return {
          tab: 'learn',
          pillar: 'hub',
          hubGroup: 'study',
          hubTab: 'lessons',
          legacyLearnSection: 'lessons',
        };
      }
      if (section === 'topics') {
        return {
          tab: 'learn',
          pillar: 'hub',
          hubGroup: 'study',
          hubTab: 'topics',
          legacyLearnSection: 'topics',
        };
      }
      if (section === 'scholar') {
        return { tab: 'scholar', pillar: 'hub', hubGroup: 'study', hubTab: 'scholar' };
      }
      if (section === 'practice' || section === 'hifz') {
        return { tab: 'hifz', pillar: 'hub', hubGroup: 'practice', hubTab: 'hifz' };
      }
      if (section === 'tutor' || section === 'recitation') {
        return { tab: 'recitation', pillar: 'hub', hubGroup: 'practice', hubTab: 'tutor' };
      }
      if (section === 'library' || section === 'saved' || section === 'bookmarks') {
        return { tab: 'hub', pillar: 'hub', hubGroup: 'library', hubTab: 'saved' };
      }
      if (section === 'goals' || section === 'khatam') {
        return { tab: 'hub', pillar: 'hub', hubGroup: 'library', hubTab: 'goals' };
      }
      if (section === 'stats' || section === 'insights') {
        return { tab: 'hub', pillar: 'hub', hubGroup: 'library', hubTab: 'stats' };
      }
      if (section === 'alerts' || section === 'reminders') {
        return { tab: 'hub', pillar: 'hub', hubGroup: 'alerts', hubTab: 'reminders' };
      }
      if (section === 'devices' || section === 'linked-devices') {
        return { tab: 'hub', pillar: 'hub', hubGroup: 'alerts', hubTab: 'devices' };
      }
      return { tab: 'hub', pillar: 'hub', hubGroup: 'overview', hubTab: 'overview' };
    }

    case 'settings':
      return { tab: 'settings', pillar: 'settings' };

    case 'admin':
      return { tab: 'admin', pillar: 'admin' };
  }
}

/**
 * Pure session-storage helper for jumping straight into an inline sub-mode inside Worship
 * (e.g. Duas, Adhkar, 99 Names, Qibla, Zakat) without bloating AppContext.
 */
const PENDING_WORSHIP_TARGET_KEY = 'noor_al_huda_pending_worship_target_v1';

export interface PendingWorshipTarget {
  tab: WorshipPillarTab;
  prayerMode?: PrayerInlineMode;
  dhikrMode?: DhikrInlineMode;
  fastingZakatMode?: FastingZakatInlineMode;
  query?: string;
}

export function setPendingWorshipTarget(target: PendingWorshipTarget): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(PENDING_WORSHIP_TARGET_KEY, JSON.stringify(target));
  } catch {
    // Ignore storage errors
  }
}

export function consumePendingWorshipTarget(): PendingWorshipTarget | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_WORSHIP_TARGET_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_WORSHIP_TARGET_KEY);
    const parsed = JSON.parse(raw) as Partial<PendingWorshipTarget>;
    if (!parsed || typeof parsed.tab !== 'string') return null;
    return parsed as PendingWorshipTarget;
  } catch {
    return null;
  }
}

const PENDING_HUB_TAB_KEY = 'noor_al_huda_pending_hub_tab_v1';

export function setPendingHubTab(tab: HubSubTab): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(PENDING_HUB_TAB_KEY, tab);
  } catch {
    // Ignore storage errors
  }
}

export function consumePendingHubTab(): HubSubTab | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_HUB_TAB_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_HUB_TAB_KEY);
    if (VALID_HUB_SUBTABS.has(raw)) {
      return raw as HubSubTab;
    }
    return null;
  } catch {
    return null;
  }
}

const MAX_NAV_HISTORY = 12;

/**
 * Pure helper pushing a newly visited AppTab onto the in-app back stack without duplicates.
 */
export function pushNavigationHistory(history: ReadonlyArray<AppTab>, nextTab: AppTab): AppTab[] {
  const current = history[history.length - 1];
  if (current === nextTab) return [...history];
  const next = [...history, nextTab];
  return next.length > MAX_NAV_HISTORY ? next.slice(next.length - MAX_NAV_HISTORY) : next;
}

/**
 * Returns the previous non-current tab and the updated stack when popping back.
 */
export function popNavigationHistory(
  history: ReadonlyArray<AppTab>,
  currentTab: AppTab,
): { targetTab: AppTab; nextHistory: AppTab[] } {
  if (history.length <= 1) {
    return { targetTab: 'home', nextHistory: ['home'] };
  }
  const trimmed = [...history];
  while (trimmed.length > 1 && trimmed[trimmed.length - 1] === currentTab) {
    trimmed.pop();
  }
  const targetTab = trimmed[trimmed.length - 1] ?? 'home';
  return {
    targetTab: targetTab === currentTab ? 'home' : targetTab,
    nextHistory: trimmed.length > 0 ? trimmed : ['home'],
  };
}

/**
 * Builds a normalized browser URL query string for an AppTab (keeping home clean).
 */
export function buildUrlForAppTab(
  pathname: string,
  search: string,
  hash: string,
  tab: AppTab,
  section?: string,
): string {
  const params = new URLSearchParams(search);
  params.delete('pairCode');
  params.delete('sessionId');
  params.delete('markPrayed');
  params.delete('action');
  if (tab === 'home') {
    params.delete('tab');
    params.delete('section');
  } else {
    params.set('tab', tab);
    if (section && section !== 'overview') {
      params.set('section', section);
    } else {
      params.delete('section');
    }
  }
  const qs = params.toString();
  return `${pathname}${qs ? `?${qs}` : ''}${hash}`;
}


const PENDING_TV_PAIR_TARGET_KEY = 'nimat_pending_tv_pair_target_v1';

export function setPendingTvPairTarget(target: PendingTvPairTarget): void {
  if (typeof window === 'undefined') return;
  try {
    const code = target.code.trim().toUpperCase().slice(0, 12);
    if (!code) return;
    sessionStorage.setItem(
      PENDING_TV_PAIR_TARGET_KEY,
      JSON.stringify({
        code,
        ...(target.sessionId ? { sessionId: target.sessionId.trim().slice(0, 64) } : {}),
        ...(target.env ? { env: target.env.trim().slice(0, 24) } : {}),
      }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function consumePendingTvPairTarget(): PendingTvPairTarget | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_TV_PAIR_TARGET_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_TV_PAIR_TARGET_KEY);
    const parsed = JSON.parse(raw) as Partial<PendingTvPairTarget>;
    if (!parsed || typeof parsed.code !== 'string' || !parsed.code.trim()) return null;
    return {
      code: parsed.code.trim().toUpperCase(),
      ...(typeof parsed.sessionId === 'string' && parsed.sessionId.trim()
        ? { sessionId: parsed.sessionId.trim() }
        : {}),
      ...(typeof parsed.env === 'string' && parsed.env.trim() ? { env: parsed.env.trim() } : {}),
    };
  } catch {
    return null;
  }
}
