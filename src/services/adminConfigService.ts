import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import {
  db,
  isFirestoreDegraded,
  isInternalAssertionFirestoreError,
  markFirestoreDegraded,
} from './firebase';
import type { ScholarModelId, ScholarThinkingLevel } from '../types/app';

export interface SystemConfiguration {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  aiScholarEnabled: boolean;
  aiScholarPrimaryModel: ScholarModelId;
  aiScholarFallbackModel: ScholarModelId;
  aiScholarThinkingLevel: ScholarThinkingLevel;
  aiRecitationModel: ScholarModelId;
  announcementBannerJson: string;
  wordAudioEnabled: boolean;
  featureFlagWordByWord: boolean;
  featureFlagOfflineCache: boolean;
  aiRecitationEnabled: boolean;
  aiRecitationVoiceEnabled: boolean;
  aiRecitationFreeDailyQuota: number;
  premiumMembershipEnabled: boolean;
  updatedAt?: unknown;
}

export const DEFAULT_SYSTEM_CONFIG: SystemConfiguration = {
  maintenanceMode: false,
  maintenanceMessage:
    'Cloud sync and AI Scholar are undergoing brief scheduled maintenance. Your offline Quran, Hadith, and Tasbeeh library remains fully available.',
  aiScholarEnabled: true,
  aiScholarPrimaryModel: 'gemini-3.5-flash-lite',
  aiScholarFallbackModel: 'gemini-4-hydrogen',
  aiScholarThinkingLevel: 'MINIMAL',
  aiRecitationModel: 'gemini-3.5-flash-lite',
  announcementBannerJson: '',
  wordAudioEnabled: true,
  featureFlagWordByWord: true,
  featureFlagOfflineCache: true,
  aiRecitationEnabled: true,
  aiRecitationVoiceEnabled: true,
  aiRecitationFreeDailyQuota: 5,
  premiumMembershipEnabled: true,
};

const CONFIG_DOC_REF = doc(db, 'system_config', 'global');
let cachedSystemConfig: SystemConfiguration | null = null;

export async function fetchSystemConfig(): Promise<SystemConfiguration> {
  if (isFirestoreDegraded()) {
    return cachedSystemConfig ?? DEFAULT_SYSTEM_CONFIG;
  }
  try {
    const snap = await getDoc(CONFIG_DOC_REF);
    if (snap.exists()) {
      const resolved = { ...DEFAULT_SYSTEM_CONFIG, ...(snap.data() as Partial<SystemConfiguration>) };
      cachedSystemConfig = resolved;
      return resolved;
    }
    cachedSystemConfig = DEFAULT_SYSTEM_CONFIG;
    return DEFAULT_SYSTEM_CONFIG;
  } catch (err) {
    if (isInternalAssertionFirestoreError(err)) {
      markFirestoreDegraded();
    }
    console.warn('Failed to fetch system config from Firestore, falling back to defaults:', err);
    return cachedSystemConfig ?? DEFAULT_SYSTEM_CONFIG;
  }
}

const SAFE_GEMINI_MODEL_RE = /^gemini-[a-z0-9.-]+$/i;
const DEPRECATED_GEMINI_MODEL_RE = /^gemini-(1\.5|2\.0|pro\b)/i;
const ALLOWED_THINKING_LEVELS: ReadonlySet<string> = new Set<ScholarThinkingLevel>([
  'MINIMAL',
  'LOW',
  'MEDIUM',
  'HIGH',
]);

function assertSafeGeminiModel(raw: string, label: string): ScholarModelId {
  const trimmed = raw.trim().slice(0, 80);
  if (!SAFE_GEMINI_MODEL_RE.test(trimmed) || DEPRECATED_GEMINI_MODEL_RE.test(trimmed)) {
    throw new Error(`Invalid or deprecated Gemini model selected for ${label}.`);
  }
  return trimmed as ScholarModelId;
}

export async function fetchSystemConfigStrict(): Promise<SystemConfiguration> {
  if (isFirestoreDegraded()) {
    throw new Error('Firestore is temporarily unavailable. Reload before modifying system settings.');
  }
  try {
    const snap = await getDoc(CONFIG_DOC_REF);
    if (snap.exists()) {
      const resolved = { ...DEFAULT_SYSTEM_CONFIG, ...(snap.data() as Partial<SystemConfiguration>) };
      cachedSystemConfig = resolved;
      return resolved;
    }
    cachedSystemConfig = DEFAULT_SYSTEM_CONFIG;
    return DEFAULT_SYSTEM_CONFIG;
  } catch (err) {
    if (isInternalAssertionFirestoreError(err)) {
      markFirestoreDegraded();
    }
    throw err;
  }
}

