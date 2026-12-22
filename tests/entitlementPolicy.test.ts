import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  evaluateSharedFeaturePolicy,
  getUtcDateKey,
  resolveRecommendedPack,
  RUNTIME_CONTROLLED_FEATURE_IDS,
  SACRED_CORE_LOCKED_IDS,
  SUPER_ADMIN_EMAIL,
  VALID_ADDON_IDS,
  type SharedAddonPolicyRule,
  type SharedFeaturePolicyRule,
} from '../src/shared/entitlementPolicy';
import {
  SUPER_ADMIN_EMAIL as SERVER_SUPER_ADMIN_EMAIL,
  getUtcDateKey as serverGetUtcDateKey,
} from '../server/entitlementGuard';

const VOICE_ADDON: SharedAddonPolicyRule = {
  id: 'voice_coach',
  enabled: true,
  unlockedFeatures: [
    'ai_recitation_voice',
    'ai_recitation_personas',
    'ai_recitation_bilingual',
  ],
  recitationDailyBonus: 10,
  voiceDailyQuota: 20,
  scholarDailyBonus: 0,
};

const EXTRA_QUOTA_ADDON: SharedAddonPolicyRule = {
  id: 'extra_quota',
  enabled: true,
  unlockedFeatures: [],
  recitationDailyBonus: 25,
  voiceDailyQuota: 10,
  scholarDailyBonus: 0,
};

const DEEP_SCHOLAR_ADDON: SharedAddonPolicyRule = {
  id: 'deep_scholar',
  enabled: true,
  unlockedFeatures: [],
  recitationDailyBonus: 0,
  voiceDailyQuota: 0,
  scholarDailyBonus: 40,
};

const BASE_RECITATION_FEATURE: SharedFeaturePolicyRule = {
  id: 'ai_recitation_tutor',
  enabled: true,
  accessMode: 'metered_free_plus_unlimited',
  freeDailyQuota: 3,
  plusDailyQuota: 15,
};

const BASE_VOICE_FEATURE: SharedFeaturePolicyRule = {
  id: 'ai_recitation_voice',
  enabled: true,
  accessMode: 'plus_only',
  freeDailyQuota: 0,
  plusDailyQuota: 0,
};

const BASE_PERSONAS_FEATURE: SharedFeaturePolicyRule = {
  id: 'ai_recitation_personas',
  enabled: true,
  accessMode: 'plus_only',
  freeDailyQuota: 0,
  plusDailyQuota: 0,
};

const BASE_BILINGUAL_FEATURE: SharedFeaturePolicyRule = {
  id: 'ai_recitation_bilingual',
  enabled: true,
  accessMode: 'plus_only',
  freeDailyQuota: 0,
  plusDailyQuota: 0,
};

const BASE_SCHOLAR_FEATURE: SharedFeaturePolicyRule = {
  id: 'ai_scholar_qa',
  enabled: true,
  accessMode: 'metered_free_plus_unlimited',
  freeDailyQuota: 5,
  plusDailyQuota: 30,
};

test('client and server share identical entitlement constants and evaluator source', () => {
  assert.equal(SERVER_SUPER_ADMIN_EMAIL, SUPER_ADMIN_EMAIL);

  const sample = new Date('2026-03-09T23:55:00Z');
  assert.equal(getUtcDateKey(sample), '2026-03-09');
  assert.equal(serverGetUtcDateKey(sample), '2026-03-09');

  const clientSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/services/subscriptionCatalogService.ts'),
    'utf8',
  );
  assert.ok(clientSource.includes("from '../shared/entitlementPolicy'"));
  assert.ok(clientSource.includes('evaluateSharedFeaturePolicy('));
  assert.ok(clientSource.includes('export const getTodayUtcDateString = getSharedUtcDateKey'));
  assert.ok(!clientSource.includes(`'${SUPER_ADMIN_EMAIL}'`), 'SUPER_ADMIN_EMAIL must not be duplicated in client service');

  const serverSource = fs.readFileSync(
    path.resolve(process.cwd(), 'server/entitlementGuard.ts'),
    'utf8',
  );
  assert.ok(serverSource.includes("from '../src/shared/entitlementPolicy.ts'"));
  assert.ok(serverSource.includes('evaluateSharedFeaturePolicy('));
  assert.ok(!serverSource.includes(`'${SUPER_ADMIN_EMAIL}'`), 'SUPER_ADMIN_EMAIL must not be duplicated in server guard');

  const rulesSource = fs.readFileSync(
    path.resolve(process.cwd(), 'firestore.rules'),
    'utf8',
  );
  assert.ok(
    rulesSource.includes(`'${SUPER_ADMIN_EMAIL}'`),
    'firestore.rules SUPER_ADMIN_EMAIL must match src/shared/entitlementPolicy.ts',
  );

  assert.equal(VALID_ADDON_IDS.length, 3);
  assert.equal(RUNTIME_CONTROLLED_FEATURE_IDS.size, 5);
  assert.equal(SACRED_CORE_LOCKED_IDS.size, 4);
});

