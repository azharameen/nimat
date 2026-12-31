import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import {
  evaluateSharedFeaturePolicy,
  getUtcDateKey,
  SUPER_ADMIN_EMAIL,
  type SharedPolicyEvaluationResult,
} from '../src/shared/entitlementPolicy.ts';
import { resolveFirebaseServerConfig } from '../src/utils/firebaseEnv.ts';
import {
  createFirebaseTokenVerifier,
  type VerifiedFirebaseUser,
} from './auth/firebaseTokenVerifier.ts';
import {
  createFirestoreDocReader,
  summarizeFirestoreRestError,
} from './entitlements/firestoreRestAdapter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export { getUtcDateKey, SUPER_ADMIN_EMAIL, type VerifiedFirebaseUser };

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig() {
  const cfgPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const parsed = JSON.parse(raw) as FirebaseAppletConfig;
  return resolveFirebaseServerConfig(
    {
      projectId: parsed.projectId,
      firestoreDatabaseId: parsed.firestoreDatabaseId || '(default)',
    },
    process.env,
  );
}

const FIREBASE_CFG = loadFirebaseConfig();
export const ACTIVE_FIREBASE_SERVER_CONFIG = FIREBASE_CFG;
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
  FIREBASE_CFG.projectId,
)}/databases/${encodeURIComponent(FIREBASE_CFG.databaseId)}/documents`;

// ===============================================================
// Google SecureToken X.509 Certificate Cache & JWT Verification
// ===============================================================
const UPSTREAM_FETCH_TIMEOUT_MS = 8_000;
export const verifyFirebaseIdToken = createFirebaseTokenVerifier(FIREBASE_CFG.projectId);

// ===============================================================
// Firestore REST API v1 Helpers (Rules-Enforced, Zero-IAM)
// ===============================================================
const getFirestoreDoc = createFirestoreDocReader(FIRESTORE_BASE);

// ===============================================================
// Server-Side Config, Catalog, Entitlements & Monotonic Usage
// ===============================================================
export type ServerFeatureKey =
  | 'ai_recitation_tutor'
  | 'ai_recitation_voice'
  | 'ai_recitation_personas'
  | 'ai_recitation_bilingual'
  | 'ai_scholar_qa';

export type ServerAccessMode = 'free_unlimited' | 'metered_free_plus_unlimited' | 'plus_only';

export type ServerAddonId = 'voice_coach' | 'deep_scholar' | 'extra_quota';

export interface ServerAddonRule {
  id: ServerAddonId;
  enabled: boolean;
  unlockedFeatures: ServerFeatureKey[];
  recitationDailyBonus: number;
  voiceDailyQuota: number;
  scholarDailyBonus: number;
}

export interface ServerFeatureRule {
  id: ServerFeatureKey;
  enabled: boolean;
  accessMode: ServerAccessMode;
  freeDailyQuota: number;
  plusDailyQuota: number;
}

export interface ServerCatalogPolicy {
  premiumMembershipEnabled: boolean;
  interactivePreviewEnabled: boolean;
  trialEnabled: boolean;
  trialDays: number;
  features: Record<ServerFeatureKey, ServerFeatureRule>;
  addons: Record<ServerAddonId, ServerAddonRule>;
}

export interface ServerGlobalModelConfig {
  maintenanceMode: boolean;
  aiScholarEnabled: boolean;
  aiScholarPrimaryModel: string;
  aiScholarFallbackModel: string;
  aiScholarThinkingLevel: string;
  aiRecitationEnabled: boolean;
  aiRecitationVoiceEnabled: boolean;
  aiRecitationModel: string;
}

export interface ServerDailyUsage {
  dateKey: string;
  recitationCount: number;
  voiceCount: number;
  scholarCount: number;
}

const DEFAULT_FEATURE_RULES: Record<ServerFeatureKey, ServerFeatureRule> = {
  ai_recitation_tutor: {
    id: 'ai_recitation_tutor',
    enabled: true,
    accessMode: 'metered_free_plus_unlimited',
    freeDailyQuota: 3,
    plusDailyQuota: 15,
  },
  ai_recitation_voice: {
    id: 'ai_recitation_voice',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
  },
  ai_recitation_personas: {
    id: 'ai_recitation_personas',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
  },
  ai_recitation_bilingual: {
    id: 'ai_recitation_bilingual',
    enabled: true,
    accessMode: 'plus_only',
    freeDailyQuota: 0,
    plusDailyQuota: 0,
  },
  ai_scholar_qa: {
    id: 'ai_scholar_qa',
    enabled: true,
    accessMode: 'metered_free_plus_unlimited',
    freeDailyQuota: 5,
    plusDailyQuota: 20,
  },
};

const DEFAULT_ADDON_RULES: Record<ServerAddonId, ServerAddonRule> = {
  voice_coach: {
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
  },
  deep_scholar: {
    id: 'deep_scholar',
    enabled: true,
    unlockedFeatures: [],
    recitationDailyBonus: 0,
    voiceDailyQuota: 0,
    scholarDailyBonus: 30,
  },
  extra_quota: {
    id: 'extra_quota',
    enabled: true,
    unlockedFeatures: [],
    recitationDailyBonus: 15,
    voiceDailyQuota: 0,
    scholarDailyBonus: 15,
  },
};

const VALID_ADDON_ID_SET = new Set<string>(['voice_coach', 'deep_scholar', 'extra_quota']);

const DEFAULT_GLOBAL_CONFIG: ServerGlobalModelConfig = {
  maintenanceMode: false,
  aiScholarEnabled: true,
  aiScholarPrimaryModel: 'gemini-3.5-flash-lite',
  aiScholarFallbackModel: 'gemini-4-hydrogen',
  aiScholarThinkingLevel: 'MINIMAL',
  aiRecitationEnabled: true,
  aiRecitationVoiceEnabled: true,
  aiRecitationModel: 'gemini-3.5-flash-lite',
};

const CONFIG_CACHE_TTL_MS = 12_000;
let cachedCatalog: { value: ServerCatalogPolicy; expiresAt: number } | null = null;
let cachedGlobal: { value: ServerGlobalModelConfig; expiresAt: number } | null = null;

export function invalidateServerConfigCache(): void {
  cachedCatalog = null;
  cachedGlobal = null;
}

function parseFeatureRule(
  id: ServerFeatureKey,
  rawList: unknown[],
  fallback: ServerFeatureRule,
): ServerFeatureRule {
  const item = rawList.find(
    (entry): entry is Record<string, unknown> =>
      typeof entry === 'object' && entry !== null && (entry as { id?: unknown }).id === id,
  );
  if (!item) return fallback;

  const rawMode = String(item.accessMode ?? fallback.accessMode);
  const accessMode: ServerAccessMode =
    rawMode === 'free_unlimited' ||
    rawMode === 'metered_free_plus_unlimited' ||
    rawMode === 'plus_only'
      ? rawMode
      : fallback.accessMode;

  const rawFreeQuota = Number(item.freeDailyQuota);
  const freeDailyQuota = Number.isFinite(rawFreeQuota)
    ? Math.max(0, Math.min(999, Math.round(rawFreeQuota)))
    : fallback.freeDailyQuota;

  const rawPlusQuota = Number(item.plusDailyQuota);
  const plusDailyQuota = Number.isFinite(rawPlusQuota)
    ? Math.max(0, Math.min(999, Math.round(rawPlusQuota)))
    : fallback.plusDailyQuota;

  return {
    id,
    enabled: item.enabled !== undefined ? Boolean(item.enabled) : fallback.enabled,
    accessMode,
    freeDailyQuota:
      accessMode === 'free_unlimited' ? 999 : accessMode === 'plus_only' ? 0 : freeDailyQuota,
    plusDailyQuota:
      accessMode === 'free_unlimited' ? 999 : accessMode === 'plus_only' ? 0 : plusDailyQuota,
  };
}

function parseAddonRule(
  id: ServerAddonId,
  rawList: unknown[],
  fallback: ServerAddonRule,
): ServerAddonRule {
  const item = rawList.find(
    (entry): entry is Record<string, unknown> =>
      typeof entry === 'object' && entry !== null && (entry as { id?: unknown }).id === id,
  );
  if (!item) return fallback;

  const recBonus = Number(item.recitationDailyBonus);
  const voiceCap = Number(item.voiceDailyQuota);
  const schBonus = Number(item.scholarDailyBonus);

  return {
    id,
    enabled: item.enabled !== undefined ? Boolean(item.enabled) : fallback.enabled,
    unlockedFeatures: fallback.unlockedFeatures,
    recitationDailyBonus: Number.isFinite(recBonus)
      ? Math.max(0, Math.min(999, Math.round(recBonus)))
      : fallback.recitationDailyBonus,
    voiceDailyQuota: Number.isFinite(voiceCap)
      ? Math.max(0, Math.min(999, Math.round(voiceCap)))
      : fallback.voiceDailyQuota,
    scholarDailyBonus: Number.isFinite(schBonus)
      ? Math.max(0, Math.min(999, Math.round(schBonus)))
      : fallback.scholarDailyBonus,
  };
}

export async function getServerGlobalConfig(): Promise<ServerGlobalModelConfig> {
  const now = Date.now();
  if (cachedGlobal && cachedGlobal.expiresAt > now) {
    return cachedGlobal.value;
  }

  try {
    const doc = await getFirestoreDoc('system_config/global');
    if (doc) {
      const parsed: ServerGlobalModelConfig = {
        maintenanceMode: Boolean(doc.maintenanceMode ?? DEFAULT_GLOBAL_CONFIG.maintenanceMode),
        aiScholarEnabled:
          doc.aiScholarEnabled !== undefined
            ? Boolean(doc.aiScholarEnabled)
            : DEFAULT_GLOBAL_CONFIG.aiScholarEnabled,
        aiScholarPrimaryModel:
          typeof doc.aiScholarPrimaryModel === 'string' && doc.aiScholarPrimaryModel.trim()
            ? doc.aiScholarPrimaryModel.trim()
            : DEFAULT_GLOBAL_CONFIG.aiScholarPrimaryModel,
        aiScholarFallbackModel:
          typeof doc.aiScholarFallbackModel === 'string' && doc.aiScholarFallbackModel.trim()
            ? doc.aiScholarFallbackModel.trim()
            : DEFAULT_GLOBAL_CONFIG.aiScholarFallbackModel,
        aiScholarThinkingLevel:
          typeof doc.aiScholarThinkingLevel === 'string' && doc.aiScholarThinkingLevel.trim()
            ? doc.aiScholarThinkingLevel.trim()
            : DEFAULT_GLOBAL_CONFIG.aiScholarThinkingLevel,
        aiRecitationEnabled:
          doc.aiRecitationEnabled !== undefined
            ? Boolean(doc.aiRecitationEnabled)
            : DEFAULT_GLOBAL_CONFIG.aiRecitationEnabled,
        aiRecitationVoiceEnabled:
          doc.aiRecitationVoiceEnabled !== undefined
            ? Boolean(doc.aiRecitationVoiceEnabled)
            : DEFAULT_GLOBAL_CONFIG.aiRecitationVoiceEnabled,
        aiRecitationModel:
          typeof doc.aiRecitationModel === 'string' && doc.aiRecitationModel.trim()
            ? doc.aiRecitationModel.trim()
            : DEFAULT_GLOBAL_CONFIG.aiRecitationModel,
      };
      cachedGlobal = { value: parsed, expiresAt: now + CONFIG_CACHE_TTL_MS };
      return parsed;
    }
  } catch (err) {
    console.warn('[Server Global Config Fallback]:', err instanceof Error ? err.message : err);
  }

  return DEFAULT_GLOBAL_CONFIG;
}

export async function getServerCatalogPolicy(): Promise<ServerCatalogPolicy> {
  const now = Date.now();
  if (cachedCatalog && cachedCatalog.expiresAt > now) {
    return cachedCatalog.value;
  }

  try {
    const doc = await getFirestoreDoc('system_config/subscriptions');
    if (doc) {
      const rawFeatures = Array.isArray(doc.features) ? doc.features : [];
      const rawAddons = Array.isArray(doc.addons) ? doc.addons : [];
      const rawTrialDays = Number(doc.trialDays);
      const parsed: ServerCatalogPolicy = {
        premiumMembershipEnabled:
          doc.premiumMembershipEnabled !== undefined ? Boolean(doc.premiumMembershipEnabled) : true,
        interactivePreviewEnabled:
          doc.interactivePreviewEnabled !== undefined
            ? Boolean(doc.interactivePreviewEnabled)
            : false,
        trialEnabled: doc.trialEnabled !== undefined ? Boolean(doc.trialEnabled) : false,
        trialDays: Number.isFinite(rawTrialDays)
          ? Math.max(0, Math.min(90, Math.round(rawTrialDays)))
          : 7,
        features: {
          ai_recitation_tutor: parseFeatureRule(
            'ai_recitation_tutor',
            rawFeatures,
            DEFAULT_FEATURE_RULES.ai_recitation_tutor,
          ),
          ai_recitation_voice: parseFeatureRule(
            'ai_recitation_voice',
            rawFeatures,
            DEFAULT_FEATURE_RULES.ai_recitation_voice,
          ),
          ai_recitation_personas: parseFeatureRule(
            'ai_recitation_personas',
            rawFeatures,
            DEFAULT_FEATURE_RULES.ai_recitation_personas,
          ),
          ai_recitation_bilingual: parseFeatureRule(
            'ai_recitation_bilingual',
            rawFeatures,
            DEFAULT_FEATURE_RULES.ai_recitation_bilingual,
          ),
          ai_scholar_qa: parseFeatureRule(
            'ai_scholar_qa',
            rawFeatures,
            DEFAULT_FEATURE_RULES.ai_scholar_qa,
          ),
        },
        addons: {
          voice_coach: parseAddonRule('voice_coach', rawAddons, DEFAULT_ADDON_RULES.voice_coach),
          deep_scholar: parseAddonRule(
            'deep_scholar',
            rawAddons,
            DEFAULT_ADDON_RULES.deep_scholar,
          ),
          extra_quota: parseAddonRule('extra_quota', rawAddons, DEFAULT_ADDON_RULES.extra_quota),
        },
      };
      cachedCatalog = { value: parsed, expiresAt: now + CONFIG_CACHE_TTL_MS };
      return parsed;
    }
  } catch (err) {
    console.warn('[Server Catalog Fallback]:', err instanceof Error ? err.message : err);
  }

  return {
    premiumMembershipEnabled: true,
    interactivePreviewEnabled: false,
    trialEnabled: false,
    trialDays: 7,
    features: { ...DEFAULT_FEATURE_RULES },
    addons: { ...DEFAULT_ADDON_RULES },
  };
}

export interface ServerPlusResolution {
  isPlus: boolean;
  isSuperAdminBypass: boolean;
  activeAddonIds: ServerAddonId[];
  source: 'super_admin' | 'admin_grant' | 'trial' | 'preview' | 'free' | 'admin_test_free';
}

export async function resolveServerPlusStatus(
  user: VerifiedFirebaseUser,
  adminPreviewHeader?: string,
  catalogPolicy?: ServerCatalogPolicy,
): Promise<ServerPlusResolution> {
  // Allow verified Super Admin to explicitly test Free tier enforcement end-to-end
  if (user.isSuperAdmin && adminPreviewHeader?.toLowerCase() === 'free') {
    return {
      isPlus: false,
      isSuperAdminBypass: false,
      activeAddonIds: [],
      source: 'admin_test_free',
    };
  }
  if (user.isSuperAdmin) {
    return {
      isPlus: true,
      isSuperAdminBypass: true,
      activeAddonIds: ['voice_coach', 'deep_scholar', 'extra_quota'],
      source: 'super_admin',
    };
  }

  let activeAddonIds: ServerAddonId[] = [];
  const now = Date.now();

  try {
    const doc = await getFirestoreDoc(
      `user_entitlements/${encodeURIComponent(user.uid)}`,
      user.idToken,
    );
    if (doc) {
      const tier = String(doc.tier || 'free');
      const status = String(doc.status || 'revoked');
      const expiresAt = Number(doc.expiresAt) || 0;
      const isUnexpired = expiresAt === 0 || expiresAt > now;
      const isPlus = tier === 'plus' && status === 'active' && isUnexpired;

      const rawAddons = Array.isArray(doc.addons) ? doc.addons : [];
      for (const item of rawAddons) {
        if (!item || typeof item !== 'object') continue;
        const candidate = item as { addonId?: unknown; status?: unknown; expiresAt?: unknown };
        if (
          typeof candidate.addonId === 'string' &&
          VALID_ADDON_ID_SET.has(candidate.addonId) &&
          candidate.status === 'active'
        ) {
          const exp = Number(candidate.expiresAt) || 0;
          if (exp === 0 || exp > now) {
            const id = candidate.addonId as ServerAddonId;
            if (!activeAddonIds.includes(id)) {
              activeAddonIds.push(id);
            }
          }
        }
      }

      if (isPlus) {
        return {
          isPlus: true,
          isSuperAdminBypass: false,
          activeAddonIds,
          source: 'admin_grant',
        };
      }
    }
  } catch (err) {
    console.warn('[Server Entitlement Check Warning]:', err instanceof Error ? err.message : err);
  }

  // If admin enabled Self-Service Trial or Interactive Preview in catalog, verify profile state
  if (catalogPolicy && (catalogPolicy.trialEnabled || catalogPolicy.interactivePreviewEnabled)) {
    try {
      const profileDoc = await getFirestoreDoc(
        `users/${encodeURIComponent(user.uid)}`,
        user.idToken,
      );
      const prefs =
        profileDoc && typeof profileDoc.preferences === 'object' && profileDoc.preferences !== null
          ? (profileDoc.preferences as Record<string, unknown>)
          : null;

      if (prefs) {
        if (catalogPolicy.trialEnabled && catalogPolicy.trialDays > 0) {
          if (
            isTrialWindowActiveServer(
              prefs.membershipTrialStartedAt,
              prefs.membershipTrialEndsAt,
              catalogPolicy.trialDays,
              now,
            )
          ) {
            return {
              isPlus: true,
              isSuperAdminBypass: false,
              activeAddonIds,
              source: 'trial',
            };
          }
        }

        if (catalogPolicy.interactivePreviewEnabled && prefs.membershipStatus === 'preview') {
          return {
            isPlus: true,
            isSuperAdminBypass: false,
            activeAddonIds,
            source: 'preview',
          };
        }
      }
    } catch (err) {
      console.warn(
        '[Server Trial/Preview Check Warning]:',
        err instanceof Error ? err.message : err,
      );
    }
  }

  return {
    isPlus: false,
    isSuperAdminBypass: false,
    activeAddonIds,
    source: activeAddonIds.length > 0 ? 'admin_grant' : 'free',
  };
}



const TRIAL_CLOCK_SKEW_MS = 300_000; // 5-minute clock-skew allowance

export function isTrialWindowActiveServer(
  rawStartedAt: unknown,
  rawEndsAt: unknown,
  trialDays: number,
  nowMs: number = Date.now(),
): boolean {
  const startedAt = Number(rawStartedAt);
  const endsAt = Number(rawEndsAt);
  if (!Number.isFinite(startedAt) || !Number.isFinite(endsAt)) return false;
  if (!Number.isFinite(trialDays) || trialDays <= 0) return false;
  if (startedAt <= 0 || startedAt > nowMs + TRIAL_CLOCK_SKEW_MS) return false;
  if (endsAt <= nowMs || endsAt <= startedAt) return false;
  const maxWindowMs = trialDays * 86_400_000 + 120_000;
  return endsAt - startedAt <= maxWindowMs;
}

// In-memory floor protects against rapid concurrent bursts and transient Firestore hiccups
const usageFloorCache = new Map<string, ServerDailyUsage>();
const inFlightReservations = new Map<
  string,
  { recitation: number; voice: number; scholar: number }
>();

export function reserveInFlightUsage(
  uid: string,
  dateKey: string,
  delta: { recitation?: number; voice?: number; scholar?: number },
): () => void {
  const key = `${uid}:${dateKey}`;
  const rec = Math.max(0, Math.round(delta.recitation ?? 0));
  const voice = Math.max(0, Math.round(delta.voice ?? 0));
  const scholar = Math.max(0, Math.round(delta.scholar ?? 0));
  const current = inFlightReservations.get(key) ?? { recitation: 0, voice: 0, scholar: 0 };
  inFlightReservations.set(key, {
    recitation: current.recitation + rec,
    voice: current.voice + voice,
    scholar: current.scholar + scholar,
  });

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const active = inFlightReservations.get(key);
    if (!active) return;
    const nextRec = Math.max(0, active.recitation - rec);
    const nextVoice = Math.max(0, active.voice - voice);
    const nextScholar = Math.max(0, active.scholar - scholar);
    if (nextRec === 0 && nextVoice === 0 && nextScholar === 0) {
      inFlightReservations.delete(key);
    } else {
      inFlightReservations.set(key, {
        recitation: nextRec,
        voice: nextVoice,
        scholar: nextScholar,
      });
    }
  };
}

function pruneUsageFloorCache(todayKey: string): void {
  if (usageFloorCache.size <= 500) return;
  for (const [key, val] of usageFloorCache.entries()) {
    if (val.dateKey !== todayKey) {
      usageFloorCache.delete(key);
    }
  }
}

export async function getAuthoritativeDailyUsage(
  user: VerifiedFirebaseUser,
  dateKey: string = getUtcDateKey(),
): Promise<ServerDailyUsage> {
  const cacheKey = `${user.uid}:${dateKey}`;
  const floor = usageFloorCache.get(cacheKey);
  const pending = inFlightReservations.get(cacheKey);
  let recitationCount = floor?.recitationCount ?? 0;
  let voiceCount = floor?.voiceCount ?? 0;
  let scholarCount = floor?.scholarCount ?? 0;

  try {
    const doc = await getFirestoreDoc(
      `users/${encodeURIComponent(user.uid)}/aiUsage/${encodeURIComponent(dateKey)}`,
      user.idToken,
    );
    if (doc) {
      recitationCount = Math.max(recitationCount, Math.max(0, Number(doc.recitationCount) || 0));
      voiceCount = Math.max(voiceCount, Math.max(0, Number(doc.voiceCount) || 0));
      scholarCount = Math.max(scholarCount, Math.max(0, Number(doc.scholarCount) || 0));
    }
  } catch (err) {
    console.warn('[Server Usage Read Warning]:', err instanceof Error ? err.message : err);
  }

  const persisted: ServerDailyUsage = { dateKey, recitationCount, voiceCount, scholarCount };
  usageFloorCache.set(cacheKey, persisted);
  pruneUsageFloorCache(dateKey);

  if (!pending) {
    return persisted;
  }
  return {
    dateKey,
    recitationCount: recitationCount + pending.recitation,
    voiceCount: voiceCount + pending.voice,
    scholarCount: scholarCount + pending.scholar,
  };
}


export async function recordAuthoritativeDailyUsage(
  user: VerifiedFirebaseUser,
  current: ServerDailyUsage,
  delta: { recitation?: number; voice?: number; scholar?: number },
): Promise<ServerDailyUsage> {
  const recDelta = Math.max(0, Math.round(delta.recitation ?? 0));
  const voiceDelta = Math.max(0, Math.round(delta.voice ?? 0));
  const scholarDelta = Math.max(0, Math.round(delta.scholar ?? 0));

  const next: ServerDailyUsage = {
    dateKey: current.dateKey,
    recitationCount: current.recitationCount + recDelta,
    voiceCount: current.voiceCount + voiceDelta,
    scholarCount: current.scholarCount + scholarDelta,
  };

  const cacheKey = `${user.uid}:${current.dateKey}`;
  usageFloorCache.set(cacheKey, next);
  pruneUsageFloorCache(current.dateKey);

  // Persist atomically via Firestore REST :commit transform (increment if exists, else create)
  const documentName = `projects/${FIREBASE_CFG.projectId}/databases/${FIREBASE_CFG.databaseId}/documents/users/${user.uid}/aiUsage/${current.dateKey}`;
  const commitUrl = `${FIRESTORE_BASE}:commit`;

  try {
    const fieldTransforms: Array<Record<string, unknown>> = [
      { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
    ];
    if (recDelta > 0) {
      fieldTransforms.push({ fieldPath: 'recitationCount', increment: { integerValue: String(recDelta) } });
    }
    if (voiceDelta > 0) {
      fieldTransforms.push({ fieldPath: 'voiceCount', increment: { integerValue: String(voiceDelta) } });
    }
    if (scholarDelta > 0) {
      fieldTransforms.push({ fieldPath: 'scholarCount', increment: { integerValue: String(scholarDelta) } });
    }

    const updateResp = await fetch(commitUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user.idToken}`,
      },
      signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
      body: JSON.stringify({
        writes: [
          {
            currentDocument: { exists: true },
            transform: {
              document: documentName,
              fieldTransforms,
            },
          },
        ],
      }),
    });

    if (updateResp.ok) {
      return next;
    }

    const updateErrBody = await updateResp.text().catch(() => '');
    const shouldCreate =
      updateResp.status === 404 ||
      updateErrBody.includes('NOT_FOUND') ||
      updateErrBody.includes('FAILED_PRECONDITION');
    if (!shouldCreate) {
      console.warn(
        '[Server Usage Update Warning]:',
        summarizeFirestoreRestError(updateResp.status, updateErrBody),
      );
      return next;
    }

    // First write of the UTC day: create document monotonically
    const createResp = await fetch(commitUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user.idToken}`,
      },
      signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
      body: JSON.stringify({
        writes: [
          {
            currentDocument: { exists: false },
            update: {
              name: documentName,
              fields: {
                dateKey: { stringValue: current.dateKey },
                ownerId: { stringValue: user.uid },
                recitationCount: { integerValue: String(next.recitationCount) },
                voiceCount: { integerValue: String(next.voiceCount) },
                scholarCount: { integerValue: String(next.scholarCount) },
              },
            },
            updateTransforms: [
              {
                fieldPath: 'updatedAt',
                setToServerValue: 'REQUEST_TIME',
              },
            ],
          },
        ],
      }),
    });

    if (!createResp.ok) {
      const errBody = await createResp.text().catch(() => '');
      console.warn(
        '[Server Usage Commit Warning]:',
        summarizeFirestoreRestError(createResp.status, errBody),
      );
    }
  } catch (err) {
    console.warn('[Server Usage Commit Error]:', err instanceof Error ? err.message : err);
  }

  return next;
}

export interface ServerEntitlementDecision {
  allowed: boolean;
  statusCode: number;
  code: 'OK' | 'FEATURE_DISABLED' | 'PLUS_REQUIRED' | 'QUOTA_REACHED';
  errorMessage: string;
  remainingToday: number;
  dailyLimit: number;
  usedToday: number;
  recommendedPackId: 'plus_core' | ServerAddonId;
}

function formatServerPolicyMessage(
  result: SharedPolicyEvaluationResult,
  isPlus: boolean,
): { statusCode: number; code: ServerEntitlementDecision['code']; errorMessage: string } {
  switch (result.detailCode) {
    case 'OK':
      return { statusCode: 200, code: 'OK', errorMessage: '' };
    case 'FEATURE_PAUSED':
      return {
        statusCode: 503,
        code: 'FEATURE_DISABLED',
        errorMessage: 'This AI feature is currently paused by the administrator.',
      };
    case 'VOICE_PAUSED':
      return {
        statusCode: 503,
        code: 'FEATURE_DISABLED',
        errorMessage: 'Teacher voice synthesis is currently paused by the administrator.',
      };
    case 'VOICE_COACH_REQUIRED':
      return {
        statusCode: 403,
        code: 'PLUS_REQUIRED',
        errorMessage: 'Spoken AI Teacher Voice is part of the modular Voice Coach Add-On.',
      };
    case 'PERSONAS_ADDON_REQUIRED':
      return {
        statusCode: 403,
        code: 'PLUS_REQUIRED',
        errorMessage: 'All 5 teacher voice personas are included in the Voice Coach Add-On.',
      };
    case 'BILINGUAL_REQUIRED':
      return {
        statusCode: 403,
        code: 'PLUS_REQUIRED',
        errorMessage:
          'Arabic and Bilingual recitation coaching requires Plus Core or the Voice Coach Add-On.',
      };
    case 'PLUS_OR_ADDON_REQUIRED':
      return {
        statusCode: 403,
        code: 'PLUS_REQUIRED',
        errorMessage: 'This AI feature requires Nimat Plus Core or a matching Add-On.',
      };
    case 'VOICE_QUOTA_REACHED':
      return {
        statusCode: 429,
        code: 'QUOTA_REACHED',
        errorMessage: `You have used today's ${result.dailyLimit} spoken Voice Coach replies. Written coaching remains available and voice replies reset at 00:00 UTC.`,
      };
    case 'DAILY_QUOTA_REACHED':
      return {
        statusCode: 429,
        code: 'QUOTA_REACHED',
        errorMessage: isPlus
          ? `You have reached today's allowance (${result.dailyLimit}/day). Add an Extra Quota Boost or Deep Scholar pack for higher daily volume, or continue at 00:00 UTC.`
          : `You have reached today's free limit (${result.dailyLimit}/day). Upgrade to Plus Core or add a modular pack for higher daily quotas.`,
      };
  }
}

