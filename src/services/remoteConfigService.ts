import {
  fetchAndActivate,
  getBoolean,
  getRemoteConfig,
  getString,
  type RemoteConfig,
} from 'firebase/remote-config';
import type {
  AppTab,
  BannerPayload,
  RemoteConfigValues,
  ScholarModelId,
  ScholarThinkingLevel,
} from '../types/app';
import type { PlatformVersionPolicy } from '../utils/appVersion';
import type { RuntimePlatform } from './nativePlatform';
import { app } from './firebase';

const VALID_TABS: ReadonlySet<string> = new Set<AppTab>([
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
]);

const DEFAULT_PRIMARY_MODEL: ScholarModelId = 'gemini-3.5-flash-lite';
const DEFAULT_FALLBACK_MODEL: ScholarModelId = 'gemini-4-hydrogen';

const DEPRECATED_MODEL_RE = /^(gemini-1\.5-|gemini-2\.0-|gemini-pro$)/i;
const VALID_MODEL_ID_RE = /^gemini-[a-z0-9.-]+$/i;

function sanitizeScholarModel(raw: string, fallback: ScholarModelId): ScholarModelId {
  const trimmed = raw.trim();
  if (!trimmed || DEPRECATED_MODEL_RE.test(trimmed) || !VALID_MODEL_ID_RE.test(trimmed)) {
    return fallback;
  }
  return trimmed as ScholarModelId;
}

const VALID_THINKING_LEVELS: ReadonlySet<string> = new Set<ScholarThinkingLevel>([
  'MINIMAL',
  'LOW',
  'MEDIUM',
  'HIGH',
]);

function resolveSafeThinkingLevel(
  model: ScholarModelId,
  rawThinking: string,
): ScholarThinkingLevel {
  const upper = rawThinking.trim().toUpperCase();
  let level: ScholarThinkingLevel = VALID_THINKING_LEVELS.has(upper)
    ? (upper as ScholarThinkingLevel)
    : model === 'gemini-3.5-flash-lite'
      ? 'MINIMAL'
      : 'LOW';

  // Gemini 4 text models reject MINIMAL; promote to LOW automatically.
  if (level === 'MINIMAL' && /^gemini-4-/i.test(model)) {
    level = 'LOW';
  }
  return level;
}

function getDefaultSeasonalBannerJson(): string {
  const isFriday = new Date().getDay() === 5;
  if (!isFriday) {
    return JSON.stringify({ active: false });
  }
  return JSON.stringify({
    id: 'jumuah_kahf_weekly',
    active: true,
    kind: 'seasonal',
    title: 'Jumu‘ah Reflection — Surah Al-Kahf',
    body: 'It is Friday. Open Surah Al-Kahf (Chapter 18) for weekly recitation and light between the two Fridays.',
    ctaLabel: 'Open Surah Al-Kahf',
    ctaTab: 'quran',
    ctaSurah: 18,
  });
}

const REMOTE_CONFIG_DEFAULTS: Record<string, string | number | boolean> = {
  maintenance_mode: false,
  maintenance_message:
    'Cloud sync and AI Scholar are undergoing brief scheduled maintenance. Your offline Quran, Hadith, and Tasbeeh library remains fully available.',
  announcement_banner_json: JSON.stringify({ active: false }),
  seasonal_banner_json: getDefaultSeasonalBannerJson(),
  ai_scholar_enabled: true,
  ai_scholar_primary_model: DEFAULT_PRIMARY_MODEL,
  ai_scholar_fallback_model: DEFAULT_FALLBACK_MODEL,
  ai_scholar_thinking_level: 'MINIMAL',
  word_audio_enabled: true,
  ai_recitation_enabled: true,
  ai_recitation_voice_enabled: true,
  ai_recitation_free_daily_quota: 5,
  premium_membership_enabled: true,
  curated_events_overlay_json: '[]',
  platform_version_policy_json: '{}',
};

let rcInstance: RemoteConfig | null = null;

export function parseBannerJson(
  rawJson: string,
  expectedKind: 'seasonal' | 'announcement',
): BannerPayload | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<BannerPayload>;
    if (!parsed || parsed.active !== true) return null;
    const title = typeof parsed.title === 'string' ? parsed.title.trim().slice(0, 120) : '';
    const body = typeof parsed.body === 'string' ? parsed.body.trim().slice(0, 280) : '';
    if (!title || !body) return null;

    const id =
      typeof parsed.id === 'string' && parsed.id.trim()
        ? parsed.id.trim().slice(0, 64)
        : `${expectedKind}_${title.slice(0, 24).replace(/\W+/g, '_')}`;

    const ctaLabel =
      typeof parsed.ctaLabel === 'string' && parsed.ctaLabel.trim()
        ? parsed.ctaLabel.trim().slice(0, 40)
        : undefined;

    const ctaTab =
      typeof parsed.ctaTab === 'string' && VALID_TABS.has(parsed.ctaTab)
        ? (parsed.ctaTab as AppTab)
        : undefined;

    const rawSurah = Number(parsed.ctaSurah);
    const ctaSurah =
      Number.isInteger(rawSurah) && rawSurah >= 1 && rawSurah <= 114 ? rawSurah : undefined;

    return {
      id,
      active: true,
      kind: expectedKind,
      title,
      body,
      ctaLabel,
      ctaTab,
      ctaSurah,
    };
  } catch {
    return null;
  }
}

