import { useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { useRemoteConfig } from '../context/RemoteConfigContext';
import {
  evaluateFeatureEntitlement,
  resolveEffectiveMembership,
} from '../services/subscriptionCatalogService';
import type { FeatureEntitlementResult, RuntimeControlledFeatureKey } from '../types/app';

export function useEntitlements() {
  const {
    state,
    user,
    isSuperAdmin,
    userEntitlement,
    todayAiUsage,
    adminPreviewAsFree,
  } = useApp();
  const { subscriptionCatalog } = useRemoteConfig();

  const isSignedIn = Boolean(user);

  const evalOptions = useMemo(
    () => ({
      userEmail: user?.email ?? null,
      emailVerified: Boolean(user?.emailVerified),
      isSignedIn,
      userEntitlement,
      todayUsage: todayAiUsage,
      adminPreviewAsFree,
    }),
    [
      user?.email,
      user?.emailVerified,
      isSignedIn,
      userEntitlement,
      todayAiUsage,
      adminPreviewAsFree,
    ],
  );

  const membership = useMemo(
    () => resolveEffectiveMembership(state.preferences, subscriptionCatalog, evalOptions),
    [state.preferences, subscriptionCatalog, evalOptions],
  );

  const recitation = useMemo(
    () =>
      evaluateFeatureEntitlement(
        'ai_recitation_tutor',
        subscriptionCatalog,
        state.preferences,
        state.progress,
        evalOptions,
      ),
    [subscriptionCatalog, state.preferences, state.progress, evalOptions],
  );

  const voice = useMemo(
    () =>
      evaluateFeatureEntitlement(
        'ai_recitation_voice',
        subscriptionCatalog,
        state.preferences,
        state.progress,
        evalOptions,
      ),
    [subscriptionCatalog, state.preferences, state.progress, evalOptions],
  );

  const personas = useMemo(
    () =>
      evaluateFeatureEntitlement(
        'ai_recitation_personas',
        subscriptionCatalog,
        state.preferences,
        state.progress,
        evalOptions,
      ),
    [subscriptionCatalog, state.preferences, state.progress, evalOptions],
  );

  const bilingual = useMemo(
    () =>
      evaluateFeatureEntitlement(
        'ai_recitation_bilingual',
        subscriptionCatalog,
        state.preferences,
        state.progress,
        evalOptions,
      ),
    [subscriptionCatalog, state.preferences, state.progress, evalOptions],
  );

  const scholar = useMemo(
    () =>
      evaluateFeatureEntitlement(
        'ai_scholar_qa',
        subscriptionCatalog,
        state.preferences,
        state.progress,
        evalOptions,
      ),
    [subscriptionCatalog, state.preferences, state.progress, evalOptions],
  );

  const getEntitlement = useCallback(
    (featureId: RuntimeControlledFeatureKey): FeatureEntitlementResult => {
      switch (featureId) {
        case 'ai_recitation_tutor':
          return recitation;
        case 'ai_recitation_voice':
          return voice;
        case 'ai_recitation_personas':
          return personas;
        case 'ai_recitation_bilingual':
          return bilingual;
        case 'ai_scholar_qa':
          return scholar;
      }
    },
    [recitation, voice, personas, bilingual, scholar],
  );

  const activeAddonIds = membership.activeAddonIds;
  const hasVoiceCoach =
    (membership.isSuperAdmin && !membership.isAdminPreviewingFree) ||
    activeAddonIds.includes('voice_coach');
  const hasDeepScholar =
    (membership.isSuperAdmin && !membership.isAdminPreviewingFree) ||
    activeAddonIds.includes('deep_scholar');
  const hasExtraQuota =
    (membership.isSuperAdmin && !membership.isAdminPreviewingFree) ||
    activeAddonIds.includes('extra_quota');

  return {
    catalog: subscriptionCatalog,
    membership,
    activeAddonIds,
    hasVoiceCoach,
    hasDeepScholar,
    hasExtraQuota,
    isSignedIn,
    isSuperAdmin,
    userEntitlement,
    todayAiUsage,
    recitation,
    voice,
    personas,
    bilingual,
    scholar,
    getEntitlement,
  };
}
