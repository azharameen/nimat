import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useEntitlements } from '../../hooks/useEntitlements';
import type {
  BillingCycle,
  RecitationFeedbackLanguage,
  RecitationVoiceName,
} from '../../types/app';
import { BottomSheet, Button } from '../ui';
import { SubscriptionPlansView } from './SubscriptionPlansView';

export const MembershipPlanSheet: React.FC = () => {
  const {
    state,
    user,
    signIn,
    updatePreferences,
    setActiveTab,
    membershipModalOpen,
    membershipModalFocusFeatureId,
    setMembershipModalOpen,
    showToast,
  } = useApp();
  const { catalog, membership, activeAddonIds, isSignedIn, isSuperAdmin, recitation, scholar, voice } =
    useEntitlements();

  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    state.preferences.membershipBillingCycle || 'annual',
  );

  const handleChangeBillingCycle = (cycle: BillingCycle) => {
    setBillingCycle(cycle);
    updatePreferences({ membershipBillingCycle: cycle });
  };

  const handleStartTrial = () => {
    if (!isSignedIn || !catalog.trialEnabled || catalog.trialDays <= 0 || membership.trialUsed) {
      return;
    }
    const now = Date.now();
    const endsAt = now + catalog.trialDays * 24 * 60 * 60 * 1000;
    updatePreferences({
      membershipTier: 'premium',
      membershipStatus: 'trial',
      membershipBillingCycle: billingCycle,
      membershipTrialStartedAt: now,
      membershipTrialEndsAt: endsAt,
    });
    showToast({
      title: `${catalog.trialDays}-Day ${catalog.plusPlanTitle} Trial Active`,
      description: 'Higher daily AI Recitation & Scholar quotas and Voice Coach preview unlocked.',
      variant: 'success',
    });
    setMembershipModalOpen(false);
  };

  const handleActivatePreview = () => {
    if (!isSignedIn || !catalog.interactivePreviewEnabled) return;
    updatePreferences({
      membershipTier: 'premium',
      membershipStatus: 'preview',
      membershipBillingCycle: billingCycle,
    });
    showToast({
      title: `${catalog.plusPlanTitle} preview active`,
      description: 'Interactive Plus Core preview unlocked while enabled by the administrator.',
      variant: 'success',
    });
    setMembershipModalOpen(false);
  };

  const handleSwitchToFree = () => {
    if (membership.isAuthoritativeGrant || membership.isSuperAdmin) return;
    updatePreferences({
      membershipTier: 'free',
      membershipStatus: 'free',
    });
    showToast({
      title: `Switched to ${catalog.freePlanTitle}`,
      description: 'Core Quran, Hadith, Tafsir, Salah Log, and Tajweed Mistake Drills stay 100% free.',
      variant: 'info',
    });
    setMembershipModalOpen(false);
  };

  const recitationRemainingLabel = recitation.enabled
    ? !isSignedIn
      ? `AI Recitation Tutor: ${recitation.dailyLimit} free checks/day (Sign in)`
      : recitation.isUnlimited
        ? 'AI Recitation Tutor: Open access'
        : recitation.reason === 'plus_required'
          ? 'AI Recitation Tutor: Plus Core or Add-On required'
          : `AI Recitation Tutor: ${recitation.remainingToday} of ${recitation.dailyLimit} left today`
    : undefined;

  const scholarRemainingLabel = scholar.enabled
    ? !isSignedIn
      ? `AI Scholar Q&A: ${scholar.dailyLimit} free questions/day (Sign in)`
      : scholar.isUnlimited
        ? 'AI Scholar Q&A: Open access'
        : scholar.reason === 'plus_required'
          ? 'AI Scholar Q&A: Plus Core or Add-On required'
          : `AI Scholar Q&A: ${scholar.remainingToday} of ${scholar.dailyLimit} left today`
    : undefined;

  const voiceRemainingLabel = voice.enabled
    ? voice.isUnlimited
      ? 'Teacher Voice TTS: Open access'
      : voice.reason === 'plus_required'
        ? 'Teacher Voice TTS: Available via Voice Coach Add-On'
        : `Teacher Voice TTS: ${voice.remainingToday} of ${voice.dailyLimit} spoken replies left today`
    : undefined;

  const currentStatusText = membership.isAdminPreviewingFree
    ? 'Super Admin (Testing Free Tier)'
    : membership.effectiveTier === 'premium'
      ? membership.isSuperAdmin
        ? `${catalog.plusPlanTitle} (Super Admin)`
        : membership.isAuthoritativeGrant
          ? `${catalog.plusPlanTitle} (Verified Grant)`
          : membership.isTrialActive
            ? `${catalog.plusPlanTitle} (${membership.trialDaysRemaining}d trial left)`
            : membership.isPreviewActive
              ? `${catalog.plusPlanTitle} (Preview)`
              : catalog.plusPlanTitle
      : catalog.freePlanTitle;

  return (
    <BottomSheet
      open={membershipModalOpen}
      onClose={() => setMembershipModalOpen(false)}
      title={`${catalog.freePlanTitle}, ${catalog.plusPlanTitle} & Add-Ons`}
      subtitle="Core sacred texts & mistake drills stay free forever; modular Plus & Add-Ons match your usage"
      maxWidthClass="md:max-w-4xl"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-ink-muted">
            Current plan:{' '}
            <strong className="text-ink font-semibold">
              {currentStatusText}
              {activeAddonIds.length > 0 ? ` + ${activeAddonIds.length} Add-On${activeAddonIds.length === 1 ? '' : 's'}` : ''}
            </strong>
          </span>
          <Button variant="secondary" size="sm" onClick={() => setMembershipModalOpen(false)}>
            Close
          </Button>
        </div>
      }
    >
      <SubscriptionPlansView
        catalog={catalog}
        billingCycle={billingCycle}
        onChangeBillingCycle={handleChangeBillingCycle}
        effectiveTier={membership.effectiveTier}
        membershipStatus={membership.status}
        activeAddonIds={activeAddonIds}
        trialUsed={membership.trialUsed}
        trialDaysRemaining={membership.trialDaysRemaining}
        isPreviewActive={membership.isPreviewActive}
        isSignedIn={isSignedIn}
        userUid={user?.uid ?? null}
        userEmail={user?.email ?? null}
        isSuperAdmin={isSuperAdmin}
        isAdminPreviewingFree={membership.isAdminPreviewingFree}
        isAuthoritativeGrant={membership.isAuthoritativeGrant}
        grantExpiresAt={membership.grantExpiresAt}
        grantBillingCycle={membership.grantBillingCycle}
        focusFeatureId={membershipModalFocusFeatureId}
        recitationRemainingLabel={recitationRemainingLabel}
        scholarRemainingLabel={scholarRemainingLabel}
        voiceRemainingLabel={voiceRemainingLabel}
        recitationVoiceName={state.preferences.recitationVoiceName}
        recitationFeedbackLanguage={state.preferences.recitationFeedbackLanguage}
        onChangeRecitationVoice={(recitationVoiceName: RecitationVoiceName) => {
          updatePreferences({ recitationVoiceName });
          showToast(`Default teacher voice set to ${recitationVoiceName}`);
        }}
        onChangeRecitationLanguage={(recitationFeedbackLanguage: RecitationFeedbackLanguage) => {
          updatePreferences({ recitationFeedbackLanguage });
          showToast('Coaching language updated');
        }}
        onOpenRecitationTutor={() => {
          setMembershipModalOpen(false);
          setActiveTab('recitation');
        }}
        onOpenAiScholar={() => {
          setMembershipModalOpen(false);
          setActiveTab('scholar');
        }}
        onSignIn={() => void signIn()}
        onStartTrial={handleStartTrial}
        onActivatePreview={handleActivatePreview}
        onSwitchToFree={handleSwitchToFree}
      />
    </BottomSheet>
  );
};
