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
  SubscriptionAddonPack,
  SubscriptionCatalog,
  SubscriptionFeatureCategory,
  SubscriptionFeatureItem,
  UserAddonGrant,
  UserEntitlementRecord,
  UserPreferences,
} from '../types/app';
import {
  evaluateSharedFeaturePolicy,
  getUtcDateKey as getSharedUtcDateKey,
  RUNTIME_CONTROLLED_FEATURE_IDS,
  SACRED_CORE_LOCKED_IDS,
  SUPER_ADMIN_EMAIL,
  VALID_ADDON_IDS,
} from '../shared/entitlementPolicy';
import {
  db,
  isFirestoreDegraded,
  isInternalAssertionFirestoreError,
  markFirestoreDegraded,
} from './firebase';

import {
  COMPETITOR_BENCHMARKS,
  type CompetitorBenchmarkRow,
  CURRENCY_PRESETS,
  type CurrencyPreset,
  DEFAULT_SIGN_IN_BENEFITS,
  DEFAULT_SIGN_IN_BENEFITS_SUBTITLE,
  DEFAULT_SIGN_IN_BENEFITS_TITLE,
  DEFAULT_SUBSCRIPTION_ADDONS,
  DEFAULT_SUBSCRIPTION_CATALOG,
  DEFAULT_SUBSCRIPTION_FEATURES,
  resolveLocaleForCurrency,
} from '../data/subscriptionCatalogDefaults';

export {
  COMPETITOR_BENCHMARKS,
  type CompetitorBenchmarkRow,
  CURRENCY_PRESETS,
  type CurrencyPreset,
  DEFAULT_SIGN_IN_BENEFITS,
  DEFAULT_SIGN_IN_BENEFITS_SUBTITLE,
  DEFAULT_SIGN_IN_BENEFITS_TITLE,
  DEFAULT_SUBSCRIPTION_ADDONS,
  DEFAULT_SUBSCRIPTION_CATALOG,
  DEFAULT_SUBSCRIPTION_FEATURES,
  resolveLocaleForCurrency,
  RUNTIME_CONTROLLED_FEATURE_IDS,
  SACRED_CORE_LOCKED_IDS,
  SUPER_ADMIN_EMAIL,
  VALID_ADDON_IDS,
};

const SUBSCRIPTIONS_DOC_REF = doc(db, 'system_config', 'subscriptions');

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

  const trialEnabled =
    raw?.trialEnabled !== undefined
      ? Boolean(raw.trialEnabled)
      : DEFAULT_SUBSCRIPTION_CATALOG.trialEnabled;

  return {
    premiumMembershipEnabled:
      raw?.premiumMembershipEnabled !== undefined
        ? Boolean(raw.premiumMembershipEnabled)
        : DEFAULT_SUBSCRIPTION_CATALOG.premiumMembershipEnabled,
    interactivePreviewEnabled:
      raw?.interactivePreviewEnabled !== undefined
        ? Boolean(raw.interactivePreviewEnabled)
        : DEFAULT_SUBSCRIPTION_CATALOG.interactivePreviewEnabled,
    trialEnabled,
    trialDays: clampNumber(
      raw?.trialDays,
      trialEnabled ? 1 : 0,
      90,
      DEFAULT_SUBSCRIPTION_CATALOG.trialDays,
      0,
    ),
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

export async function fetchSubscriptionCatalogStrict(): Promise<SubscriptionCatalog> {
  if (isFirestoreDegraded()) {
    throw new Error('Firestore is temporarily unavailable. Reload before editing or publishing the catalog.');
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
    throw err;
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
    typeof options.userEmail === 'string' &&
    options.userEmail.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() &&
    options.emailVerified === true;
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
    catalog.trialEnabled &&
    trialStarted > 0 &&
    trialStarted <= nowMs + 300_000 &&
    trialEnds > nowMs;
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

export const getTodayUtcDateString = getSharedUtcDateKey;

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

  const defaultVoiceCap =
    getAddonFromCatalog(catalog, 'voice_coach')?.voiceDailyQuota ?? 20;

  if (!isSignedIn) {
    const baseResult = evaluateSharedFeaturePolicy({
      featureId,
      premiumMembershipEnabled: catalog.premiumMembershipEnabled,
      feature: { ...feature, id: featureId },
      voiceFeatureEnabled: voiceFeature?.enabled ?? true,
      activeAddonRules: [],
      defaultVoiceDailyQuota: defaultVoiceCap,
      hasPlusCore: false,
      isSuperAdminBypass: false,
      usedToday: 0,
    });
    if (!baseResult.allowed && baseResult.reason === 'disabled') {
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
        recommendedPackId: baseResult.recommendedPackId,
        reason: 'disabled',
      };
    }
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
      recommendedPackId: baseResult.recommendedPackId,
      reason: 'auth_required',
    };
  }

  const isSuperAdminBypass = membership.isSuperAdmin && !membership.isAdminPreviewingFree;
  const policyResult = evaluateSharedFeaturePolicy({
    featureId,
    premiumMembershipEnabled: catalog.premiumMembershipEnabled,
    feature: { ...feature, id: featureId },
    voiceFeatureEnabled: voiceFeature?.enabled ?? true,
    activeAddonRules: activeAddonPacks,
    defaultVoiceDailyQuota: defaultVoiceCap,
    hasPlusCore,
    isSuperAdminBypass,
    usedToday,
  });

  const effectiveAccessMode: FeatureAccessMode =
    !catalog.premiumMembershipEnabled && policyResult.allowed
      ? 'free_unlimited'
      : policyResult.reason === 'plus_required'
        ? 'plus_only'
        : feature.accessMode;

  return {
    featureId,
    enabled: policyResult.reason !== 'disabled',
    accessMode: effectiveAccessMode,
    canUse: policyResult.allowed,
    isUnlimited: policyResult.isUnlimited,
    dailyLimit: policyResult.dailyLimit,
    usedToday: policyResult.usedToday,
    remainingToday: policyResult.remainingToday,
    effectiveTier: isSuperAdminBypass ? 'premium' : membership.effectiveTier,
    activeAddonIds,
    recommendedPackId: policyResult.recommendedPackId,
    reason: policyResult.reason,
  };
}
