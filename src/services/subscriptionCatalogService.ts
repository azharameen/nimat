import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import type {
  AddonId,
  AiDailyUsageRecord,
  BillingCycle,
  FeatureAccessMode,
  FeatureEntitlementResult,
  MembershipStatus,
  MembershipTier,
  ReadingProgress,
  RuntimeControlledFeatureKey,
  SignInBenefitItem,
  SubscriptionAddonPack,
  SubscriptionCatalog,
  SubscriptionFeatureCategory,
  SubscriptionFeatureItem,
  UserAddonGrant,
  UserEntitlementRecord,
  UserPreferences,
} from '../types/app';
import {
  db,
  isFirestoreDegraded,
  isInternalAssertionFirestoreError,
  markFirestoreDegraded,
} from './firebase';

export const SUPER_ADMIN_EMAIL = 'azharameen52@gmail.com';

export const VALID_ADDON_IDS: ReadonlyArray<AddonId> = [
  'voice_coach',
  'deep_scholar',
  'extra_quota',
];

export const RUNTIME_CONTROLLED_FEATURE_IDS: ReadonlySet<string> =
  new Set<RuntimeControlledFeatureKey>([
    'ai_recitation_tutor',
    'ai_recitation_voice',
    'ai_recitation_personas',
    'ai_recitation_bilingual',
    'ai_scholar_qa',
  ]);

export const SACRED_CORE_LOCKED_IDS: ReadonlySet<string> = new Set([
  'sacred_quran_reader',
  'sacred_hadith_library',
  'sacred_hifz_worship',
  'sacred_offline_sync',
]);

const SUBSCRIPTIONS_DOC_REF = doc(db, 'system_config', 'subscriptions');

export const DEFAULT_SUBSCRIPTION_ADDONS: SubscriptionAddonPack[] = [
  {
    id: 'voice_coach',
    title: 'Voice Coach Add-On',
    tagline: 'Spoken Gemini Teacher Voice + 5 Personas + Pace Calibration',
    description:
      'Hear gentle spoken Tajweed feedback after recitations, switch among 5 teacher personas (Kore, Charon, Zephyr, Puck, Fenrir), and unlock +10 daily Tajweed checks.',
    enabled: true,
    monthlyPrice: 69,
    annualPrice: 599,
    monthlyCheckoutUrl: '',
    annualCheckoutUrl: '',
    unlockedFeatures: [
      'ai_recitation_voice',
      'ai_recitation_personas',
      'ai_recitation_bilingual',
    ],
    recitationDailyBonus: 10,
    voiceDailyQuota: 20,
    scholarDailyBonus: 0,
    sortOrder: 10,
  },
  {
    id: 'deep_scholar',
    title: 'Deep Scholar Add-On',
    tagline: '+30 daily AI Scholar Q&As + Balagah & Root Research Mode',
    description:
      'Built for students of knowledge: adds +30 daily AI Scholar queries with deeper Arabic root, Balagah eloquence, and balanced multi-madhab comparative Fiqh depth.',
    enabled: true,
    monthlyPrice: 49,
    annualPrice: 449,
    monthlyCheckoutUrl: '',
    annualCheckoutUrl: '',
    unlockedFeatures: [],
    recitationDailyBonus: 0,
    voiceDailyQuota: 0,
    scholarDailyBonus: 30,
    sortOrder: 20,
  },
  {
    id: 'extra_quota',
    title: 'Extra Quota Boost',
    tagline: '+15 AI Recitation checks & +15 AI Scholar questions every day',
    description:
      'Ideal for Ramadan, Hifz sprints, or study groups—stacks cleanly onto Free Forever or Plus Core whenever you want higher daily limits.',
    enabled: true,
    monthlyPrice: 39,
    annualPrice: 349,
    monthlyCheckoutUrl: '',
    annualCheckoutUrl: '',
    unlockedFeatures: [],
    recitationDailyBonus: 15,
    voiceDailyQuota: 0,
    scholarDailyBonus: 15,
    sortOrder: 30,
  },
];

