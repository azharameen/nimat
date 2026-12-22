/**
 * Shared Pure Entitlement Policy (Single Source of Truth for Client + Server)
 *
 * Zero IO, zero Firebase SDK, zero Node built-ins. Imported identically by:
 *   - Client UI / catalog evaluation (`src/services/subscriptionCatalogService.ts`)
 *   - Express server enforcement (`server/entitlementGuard.ts`)
 *
 * Any change to quota resolution, strict add-on gating (e.g. Voice Coach),
 * or super-admin constants takes effect identically across both layers.
 */

export const SUPER_ADMIN_EMAIL = 'azharameen52@gmail.com';

export type SharedAddonId = 'voice_coach' | 'deep_scholar' | 'extra_quota';

export type SharedFeatureKey =
  | 'ai_recitation_tutor'
  | 'ai_recitation_voice'
  | 'ai_recitation_personas'
  | 'ai_recitation_bilingual'
  | 'ai_scholar_qa';

export type SharedAccessMode =
  | 'free_unlimited'
  | 'metered_free_plus_unlimited'
  | 'plus_only';

export type SharedDenyReason =
  | 'allowed'
  | 'disabled'
  | 'plus_required'
  | 'quota_reached';

export const VALID_ADDON_IDS: ReadonlyArray<SharedAddonId> = [
  'voice_coach',
  'deep_scholar',
  'extra_quota',
];