test('disabled feature is denied even for super admin bypass', () => {
  const res = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_tutor',
    premiumMembershipEnabled: true,
    feature: { ...BASE_RECITATION_FEATURE, enabled: false },
    activeAddonRules: [EXTRA_QUOTA_ADDON],
    hasPlusCore: true,
    isSuperAdminBypass: true,
    usedToday: 0,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.reason, 'disabled');
  assert.equal(res.detailCode, 'FEATURE_PAUSED');
});

test('pausing Spoken Teacher Voice cascades to pause Voice Personas', () => {
  const res = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_personas',
    premiumMembershipEnabled: true,
    feature: BASE_PERSONAS_FEATURE,
    voiceFeatureEnabled: false,
    activeAddonRules: [VOICE_ADDON],
    hasPlusCore: true,
    isSuperAdminBypass: false,
    usedToday: 0,
  });
  assert.equal(res.allowed, false);
  assert.equal(res.reason, 'disabled');
  assert.equal(res.detailCode, 'VOICE_PAUSED');
  assert.equal(res.recommendedPackId, 'voice_coach');
});

test('master switch off, super admin bypass, and free_unlimited grant unlimited access', () => {
  for (const override of [
    { premiumMembershipEnabled: false, isSuperAdminBypass: false, accessMode: 'plus_only' as const },
    { premiumMembershipEnabled: true, isSuperAdminBypass: true, accessMode: 'plus_only' as const },
    { premiumMembershipEnabled: true, isSuperAdminBypass: false, accessMode: 'free_unlimited' as const },
  ]) {
    const res = evaluateSharedFeaturePolicy({
      featureId: 'ai_recitation_voice',
      premiumMembershipEnabled: override.premiumMembershipEnabled,
      feature: { ...BASE_VOICE_FEATURE, accessMode: override.accessMode },
      activeAddonRules: [],
      hasPlusCore: false,
      isSuperAdminBypass: override.isSuperAdminBypass,
      usedToday: 4,
    });
    assert.equal(res.allowed, true);
    assert.equal(res.isUnlimited, true);
    assert.equal(res.detailCode, 'OK');
  }
});

test('voice synthesis & personas strictly require Voice Coach add-on even with Plus Core', () => {
  const deniedVoice = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_voice',
    premiumMembershipEnabled: true,
    feature: BASE_VOICE_FEATURE,
    activeAddonRules: [EXTRA_QUOTA_ADDON],
    hasPlusCore: true,
    isSuperAdminBypass: false,
    usedToday: 0,
  });
  assert.equal(deniedVoice.allowed, false);
  assert.equal(deniedVoice.reason, 'plus_required');
  assert.equal(deniedVoice.detailCode, 'VOICE_COACH_REQUIRED');

  const deniedPersonas = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_personas',
    premiumMembershipEnabled: true,
    feature: BASE_PERSONAS_FEATURE,
    activeAddonRules: [],
    hasPlusCore: true,
    isSuperAdminBypass: false,
    usedToday: 0,
  });
  assert.equal(deniedPersonas.allowed, false);
  assert.equal(deniedPersonas.detailCode, 'PERSONAS_ADDON_REQUIRED');

  const allowedVoice = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_voice',
    premiumMembershipEnabled: true,
    feature: BASE_VOICE_FEATURE,
    activeAddonRules: [VOICE_ADDON, EXTRA_QUOTA_ADDON],
    hasPlusCore: false,
    isSuperAdminBypass: false,
    usedToday: 29,
  });
  assert.equal(allowedVoice.allowed, true);
  assert.equal(allowedVoice.dailyLimit, 30);
  assert.equal(allowedVoice.remainingToday, 1);

  const exhaustedVoice = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_voice',
    premiumMembershipEnabled: true,
    feature: BASE_VOICE_FEATURE,
    activeAddonRules: [VOICE_ADDON],
    hasPlusCore: false,
    isSuperAdminBypass: false,
    usedToday: 20,
  });
  assert.equal(exhaustedVoice.allowed, false);
  assert.equal(exhaustedVoice.reason, 'quota_reached');
  assert.equal(exhaustedVoice.detailCode, 'VOICE_QUOTA_REACHED');
});