export const DEFAULT_SUBSCRIPTION_FEATURES: SubscriptionFeatureItem[] = [
  {
    id: 'sacred_quran_reader',
    category: 'sacred',
    title: 'Complete Holy Quran, Calm Mode & Tafsir',
    description:
      'Verse-by-Verse, Word-by-Word, Calm Mushaf Focus Mode, and classical Tafsirs completely free without ads.',
    enabled: true,
    accessMode: 'free_unlimited',
    freeDailyQuota: 999,
    plusDailyQuota: 999,
    freeSummaryOverride: '100% Free Forever',
    plusSummaryOverride: '100% Free Forever',
    highlightInFreeCard: true,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: true,
    sortOrder: 10,
  },
  {
    id: 'sacred_hadith_library',
    category: 'sacred',
    title: 'Authentic Hadith & Topic Explorer',
    description:
      'Sahih al-Bukhari, Muslim, Sunan, Forty Nawawi, plus curated life-guidance topics linking Quran & Hadith.',
    enabled: true,
    accessMode: 'free_unlimited',
    freeDailyQuota: 999,
    plusDailyQuota: 999,
    freeSummaryOverride: '100% Free Forever',
    plusSummaryOverride: '100% Free Forever',
    highlightInFreeCard: true,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: true,
    sortOrder: 20,
  },
  {
    id: 'sacred_hifz_worship',
    category: 'sacred',
    title: 'Daily Salah Log, Hifz, Prayer Times & Mistake Drills',
    description:
      '5-prayer Salah tracker, merciful consistency streaks, 172-city offline prayer times, Qibla, and free Tajweed mistake history.',
    enabled: true,
    accessMode: 'free_unlimited',
    freeDailyQuota: 999,
    plusDailyQuota: 999,
    freeSummaryOverride: '100% Free Forever',
    plusSummaryOverride: '100% Free Forever',
    highlightInFreeCard: true,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: true,
    sortOrder: 30,
  },
  {
    id: 'sacred_offline_sync',
    category: 'sacred',
    title: 'Offline Reading, Privacy & Multi-Device Sync',
    description:
      'Ad-free offline caching, zero GPS tracking required, and unlimited Google Cloud Sync across phone and desktop.',
    enabled: true,
    accessMode: 'free_unlimited',
    freeDailyQuota: 999,
    plusDailyQuota: 999,
    freeSummaryOverride: 'Included, ad-free',
    plusSummaryOverride: 'Included, ad-free',
    highlightInFreeCard: false,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: true,
    sortOrder: 40,
  },
  {
    id: 'ai_recitation_tutor',
    category: 'ai_tutor',
    title: 'AI Recitation Tutor & Pace-Aware Tajweed',
    description:
      'Multimodal Gemini audio check with Tahqiq/Tadwir/Hadr pace calibration, Blur-to-Recite testing, and Makharij scoring.',
    enabled: true,
    accessMode: 'metered_free_plus_unlimited',
    freeDailyQuota: 3,
    plusDailyQuota: 15,
    freeSummaryOverride: '',
    plusSummaryOverride: '',
    highlightInFreeCard: true,
    highlightInPlusCard: true,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 50,
  },
  {
    id: 'ai_recitation_voice',
    category: 'ai_tutor',
    title: 'Spoken AI Teacher Voice (Gemini TTS)',
    description:
      'Hear spoken corrective coaching alongside bilingual captions (20 spoken replies/day with Voice Coach Add-On).',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
    freeSummaryOverride: 'Written coaching & captions',
    plusSummaryOverride: 'Voice Coach Add-On (20/day)',
    highlightInFreeCard: false,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 60,
  },
  {
    id: 'ai_recitation_personas',
    category: 'ai_tutor',
    title: '5 Specialized Teacher Voice Personas',
    description:
      'Choose among Kore, Charon, Zephyr, Puck, and Fenrir spoken teacher styles inside the Voice Coach Add-On.',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
    freeSummaryOverride: 'Written coaching',
    plusSummaryOverride: 'Voice Coach Add-On',
    highlightInFreeCard: false,
    highlightInPlusCard: false,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 70,
  },
  {
    id: 'ai_recitation_bilingual',
    category: 'ai_tutor',
    title: 'Arabic & Bilingual Recitation Coaching',
    description:
      'Receive Tajweed explanations in Classical Arabic or side-by-side English & Arabic (included in Plus Core & Voice Coach).',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
    freeSummaryOverride: 'English coaching',
    plusSummaryOverride: 'Included in Plus Core',
    highlightInFreeCard: false,
    highlightInPlusCard: true,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 75,
  },
  {
    id: 'ai_scholar_qa',
    category: 'scholar',
    title: 'AI Scholar Source-Cited Q&A & Balagah',
    description:
      'Ask Quran and Hadith questions with clickable Surah:Ayah citations, Arabic root breakdowns, and multi-madhab balance.',
    enabled: true,
    accessMode: 'metered_free_plus_unlimited',
    freeDailyQuota: 5,
    plusDailyQuota: 20,
    freeSummaryOverride: '',
    plusSummaryOverride: '',
    highlightInFreeCard: true,
    highlightInPlusCard: true,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 80,
  },
  {
    id: 'supporter_sadaqah_mission',
    category: 'supporter',
    title: 'Sustains Ad-Free Global Quran Access',
    description:
      'Plus Core and modular Add-Ons fund cloud AI compute so sacred scripture, Salah tools, and mistake logs stay 100% ad-free.',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
    freeSummaryOverride: 'Ad-free forever',
    plusSummaryOverride: 'Sustains free core',
    highlightInFreeCard: false,
    highlightInPlusCard: true,
    showInComparison: true,
    lockedFreeForever: false,
    sortOrder: 90,
  },
];

export interface CompetitorBenchmarkRow {
  provider: string;
  priceIndia: string;
  model: string;
  painSolvedHere: string;
}

export const COMPETITOR_BENCHMARKS: ReadonlyArray<CompetitorBenchmarkRow> = [
  {
    provider: 'Nimat Plus Core',
    priceIndia: '₹79/mo · ₹699/yr',
    model: 'Ad-free core + modular Add-Ons (₹39–₹69/mo)',
    painSolvedHere: 'Pay only for features you actually use; mistake logs & Salah tools stay free',
  },
  {
    provider: 'Tarteel AI',
    priceIndia: '~₹499/mo (India App Store)',
    model: 'Single all-in AI paywall; mistake log gated',
    painSolvedHere: '84% lower entry price, pace calibration (Tahqiq/Hadr), & free mistake ledger',
  },
  {
    provider: 'Muslim Pro + Qalbox',
    priceIndia: '₹69–₹150/mo + ads on Free',
    model: 'Ad-supported utility + bundled video streaming',
    painSolvedHere: 'Zero ads forever, zero streaming bloat, & 172-city offline/no-GPS privacy',
  },
  {
    provider: 'Bayyinah TV',
    priceIndia: '~₹460/mo · ₹4,600/yr',
    model: 'High course paywall + strict device limits',
    painSolvedHere: 'Deep Balagah/root Q&A via ₹49/mo add-on + unlimited multi-device sync',
  },
  {
    provider: 'Quranly / Pillars',
    priceIndia: '~$4.99/mo (Quranly) · Free utility (Pillars)',
    model: 'Separate habit streak or Salah tracker apps',
    painSolvedHere: 'Combines Pillars Salah log + Hasanat uplift with merciful grace-day streaks',
  },
];

export const DEFAULT_SIGN_IN_BENEFITS_TITLE = 'Free with Google Sign-In';
export const DEFAULT_SIGN_IN_BENEFITS_SUBTITLE =
  'Quran, Tafsir, Hadith, Hifz, Salah Log, and Tajweed Mistake Drills stay open for guests. Signing in adds:';