export function getDefaultRemoteConfigValues(): RemoteConfigValues {
  return {
    maintenanceMode: false,
    maintenanceMessage: String(REMOTE_CONFIG_DEFAULTS.maintenance_message),
    announcementBanner: null,
    seasonalBanner: parseBannerJson(getDefaultSeasonalBannerJson(), 'seasonal'),
    aiScholarEnabled: true,
    aiScholarPrimaryModel: DEFAULT_PRIMARY_MODEL,
    aiScholarFallbackModel: DEFAULT_FALLBACK_MODEL,
    aiScholarThinkingLevel: 'MINIMAL',
    aiRecitationModel: DEFAULT_PRIMARY_MODEL,
    wordAudioEnabled: true,
    featureFlagWordByWord: true,
    featureFlagOfflineCache: true,
    aiRecitationEnabled: true,
    aiRecitationVoiceEnabled: true,
    aiRecitationFreeDailyQuota: 5,
    premiumMembershipEnabled: true,
    curatedEventsOverlayJson: '[]',
    platformVersionPolicyJson: '{}',
    source: 'default',
  };
}

function readValuesFromInstance(rc: RemoteConfig, source: 'remote' | 'default'): RemoteConfigValues {
  const maintenanceMode = getBoolean(rc, 'maintenance_mode');
  const maintenanceMessage =
    getString(rc, 'maintenance_message').trim().slice(0, 320) ||
    String(REMOTE_CONFIG_DEFAULTS.maintenance_message);

  const announcementBanner = parseBannerJson(
    getString(rc, 'announcement_banner_json'),
    'announcement',
  );
  const seasonalBanner = parseBannerJson(getString(rc, 'seasonal_banner_json'), 'seasonal');
  const aiScholarEnabled = getBoolean(rc, 'ai_scholar_enabled');

  const aiScholarPrimaryModel = sanitizeScholarModel(
    getString(rc, 'ai_scholar_primary_model'),
    DEFAULT_PRIMARY_MODEL,
  );
  const aiScholarFallbackModel = sanitizeScholarModel(
    getString(rc, 'ai_scholar_fallback_model'),
    DEFAULT_FALLBACK_MODEL,
  );
  const aiScholarThinkingLevel = resolveSafeThinkingLevel(
    aiScholarPrimaryModel,
    getString(rc, 'ai_scholar_thinking_level'),
  );

  const wordAudioEnabled = getBoolean(rc, 'word_audio_enabled');
  const aiRecitationEnabled = getBoolean(rc, 'ai_recitation_enabled');
  const aiRecitationVoiceEnabled = getBoolean(rc, 'ai_recitation_voice_enabled');
  const rawQuota = Number(getString(rc, 'ai_recitation_free_daily_quota'));
  const aiRecitationFreeDailyQuota = Number.isFinite(rawQuota)
    ? Math.max(0, Math.min(999, Math.round(rawQuota)))
    : 5;
  const premiumMembershipEnabled = getBoolean(rc, 'premium_membership_enabled');
  const curatedEventsOverlayJson = getString(rc, 'curated_events_overlay_json').trim() || '[]';
  const platformVersionPolicyJson = getString(rc, 'platform_version_policy_json').trim() || '{}';

  return {
    maintenanceMode,
    maintenanceMessage,
    announcementBanner,
    seasonalBanner,
    aiScholarEnabled,
    aiScholarPrimaryModel,
    aiScholarFallbackModel,
    aiScholarThinkingLevel,
    aiRecitationModel: DEFAULT_PRIMARY_MODEL,
    wordAudioEnabled,
    featureFlagWordByWord: true,
    featureFlagOfflineCache: true,
    aiRecitationEnabled,
    aiRecitationVoiceEnabled,
    aiRecitationFreeDailyQuota,
    premiumMembershipEnabled,
    curatedEventsOverlayJson,
    platformVersionPolicyJson,
    source,
  };
}

export function parsePlatformVersionPolicy(
  rawJson: string | undefined,
  platform: RuntimePlatform,
): PlatformVersionPolicy | null {
  if (!rawJson) return null;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const entry = (parsed as Record<string, unknown>)[platform];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const rec = entry as Record<string, unknown>;
    const latestVersion = typeof rec.latestVersion === 'string' ? rec.latestVersion.trim() : '';
    const minRequiredVersion =
      typeof rec.minRequiredVersion === 'string' ? rec.minRequiredVersion.trim() : '';
    const updateUrl = typeof rec.updateUrl === 'string' ? rec.updateUrl.trim() : '';
    const releaseNotes = typeof rec.releaseNotes === 'string' ? rec.releaseNotes.trim() : undefined;
    if (!latestVersion && !minRequiredVersion) return null;
    return {
      latestVersion: latestVersion || minRequiredVersion,
      minRequiredVersion: minRequiredVersion || '0.0.0',
      updateUrl,
      ...(releaseNotes ? { releaseNotes } : {}),
    };
  } catch {
    return null;
  }
}

export async function initializeAndFetchRemoteConfig(): Promise<RemoteConfigValues> {
  if (typeof window === 'undefined') {
    return getDefaultRemoteConfigValues();
  }
  try {
    if (!rcInstance) {
      rcInstance = getRemoteConfig(app);
      rcInstance.settings = {
        minimumFetchIntervalMillis: import.meta.env.DEV ? 60_000 : 12 * 60 * 60 * 1000,
        fetchTimeoutMillis: 8_000,
      };
      rcInstance.defaultConfig = REMOTE_CONFIG_DEFAULTS;
    }

    await fetchAndActivate(rcInstance);
    return readValuesFromInstance(rcInstance, 'remote');
  } catch {
    if (rcInstance) {
      try {
        return readValuesFromInstance(rcInstance, 'default');
      } catch {
        return getDefaultRemoteConfigValues();
      }
    }
    return getDefaultRemoteConfigValues();
  }
}
