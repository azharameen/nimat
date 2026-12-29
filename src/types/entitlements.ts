export type MembershipTier = 'free' | 'premium';

export type MembershipStatus = 'free' | 'trial' | 'preview' | 'plus';

export type BillingCycle = 'monthly' | 'annual';

export type FeatureAccessMode = 'free_unlimited' | 'metered_free_plus_unlimited' | 'plus_only';

export type SubscriptionFeatureCategory = 'sacred' | 'ai_tutor' | 'scholar' | 'supporter';

export type RuntimeControlledFeatureKey =
  | 'ai_recitation_tutor'
  | 'ai_recitation_voice'
  | 'ai_recitation_personas'
  | 'ai_recitation_bilingual'
  | 'ai_scholar_qa';

export type EntitlementBillingCycle = 'monthly' | 'annual' | 'comped';

export type AddonId = 'voice_coach' | 'deep_scholar' | 'extra_quota';

export interface UserAddonGrant {
  addonId: AddonId;
  status: 'active' | 'revoked' | 'expired';
  billingCycle: EntitlementBillingCycle;
  expiresAt?: number;
}

export interface SubscriptionAddonPack {
  id: AddonId;
  title: string;
  tagline: string;
  description: string;
  enabled: boolean;
  monthlyPrice: number;
  annualPrice: number;
  monthlyCheckoutUrl: string;
  annualCheckoutUrl: string;
  unlockedFeatures: RuntimeControlledFeatureKey[];
  recitationDailyBonus: number;
  voiceDailyQuota: number;
  scholarDailyBonus: number;
  sortOrder: number;
}

export interface UserEntitlementRecord {
  uid: string;
  email?: string;
  displayName?: string;
  tier: 'free' | 'plus';
  status: 'active' | 'revoked' | 'expired';
  billingCycle: EntitlementBillingCycle;
  expiresAt?: number;
  addons?: UserAddonGrant[];
  note?: string;
  grantedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiDailyUsageRecord {
  dateKey: string;
  recitationCount: number;
  voiceCount: number;
  scholarCount: number;
}

export interface SubscriptionFeatureItem {
  id: string;
  category: SubscriptionFeatureCategory;
  title: string;
  description: string;
  enabled: boolean;
  accessMode: FeatureAccessMode;
  freeDailyQuota: number;
  plusDailyQuota: number;
  freeSummaryOverride: string;
  plusSummaryOverride: string;
  highlightInFreeCard: boolean;
  highlightInPlusCard: boolean;
  showInComparison: boolean;
  lockedFreeForever: boolean;
  sortOrder: number;
}

export interface SignInBenefitItem {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  sortOrder: number;
}

export interface SubscriptionCatalog {
  premiumMembershipEnabled: boolean;
  interactivePreviewEnabled: boolean;
  trialEnabled: boolean;
  trialDays: number;
  currencyCode: string;
  currencySymbol: string;
  monthlyPrice: number;
  annualPrice: number;
  monthlyCheckoutUrl: string;
  annualCheckoutUrl: string;
  promoBanner: string;
  sacredCommitmentText: string;
  freePlanTitle: string;
  freePlanTagline: string;
  plusPlanTitle: string;
  plusPlanTagline: string;
  signInBenefitsTitle: string;
  signInBenefitsSubtitle: string;
  signInBenefits: SignInBenefitItem[];
  features: SubscriptionFeatureItem[];
  addons: SubscriptionAddonPack[];
  updatedAt?: unknown;
}

export interface FeatureEntitlementResult {
  featureId: RuntimeControlledFeatureKey;
  enabled: boolean;
  accessMode: FeatureAccessMode;
  canUse: boolean;
  isUnlimited: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  effectiveTier: MembershipTier;
  activeAddonIds: AddonId[];
  recommendedPackId: 'plus_core' | AddonId;
  reason: 'allowed' | 'disabled' | 'auth_required' | 'plus_required' | 'quota_reached';
}
