import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { Button, FilterChip, LinkButton, SegmentedTabs, SurfaceCard } from '../ui';
import { SignInBenefitsCard } from './SignInBenefitsCard';
import { SubscriptionAddonBuilder } from './SubscriptionAddonBuilder';
import { SubscriptionComparisonTables } from './SubscriptionComparisonTables';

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
        <SurfaceCard padding="md" className="space-y-2">
          <p className="text-sm font-semibold text-ink">Open Free Access Enabled</p>
          <p className="text-xs text-ink-muted leading-relaxed">
            {catalog.sacredCommitmentText} Plus membership gates are currently turned off by the
            administrator, so all enabled study tools are freely accessible.
          </p>
        </SurfaceCard>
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
        <SurfaceCard tone="custom" padding="none" className="px-4 py-3.5 border border-accent/35 bg-accent-soft/60 text-xs text-ink flex items-start gap-2.5">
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
                <p className="pt-0.5 type-micro font-medium text-ink">
                  Stackable on {catalog.freePlanTitle} or {catalog.plusPlanTitle} ·{' '}
                  {getAddonQuotaSummary(focusedAddon)}
                </p>
              </>
            ) : focusedFeature && focusedFeatureLabels ? (
              <>
                <p className="font-semibold text-ink">{focusedFeature.title}</p>
                <p className="text-ink-muted leading-relaxed">{focusedFeature.description}</p>
                <p className="pt-0.5 type-micro font-medium text-ink">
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
        </SurfaceCard>
      )}

      {/* Optional Promo Notice from Admin */}
      {catalog.promoBanner.trim() && (
        <div className="px-4 py-2.5 rounded-[var(--ds-radius-control)] border border-gold/35 bg-subtle text-xs font-medium text-ink">
          {catalog.promoBanner}
        </div>
      )}

      {/* Account & Verified Membership Status Strip */}
      {!isAdminPreview && (
        <SurfaceCard padding="none" className="p-4 flex flex-wrap items-center justify-between gap-3">
          {!isSignedIn ? (
            <>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">
                  Sign in to activate Plus, Add-Ons, or track daily free AI checks
                </p>
                <p className="type-micro mt-0.5 leading-relaxed">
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
                <p className="type-micro truncate">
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
        </SurfaceCard>
      )}

      {/* Active Studio & Live Daily Allowances Hub */}
      {showActiveStudioHub && (
        <SurfaceCard tone="custom" padding="none" className="p-5 bg-surface border border-accent/35 space-y-4">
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
                  <span className="type-micro font-medium flex items-center gap-1">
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
                      className={`min-h-[var(--ds-row-h)] px-3 py-2 rounded-[var(--ds-radius-control)] border text-left text-xs transition-colors flex items-center justify-between gap-2 ${
                        !hasVoiceUnlocked
                          ? 'bg-subtle/40 border-hairline text-ink-muted opacity-60 cursor-not-allowed'
                          : selected
                            ? 'bg-accent text-accent-ink border-transparent'
                            : 'bg-canvas border-hairline hover:border-accent/45 text-ink'
                      }`}
                    >
                      <span className="font-semibold truncate">{opt.label}</span>
                      <span
                        className={`type-micro truncate ${
                          selected && hasVoiceUnlocked ? 'text-accent-ink/85' : ''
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
                {RECITATION_LANGUAGE_OPTIONS.map((opt) => (
                  <FilterChip
                    key={opt.id}
                    size="sm"
                    active={recitationFeedbackLanguage === opt.id}
                    onClick={() => onChangeRecitationLanguage(opt.id)}
                    className="whitespace-nowrap"
                  >
                    {opt.label}
                  </FilterChip>
                ))}
              </div>
            </div>
          )}
        </SurfaceCard>
      )}

      {/* Sacred Knowledge & Privacy Commitment */}
      <SurfaceCard tone="subtle" padding="none" className="p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-accent shrink-0 mt-0.5" weight="duotone" />
        <div className="text-xs text-ink-muted leading-relaxed">
          <p className="font-semibold text-ink text-sm">
            Sacred Knowledge &amp; Privacy Commitment
          </p>
          <p className="mt-1">{catalog.sacredCommitmentText}</p>
        </div>
      </SurfaceCard>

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
          <p className="type-micro">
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
        <SurfaceCard
          tone="custom"
          padding="none"
          className={`p-5 bg-surface border flex flex-col justify-between gap-5 ${
            !isPlus ? 'border-accent' : 'border-hairline'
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
              <div className="pt-3 border-t border-hairline space-y-1 type-micro">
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
        </SurfaceCard>

        {/* Nimat Plus Core */}
        <SurfaceCard
          tone="custom"
          padding="none"
          className={`p-5 bg-surface border flex flex-col justify-between gap-5 ${
            isPlus ? 'border-accent' : 'border-gold/55'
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
                  <span className="type-micro font-semibold text-accent">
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
                  <span className="shrink-0 type-micro">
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
              <LinkButton
                href={selectedCheckoutUrl}
                variant={canStartTrial ? 'secondary' : 'primary'}
                size="md"
                fullWidth
                showExternalIcon
              >
                Get Plus Core {billingCycle === 'annual' ? 'Annually' : 'Monthly'} ·{' '}
                {displayedPrice}
              </LinkButton>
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

            <p className="type-micro text-center leading-snug">
              {hasCheckoutUrl
                ? `Billed in ${catalog.currencyCode}. After checkout, your Account ID unlocks Plus Core.`
                : `Pay only for the AI capacity you use (${catalog.currencyCode}). Add-Ons below can stack onto Free Forever or Plus Core.`}
            </p>
          </div>
        </SurfaceCard>
      </div>

      {/* Modular Add-Ons & Live Bundle Builder */}
      <SubscriptionAddonBuilder
        catalog={catalog}
        addonsList={addonsList}
        billingCycle={billingCycle}
        activeAddonIds={activeAddonIds}
        focusedAddonId={focusedAddon?.id ?? null}
        builderIncludePlusCore={builderIncludePlusCore}
        builderSelectedAddons={builderSelectedAddons}
        builderTotals={builderTotals}
        displayedPrice={displayedPrice}
        isAdminPreview={isAdminPreview}
        isSignedIn={isSignedIn}
        copiedUid={copiedUid}
        onToggleBuilderAddon={toggleBuilderAddon}
        onToggleIncludePlusCore={() => setBuilderIncludePlusCore((v) => !v)}
        onSignIn={onSignIn}
        onCopyUid={() => void handleCopyUid()}
        getAddonQuotaSummary={getAddonQuotaSummary}
      />

      {/* Benchmarking & Dynamic Quota Matrix */}
      <SubscriptionComparisonTables
        catalog={catalog}
        voiceFeature={voiceFeature}
        sacredRows={comparisonGroups.sacredRows}
        aiRows={comparisonGroups.aiRows}
        focusFeatureId={focusFeatureId}
      />
    </div>
  );
};