export async function saveSystemConfig(patch: Partial<SystemConfiguration>): Promise<void> {
  const current = cachedSystemConfig ?? (await fetchSystemConfigStrict());
  const safeQuota = Number.isFinite(Number(patch.aiRecitationFreeDailyQuota ?? current.aiRecitationFreeDailyQuota))
    ? Math.max(0, Math.min(999, Math.round(Number(patch.aiRecitationFreeDailyQuota ?? current.aiRecitationFreeDailyQuota))))
    : DEFAULT_SYSTEM_CONFIG.aiRecitationFreeDailyQuota;

  const primaryModel = assertSafeGeminiModel(
    String(patch.aiScholarPrimaryModel ?? current.aiScholarPrimaryModel),
    'AI Scholar Primary Model',
  );
  const fallbackModel = assertSafeGeminiModel(
    String(patch.aiScholarFallbackModel ?? current.aiScholarFallbackModel),
    'AI Scholar Fallback Model',
  );
  const recitationModel = assertSafeGeminiModel(
    String(patch.aiRecitationModel ?? current.aiRecitationModel),
    'AI Recitation Model',
  );
  const rawThinking = String(patch.aiScholarThinkingLevel ?? current.aiScholarThinkingLevel)
    .trim()
    .toUpperCase();
  const thinkingLevel: ScholarThinkingLevel = ALLOWED_THINKING_LEVELS.has(rawThinking)
    ? (rawThinking as ScholarThinkingLevel)
    : DEFAULT_SYSTEM_CONFIG.aiScholarThinkingLevel;

  const nextConcrete: SystemConfiguration = {
    maintenanceMode: Boolean(patch.maintenanceMode ?? current.maintenanceMode),
    maintenanceMessage: String(patch.maintenanceMessage ?? current.maintenanceMessage).trim().slice(0, 400),
    aiScholarEnabled: Boolean(patch.aiScholarEnabled ?? current.aiScholarEnabled),
    aiScholarPrimaryModel: primaryModel,
    aiScholarFallbackModel: fallbackModel,
    aiScholarThinkingLevel: thinkingLevel,
    aiRecitationModel: recitationModel,
    announcementBannerJson: String(patch.announcementBannerJson ?? current.announcementBannerJson).trim().slice(0, 800),
    wordAudioEnabled: Boolean(patch.wordAudioEnabled ?? current.wordAudioEnabled),
    featureFlagWordByWord: Boolean(patch.featureFlagWordByWord ?? current.featureFlagWordByWord),
    featureFlagOfflineCache: Boolean(patch.featureFlagOfflineCache ?? current.featureFlagOfflineCache),
    aiRecitationEnabled: Boolean(patch.aiRecitationEnabled ?? current.aiRecitationEnabled),
    aiRecitationVoiceEnabled: Boolean(patch.aiRecitationVoiceEnabled ?? current.aiRecitationVoiceEnabled),
    aiRecitationFreeDailyQuota: safeQuota,
    premiumMembershipEnabled: Boolean(patch.premiumMembershipEnabled ?? current.premiumMembershipEnabled),
  };

  await setDoc(
    CONFIG_DOC_REF,
    {
      ...nextConcrete,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  cachedSystemConfig = nextConcrete;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('noor:remote-config-updated'));
  }
}

export function subscribeSystemConfig(onUpdate: (config: SystemConfiguration) => void): () => void {
  if (isFirestoreDegraded()) {
    onUpdate(cachedSystemConfig ?? DEFAULT_SYSTEM_CONFIG);
    return () => {};
  }
  try {
    return onSnapshot(
      CONFIG_DOC_REF,
      (snap) => {
        if (snap.exists()) {
          const resolved = { ...DEFAULT_SYSTEM_CONFIG, ...(snap.data() as Partial<SystemConfiguration>) };
          cachedSystemConfig = resolved;
          onUpdate(resolved);
        } else {
          cachedSystemConfig = DEFAULT_SYSTEM_CONFIG;
          onUpdate(DEFAULT_SYSTEM_CONFIG);
        }
      },
      (err) => {
        if (isInternalAssertionFirestoreError(err)) {
          markFirestoreDegraded();
        }
        console.warn('System config snapshot error:', err);
      },
    );
  } catch (err) {
    if (isInternalAssertionFirestoreError(err)) {
      markFirestoreDegraded();
    }
    console.warn('Failed to subscribe to system config:', err);
    return () => {};
  }
}