export const DEFAULT_SIGN_IN_BENEFITS: SignInBenefitItem[] = [
  {
    id: 'signin_cloud_sync',
    title: 'Multi-Device Cloud Sync (No Device Limits)',
    description:
      'Sync bookmarks, Hifz decks, Salah logs, mistake drills, and reading rhythm seamlessly across phone, tablet, and desktop.',
    enabled: true,
    sortOrder: 10,
  },
  {
    id: 'signin_daily_ai_quota',
    title: 'Free Daily AI Study & Recitation Quota',
    description:
      'Includes 3 daily AI Recitation Tajweed checks and 5 daily AI Scholar Q&As at ₹0—with zero ads.',
    enabled: true,
    sortOrder: 20,
  },
  {
    id: 'signin_plus_eligibility',
    title: 'Modular Plus Core & Add-On Readiness',
    description:
      'Link your Account ID to activate Plus Core (₹79/mo) or mix-and-match only the Voice, Scholar, or Quota packs you want.',
    enabled: true,
    sortOrder: 30,
  },
];

export const DEFAULT_SUBSCRIPTION_CATALOG: SubscriptionCatalog = {
  premiumMembershipEnabled: true,
  interactivePreviewEnabled: false,
  trialEnabled: false,
  trialDays: 7,
  currencyCode: 'INR',
  currencySymbol: '₹',
  monthlyPrice: 79,
  annualPrice: 699,
  monthlyCheckoutUrl: '',
  annualCheckoutUrl: '',
  promoBanner: '',
  sacredCommitmentText:
    'The Holy Quran, Calm Mushaf, Tafsir, Hadith, Topic Explorer, Hifz, Daily Salah Log, Prayer Times (zero-GPS offline option), and Tajweed Mistake Drills stay 100% free forever without ads.',
  freePlanTitle: 'Free Forever',
  freePlanTagline: 'Complete sacred texts, Salah log, mistake drills & starter AI quota',
  plusPlanTitle: 'Plus Core',
  plusPlanTagline: '15 daily AI Tajweed checks, 20 Scholar Q&As & Arabic coaching',
  signInBenefitsTitle: DEFAULT_SIGN_IN_BENEFITS_TITLE,
  signInBenefitsSubtitle: DEFAULT_SIGN_IN_BENEFITS_SUBTITLE,
  signInBenefits: DEFAULT_SIGN_IN_BENEFITS,
  features: DEFAULT_SUBSCRIPTION_FEATURES,
  addons: DEFAULT_SUBSCRIPTION_ADDONS,
};

export interface CurrencyPreset {
  code: string;
  symbol: string;
  locale: string;
  label: string;
}

export const CURRENCY_PRESETS: ReadonlyArray<CurrencyPreset> = [
  { code: 'INR', symbol: '₹', locale: 'en-IN', label: 'INR (₹) · India' },
  { code: 'USD', symbol: '$', locale: 'en-US', label: 'USD ($)' },
  { code: 'AED', symbol: 'AED ', locale: 'en-AE', label: 'AED' },
  { code: 'SAR', symbol: 'SAR ', locale: 'en-SA', label: 'SAR' },
  { code: 'GBP', symbol: '£', locale: 'en-GB', label: 'GBP (£)' },
  { code: 'EUR', symbol: '€', locale: 'en-IE', label: 'EUR (€)' },
];

const CURRENCY_LOCALE_BY_CODE: Record<string, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  GBP: 'en-GB',
  EUR: 'en-IE',
  AED: 'en-AE',
  SAR: 'en-SA',
  MYR: 'ms-MY',
  IDR: 'id-ID',
  SGD: 'en-SG',
  PKR: 'en-PK',
  BDT: 'en-BD',
};

export function resolveLocaleForCurrency(currencyCode?: string, symbol?: string): string | undefined {
  const code = (currencyCode ?? '').trim().toUpperCase();
  if (code && CURRENCY_LOCALE_BY_CODE[code]) {
    return CURRENCY_LOCALE_BY_CODE[code];
  }
  if ((symbol ?? '').trim() === '₹') {
    return 'en-IN';
  }
  return undefined;
}

export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.length > 500 || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeCheckoutUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  return isValidHttpsUrl(trimmed) ? trimmed : '';
}

function clampStr(raw: unknown, max: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, max);
}

function clampNumber(raw: unknown, min: number, max: number, fallback: number, decimals = 2): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(min, Math.min(max, n));
  const factor = Math.pow(10, decimals);
  return Math.round(clamped * factor) / factor;
}

const VALID_CATEGORIES: ReadonlySet<string> = new Set<SubscriptionFeatureCategory>([
  'sacred',
  'ai_tutor',
  'scholar',
  'supporter',
]);

const VALID_ACCESS_MODES: ReadonlySet<string> = new Set<FeatureAccessMode>([
  'free_unlimited',
  'metered_free_plus_unlimited',
  'plus_only',
]);