export function checkFeatureAccessServer(
  featureKey: ServerFeatureKey,
  catalog: ServerCatalogPolicy,
  plusStatus: ServerPlusResolution | boolean,
  usage: ServerDailyUsage,
): ServerEntitlementDecision {
  const resolution: ServerPlusResolution =
    typeof plusStatus === 'boolean'
      ? {
          isPlus: plusStatus,
          isSuperAdminBypass: false,
          activeAddonIds: [],
          source: plusStatus ? 'admin_grant' : 'free',
        }
      : plusStatus;

  const isPlus = resolution.isPlus;
  const activeAddons: ServerAddonRule[] = resolution.activeAddonIds
    .map((id) => catalog.addons[id])
    .filter((pack): pack is ServerAddonRule => Boolean(pack && pack.enabled));

  const rule = catalog.features[featureKey];
  const usedToday =
    featureKey === 'ai_recitation_tutor'
      ? usage.recitationCount
      : featureKey === 'ai_recitation_voice'
        ? usage.voiceCount
        : featureKey === 'ai_scholar_qa'
          ? usage.scholarCount
          : 0;

  const policy = evaluateSharedFeaturePolicy({
    featureId: featureKey,
    premiumMembershipEnabled: catalog.premiumMembershipEnabled,
    feature: rule,
    voiceFeatureEnabled: catalog.features.ai_recitation_voice.enabled,
    activeAddonRules: activeAddons,
    defaultVoiceDailyQuota: 20,
    hasPlusCore: isPlus,
    isSuperAdminBypass: resolution.isSuperAdminBypass,
    usedToday,
  });

  const { statusCode, code, errorMessage } = formatServerPolicyMessage(policy, isPlus);

  return {
    allowed: policy.allowed,
    statusCode,
    code,
    errorMessage,
    remainingToday: policy.remainingToday,
    dailyLimit: policy.dailyLimit,
    usedToday: policy.usedToday,
    recommendedPackId: policy.recommendedPackId,
  };
}
