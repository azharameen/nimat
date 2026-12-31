import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  isTrialWindowActiveServer,
  reserveInFlightUsage,
} from '../server/entitlementGuard.ts';
import { sanitizeRecitationFeedback } from '../server/routes/aiRecitation.ts';
import { resolveSafePairingOrigin } from '../server/tvPairing.ts';
import {
  DEFAULT_SUBSCRIPTION_CATALOG,
  SUPER_ADMIN_EMAIL,
  resolveEffectiveMembership,
  sanitizeSubscriptionCatalog,
} from '../src/services/subscriptionCatalogService.ts';
import {
  VALID_UID_RE,
  markAddonsRevoked,
} from '../src/services/entitlementService.ts';
import { createDefaultState } from '../src/services/localStateStorage.ts';

test('isTrialWindowActiveServer enforces valid active window and rejects forged bounds', () => {
  const now = 1_760_000_000_000;
  const day = 86_400_000;

  assert.equal(
    isTrialWindowActiveServer(now - day, now + 6 * day, 7, now),
    true,
  );
  // Future-dated start beyond 5-minute clock skew
  assert.equal(
    isTrialWindowActiveServer(now + 10 * 60_000, now + 7 * day, 7, now),
    false,
  );
  // Expired trial
  assert.equal(
    isTrialWindowActiveServer(now - 8 * day, now - 1000, 7, now),
    false,
  );
  // Overlong forged window
  assert.equal(
    isTrialWindowActiveServer(now - 1000, now + 30 * day, 7, now),
    false,
  );
  // Inverted / NaN / zero trialDays
  assert.equal(isTrialWindowActiveServer(now, now - 1000, 7, now), false);
  assert.equal(isTrialWindowActiveServer(NaN, now + day, 7, now), false);
  assert.equal(isTrialWindowActiveServer(now - 1000, now + day, 0, now), false);
});

test('reserveInFlightUsage releases cleanly and is idempotent on double release', () => {
  const release = reserveInFlightUsage('test-uid-audit', '2026-12-31', {
    scholar: 1,
    recitation: 2,
  });
  assert.doesNotThrow(() => {
    release();
    release();
  });
});

test('resolveSafePairingOrigin allows trusted hosts and rejects spoofed Host headers', () => {
  assert.equal(
    resolveSafePairingOrigin('evil.example.com', 'https', undefined, undefined),
    'https://nimat-ai.web.app',
  );
  assert.equal(
    resolveSafePairingOrigin('evil.example.com', 'https', 'https://custom.nimat.app/path', undefined),
    'https://custom.nimat.app',
  );
  assert.equal(
    resolveSafePairingOrigin('localhost:3000', 'http', undefined, undefined),
    'http://localhost:3000',
  );
  assert.equal(
    resolveSafePairingOrigin(
      'staging.nimat.app',
      'https',
      undefined,
      'https://staging.nimat.app, https://beta.nimat.app',
    ),
    'https://staging.nimat.app',
  );
  assert.equal(
    resolveSafePairingOrigin('evil.example.com:8080', 'http', undefined, 'https://staging.nimat.app'),
    'https://nimat-ai.web.app',
  );
});

test('sanitizeRecitationFeedback clamps scores, allowlists enums, and caps corrections', () => {
  const rawCorrections = Array.from({ length: 25 }, (_, i) => ({
    word: `word-${i}`,
    category: i % 2 === 0 ? 'makharij' : 'bogus_category',
    issue: 'Issue text',
    tip: 'Tip text',
  }));
  const cleaned = sanitizeRecitationFeedback({
    verdict: 'Injected Verdict',
    overallScore: 150,
    tajweedScore: -20,
    makharijScore: 'not-a-number',
    fluencyScore: 84.6,
    corrections: rawCorrections,
  });
  assert.equal(cleaned.verdict, 'Needs Practice');
  assert.equal(cleaned.overallScore, 100);
  assert.equal(cleaned.tajweedScore, 0);
  assert.equal(cleaned.makharijScore, 0);
  assert.equal(cleaned.fluencyScore, 85);
  assert.equal(cleaned.corrections.length, 15);
  assert.equal(cleaned.corrections[0]?.category, 'makharij');
  assert.equal(cleaned.corrections[1]?.category, 'tajweed');
});