export function sanitizeFeatureItem(
  raw: Partial<SubscriptionFeatureItem> | null | undefined,
  fallback?: SubscriptionFeatureItem,
  index = 0,
): SubscriptionFeatureItem {
  const id = clampStr(raw?.id ?? fallback?.id, 48, `custom_feature_${index}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 48);

  const isSacredLocked = SACRED_CORE_LOCKED_IDS.has(id) || Boolean(fallback?.lockedFreeForever);
  const rawCat = String(raw?.category ?? fallback?.category ?? 'supporter');
  const category: SubscriptionFeatureCategory = isSacredLocked
    ? 'sacred'
    : VALID_CATEGORIES.has(rawCat)
      ? (rawCat as SubscriptionFeatureCategory)
      : 'supporter';

  const rawMode = String(raw?.accessMode ?? fallback?.accessMode ?? 'plus_only');
  const accessMode: FeatureAccessMode = isSacredLocked
    ? 'free_unlimited'
    : VALID_ACCESS_MODES.has(rawMode)
      ? (rawMode as FeatureAccessMode)
      : 'plus_only';

  let freeDailyQuota = isSacredLocked
    ? 999
    : clampNumber(raw?.freeDailyQuota ?? fallback?.freeDailyQuota ?? 3, 0, 999, 3, 0);

  let plusDailyQuota = isSacredLocked
    ? 999
    : clampNumber(raw?.plusDailyQuota ?? fallback?.plusDailyQuota ?? 15, 0, 999, 15, 0);

  if (!isSacredLocked && accessMode === 'metered_free_plus_unlimited' && freeDailyQuota <= 0) {
    freeDailyQuota = 0;
  } else if (accessMode === 'free_unlimited') {
    freeDailyQuota = 999;
    plusDailyQuota = 999;
  } else if (accessMode === 'plus_only') {
    freeDailyQuota = 0;
  }

  // Keep code-defined title/description/overrides authoritative when a built-in fallback exists
  return {
    id: id || `custom_${index}`,
    category,
    title: fallback ? fallback.title : clampStr(raw?.title, 90, 'Untitled Feature'),
    description: fallback ? fallback.description : clampStr(raw?.description, 220, ''),
    enabled: isSacredLocked
      ? true
      : raw?.enabled !== undefined
        ? Boolean(raw.enabled)
        : (fallback?.enabled ?? true),
    accessMode,
    freeDailyQuota,
    plusDailyQuota,
    freeSummaryOverride: fallback
      ? fallback.freeSummaryOverride
      : clampStr(raw?.freeSummaryOverride, 60, ''),
    plusSummaryOverride: fallback
      ? fallback.plusSummaryOverride
      : clampStr(raw?.plusSummaryOverride, 60, ''),
    highlightInFreeCard: fallback
      ? fallback.highlightInFreeCard
      : Boolean(raw?.highlightInFreeCard),
    highlightInPlusCard: isSacredLocked
      ? false
      : fallback
        ? fallback.highlightInPlusCard
        : Boolean(raw?.highlightInPlusCard),
    showInComparison: isSacredLocked
      ? true
      : fallback
        ? fallback.showInComparison
        : raw?.showInComparison !== undefined
          ? Boolean(raw.showInComparison)
          : true,
    lockedFreeForever: isSacredLocked,
    sortOrder: fallback
      ? fallback.sortOrder
      : clampNumber(raw?.sortOrder ?? (index + 1) * 10, 0, 9999, (index + 1) * 10, 0),
  };
}

function sanitizeAddonPack(
  raw: Partial<SubscriptionAddonPack> | null | undefined,
  fallback: SubscriptionAddonPack,
): SubscriptionAddonPack {
  return {
    ...fallback,
    enabled: raw?.enabled !== undefined ? Boolean(raw.enabled) : fallback.enabled,
    monthlyPrice: clampNumber(raw?.monthlyPrice, 0, 50000, fallback.monthlyPrice, 2),
    annualPrice: clampNumber(raw?.annualPrice, 0, 500000, fallback.annualPrice, 2),
    monthlyCheckoutUrl: sanitizeCheckoutUrl(raw?.monthlyCheckoutUrl ?? fallback.monthlyCheckoutUrl),
    annualCheckoutUrl: sanitizeCheckoutUrl(raw?.annualCheckoutUrl ?? fallback.annualCheckoutUrl),
    recitationDailyBonus: clampNumber(
      raw?.recitationDailyBonus,
      0,
      999,
      fallback.recitationDailyBonus,
      0,
    ),
    voiceDailyQuota: clampNumber(raw?.voiceDailyQuota, 0, 999, fallback.voiceDailyQuota, 0),
    scholarDailyBonus: clampNumber(raw?.scholarDailyBonus, 0, 999, fallback.scholarDailyBonus, 0),
  };
}

export function sanitizeSubscriptionCatalog(
  raw: Partial<SubscriptionCatalog> | null | undefined,
): SubscriptionCatalog {
  const inputFeatures = Array.isArray(raw?.features) ? raw.features : [];
  const features: SubscriptionFeatureItem[] = DEFAULT_SUBSCRIPTION_FEATURES.map((def, i) => {
    const incoming = inputFeatures.find((x) => x && x.id === def.id);
    return sanitizeFeatureItem(incoming, def, i);
  }).sort((a, b) => a.sortOrder - b.sortOrder);

  const inputAddons = Array.isArray(raw?.addons) ? raw.addons : [];
  const addons: SubscriptionAddonPack[] = DEFAULT_SUBSCRIPTION_ADDONS.map((def) => {
    const incoming = inputAddons.find((x) => x && x.id === def.id);
    return sanitizeAddonPack(incoming, def);
  }).sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    premiumMembershipEnabled:
      raw?.premiumMembershipEnabled !== undefined
        ? Boolean(raw.premiumMembershipEnabled)
        : DEFAULT_SUBSCRIPTION_CATALOG.premiumMembershipEnabled,
    interactivePreviewEnabled:
      raw?.interactivePreviewEnabled !== undefined
        ? Boolean(raw.interactivePreviewEnabled)
        : DEFAULT_SUBSCRIPTION_CATALOG.interactivePreviewEnabled,
    trialEnabled:
      raw?.trialEnabled !== undefined
        ? Boolean(raw.trialEnabled)
        : DEFAULT_SUBSCRIPTION_CATALOG.trialEnabled,
    trialDays: clampNumber(raw?.trialDays, 0, 90, DEFAULT_SUBSCRIPTION_CATALOG.trialDays, 0),
    currencyCode:
      clampStr(raw?.currencyCode, 6, DEFAULT_SUBSCRIPTION_CATALOG.currencyCode).toUpperCase() ||
      'INR',
    currencySymbol:
      clampStr(raw?.currencySymbol, 5, DEFAULT_SUBSCRIPTION_CATALOG.currencySymbol) || '₹',
    monthlyPrice: clampNumber(raw?.monthlyPrice, 0, 50000, DEFAULT_SUBSCRIPTION_CATALOG.monthlyPrice, 2),
    annualPrice: clampNumber(raw?.annualPrice, 0, 500000, DEFAULT_SUBSCRIPTION_CATALOG.annualPrice, 2),
    monthlyCheckoutUrl: sanitizeCheckoutUrl(raw?.monthlyCheckoutUrl),
    annualCheckoutUrl: sanitizeCheckoutUrl(raw?.annualCheckoutUrl),
    promoBanner: clampStr(raw?.promoBanner, 160, ''),
    sacredCommitmentText: DEFAULT_SUBSCRIPTION_CATALOG.sacredCommitmentText,
    freePlanTitle: DEFAULT_SUBSCRIPTION_CATALOG.freePlanTitle,
    freePlanTagline: DEFAULT_SUBSCRIPTION_CATALOG.freePlanTagline,
    plusPlanTitle: DEFAULT_SUBSCRIPTION_CATALOG.plusPlanTitle,
    plusPlanTagline: DEFAULT_SUBSCRIPTION_CATALOG.plusPlanTagline,
    signInBenefitsTitle: DEFAULT_SIGN_IN_BENEFITS_TITLE,
    signInBenefitsSubtitle: DEFAULT_SIGN_IN_BENEFITS_SUBTITLE,
    signInBenefits: DEFAULT_SIGN_IN_BENEFITS,
    features,
    addons,
  };
}

export async function fetchSubscriptionCatalog(): Promise<SubscriptionCatalog> {
  if (isFirestoreDegraded()) {
    return DEFAULT_SUBSCRIPTION_CATALOG;
  }
  try {
    const snap = await getDoc(SUBSCRIPTIONS_DOC_REF);
    if (snap.exists()) {
      return sanitizeSubscriptionCatalog(snap.data() as Partial<SubscriptionCatalog>);
    }
    return DEFAULT_SUBSCRIPTION_CATALOG;
  } catch (err) {
    if (isInternalAssertionFirestoreError(err)) {
      markFirestoreDegraded();
    }
    console.warn('Failed to fetch subscription catalog, falling back to defaults:', err);
    return DEFAULT_SUBSCRIPTION_CATALOG;
  }
}

export async function saveSubscriptionCatalog(catalog: SubscriptionCatalog): Promise<SubscriptionCatalog> {
  const clean = sanitizeSubscriptionCatalog(catalog);
  await setDoc(
    SUBSCRIPTIONS_DOC_REF,
    {
      ...clean,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('noor:remote-config-updated'));
  }
  return clean;
}

export function subscribeSubscriptionCatalog(
  onUpdate: (catalog: SubscriptionCatalog) => void,
): () => void {
  if (isFirestoreDegraded()) {
    onUpdate(DEFAULT_SUBSCRIPTION_CATALOG);
    return () => {};
  }
  try {
    return onSnapshot(
      SUBSCRIPTIONS_DOC_REF,
      (snap) => {
        if (snap.exists()) {
          onUpdate(sanitizeSubscriptionCatalog(snap.data() as Partial<SubscriptionCatalog>));
        } else {
          onUpdate(DEFAULT_SUBSCRIPTION_CATALOG);
        }
      },
      (err) => {
        if (isInternalAssertionFirestoreError(err)) {
          markFirestoreDegraded();
        }
        console.warn('Subscription catalog snapshot error:', err);
      },
    );
  } catch (err) {
    if (isInternalAssertionFirestoreError(err)) {
      markFirestoreDegraded();
    }
    console.warn('Failed to subscribe to subscription catalog:', err);
    return () => {};
  }
}

export function formatPlanPrice(symbol: string, amount: number, currencyCode?: string): string {
  const safeSymbol = (symbol || '₹').trim() || '₹';
  const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  if (safeAmount === 0) return `${safeSymbol}0`;

  const isWhole = Math.abs(safeAmount - Math.round(safeAmount)) < 0.005;
  const fractionDigits = isWhole ? 0 : 2;
  const locale = resolveLocaleForCurrency(currencyCode, safeSymbol);

  try {
    const formattedNumber = new Intl.NumberFormat(locale, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(isWhole ? Math.round(safeAmount) : safeAmount);
    return `${safeSymbol}${formattedNumber}`;
  } catch {
    return `${safeSymbol}${isWhole ? Math.round(safeAmount) : safeAmount.toFixed(2)}`;
  }
}

export function calculateAnnualSavings(monthlyPrice: number, annualPrice: number): {
  percent: number;
  effectiveMonthly: number;
  hasDiscount: boolean;
  invalidHigherThanYearly: boolean;
} {
  const safeMonthly = Math.max(0, Number(monthlyPrice) || 0);
  const safeAnnual = Math.max(0, Number(annualPrice) || 0);
  const effectiveMonthly = Math.round((safeAnnual / 12) * 100) / 100;
  const fullYearAtMonthly = safeMonthly * 12;

  if (safeMonthly <= 0 || fullYearAtMonthly <= 0) {
    return {
      percent: 0,
      effectiveMonthly,
      hasDiscount: false,
      invalidHigherThanYearly: false,
    };
  }

  if (safeAnnual > fullYearAtMonthly) {
    return {
      percent: 0,
      effectiveMonthly,
      hasDiscount: false,
      invalidHigherThanYearly: true,
    };
  }

  const rawPct = Math.round(((fullYearAtMonthly - safeAnnual) / fullYearAtMonthly) * 100);
  return {
    percent: Math.max(0, Math.min(99, rawPct)),
    effectiveMonthly,
    hasDiscount: rawPct >= 1,
    invalidHigherThanYearly: false,
  };
}

export function resolveFeatureComparisonLabels(
  feature: SubscriptionFeatureItem,
  catalog: SubscriptionCatalog,
  voiceFeature?: SubscriptionFeatureItem,
): {
  freeLabel: string;
  plusLabel: string;
  isPaused: boolean;
  isFreeUnlimited: boolean;
} {
  if (!feature.enabled) {
    return {
      freeLabel: 'Paused',
      plusLabel: 'Paused',
      isPaused: true,
      isFreeUnlimited: false,
    };
  }

  if (feature.id === 'ai_recitation_personas' && voiceFeature && !voiceFeature.enabled) {
    return {
      freeLabel: 'Paused with voice',
      plusLabel: 'Paused with voice',
      isPaused: true,
      isFreeUnlimited: false,
    };
  }

  if (feature.lockedFreeForever) {
    return {
      freeLabel: feature.freeSummaryOverride || 'Included Forever',
      plusLabel: feature.plusSummaryOverride || 'Included Forever',
      isPaused: false,
      isFreeUnlimited: true,
    };
  }

  if (!catalog.premiumMembershipEnabled) {
    return {
      freeLabel: 'Included (Open Access)',
      plusLabel: 'Included (Open Access)',
      isPaused: false,
      isFreeUnlimited: true,
    };
  }

  const unitSingular =
    feature.id === 'ai_scholar_qa'
      ? 'question'
      : feature.id === 'ai_recitation_voice'
        ? 'spoken reply'
        : 'check';
  const unitPlural =
    feature.id === 'ai_scholar_qa'
      ? 'questions'
      : feature.id === 'ai_recitation_voice'
        ? 'spoken replies'
        : 'checks';

  if (feature.accessMode === 'free_unlimited' || feature.freeDailyQuota >= 999) {
    return {
      freeLabel: feature.freeSummaryOverride || 'Unlimited',
      plusLabel: feature.plusSummaryOverride || 'Unlimited',
      isPaused: false,
      isFreeUnlimited: true,
    };
  }

  if (
    feature.accessMode === 'plus_only' ||
    (feature.accessMode === 'metered_free_plus_unlimited' && feature.freeDailyQuota <= 0)
  ) {
    return {
      freeLabel: feature.freeSummaryOverride || 'Locked',
      plusLabel: feature.plusSummaryOverride || 'Included',
      isPaused: false,
      isFreeUnlimited: false,
    };
  }

  const freeCount = Math.max(1, Math.round(feature.freeDailyQuota));
  const autoFreeLabel = `${freeCount} ${freeCount === 1 ? unitSingular : unitPlural} / day`;

  const plusCount = Math.max(freeCount, Math.round(feature.plusDailyQuota || freeCount));
  const autoPlusLabel =
    plusCount >= 999
      ? 'Unlimited'
      : `${plusCount} ${plusCount === 1 ? unitSingular : unitPlural} / day`;

  return {
    freeLabel: feature.freeSummaryOverride || autoFreeLabel,
    plusLabel: feature.plusSummaryOverride || autoPlusLabel,
    isPaused: false,
    isFreeUnlimited: false,
  };
}

export interface ResolveMembershipOptions {
  userEmail?: string | null;
  emailVerified?: boolean;
  userEntitlement?: UserEntitlementRecord | null;
  adminPreviewAsFree?: boolean;
  nowMs?: number;
}

export function getActiveAddonGrants(
  entitlement: UserEntitlementRecord | null | undefined,
  nowMs = Date.now(),
): UserAddonGrant[] {
  if (!entitlement || !Array.isArray(entitlement.addons)) return [];
  return entitlement.addons.filter((grant) => {
    if (!grant || grant.status !== 'active') return false;
    const exp = Number(grant.expiresAt) || 0;
    return exp === 0 || exp > nowMs;
  });
}

export function resolveEffectiveMembership(
  preferences: UserPreferences,
  catalog: SubscriptionCatalog,
  options: ResolveMembershipOptions = {},
): {
  effectiveTier: MembershipTier;
  status: MembershipStatus;
  isTrialActive: boolean;
  trialUsed: boolean;
  trialDaysRemaining: number;
  isPreviewActive: boolean;
  isSuperAdmin: boolean;
  isAdminPreviewingFree: boolean;
  isAuthoritativeGrant: boolean;
  grantExpiresAt: number | null;
  grantBillingCycle: 'monthly' | 'annual' | 'comped' | null;
  billingCycle: BillingCycle;
  activeAddonGrants: UserAddonGrant[];
  activeAddonIds: AddonId[];
} {
  const nowMs = options.nowMs ?? Date.now();
  const isSuperAdmin =
    options.userEmail === SUPER_ADMIN_EMAIL && options.emailVerified === true;
  const isAdminPreviewingFree = isSuperAdmin && Boolean(options.adminPreviewAsFree);

  const ent = options.userEntitlement ?? null;
  const grantExpiresAt =
    ent && typeof ent.expiresAt === 'number' && ent.expiresAt > 0 ? ent.expiresAt : null;
  const isAuthoritativeGrant = Boolean(
    ent &&
      ent.tier === 'plus' &&
      ent.status === 'active' &&
      (grantExpiresAt === null || grantExpiresAt > nowMs),
  );

  const activeAddonGrants = isAdminPreviewingFree ? [] : getActiveAddonGrants(ent, nowMs);
  const activeAddonIds = activeAddonGrants.map((g) => g.addonId);

  const trialStarted = Number(preferences.membershipTrialStartedAt) || 0;
  const trialEnds = Number(preferences.membershipTrialEndsAt) || 0;
  const trialUsed = trialStarted > 0;
  const isTrialActive =
    catalog.trialEnabled && trialEnds > nowMs && trialStarted > 0;
  const trialDaysRemaining = isTrialActive
    ? Math.max(1, Math.ceil((trialEnds - nowMs) / (1000 * 60 * 60 * 24)))
    : 0;

  const isPreviewActive =
    catalog.interactivePreviewEnabled && preferences.membershipStatus === 'preview';

  const hasPlusCore = isAdminPreviewingFree
    ? false
    : isSuperAdmin || isAuthoritativeGrant || isTrialActive || isPreviewActive;

  let status: MembershipStatus = 'free';
  if (!isAdminPreviewingFree) {
    if (isAuthoritativeGrant || isSuperAdmin) status = 'plus';
    else if (isTrialActive) status = 'trial';
    else if (isPreviewActive) status = 'preview';
  }

  return {
    effectiveTier: hasPlusCore ? 'premium' : 'free',
    status,
    isTrialActive,
    trialUsed,
    trialDaysRemaining,
    isPreviewActive,
    isSuperAdmin,
    isAdminPreviewingFree,
    isAuthoritativeGrant,
    grantExpiresAt,
    grantBillingCycle: isAuthoritativeGrant && ent ? ent.billingCycle : null,
    billingCycle:
      isAuthoritativeGrant && ent?.billingCycle === 'annual'
        ? 'annual'
        : preferences.membershipBillingCycle === 'annual'
          ? 'annual'
          : 'monthly',
    activeAddonGrants,
    activeAddonIds,
  };
}

function getTodayUtcDateString(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getFeatureFromCatalog(
  catalog: SubscriptionCatalog,
  featureId: string,
): SubscriptionFeatureItem | undefined {
  return (
    catalog.features.find((f) => f.id === featureId) ??
    DEFAULT_SUBSCRIPTION_FEATURES.find((f) => f.id === featureId)
  );
}

export function getAddonFromCatalog(
  catalog: SubscriptionCatalog,
  addonId: AddonId,
): SubscriptionAddonPack | undefined {
  return (
    (catalog.addons ?? []).find((a) => a.id === addonId) ??
    DEFAULT_SUBSCRIPTION_ADDONS.find((a) => a.id === addonId)
  );
}

export interface EvaluateEntitlementOptions extends ResolveMembershipOptions {
  isSignedIn?: boolean;
  todayUsage?: AiDailyUsageRecord | null;
}

export function evaluateFeatureEntitlement(
  featureId: RuntimeControlledFeatureKey,
  catalog: SubscriptionCatalog,
  preferences: UserPreferences,
  progress: ReadingProgress,
  options: EvaluateEntitlementOptions = {},
): FeatureEntitlementResult {
  const feature = getFeatureFromCatalog(catalog, featureId)!;
  const voiceFeature = getFeatureFromCatalog(catalog, 'ai_recitation_voice');
  const membership = resolveEffectiveMembership(preferences, catalog, options);
  const todayUtc = getTodayUtcDateString();
  const isSignedIn = Boolean(options.isSignedIn);

  let usedToday = 0;
  if (options.todayUsage && options.todayUsage.dateKey === todayUtc) {
    if (featureId === 'ai_recitation_tutor') {
      usedToday = options.todayUsage.recitationCount;
    } else if (featureId === 'ai_scholar_qa') {
      usedToday = options.todayUsage.scholarCount;
    } else if (featureId === 'ai_recitation_voice') {
      usedToday = options.todayUsage.voiceCount;
    }
  } else if (isSignedIn) {
    if (featureId === 'ai_recitation_tutor') {
      usedToday = progress.lastAiRecitationDate === todayUtc ? progress.aiRecitationCount || 0 : 0;
    } else if (featureId === 'ai_scholar_qa') {
      usedToday = progress.lastAiScholarDate === todayUtc ? progress.aiScholarCount || 0 : 0;
    } else if (featureId === 'ai_recitation_voice') {
      usedToday =
        progress.lastAiRecitationVoiceDate === todayUtc ? progress.aiRecitationVoiceCount || 0 : 0;
    }
  }

  const hasPlusCore = membership.effectiveTier === 'premium';
  const activeAddonPacks = (catalog.addons ?? DEFAULT_SUBSCRIPTION_ADDONS).filter(
    (pack) => pack.enabled && membership.activeAddonIds.includes(pack.id),
  );
  const activeAddonIds = activeAddonPacks.map((p) => p.id);

  const defaultRecPack: 'plus_core' | AddonId =
    featureId === 'ai_recitation_voice' || featureId === 'ai_recitation_personas'
      ? 'voice_coach'
      : featureId === 'ai_scholar_qa'
        ? hasPlusCore
          ? 'deep_scholar'
          : 'plus_core'
        : hasPlusCore
          ? 'extra_quota'
          : 'plus_core';

  if (!feature.enabled) {
    return {
      featureId,
      enabled: false,
      accessMode: feature.accessMode,
      canUse: false,
      isUnlimited: false,
      dailyLimit: 0,
      usedToday,
      remainingToday: 0,
      effectiveTier: membership.effectiveTier,
      activeAddonIds,
      recommendedPackId: defaultRecPack,
      reason: 'disabled',
    };
  }

  if (featureId === 'ai_recitation_personas' && voiceFeature && !voiceFeature.enabled) {
    return {
      featureId,
      enabled: false,
      accessMode: feature.accessMode,
      canUse: false,
      isUnlimited: false,
      dailyLimit: 0,
      usedToday: 0,
      remainingToday: 0,
      effectiveTier: membership.effectiveTier,
      activeAddonIds,
      recommendedPackId: 'voice_coach',
      reason: 'disabled',
    };
  }

  if (!isSignedIn) {
    const dailyLimit =
      feature.accessMode === 'plus_only'
        ? 0
        : feature.accessMode === 'free_unlimited' || feature.freeDailyQuota >= 999
          ? 999
          : Math.max(1, Math.round(feature.freeDailyQuota));
    return {
      featureId,
      enabled: true,
      accessMode: feature.accessMode,
      canUse: false,
      isUnlimited: false,
      dailyLimit,
      usedToday: 0,
      remainingToday: dailyLimit,
      effectiveTier: 'free',
      activeAddonIds: [],
      recommendedPackId: defaultRecPack,
      reason: 'auth_required',
    };
  }

  // Master membership switch OFF -> all enabled features openly accessible
  if (!catalog.premiumMembershipEnabled) {
    return {
      featureId,
      enabled: true,
      accessMode: 'free_unlimited',
      canUse: true,
      isUnlimited: true,
      dailyLimit: 999,
      usedToday,
      remainingToday: 999,
      effectiveTier: membership.effectiveTier,
      activeAddonIds,
      recommendedPackId: defaultRecPack,
      reason: 'allowed',
    };
  }

  // Verified Super Admin (when not testing Free tier) has full open testing access
  if (membership.isSuperAdmin && !membership.isAdminPreviewingFree) {
    return {
      featureId,
      enabled: true,
      accessMode: feature.accessMode,
      canUse: true,
      isUnlimited: true,
      dailyLimit: 999,
      usedToday,
      remainingToday: 999,
      effectiveTier: 'premium',
      activeAddonIds,
      recommendedPackId: defaultRecPack,
      reason: 'allowed',
    };
  }

  if (feature.accessMode === 'free_unlimited') {
    return {
      featureId,
      enabled: true,
      accessMode: feature.accessMode,
      canUse: true,
      isUnlimited: true,
      dailyLimit: 999,
      usedToday,
      remainingToday: 999,
      effectiveTier: membership.effectiveTier,
      activeAddonIds,
      recommendedPackId: defaultRecPack,
      reason: 'allowed',
    };
  }

  // Voice synthesis & 5 personas strictly require Voice Coach Add-On (matches server enforcement)
  if (featureId === 'ai_recitation_voice' || featureId === 'ai_recitation_personas') {
    const unlockedByAddon = activeAddonPacks.some((pack) =>
      pack.unlockedFeatures.includes(featureId),
    );

    if (!unlockedByAddon) {
      return {
        featureId,
        enabled: true,
        accessMode: 'plus_only',
        canUse: false,
        isUnlimited: false,
        dailyLimit: 0,
        usedToday,
        remainingToday: 0,
        effectiveTier: membership.effectiveTier,
        activeAddonIds,
        recommendedPackId: 'voice_coach',
        reason: 'plus_required',
      };
    }

    const voiceAddonQuota = activeAddonPacks.reduce(
      (sum, pack) => sum + Math.max(0, Math.round(pack.voiceDailyQuota || 0)),
      0,
    );
    const defaultVoiceCap =
      getAddonFromCatalog(catalog, 'voice_coach')?.voiceDailyQuota ?? 20;
    const dailyLimit =
      featureId === 'ai_recitation_personas'
        ? 999
        : Math.max(1, voiceAddonQuota || defaultVoiceCap);

    if (dailyLimit >= 999) {
      return {
        featureId,
        enabled: true,
        accessMode: feature.accessMode,
        canUse: true,
        isUnlimited: true,
        dailyLimit: 999,
        usedToday,
        remainingToday: 999,
        effectiveTier: membership.effectiveTier,
        activeAddonIds,
        recommendedPackId: 'voice_coach',
        reason: 'allowed',
      };
    }

    const remainingToday = Math.max(0, dailyLimit - usedToday);
    return {
      featureId,
      enabled: true,
      accessMode: feature.accessMode,
      canUse: remainingToday > 0,
      isUnlimited: false,
      dailyLimit,
      usedToday,
      remainingToday,
      effectiveTier: membership.effectiveTier,
      activeAddonIds,
      recommendedPackId: 'voice_coach',
      reason: remainingToday > 0 ? 'allowed' : 'quota_reached',
    };
  }

  // Bilingual/Arabic coaching unlocked by Plus Core OR Voice Coach Add-On
  if (featureId === 'ai_recitation_bilingual') {
    const unlockedByAddon = activeAddonPacks.some((pack) =>
      pack.unlockedFeatures.includes('ai_recitation_bilingual'),
    );
    if (!hasPlusCore && !unlockedByAddon) {
      return {
        featureId,
        enabled: true,
        accessMode: 'plus_only',
        canUse: false,
        isUnlimited: false,
        dailyLimit: 0,
        usedToday,
        remainingToday: 0,
        effectiveTier: 'free',
        activeAddonIds,
        recommendedPackId: 'plus_core',
        reason: 'plus_required',
      };
    }
    return {
      featureId,
      enabled: true,
      accessMode: feature.accessMode,
      canUse: true,
      isUnlimited: true,
      dailyLimit: 999,
      usedToday,
      remainingToday: 999,
      effectiveTier: membership.effectiveTier,
      activeAddonIds,
      recommendedPackId: 'plus_core',
      reason: 'allowed',
    };
  }

  // Metered AI Recitation Tutor & AI Scholar Q&A (Base Tier + Active Add-On Deltas)
  const baseLimit = hasPlusCore
    ? Math.max(1, Math.round(feature.plusDailyQuota || feature.freeDailyQuota))
    : Math.max(0, Math.round(feature.freeDailyQuota));

  const addonBonus =
    featureId === 'ai_recitation_tutor'
      ? activeAddonPacks.reduce((s, p) => s + Math.max(0, Math.round(p.recitationDailyBonus || 0)), 0)
      : featureId === 'ai_scholar_qa'
        ? activeAddonPacks.reduce((s, p) => s + Math.max(0, Math.round(p.scholarDailyBonus || 0)), 0)
        : 0;

  const dailyLimit = baseLimit + addonBonus;

  if (dailyLimit <= 0) {
    return {
      featureId,
      enabled: true,
      accessMode: 'plus_only',
      canUse: false,
      isUnlimited: false,
      dailyLimit: 0,
      usedToday,
      remainingToday: 0,
      effectiveTier: membership.effectiveTier,
      activeAddonIds,
      recommendedPackId: defaultRecPack,
      reason: 'plus_required',
    };
  }

  if (dailyLimit >= 999) {
    return {
      featureId,
      enabled: true,
      accessMode: feature.accessMode,
      canUse: true,
      isUnlimited: true,
      dailyLimit: 999,
      usedToday,
      remainingToday: 999,
      effectiveTier: membership.effectiveTier,
      activeAddonIds,
      recommendedPackId: defaultRecPack,
      reason: 'allowed',
    };
  }

  const remainingToday = Math.max(0, dailyLimit - usedToday);
  return {
    featureId,
    enabled: true,
    accessMode: feature.accessMode,
    canUse: remainingToday > 0,
    isUnlimited: false,
    dailyLimit,
    usedToday,
    remainingToday,
    effectiveTier: membership.effectiveTier,
    activeAddonIds,
    recommendedPackId: defaultRecPack,
    reason: remainingToday > 0 ? 'allowed' : 'quota_reached',
  };
}