test('bilingual coaching unlocks via either Plus Core or Voice Coach add-on', () => {
  const denied = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_bilingual',
    premiumMembershipEnabled: true,
    feature: BASE_BILINGUAL_FEATURE,
    activeAddonRules: [],
    hasPlusCore: false,
    isSuperAdminBypass: false,
    usedToday: 0,
  });
  assert.equal(denied.allowed, false);
  assert.equal(denied.detailCode, 'BILINGUAL_REQUIRED');

  const viaPlus = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_bilingual',
    premiumMembershipEnabled: true,
    feature: BASE_BILINGUAL_FEATURE,
    activeAddonRules: [],
    hasPlusCore: true,
    isSuperAdminBypass: false,
    usedToday: 0,
  });
  assert.equal(viaPlus.allowed, true);
  assert.equal(viaPlus.isUnlimited, true);

  const viaAddon = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_bilingual',
    premiumMembershipEnabled: true,
    feature: BASE_BILINGUAL_FEATURE,
    activeAddonRules: [VOICE_ADDON],
    hasPlusCore: false,
    isSuperAdminBypass: false,
    usedToday: 0,
  });
  assert.equal(viaAddon.allowed, true);
});

test('metered recitation & scholar quotas stack add-on bonuses onto base tier', () => {
  const freeRec = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_tutor',
    premiumMembershipEnabled: true,
    feature: BASE_RECITATION_FEATURE,
    activeAddonRules: [],
    hasPlusCore: false,
    isSuperAdminBypass: false,
    usedToday: 3,
  });
  assert.equal(freeRec.allowed, false);
  assert.equal(freeRec.reason, 'quota_reached');
  assert.equal(freeRec.dailyLimit, 3);
  assert.equal(freeRec.detailCode, 'DAILY_QUOTA_REACHED');

  const plusStackedRec = evaluateSharedFeaturePolicy({
    featureId: 'ai_recitation_tutor',
    premiumMembershipEnabled: true,
    feature: BASE_RECITATION_FEATURE,
    activeAddonRules: [VOICE_ADDON, EXTRA_QUOTA_ADDON],
    hasPlusCore: true,
    isSuperAdminBypass: false,
    usedToday: 40,
  });
  assert.equal(plusStackedRec.allowed, true);
  assert.equal(plusStackedRec.dailyLimit, 50); // 15 + 10 + 25
  assert.equal(plusStackedRec.remainingToday, 10);

  const scholarStacked = evaluateSharedFeaturePolicy({
    featureId: 'ai_scholar_qa',
    premiumMembershipEnabled: true,
    feature: BASE_SCHOLAR_FEATURE,
    activeAddonRules: [DEEP_SCHOLAR_ADDON],
    hasPlusCore: true,
    isSuperAdminBypass: false,
    usedToday: 70,
  });
  assert.equal(scholarStacked.allowed, false);
  assert.equal(scholarStacked.dailyLimit, 70); // 30 + 40
  assert.equal(scholarStacked.reason, 'quota_reached');
});

test('resolveRecommendedPack picks voice_coach, plus_core, or upgrade add-on accurately', () => {
  assert.equal(resolveRecommendedPack('ai_recitation_voice', false), 'voice_coach');
  assert.equal(resolveRecommendedPack('ai_recitation_voice', true), 'voice_coach');
  assert.equal(resolveRecommendedPack('ai_recitation_personas', true), 'voice_coach');
  assert.equal(resolveRecommendedPack('ai_scholar_qa', false), 'plus_core');
  assert.equal(resolveRecommendedPack('ai_scholar_qa', true), 'deep_scholar');
  assert.equal(resolveRecommendedPack('ai_recitation_tutor', false), 'plus_core');
  assert.equal(resolveRecommendedPack('ai_recitation_tutor', true), 'extra_quota');
});
