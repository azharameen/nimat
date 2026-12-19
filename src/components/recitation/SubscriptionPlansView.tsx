import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowSquareOut,
  Check,
  Clock,
  Copy,
  Lock,
  Microphone,
  ShieldCheck,
  SignIn,
  Sparkle,
  SpeakerHigh,
} from '@phosphor-icons/react';
import {
  RECITATION_LANGUAGE_OPTIONS,
  RECITATION_VOICE_OPTIONS,
} from '../../services/recitationService';
import {
  COMPETITOR_BENCHMARKS,
  DEFAULT_SUBSCRIPTION_ADDONS,
  calculateAnnualSavings,
  formatPlanPrice,
  getFeatureFromCatalog,
  isValidHttpsUrl,
  resolveFeatureComparisonLabels,
} from '../../services/subscriptionCatalogService';
import type {
  AddonId,
  BillingCycle,
  MembershipStatus,
  MembershipTier,
  RecitationFeedbackLanguage,
  RecitationVoiceName,
  SubscriptionAddonPack,
  SubscriptionCatalog,
  SubscriptionFeatureItem,
} from '../../types/app';
import { Button, SegmentedTabs } from '../ui';
import { SignInBenefitsCard } from './SignInBenefitsCard';

export interface SubscriptionPlansViewProps {
  catalog: SubscriptionCatalog;
  billingCycle: BillingCycle;
  onChangeBillingCycle: (cycle: BillingCycle) => void;
  effectiveTier?: MembershipTier;
  membershipStatus?: MembershipStatus;
  activeAddonIds?: AddonId[];
  trialUsed?: boolean;
  trialDaysRemaining?: number;
  isPreviewActive?: boolean;
  isSignedIn?: boolean;
  userUid?: string | null;
  userEmail?: string | null;
  isSuperAdmin?: boolean;
  isAdminPreviewingFree?: boolean;
  isAuthoritativeGrant?: boolean;
  grantExpiresAt?: number | null;
  grantBillingCycle?: 'monthly' | 'annual' | 'comped' | null;
  focusFeatureId?: string | null;
  recitationRemainingLabel?: string;
  scholarRemainingLabel?: string;
  voiceRemainingLabel?: string;
  recitationVoiceName?: RecitationVoiceName;
  recitationFeedbackLanguage?: RecitationFeedbackLanguage;
  isAdminPreview?: boolean;
  onChangeRecitationVoice?: (voice: RecitationVoiceName) => void;
  onChangeRecitationLanguage?: (lang: RecitationFeedbackLanguage) => void;
  onOpenRecitationTutor?: () => void;
  onOpenAiScholar?: () => void;
  onSignIn?: () => void;
  onStartTrial?: () => void;
  onActivatePreview?: () => void;
  onSwitchToFree?: () => void;
}

function getAddonQuotaSummary(pack: SubscriptionAddonPack): string {
  const parts: string[] = [];
  if (pack.recitationDailyBonus > 0) {
    parts.push(`+${pack.recitationDailyBonus} Recitations/day`);
  }
  if (pack.voiceDailyQuota > 0) {
    parts.push(`${pack.voiceDailyQuota} Spoken TTS/day`);
  }
  if (pack.scholarDailyBonus > 0) {
    parts.push(`+${pack.scholarDailyBonus} Scholar Q&As/day`);
  }
  if (pack.id === 'voice_coach') {
    parts.push('5 Personas · Bilingual');
  } else if (pack.id === 'deep_scholar') {
    parts.push('Balagah, Root & Fiqh Mode');
  }
  return parts.join(' · ');
}