export const RUNTIME_CONTROLLED_FEATURE_IDS: ReadonlySet<string> =
  new Set<SharedFeatureKey>([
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

export interface SharedAddonPolicyRule {
  id: SharedAddonId;
  enabled: boolean;
  unlockedFeatures: ReadonlyArray<string>;
  recitationDailyBonus: number;
  voiceDailyQuota: number;
  scholarDailyBonus: number;
}

export interface SharedFeaturePolicyRule {
  id: SharedFeatureKey;
  enabled: boolean;
  accessMode: SharedAccessMode;
  freeDailyQuota: number;
  plusDailyQuota: number;
}

export interface SharedPolicyEvaluationInput {
  featureId: SharedFeatureKey;
  premiumMembershipEnabled: boolean;
  feature: SharedFeaturePolicyRule;
  /** Needed so pausing Spoken Teacher Voice also pauses Voice Personas */
  voiceFeatureEnabled?: boolean;
  /** Only enabled add-ons that are actively granted to the user */
  activeAddonRules: ReadonlyArray<SharedAddonPolicyRule>;
  /** Fallback voice daily cap if an active pack omits voiceDailyQuota */
  defaultVoiceDailyQuota?: number;
  hasPlusCore: boolean;
  isSuperAdminBypass: boolean;
  usedToday: number;
}

export interface SharedPolicyEvaluationResult {
  allowed: boolean;
  reason: SharedDenyReason;
  isUnlimited: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  recommendedPackId: 'plus_core' | SharedAddonId;
  /** Machine-readable detail key so client & server format appropriate messages */
  detailCode:
    | 'OK'
    | 'FEATURE_PAUSED'
    | 'VOICE_PAUSED'
    | 'VOICE_COACH_REQUIRED'
    | 'PERSONAS_ADDON_REQUIRED'
    | 'BILINGUAL_REQUIRED'
    | 'PLUS_OR_ADDON_REQUIRED'
    | 'VOICE_QUOTA_REACHED'
    | 'DAILY_QUOTA_REACHED';
}

export function resolveRecommendedPack(
  featureId: SharedFeatureKey,
  hasPlusCore: boolean,
): 'plus_core' | SharedAddonId {
  if (featureId === 'ai_recitation_voice' || featureId === 'ai_recitation_personas') {
    return 'voice_coach';
  }
  if (featureId === 'ai_scholar_qa') {
    return hasPlusCore ? 'deep_scholar' : 'plus_core';
  }
  return hasPlusCore ? 'extra_quota' : 'plus_core';
}

export function getUtcDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function evaluateSharedFeaturePolicy(
  input: SharedPolicyEvaluationInput,
): SharedPolicyEvaluationResult {
  const {
    featureId,
    premiumMembershipEnabled,
    feature,
    voiceFeatureEnabled = true,
    activeAddonRules,
    defaultVoiceDailyQuota = 20,
    hasPlusCore,
    isSuperAdminBypass,
    usedToday,
  } = input;

  const recommendedPackId = resolveRecommendedPack(featureId, hasPlusCore);
  const safeUsed = Math.max(0, Math.round(usedToday || 0));

  if (!feature.enabled) {
    return {
      allowed: false,
      reason: 'disabled',
      isUnlimited: false,
      dailyLimit: 0,
      usedToday: safeUsed,
      remainingToday: 0,
      recommendedPackId,
      detailCode: 'FEATURE_PAUSED',
    };
  }

  if (featureId === 'ai_recitation_personas' && !voiceFeatureEnabled) {
    return {
      allowed: false,
      reason: 'disabled',
      isUnlimited: false,
      dailyLimit: 0,
      usedToday: 0,
      remainingToday: 0,
      recommendedPackId: 'voice_coach',
      detailCode: 'VOICE_PAUSED',
    };
  }

  if (!premiumMembershipEnabled || isSuperAdminBypass || feature.accessMode === 'free_unlimited') {
    return {
      allowed: true,
      reason: 'allowed',
      isUnlimited: true,
      dailyLimit: 999,
      usedToday: safeUsed,
      remainingToday: 999,
      recommendedPackId,
      detailCode: 'OK',
    };
  }

  // Voice synthesis & 5 personas strictly require an active Voice Coach Add-On
  if (featureId === 'ai_recitation_voice' || featureId === 'ai_recitation_personas') {
    const unlockedByAddon = activeAddonRules.some((pack) =>
      pack.unlockedFeatures.includes(featureId),
    );
    if (!unlockedByAddon) {
      return {
        allowed: false,
        reason: 'plus_required',
        isUnlimited: false,
        dailyLimit: 0,
        usedToday: safeUsed,
        remainingToday: 0,
        recommendedPackId: 'voice_coach',
        detailCode:
          featureId === 'ai_recitation_voice'
            ? 'VOICE_COACH_REQUIRED'
            : 'PERSONAS_ADDON_REQUIRED',
      };
    }

    const voiceAddonQuota = activeAddonRules.reduce(
      (sum, pack) => sum + Math.max(0, Math.round(pack.voiceDailyQuota || 0)),
      0,
    );
    const dailyLimit =
      featureId === 'ai_recitation_personas'
        ? 999
        : Math.max(1, voiceAddonQuota || defaultVoiceDailyQuota);

    if (dailyLimit >= 999) {
      return {
        allowed: true,
        reason: 'allowed',
        isUnlimited: true,
        dailyLimit: 999,
        usedToday: safeUsed,
        remainingToday: 999,
        recommendedPackId: 'voice_coach',
        detailCode: 'OK',
      };
    }

    const remainingToday = Math.max(0, dailyLimit - safeUsed);
    return {
      allowed: remainingToday > 0,
      reason: remainingToday > 0 ? 'allowed' : 'quota_reached',
      isUnlimited: false,
      dailyLimit,
      usedToday: safeUsed,
      remainingToday,
      recommendedPackId: 'voice_coach',
      detailCode: remainingToday > 0 ? 'OK' : 'VOICE_QUOTA_REACHED',
    };
  }

  // Arabic/Bilingual coaching unlocked by Plus Core OR Voice Coach Add-On
  if (featureId === 'ai_recitation_bilingual') {
    const unlocked =
      hasPlusCore ||
      activeAddonRules.some((pack) => pack.unlockedFeatures.includes(featureId));
    if (!unlocked) {
      return {
        allowed: false,
        reason: 'plus_required',
        isUnlimited: false,
        dailyLimit: 0,
        usedToday: safeUsed,
        remainingToday: 0,
        recommendedPackId: 'plus_core',
        detailCode: 'BILINGUAL_REQUIRED',
      };
    }
    return {
      allowed: true,
      reason: 'allowed',
      isUnlimited: true,
      dailyLimit: 999,
      usedToday: safeUsed,
      remainingToday: 999,
      recommendedPackId: 'plus_core',
      detailCode: 'OK',
    };
  }

  // Metered AI Recitation Tutor & AI Scholar Q&A (Base Tier + Active Add-On Deltas)
  const baseLimit = hasPlusCore
    ? Math.max(1, Math.round(feature.plusDailyQuota || feature.freeDailyQuota))
    : Math.max(0, Math.round(feature.freeDailyQuota));
  const addonBonus =
    featureId === 'ai_recitation_tutor'
      ? activeAddonRules.reduce(
          (sum, pack) => sum + Math.max(0, Math.round(pack.recitationDailyBonus || 0)),
          0,
        )
      : featureId === 'ai_scholar_qa'
        ? activeAddonRules.reduce(
            (sum, pack) => sum + Math.max(0, Math.round(pack.scholarDailyBonus || 0)),
            0,
          )
        : 0;
  const dailyLimit = baseLimit + addonBonus;

  if (dailyLimit <= 0) {
    return {
      allowed: false,
      reason: 'plus_required',
      isUnlimited: false,
      dailyLimit: 0,
      usedToday: safeUsed,
      remainingToday: 0,
      recommendedPackId,
      detailCode: 'PLUS_OR_ADDON_REQUIRED',
    };
  }

  if (dailyLimit >= 999) {
    return {
      allowed: true,
      reason: 'allowed',
      isUnlimited: true,
      dailyLimit: 999,
      usedToday: safeUsed,
      remainingToday: 999,
      recommendedPackId,
      detailCode: 'OK',
    };
  }

  const remainingToday = Math.max(0, dailyLimit - safeUsed);
  return {
    allowed: remainingToday > 0,
    reason: remainingToday > 0 ? 'allowed' : 'quota_reached',
    isUnlimited: false,
    dailyLimit,
    usedToday: safeUsed,
    remainingToday,
    recommendedPackId,
    detailCode: remainingToday > 0 ? 'OK' : 'DAILY_QUOTA_REACHED',
  };
}
