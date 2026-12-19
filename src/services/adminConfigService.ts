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

/**
 * Snapshot of `system_config/global` captured from the previous project
 * (`studio-8325749739-eefac`) so the verified Super Admin can restore all
 * global flags, AI models, quotas, and the active announcement banner in one click.
 */
export const PREVIOUS_PROJECT_SYSTEM_CONFIG: SystemConfiguration = {
  maintenanceMode: false,
  maintenanceMessage:
    'Cloud sync and AI Scholar are undergoing brief scheduled maintenance. Your offline Quran, Hadith, and Tasbeeh library remains fully available.',
  aiScholarEnabled: true,
  aiScholarPrimaryModel: 'gemini-3.5-flash-lite',
  aiScholarFallbackModel: 'gemini-4-hydrogen',
  aiScholarThinkingLevel: 'MINIMAL',
  aiRecitationModel: 'gemini-3.5-flash-lite',
  announcementBannerJson: JSON.stringify({
    id: 'admin_notice_assaamualaikum',
    active: true,
    kind: 'announcement',
    title: 'Assaamualaikum',
    body: 'Hi, Ramzan is coming, enjoy fasting and remember in duas',
  }),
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

export async function saveSystemConfig(patch: Partial<SystemConfiguration>): Promise<void> {
  const current = cachedSystemConfig ?? (await fetchSystemConfig());
  const safeQuota = Number.isFinite(Number(patch.aiRecitationFreeDailyQuota ?? current.aiRecitationFreeDailyQuota))
    ? Math.max(0, Math.min(999, Math.round(Number(patch.aiRecitationFreeDailyQuota ?? current.aiRecitationFreeDailyQuota))))
    : DEFAULT_SYSTEM_CONFIG.aiRecitationFreeDailyQuota;

  const nextConcrete: SystemConfiguration = {
    maintenanceMode: Boolean(patch.maintenanceMode ?? current.maintenanceMode),
    maintenanceMessage: String(patch.maintenanceMessage ?? current.maintenanceMessage).trim().slice(0, 400),
    aiScholarEnabled: Boolean(patch.aiScholarEnabled ?? current.aiScholarEnabled),
    aiScholarPrimaryModel: (String(patch.aiScholarPrimaryModel ?? current.aiScholarPrimaryModel).trim().slice(0, 80)) as ScholarModelId,
    aiScholarFallbackModel: (String(patch.aiScholarFallbackModel ?? current.aiScholarFallbackModel).trim().slice(0, 80)) as ScholarModelId,
    aiScholarThinkingLevel: (String(patch.aiScholarThinkingLevel ?? current.aiScholarThinkingLevel).trim().slice(0, 20)) as ScholarThinkingLevel,
    aiRecitationModel: (String(patch.aiRecitationModel ?? current.aiRecitationModel).trim().slice(0, 80)) as ScholarModelId,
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