test('markAddonsRevoked sets every active add-on grant to revoked and preserves valid IDs', () => {
  const revoked = markAddonsRevoked([
    { addonId: 'voice_coach', status: 'active', billingCycle: 'monthly', expiresAt: 0 },
    { addonId: 'deep_scholar', status: 'active', billingCycle: 'annual', expiresAt: 1_900_000_000_000 },
    { addonId: 'invalid_pack', status: 'active', billingCycle: 'comped', expiresAt: 0 },
  ]);
  assert.equal(revoked.length, 2);
  assert.ok(revoked.every((g) => g.status === 'revoked'));
  assert.deepEqual(
    revoked.map((g) => g.addonId),
    ['voice_coach', 'deep_scholar'],
  );
  assert.equal(VALID_UID_RE.test('abc_123-XYZ'), true);
  assert.equal(VALID_UID_RE.test('bad/uid'), false);
  assert.equal(VALID_UID_RE.test('has space'), false);
  assert.equal(VALID_UID_RE.test(''), false);
});

test('resolveEffectiveMembership handles case-insensitive super admin email and rejects future-dated trial', () => {
  const now = 1_760_000_000_000;
  const day = 86_400_000;
  const basePrefs = createDefaultState().preferences;
  const catalog = sanitizeSubscriptionCatalog({
    ...DEFAULT_SUBSCRIPTION_CATALOG,
    trialEnabled: true,
    trialDays: 0,
  });
  assert.equal(catalog.trialDays, 1);

  const adminRes = resolveEffectiveMembership(basePrefs, catalog, {
    userEmail: `  ${SUPER_ADMIN_EMAIL.toUpperCase()}  `,
    emailVerified: true,
    nowMs: now,
  });
  assert.equal(adminRes.isSuperAdmin, true);
  assert.equal(adminRes.effectiveTier, 'premium');

  const unverifiedAdmin = resolveEffectiveMembership(basePrefs, catalog, {
    userEmail: SUPER_ADMIN_EMAIL,
    emailVerified: false,
    nowMs: now,
  });
  assert.equal(unverifiedAdmin.isSuperAdmin, false);

  const futureTrial = resolveEffectiveMembership(
    {
      ...basePrefs,
      membershipTrialStartedAt: now + 60 * 60_000,
      membershipTrialEndsAt: now + 7 * day,
    },
    catalog,
    { nowMs: now },
  );
  assert.equal(futureTrial.isTrialActive, false);
  assert.equal(futureTrial.effectiveTier, 'free');
});

test('static security invariants for voice unlock parity and TV pairing device schema', () => {
  const plansView = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/recitation/SubscriptionPlansView.tsx'),
    'utf8',
  );
  const voiceBlock = plansView.match(/const hasVoiceUnlocked =[\s\S]*?;/);
  assert.ok(voiceBlock, 'hasVoiceUnlocked declaration must exist');
  assert.ok(!voiceBlock[0].includes("membershipStatus === 'trial'"));
  assert.ok(!voiceBlock[0].includes('isPreviewActive'));

  const tvPairing = fs.readFileSync(path.resolve(process.cwd(), 'server/tvPairing.ts'), 'utf8');
  assert.ok(tvPairing.includes("syncTransport: 'tv_paired_channel'"));
  assert.ok(tvPairing.includes("pairingMode: schedule.displayMode === 'masjid' ? 'masjid_tv' : 'household_tv'"));
  assert.ok(tvPairing.includes("connectionState: 'synced_cached'"));
  assert.ok(!tvPairing.includes("x-forwarded-for"));

  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.ok(rules.includes('request.auth.token.email.lower()'));
  assert.ok(rules.includes('request.time.toMillis() + 300000'));
});