export const SubscriptionPlansView: React.FC<SubscriptionPlansViewProps> = ({
  catalog,
  billingCycle,
  onChangeBillingCycle,
  effectiveTier = 'free',
  membershipStatus = 'free',
  activeAddonIds = [],
  trialUsed = false,
  trialDaysRemaining = 0,
  isPreviewActive = false,
  isSignedIn = false,
  userUid = null,
  userEmail = null,
  isSuperAdmin = false,
  isAdminPreviewingFree = false,
  isAuthoritativeGrant = false,
  grantExpiresAt = null,
  grantBillingCycle = null,
  focusFeatureId = null,
  recitationRemainingLabel,
  scholarRemainingLabel,
  voiceRemainingLabel,
  recitationVoiceName = 'Kore',
  recitationFeedbackLanguage = 'english',
  isAdminPreview = false,
  onChangeRecitationVoice,
  onChangeRecitationLanguage,
  onOpenRecitationTutor,
  onOpenAiScholar,
  onSignIn,
  onStartTrial,
  onActivatePreview,
  onSwitchToFree,
}) => {
  const [copiedUid, setCopiedUid] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const isPlus = effectiveTier === 'premium';
  const addonsList = useMemo(
    () =>
      [...(catalog.addons?.length ? catalog.addons : DEFAULT_SUBSCRIPTION_ADDONS)].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      ),
    [catalog.addons],
  );

  // Interactive Modular Builder state
  const [builderIncludePlusCore, setBuilderIncludePlusCore] = useState<boolean>(!isPlus);
  const [builderSelectedAddons, setBuilderSelectedAddons] = useState<AddonId[]>(() => {
    if (focusFeatureId === 'voice_coach' || focusFeatureId === 'ai_recitation_voice' || focusFeatureId === 'ai_recitation_personas') {
      return ['voice_coach'];
    }
    if (focusFeatureId === 'deep_scholar') {
      return ['deep_scholar'];
    }
    if (focusFeatureId === 'extra_quota') {
      return ['extra_quota'];
    }
    return [];
  });

  useEffect(() => {
    if (focusFeatureId === 'voice_coach' || focusFeatureId === 'ai_recitation_voice' || focusFeatureId === 'ai_recitation_personas') {
      setBuilderSelectedAddons((prev) => (prev.includes('voice_coach') ? prev : [...prev, 'voice_coach']));
    } else if (focusFeatureId === 'deep_scholar') {
      setBuilderSelectedAddons((prev) => (prev.includes('deep_scholar') ? prev : [...prev, 'deep_scholar']));
    } else if (focusFeatureId === 'extra_quota') {
      setBuilderSelectedAddons((prev) => (prev.includes('extra_quota') ? prev : [...prev, 'extra_quota']));
    } else if (focusFeatureId === 'plus_core') {
      setBuilderIncludePlusCore(true);
    }
  }, [focusFeatureId]);

  const toggleBuilderAddon = (id: AddonId) => {
    setBuilderSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const savings = useMemo(
    () => calculateAnnualSavings(catalog.monthlyPrice, catalog.annualPrice),
    [catalog.monthlyPrice, catalog.annualPrice],
  );

  const voiceFeature = useMemo(
    () => getFeatureFromCatalog(catalog, 'ai_recitation_voice'),
    [catalog],
  );
  const recitationFeature = useMemo(
    () => getFeatureFromCatalog(catalog, 'ai_recitation_tutor'),
    [catalog],
  );
  const scholarFeature = useMemo(
    () => getFeatureFromCatalog(catalog, 'ai_scholar_qa'),
    [catalog],
  );

  const sortedFeatures = useMemo(
    () => [...catalog.features].sort((a, b) => a.sortOrder - b.sortOrder),
    [catalog.features],
  );

  const freeCardItems = useMemo(() => {
    return sortedFeatures
      .filter((f) => f.enabled && f.highlightInFreeCard)
      .slice(0, 6)
      .map((f) => {
        const labels = resolveFeatureComparisonLabels(f, catalog, voiceFeature);
        const suffix =
          f.lockedFreeForever || labels.freeLabel === 'Included Forever'
            ? ''
            : ` — ${labels.freeLabel}`;
        return { id: f.id, text: `${f.title}${suffix}` };
      });
  }, [sortedFeatures, catalog, voiceFeature]);

  const plusCardItems = useMemo(() => {
    return sortedFeatures
      .filter((f) => f.enabled && f.highlightInPlusCard)
      .slice(0, 6)
      .map((f) => {
        const labels = resolveFeatureComparisonLabels(f, catalog, voiceFeature);
        const suffix =
          labels.plusLabel && labels.plusLabel !== 'Unlimited'
            ? ` — ${labels.plusLabel}`
            : '';
        return { id: f.id, text: `${f.title}${suffix}` };
      });
  }, [sortedFeatures, catalog, voiceFeature]);

  const comparisonGroups = useMemo(() => {
    const visible = sortedFeatures.filter((f) => f.showInComparison);
    const sacredRows: SubscriptionFeatureItem[] = [];
    const aiRows: SubscriptionFeatureItem[] = [];
    for (const item of visible) {
      if (item.category === 'sacred') sacredRows.push(item);
      else aiRows.push(item);
    }
    return { sacredRows, aiRows };
  }, [sortedFeatures]);

  const focusedFeature = useMemo(
    () => (focusFeatureId ? sortedFeatures.find((f) => f.id === focusFeatureId) ?? null : null),
    [focusFeatureId, sortedFeatures],
  );

  const focusedAddon = useMemo(() => {
    if (!focusFeatureId) return null;
    if (focusFeatureId === 'ai_recitation_voice' || focusFeatureId === 'ai_recitation_personas') {
      return addonsList.find((a) => a.id === 'voice_coach') ?? null;
    }
    return addonsList.find((a) => a.id === focusFeatureId) ?? null;
  }, [focusFeatureId, addonsList]);

  const focusedFeatureLabels = useMemo(
    () =>
      focusedFeature
        ? resolveFeatureComparisonLabels(focusedFeature, catalog, voiceFeature)
        : null,
    [focusedFeature, catalog, voiceFeature],
  );

  const selectedCheckoutUrl =
    billingCycle === 'annual' ? catalog.annualCheckoutUrl : catalog.monthlyCheckoutUrl;
  const hasCheckoutUrl = isValidHttpsUrl(selectedCheckoutUrl);
  const canStartTrial =
    catalog.trialEnabled && catalog.trialDays > 0 && !trialUsed && !isPlus && isSignedIn;

  const displayedPrice =
    billingCycle === 'annual'
      ? formatPlanPrice(catalog.currencySymbol, catalog.annualPrice, catalog.currencyCode)
      : formatPlanPrice(catalog.currencySymbol, catalog.monthlyPrice, catalog.currencyCode);

  const effectiveMonthlyPrice = formatPlanPrice(
    catalog.currencySymbol,
    savings.effectiveMonthly,
    catalog.currencyCode,
  );

  // Builder totals & combined quota calculation
  const builderTotals = useMemo(() => {
    const activeAddons = addonsList.filter(
      (a) => a.enabled && builderSelectedAddons.includes(a.id),
    );
    const basePrice = builderIncludePlusCore
      ? billingCycle === 'annual'
        ? catalog.annualPrice
        : catalog.monthlyPrice
      : 0;
    const addonsPrice = activeAddons.reduce(
      (sum, pack) => sum + (billingCycle === 'annual' ? pack.annualPrice : pack.monthlyPrice),
      0,
    );
    const freeRec = recitationFeature?.freeDailyQuota ?? 3;
    const plusRec = recitationFeature?.plusDailyQuota ?? 15;
    const freeSch = scholarFeature?.freeDailyQuota ?? 5;
    const plusSch = scholarFeature?.plusDailyQuota ?? 20;

    const totalRecitation =
      (builderIncludePlusCore ? plusRec : freeRec) +
      activeAddons.reduce((s, p) => s + (p.recitationDailyBonus || 0), 0);
    const totalScholar =
      (builderIncludePlusCore ? plusSch : freeSch) +
      activeAddons.reduce((s, p) => s + (p.scholarDailyBonus || 0), 0);
    const totalVoice = activeAddons.reduce((s, p) => s + (p.voiceDailyQuota || 0), 0);

    return {
      totalPrice: basePrice + addonsPrice,
      totalRecitation,
      totalScholar,
      totalVoice,
      selectedCount: activeAddons.length + (builderIncludePlusCore ? 1 : 0),
    };
  }, [
    addonsList,
    builderSelectedAddons,
    builderIncludePlusCore,
    billingCycle,
    catalog.annualPrice,
    catalog.monthlyPrice,
    recitationFeature,
    scholarFeature,
  ]);

  const hasVoiceUnlocked =
    (isSuperAdmin && !isAdminPreviewingFree) ||
    activeAddonIds.includes('voice_coach') ||
    membershipStatus === 'trial' ||
    isPreviewActive;

  const hasBilingualUnlocked =
    isPlus || (isSuperAdmin && !isAdminPreviewingFree) || activeAddonIds.includes('voice_coach');

  const activeAddonTitles = useMemo(
    () =>
      addonsList
        .filter((a) => activeAddonIds.includes(a.id))
        .map((a) => a.title.replace(/\s+Add-On$/i, '')),
    [addonsList, activeAddonIds],
  );

  const formattedExpiry = useMemo(() => {
    if (!grantExpiresAt || !Number.isFinite(grantExpiresAt)) return null;
    try {
      const d = new Date(grantExpiresAt);
      if (Number.isNaN(d.getTime())) return null;
      return d.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return null;
    }
  }, [grantExpiresAt]);

  const handleCopyUid = async () => {
    if (!userUid) return;
    try {
      await navigator.clipboard.writeText(userUid);
      setCopyError(false);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      setCopyError(true);
      window.setTimeout(() => setCopyError(false), 2500);
    }
  };

  if (!catalog.premiumMembershipEnabled) {
    return (
      <div className="space-y-4">
        <div className="p-5 rounded-[var(--ds-radius-card)] bg-surface border border-hairline space-y-2">
          <p className="text-sm font-semibold text-ink">Open Free Access Enabled</p>
          <p className="text-xs text-ink-muted leading-relaxed">
            {catalog.sacredCommitmentText} Plus membership gates are currently turned off by the
            administrator, so all enabled study tools are freely accessible.
          </p>
        </div>
        <SignInBenefitsCard
          catalog={catalog}
          isSignedIn={isSignedIn}
          isAdminPreview={isAdminPreview}
          onSignIn={onSignIn}
        />
      </div>
    );
  }

  const canExitSelfMode =
    isPreviewActive || (membershipStatus === 'trial' && !isAuthoritativeGrant && !isSuperAdmin);
  const showActiveStudioHub =
    !isAdminPreview && (isPlus || activeAddonIds.length > 0 || (isSuperAdmin && !isAdminPreviewingFree));

  return (
    <div className="space-y-6">
      {/* Contextual Feature or Add-On Bridge Banner */}
      {(focusedAddon || (focusedFeature && focusedFeatureLabels)) && (
        <div className="px-4 py-3.5 rounded-[var(--ds-radius-card)] border border-accent/35 bg-accent-soft/60 text-xs text-ink flex items-start gap-2.5">
          <Sparkle className="w-4 h-4 text-accent shrink-0 mt-0.5" weight="fill" />
          <div className="min-w-0 flex-1 space-y-1">
            {focusedAddon ? (
              <>
                <p className="font-semibold text-ink">
                  {focusedAddon.title} ·{' '}
                  <span className="text-accent tabular-nums">
                    {formatPlanPrice(
                      catalog.currencySymbol,
                      billingCycle === 'annual'
                        ? focusedAddon.annualPrice
                        : focusedAddon.monthlyPrice,
                      catalog.currencyCode,
                    )}
                    {billingCycle === 'annual' ? '/yr' : '/mo'}
                  </span>
                </p>
                <p className="text-ink-muted leading-relaxed">{focusedAddon.description}</p>
                <p className="pt-0.5 text-[11px] font-medium text-ink tabular-nums">
                  Stackable on {catalog.freePlanTitle} or {catalog.plusPlanTitle} ·{' '}
                  {getAddonQuotaSummary(focusedAddon)}
                </p>
              </>
            ) : focusedFeature && focusedFeatureLabels ? (
              <>
                <p className="font-semibold text-ink">{focusedFeature.title}</p>
                <p className="text-ink-muted leading-relaxed">{focusedFeature.description}</p>
                <p className="pt-0.5 text-[11px] font-medium text-ink tabular-nums">
                  {catalog.freePlanTitle}:{' '}
                  <span className="text-ink-muted">{focusedFeatureLabels.freeLabel}</span>
                  <span className="mx-1.5 text-ink-muted" aria-hidden="true">
                    ·
                  </span>
                  {catalog.plusPlanTitle}:{' '}
                  <span className="text-accent font-semibold">{focusedFeatureLabels.plusLabel}</span>
                </p>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Optional Promo Notice from Admin */}
      {catalog.promoBanner.trim() && (
        <div className="px-4 py-2.5 rounded-[var(--ds-radius-control)] border border-gold/35 bg-subtle text-xs font-medium text-ink">
          {catalog.promoBanner}
        </div>
      )}

      {/* Account & Verified Membership Status Strip */}
      {!isAdminPreview && (
        <div className="p-4 rounded-[var(--ds-radius-card)] bg-surface border border-hairline flex flex-wrap items-center justify-between gap-3">
          {!isSignedIn ? (
            <>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">
                  Sign in to activate Plus, Add-Ons, or track daily free AI checks
                </p>
                <p className="text-[11px] text-ink-muted mt-0.5 leading-relaxed">
                  Quran, Hadith, Tafsir, Salah Log, and Tajweed Mistake Drills remain open without an account.
                </p>
              </div>
              {onSignIn && (
                <Button variant="primary" size="sm" onClick={onSignIn}>
                  <SignIn className="w-3.5 h-3.5" />
                  <span>Sign In with Google</span>
                </Button>
              )}
            </>
          ) : (
            <>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-semibold text-ink">
                  {isAdminPreviewingFree
                    ? 'Super Admin · Previewing Free Tier'
                    : isSuperAdmin
                      ? `${catalog.plusPlanTitle} · Super Admin`
                      : isAuthoritativeGrant
                        ? `${catalog.plusPlanTitle} Active · ${
                            grantBillingCycle === 'annual'
                              ? 'Annual'
                              : grantBillingCycle === 'monthly'
                                ? 'Monthly'
                                : 'Admin Grant'
                          }${formattedExpiry ? ` · Renews/Ends ${formattedExpiry}` : ' · No Expiry'}`
                        : isPreviewActive
                          ? `${catalog.plusPlanTitle} · Interactive Preview`
                          : membershipStatus === 'trial'
                            ? `${catalog.plusPlanTitle} · ${trialDaysRemaining}d Trial`
                            : `${catalog.freePlanTitle} Account`}
                  {activeAddonTitles.length > 0 && ` · + ${activeAddonTitles.join(', ')}`}
                </p>
                <p className="text-[11px] text-ink-muted truncate tabular-nums">
                  {userEmail ? `${userEmail} · ` : ''}Account ID:{' '}
                  <span className="font-mono text-ink">{userUid}</span>
                </p>
              </div>
              {userUid && (
                <Button variant="secondary" size="sm" onClick={() => void handleCopyUid()}>
                  {copiedUid ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-accent" weight="bold" />
                      <span>Copied ID</span>
                    </>
                  ) : copyError ? (
                    <span>Clipboard Blocked</span>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Account ID</span>
                    </>
                  )}
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {/* Active Studio & Live Daily Allowances Hub */}
      {showActiveStudioHub && (
        <div className="p-5 rounded-[var(--ds-radius-card)] bg-surface border border-accent/35 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-accent flex items-center gap-1.5">
                <Sparkle className="w-3.5 h-3.5" weight="fill" />
                <span>Active Membership &amp; Add-On Studio</span>
              </p>
              <h3 className="mt-1 font-display text-lg font-semibold text-ink">
                Your Combined Daily Allowances
              </h3>
              <div className="mt-1 space-y-0.5 text-xs text-ink-muted tabular-nums">
                {recitationRemainingLabel && <p>{recitationRemainingLabel}</p>}
                {scholarRemainingLabel && <p>{scholarRemainingLabel}</p>}
                {voiceRemainingLabel && <p>{voiceRemainingLabel}</p>}
                {activeAddonTitles.length > 0 && (
                  <p className="text-accent font-medium">
                    Active Add-Ons: {activeAddonTitles.join(' · ')}
                  </p>
                )}
              </div>
            </div>
            {(onOpenRecitationTutor || onOpenAiScholar) && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onOpenRecitationTutor && (
                  <Button variant="primary" size="sm" onClick={onOpenRecitationTutor}>
                    <Microphone className="w-3.5 h-3.5" weight="fill" />
                    <span>Recitation Tutor</span>
                  </Button>
                )}
                {onOpenAiScholar && (
                  <Button variant="secondary" size="sm" onClick={onOpenAiScholar}>
                    <Sparkle className="w-3.5 h-3.5 text-accent" weight="duotone" />
                    <span>AI Scholar</span>
                  </Button>
                )}
              </div>
            )}
          </div>

          {onChangeRecitationVoice && (
            <div className="pt-3.5 border-t border-hairline space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-ink">
                <span className="flex items-center gap-1.5">
                  <SpeakerHigh className="w-3.5 h-3.5 text-accent" weight="duotone" />
                  <span>Teacher Voice Personas (Gemini TTS)</span>
                </span>
                {!hasVoiceUnlocked && (
                  <span className="text-[11px] font-medium text-ink-muted flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Requires Voice Coach Add-On</span>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {RECITATION_VOICE_OPTIONS.map((opt) => {
                  const selected = recitationVoiceName === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!hasVoiceUnlocked}
                      onClick={() => hasVoiceUnlocked && onChangeRecitationVoice(opt.id)}
                      aria-pressed={selected}
                      className={`min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-[var(--ds-radius-control)] border text-left text-xs transition-colors flex items-center justify-between gap-2 ${
                        !hasVoiceUnlocked
                          ? 'bg-subtle/40 border-hairline text-ink-muted opacity-60 cursor-not-allowed'
                          : selected
                            ? 'bg-accent text-accent-ink border-transparent'
                            : 'bg-canvas border-hairline hover:border-accent/45 text-ink'
                      }`}
                    >
                      <span className="font-semibold truncate">{opt.label}</span>
                      <span
                        className={`text-[11px] truncate ${
                          selected && hasVoiceUnlocked ? 'text-accent-ink/85' : 'text-ink-muted'
                        }`}
                      >
                        {opt.descriptor}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {onChangeRecitationLanguage && hasBilingualUnlocked && (
            <div className="pt-3 border-t border-hairline space-y-2">
              <p className="text-xs font-semibold text-ink">Coaching Languages</p>
              <div className="flex flex-wrap gap-2">
                {RECITATION_LANGUAGE_OPTIONS.map((opt) => {
                  const selected = recitationFeedbackLanguage === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeRecitationLanguage(opt.id)}
                      aria-pressed={selected}
                      className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-[var(--ds-radius-control)] border text-xs font-medium whitespace-nowrap transition-colors ${
                        selected
                          ? 'bg-accent text-accent-ink border-transparent'
                          : 'bg-canvas border-hairline hover:border-accent/45 text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sacred Knowledge & Privacy Commitment */}
      <div className="p-4 rounded-[var(--ds-radius-card)] bg-subtle border border-hairline flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-accent shrink-0 mt-0.5" weight="duotone" />
        <div className="text-xs text-ink-muted leading-relaxed">
          <p className="font-semibold text-ink text-sm">
            Sacred Knowledge &amp; Privacy Commitment
          </p>
          <p className="mt-1">{catalog.sacredCommitmentText}</p>
        </div>
      </div>

      {/* Free Google Account Benefits */}
      {(!isPlus || isAdminPreview) && (
        <SignInBenefitsCard
          catalog={catalog}
          isSignedIn={isSignedIn}
          isAdminPreview={isAdminPreview}
          onSignIn={onSignIn}
        />
      )}

      {/* Billing Cycle Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-ink">Billing Cycle</p>
          <p className="text-[11px] text-ink-muted">
            Switch between monthly flexibility and annual value savings
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <SegmentedTabs<BillingCycle>
            ariaLabel="Choose billing cycle"
            value={billingCycle}
            onChange={onChangeBillingCycle}
            options={[
              { id: 'monthly', label: 'Monthly' },
              {
                id: 'annual',
                label: savings.hasDiscount ? `Annual · Save ${savings.percent}%` : 'Annual',
              },
            ]}
          />
        </div>
      </div>

      {/* Base Plans Side-by-Side: Free Forever & Plus Core */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Free Forever Plan */}
        <div
          className={`p-5 rounded-[var(--ds-radius-card)] border flex flex-col justify-between gap-5 ${
            !isPlus ? 'border-accent bg-surface' : 'border-hairline bg-surface'
          }`}
        >
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-ink-muted">
                Core Sanctuary
              </p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-ink">
                  {catalog.freePlanTitle}
                </h3>
                <span className="text-base font-semibold text-ink tabular-nums">
                  {formatPlanPrice(catalog.currencySymbol, 0, catalog.currencyCode)}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-muted leading-relaxed">
                {catalog.freePlanTagline}
              </p>
            </div>

            {(recitationRemainingLabel || scholarRemainingLabel) && !isPlus && (
              <div className="pt-3 border-t border-hairline space-y-1 text-[11px] text-ink-muted tabular-nums">
                {recitationRemainingLabel && <p>{recitationRemainingLabel}</p>}
                {scholarRemainingLabel && <p>{scholarRemainingLabel}</p>}
              </div>
            )}

            <ul className="space-y-2.5 border-t border-hairline pt-4">
              {freeCardItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2.5 text-xs text-ink leading-relaxed"
                >
                  <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" weight="bold" />
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <Button
            variant={!isPlus ? 'secondary' : 'ghost'}
            size="sm"
            className="w-full"
            disabled={!isPlus || !canExitSelfMode || isAdminPreview}
            onClick={onSwitchToFree}
          >
            {!isPlus
              ? 'Current Base Plan'
              : isPreviewActive
                ? 'Exit Interactive Preview'
                : canExitSelfMode
                  ? 'Return to Free Forever'
                  : 'Included in Your Plus Core'}
          </Button>
        </div>

        {/* Nimat Plus Core */}
        <div
          className={`p-5 rounded-[var(--ds-radius-card)] border flex flex-col justify-between gap-5 ${
            isPlus ? 'border-accent bg-surface' : 'border-gold/55 bg-surface'
          }`}
        >
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-accent flex items-center gap-1.5">
                  <Sparkle className="w-3.5 h-3.5" weight="fill" />
                  <span>Usage-Based Base Upgrade</span>
                </p>
                {billingCycle === 'annual' && savings.hasDiscount && (
                  <span className="text-[11px] font-semibold text-accent tabular-nums">
                    Save {savings.percent}%
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-ink">
                  {catalog.plusPlanTitle}
                </h3>
                <div className="text-right tabular-nums">
                  <span className="text-lg font-semibold text-ink">{displayedPrice}</span>
                  <span className="text-xs text-ink-muted">
                    {billingCycle === 'annual' ? '/yr' : '/mo'}
                  </span>
                </div>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-muted">
                <span className="leading-relaxed">{catalog.plusPlanTagline}</span>
                {billingCycle === 'annual' && catalog.annualPrice > 0 && (
                  <span className="shrink-0 text-[11px] tabular-nums">
                    {effectiveMonthlyPrice}/mo
                  </span>
                )}
              </div>
            </div>

            <ul className="space-y-2.5 border-t border-hairline pt-4">
              {plusCardItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2.5 text-xs text-ink leading-relaxed"
                >
                  <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" weight="bold" />
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            {membershipStatus === 'trial' && trialDaysRemaining > 0 && (
              <div className="px-3 py-2 rounded-[var(--ds-radius-control)] bg-accent-soft/70 border border-accent/30 text-xs text-accent font-medium flex items-center justify-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Free Trial Active · {trialDaysRemaining}{' '}
                  {trialDaysRemaining === 1 ? 'day' : 'days'} remaining
                </span>
              </div>
            )}

            {canStartTrial && (
              <Button
                variant="primary"
                size="sm"
                className="w-full"
                disabled={isAdminPreview}
                onClick={onStartTrial}
              >
                <span>Start {catalog.trialDays}-Day Free Trial</span>
              </Button>
            )}

            {hasCheckoutUrl && !isPlus && (
              <a
                href={selectedCheckoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-[var(--ds-radius-control)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  canStartTrial
                    ? 'border border-hairline-strong bg-surface text-ink hover:bg-subtle'
                    : 'bg-accent text-accent-ink hover:opacity-95'
                }`}
              >
                <span>
                  Get Plus Core {billingCycle === 'annual' ? 'Annually' : 'Monthly'} ·{' '}
                  {displayedPrice}
                </span>
                <ArrowSquareOut className="w-3.5 h-3.5" />
              </a>
            )}

            {catalog.interactivePreviewEnabled && !isPlus && isSignedIn && (
              <Button
                variant={canStartTrial || hasCheckoutUrl ? 'ghost' : 'primary'}
                size="sm"
                className="w-full"
                disabled={isAdminPreview}
                onClick={onActivatePreview}
              >
                <span>Try Interactive Plus Preview</span>
              </Button>
            )}

            {!isPlus && !hasCheckoutUrl && !canStartTrial && !catalog.interactivePreviewEnabled && (
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                disabled={isAdminPreview || (!isSignedIn && !onSignIn)}
                onClick={() => {
                  if (!isSignedIn && onSignIn) {
                    onSignIn();
                  } else {
                    void handleCopyUid();
                  }
                }}
              >
                {!isSignedIn
                  ? 'Sign In to Request Plus Core'
                  : copiedUid
                    ? 'Account ID Copied for Activation'
                    : 'Copy Account ID for Admin Activation'}
              </Button>
            )}

            {isPlus && membershipStatus !== 'trial' && (
              <Button variant="secondary" size="sm" className="w-full" disabled>
                {isPreviewActive
                  ? 'Interactive Plus Preview Active'
                  : isAuthoritativeGrant
                    ? 'Plus Core Active (Verified Grant)'
                    : 'Plus Core Active on This Account'}
              </Button>
            )}

            <p className="text-[11px] text-ink-muted text-center leading-snug">
              {hasCheckoutUrl
                ? `Billed in ${catalog.currencyCode}. After checkout, your Account ID unlocks Plus Core.`
                : `Pay only for the AI capacity you use (${catalog.currencyCode}). Add-Ons below can stack onto Free Forever or Plus Core.`}
            </p>
          </div>
        </div>
      </div>

      {/* Modular Add-Ons & Live Bundle Builder */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-accent">
              Modular Add-On Packs
            </p>
            <h4 className="font-display text-lg font-semibold text-ink">
              Pay Only for the Features You Actually Use
            </h4>
            <p className="text-xs text-ink-muted">
              Each monthly or yearly Add-On stacks directly onto Free Forever or Plus Core.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {addonsList.map((pack) => {
            const packPrice =
              billingCycle === 'annual' ? pack.annualPrice : pack.monthlyPrice;
            const formattedPackPrice = formatPlanPrice(
              catalog.currencySymbol,
              packPrice,
              catalog.currencyCode,
            );
            const packSavings = calculateAnnualSavings(pack.monthlyPrice, pack.annualPrice);
            const isActiveOnAccount = activeAddonIds.includes(pack.id);
            const isSelectedInBuilder = builderSelectedAddons.includes(pack.id);
            const isFocused = focusedAddon?.id === pack.id;
            const addonUrl =
              billingCycle === 'annual' ? pack.annualCheckoutUrl : pack.monthlyCheckoutUrl;
            const hasAddonUrl = isValidHttpsUrl(addonUrl);

            return (
              <div
                key={pack.id}
                className={`p-4 rounded-[var(--ds-radius-card)] border flex flex-col justify-between gap-3.5 ${
                  !pack.enabled
                    ? 'border-hairline bg-subtle/40 opacity-70'
                    : isActiveOnAccount || isFocused
                      ? 'border-accent bg-surface'
                      : isSelectedInBuilder
                        ? 'border-accent/60 bg-surface'
                        : 'border-hairline bg-surface'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">{pack.title}</p>
                      <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">
                        {!pack.enabled
                          ? 'Currently paused'
                          : isActiveOnAccount
                            ? 'Active on your account · Stackable'
                            : 'Works on Free or Plus Core'}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <span className="text-sm font-semibold text-ink">{formattedPackPrice}</span>
                      <span className="text-[11px] text-ink-muted">
                        {billingCycle === 'annual' ? '/yr' : '/mo'}
                      </span>
                      {billingCycle === 'annual' && packSavings.hasDiscount && (
                        <p className="text-[10px] text-accent font-medium">
                          Save {packSavings.percent}%
                        </p>
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] font-medium text-accent tabular-nums">
                    {getAddonQuotaSummary(pack)}
                  </p>
                  <p className="text-xs text-ink-muted leading-relaxed">{pack.description}</p>
                </div>

                <div className="pt-3 border-t border-hairline flex flex-col gap-2">
                  {hasAddonUrl && pack.enabled && !isActiveOnAccount && (
                    <a
                      href={addonUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-[var(--ds-radius-control)] bg-accent text-accent-ink text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity"
                    >
                      <span>
                        Get Pack · {formattedPackPrice}
                        {billingCycle === 'annual' ? '/yr' : '/mo'}
                      </span>
                      <ArrowSquareOut className="w-3.5 h-3.5" />
                    </a>
                  )}

                  <button
                    type="button"
                    disabled={!pack.enabled}
                    onClick={() => toggleBuilderAddon(pack.id)}
                    aria-pressed={isSelectedInBuilder}
                    className={`w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-[var(--ds-radius-control)] border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                      !pack.enabled
                        ? 'border-hairline text-ink-muted cursor-not-allowed'
                        : isSelectedInBuilder
                          ? 'bg-accent-soft/80 border-accent text-accent font-semibold'
                          : 'bg-canvas border-hairline-strong text-ink hover:border-accent/50'
                    }`}
                  >
                    <Check
                      className={`w-3.5 h-3.5 ${isSelectedInBuilder ? 'text-accent' : 'text-ink-muted'}`}
                      weight={isSelectedInBuilder ? 'bold' : 'regular'}
                    />
                    <span>
                      {isActiveOnAccount
                        ? 'Active · Compare in Builder'
                        : isSelectedInBuilder
                          ? 'Selected in Bundle'
                          : 'Add to Plan Calculator'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Interactive Modular Plan Calculator Summary */}
        <div className="p-4 rounded-[var(--ds-radius-card)] border border-hairline-strong bg-subtle/45 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-ink">Custom Plan Calculator:</span>
              <button
                type="button"
                onClick={() => setBuilderIncludePlusCore((v) => !v)}
                aria-pressed={builderIncludePlusCore}
                className={`min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 rounded-[var(--ds-radius-inset)] border text-xs sm:text-[11px] font-medium transition-colors whitespace-nowrap ${
                  builderIncludePlusCore
                    ? 'bg-accent text-accent-ink border-transparent'
                    : 'bg-surface border-hairline-strong text-ink'
                }`}
              >
                {builderIncludePlusCore
                  ? `Base: ${catalog.plusPlanTitle} (${displayedPrice})`
                  : `Base: ${catalog.freePlanTitle} (${catalog.currencySymbol}0)`}
              </button>
            </div>
            <p className="text-xs text-ink-muted tabular-nums">
              Combined Allowance:{' '}
              <strong className="text-ink font-semibold">
                {builderTotals.totalRecitation} Recitations/day
              </strong>{' '}
              ·{' '}
              <strong className="text-ink font-semibold">
                {builderTotals.totalScholar} Scholar Q&amp;As/day
              </strong>{' '}
              ·{' '}
              <strong className="text-ink font-semibold">
                {builderTotals.totalVoice > 0
                  ? `${builderTotals.totalVoice} Spoken TTS/day`
                  : 'Written coaching'}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="text-right tabular-nums">
              <p className="text-[11px] text-ink-muted">Estimated Total</p>
              <p className="text-base font-semibold text-ink">
                {formatPlanPrice(
                  catalog.currencySymbol,
                  builderTotals.totalPrice,
                  catalog.currencyCode,
                )}
                <span className="text-xs font-normal text-ink-muted">
                  {billingCycle === 'annual' ? '/yr' : '/mo'}
                </span>
              </p>
            </div>

            {!isAdminPreview && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (!isSignedIn && onSignIn) {
                    onSignIn();
                  } else {
                    void handleCopyUid();
                  }
                }}
              >
                {!isSignedIn
                  ? 'Sign In to Activate'
                  : copiedUid
                    ? 'Account ID Copied'
                    : 'Copy Account ID'}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Honest Competitor Benchmarking & Privacy Charter */}
      <div className="rounded-[var(--ds-radius-card)] border border-hairline bg-surface overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-hairline bg-subtle/50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-ink">
              Transparent Market Comparison &amp; Privacy Charter
            </h4>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Zero Ads Forever · Zero GPS Data Sale · Built for India-first accessibility
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-hairline text-xs font-semibold text-ink-muted bg-subtle/25">
                <th className="py-2.5 px-4 sm:px-5">App / Service</th>
                <th className="py-2.5 px-3 sm:px-4 whitespace-nowrap">Typical Price</th>
                <th className="py-2.5 px-3 sm:px-4">What Nimat Solves Better</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline text-xs">
              {COMPETITOR_BENCHMARKS.map((row, index) => (
                <tr key={row.provider} className={index === 0 ? 'bg-accent-soft/45' : undefined}>
                  <td className="py-2.5 px-4 sm:px-5 align-top font-semibold text-ink whitespace-nowrap">
                    {row.provider}
                  </td>
                  <td className="py-2.5 px-3 sm:px-4 align-top font-medium text-ink tabular-nums">
                    {row.priceIndia}
                  </td>
                  <td className="py-2.5 px-3 sm:px-4 align-top text-ink-muted leading-relaxed">
                    <span className="text-ink font-medium">{row.model}.</span> {row.painSolvedHere}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dynamic Feature & Daily Quota Matrix */}
      <div className="rounded-[var(--ds-radius-card)] border border-hairline bg-surface overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-hairline bg-subtle/50 flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-ink">
              Plan &amp; Quota Comparison Chart
            </h4>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Generated directly from active entitlements and server-enforced daily quotas
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-hairline text-xs font-semibold text-ink-muted bg-subtle/25">
                <th className="py-2.5 px-4 sm:px-5">Feature</th>
                <th className="py-2.5 px-3 sm:px-4 w-32 sm:w-40">{catalog.freePlanTitle}</th>
                <th className="py-2.5 px-3 sm:px-4 w-32 sm:w-44 text-accent">
                  {catalog.plusPlanTitle} / Add-On
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline text-xs">
              {comparisonGroups.sacredRows.length > 0 && (
                <>
                  <tr className="bg-subtle/40">
                    <td
                      colSpan={3}
                      className="py-2 px-4 sm:px-5 text-xs font-semibold text-accent"
                    >
                      Sacred Texts, Salah Log &amp; Mistake Drills — Always Free Forever
                    </td>
                  </tr>
                  {comparisonGroups.sacredRows.map((item) => {
                    const labels = resolveFeatureComparisonLabels(item, catalog, voiceFeature);
                    const isFocused = focusFeatureId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className={isFocused ? 'bg-accent-soft/45' : undefined}
                      >
                        <td className="py-3 px-4 sm:px-5 align-top">
                          <p className="font-medium text-ink">{item.title}</p>
                          {item.description && (
                            <p className="text-[11px] text-ink-muted mt-0.5 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3 sm:px-4 align-top font-medium text-ink tabular-nums">
                          {labels.freeLabel}
                        </td>
                        <td className="py-3 px-3 sm:px-4 align-top font-medium text-ink tabular-nums">
                          {labels.plusLabel}
                        </td>
                      </tr>
                    );
                  })}
                </>
              )}

              {comparisonGroups.aiRows.length > 0 && (
                <>
                  <tr className="bg-subtle/40">
                    <td
                      colSpan={3}
                      className="py-2 px-4 sm:px-5 text-xs font-semibold text-ink-muted"
                    >
                      Usage-Based AI Tutoring, Voice &amp; Scholarly Studio
                    </td>
                  </tr>
                  {comparisonGroups.aiRows.map((item) => {
                    const labels = resolveFeatureComparisonLabels(item, catalog, voiceFeature);
                    const isFocused = focusFeatureId === item.id;
                    const isPlusOnly =
                      !labels.isPaused &&
                      (labels.freeLabel === 'Plus only' ||
                        labels.freeLabel === 'Locked' ||
                        (item.accessMode === 'plus_only' && !item.freeSummaryOverride));

                    return (
                      <tr
                        key={item.id}
                        className={isFocused ? 'bg-accent-soft/45' : undefined}
                      >
                        <td className="py-3 px-4 sm:px-5 align-top">
                          <div className="flex items-center gap-1.5">
                            <p className="font-medium text-ink">{item.title}</p>
                            {isFocused && (
                              <span className="text-[11px] font-semibold text-accent">
                                · Highlighted
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <p className="text-[11px] text-ink-muted mt-0.5 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3 sm:px-4 align-top tabular-nums">
                          {labels.isPaused ? (
                            <span className="text-ink-muted">{labels.freeLabel}</span>
                          ) : isPlusOnly ? (
                            <span className="inline-flex items-center gap-1 text-ink-muted">
                              <Lock className="w-3 h-3" />
                              <span>{labels.freeLabel}</span>
                            </span>
                          ) : (
                            <span className="font-medium text-ink">{labels.freeLabel}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 sm:px-4 align-top tabular-nums">
                          <span
                            className={`font-semibold ${
                              labels.isPaused ? 'text-ink-muted font-normal' : 'text-accent'
                            }`}
                          >
                            {labels.plusLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
