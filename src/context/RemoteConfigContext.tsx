import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getDefaultRemoteConfigValues,
  initializeAndFetchRemoteConfig,
  parseBannerJson,
} from '../services/remoteConfigService';
import {
  fetchSystemConfig,
  type SystemConfiguration,
} from '../services/adminConfigService';
import { setOfflineCacheEnabled } from '../services/offlineCache';
import {
  DEFAULT_SUBSCRIPTION_CATALOG,
  fetchSubscriptionCatalog,
  getFeatureFromCatalog,
} from '../services/subscriptionCatalogService';
import type { RemoteConfigValues, SubscriptionCatalog } from '../types/app';

const DISMISSED_BANNERS_KEY = 'noor_al_huda_dismissed_banners_v1';

interface RemoteConfigContextValue {
  config: RemoteConfigValues;
  subscriptionCatalog: SubscriptionCatalog;
  dismissedBannerIds: string[];
  dismissBanner: (id: string) => void;
  refreshConfig: () => Promise<void>;
}

const RemoteConfigContext = createContext<RemoteConfigContextValue | null>(null);

function loadDismissedBannerIds(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_BANNERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(-20)
      : [];
  } catch {
    return [];
  }
}

export function RemoteConfigProvider({ children }: { children: React.ReactNode }) {
  const [baseConfig, setBaseConfig] = useState<RemoteConfigValues>(() =>
    getDefaultRemoteConfigValues(),
  );
  const [adminOverride, setAdminOverride] = useState<SystemConfiguration | null>(null);
  const [remoteCatalog, setRemoteCatalog] = useState<SubscriptionCatalog | null>(null);
  const [dismissedBannerIds, setDismissedBannerIds] = useState<string[]>(() =>
    loadDismissedBannerIds(),
  );

  const refreshConfig = useCallback(async () => {
    const [nextBase, nextGlobal, nextCatalog] = await Promise.all([
      initializeAndFetchRemoteConfig(),
      fetchSystemConfig(),
      fetchSubscriptionCatalog(),
    ]);
    setBaseConfig(nextBase);
    setAdminOverride(nextGlobal);
    setRemoteCatalog(nextCatalog);
  }, []);

  useEffect(() => {
    void refreshConfig();
    if (typeof window === 'undefined') return;
    const handleConfigUpdated = () => {
      void Promise.all([fetchSystemConfig(), fetchSubscriptionCatalog()])
        .then(([nextGlobal, nextCatalog]) => {
          setAdminOverride(nextGlobal);
          setRemoteCatalog(nextCatalog);
        })
        .catch(() => {
          // Keep last valid config on transient refresh errors
        });
    };
    window.addEventListener('noor:remote-config-updated', handleConfigUpdated);
    window.addEventListener('online', handleConfigUpdated);
    return () => {
      window.removeEventListener('noor:remote-config-updated', handleConfigUpdated);
      window.removeEventListener('online', handleConfigUpdated);
    };
  }, [refreshConfig]);

  const subscriptionCatalog = useMemo<SubscriptionCatalog>(() => {
    if (remoteCatalog) {
      return remoteCatalog;
    }
    if (!adminOverride) return DEFAULT_SUBSCRIPTION_CATALOG;

    // Project legacy global flags onto default catalog until subscriptions doc is published
    return {
      ...DEFAULT_SUBSCRIPTION_CATALOG,
      premiumMembershipEnabled: adminOverride.premiumMembershipEnabled,
      features: DEFAULT_SUBSCRIPTION_CATALOG.features.map((f) => {
        if (f.id === 'ai_recitation_tutor') {
          return {
            ...f,
            enabled: adminOverride.aiRecitationEnabled,
            freeDailyQuota: adminOverride.aiRecitationFreeDailyQuota,
            accessMode:
              adminOverride.aiRecitationFreeDailyQuota >= 999
                ? 'free_unlimited'
                : adminOverride.aiRecitationFreeDailyQuota <= 0
                  ? 'plus_only'
                  : 'metered_free_plus_unlimited',
          };
        }
        if (f.id === 'ai_recitation_voice') {
          return { ...f, enabled: adminOverride.aiRecitationVoiceEnabled };
        }
        if (f.id === 'ai_scholar_qa') {
          return { ...f, enabled: adminOverride.aiScholarEnabled };
        }
        return f;
      }),
    };
  }, [remoteCatalog, adminOverride]);

  const config = useMemo<RemoteConfigValues>(() => {
    const adminAnnouncement =
      adminOverride && typeof adminOverride.announcementBannerJson === 'string' && adminOverride.announcementBannerJson.trim()
        ? parseBannerJson(adminOverride.announcementBannerJson, 'announcement')
        : null;

    const merged: RemoteConfigValues = adminOverride
      ? {
          ...baseConfig,
          maintenanceMode: adminOverride.maintenanceMode,
          maintenanceMessage: adminOverride.maintenanceMessage || baseConfig.maintenanceMessage,
          announcementBanner:
            adminOverride.announcementBannerJson && adminOverride.announcementBannerJson.trim()
              ? adminAnnouncement
              : baseConfig.announcementBanner,
          aiScholarEnabled: adminOverride.aiScholarEnabled,
          aiScholarPrimaryModel:
            adminOverride.aiScholarPrimaryModel || baseConfig.aiScholarPrimaryModel,
          aiScholarFallbackModel:
            adminOverride.aiScholarFallbackModel || baseConfig.aiScholarFallbackModel,
          aiScholarThinkingLevel:
            adminOverride.aiScholarThinkingLevel || baseConfig.aiScholarThinkingLevel,
          aiRecitationModel:
            adminOverride.aiRecitationModel || baseConfig.aiRecitationModel,
          wordAudioEnabled: adminOverride.wordAudioEnabled,
          featureFlagWordByWord: adminOverride.featureFlagWordByWord,
          featureFlagOfflineCache: adminOverride.featureFlagOfflineCache,
          aiRecitationEnabled: adminOverride.aiRecitationEnabled,
          aiRecitationVoiceEnabled: adminOverride.aiRecitationVoiceEnabled,
          aiRecitationFreeDailyQuota: adminOverride.aiRecitationFreeDailyQuota,
          premiumMembershipEnabled: adminOverride.premiumMembershipEnabled,
          source: 'remote',
        }
      : { ...baseConfig };

    // Keep legacy scalar flags synchronized with single-source Subscription Catalog
    const recitationFeature = getFeatureFromCatalog(subscriptionCatalog, 'ai_recitation_tutor');
    const voiceFeature = getFeatureFromCatalog(subscriptionCatalog, 'ai_recitation_voice');
    const scholarFeature = getFeatureFromCatalog(subscriptionCatalog, 'ai_scholar_qa');

    return {
      ...merged,
      premiumMembershipEnabled: subscriptionCatalog.premiumMembershipEnabled,
      aiRecitationEnabled: recitationFeature ? recitationFeature.enabled : merged.aiRecitationEnabled,
      aiRecitationVoiceEnabled: voiceFeature ? voiceFeature.enabled : merged.aiRecitationVoiceEnabled,
      aiRecitationFreeDailyQuota: recitationFeature
        ? recitationFeature.freeDailyQuota
        : merged.aiRecitationFreeDailyQuota,
      aiScholarEnabled: scholarFeature ? scholarFeature.enabled : merged.aiScholarEnabled,
    };
  }, [baseConfig, adminOverride, subscriptionCatalog]);

  useEffect(() => {
    setOfflineCacheEnabled(config.featureFlagOfflineCache);
  }, [config.featureFlagOfflineCache]);

  const dismissBanner = useCallback((id: string) => {
    setDismissedBannerIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id].slice(-20);
      try {
        localStorage.setItem(DISMISSED_BANNERS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const contextValue = useMemo<RemoteConfigContextValue>(
    () => ({
      config,
      subscriptionCatalog,
      dismissedBannerIds,
      dismissBanner,
      refreshConfig,
    }),
    [config, subscriptionCatalog, dismissedBannerIds, dismissBanner, refreshConfig],
  );

  return (
    <RemoteConfigContext.Provider value={contextValue}>
      {children}
    </RemoteConfigContext.Provider>
  );
}

export function useRemoteConfig(): RemoteConfigContextValue {
  const ctx = useContext(RemoteConfigContext);
  if (!ctx) {
    throw new Error('useRemoteConfig must be used inside RemoteConfigProvider');
  }
  return ctx;
}
