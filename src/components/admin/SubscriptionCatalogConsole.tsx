import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowCounterClockwise,
  Check,
  CurrencyDollar,
  Eye,
  Lock,
  PuzzlePiece,
  ShieldCheck,
  Sparkle,
  Warning,
} from '@phosphor-icons/react';
import { useTimeout } from '../../hooks/useReusableLogic';
import {
  fetchSystemConfigStrict,
  saveSystemConfig,
} from '../../services/adminConfigService';
import { notifyServerPolicyRefresh } from '../../services/entitlementService';
import {
  CURRENCY_PRESETS,
  DEFAULT_SUBSCRIPTION_ADDONS,
  DEFAULT_SUBSCRIPTION_CATALOG,
  calculateAnnualSavings,
  fetchSubscriptionCatalogStrict,
  formatPlanPrice,
  getFeatureFromCatalog,
  isValidHttpsUrl,
  saveSubscriptionCatalog,
} from '../../services/subscriptionCatalogService';
import type {
  AddonId,
  BillingCycle,
  RuntimeControlledFeatureKey,
  SubscriptionAddonPack,
  SubscriptionCatalog,
  SubscriptionFeatureItem,
} from '../../types/app';
import {
  AlertBanner,
  Button,
  ConfirmSheet,
  FilterChip,
  FormField,
  Input,
  NumberInput,
  SegmentedTabs,
  SurfaceCard,
  Switch,
} from '../ui';
import { SubscriptionPlansView } from '../recitation/SubscriptionPlansView';

export interface SubscriptionCatalogConsoleProps {
  isSuperAdmin: boolean;
}

export const SubscriptionCatalogConsole: React.FC<SubscriptionCatalogConsoleProps> = ({
  isSuperAdmin,
}) => {
  const [catalog, setCatalog] = useState<SubscriptionCatalog>(DEFAULT_SUBSCRIPTION_CATALOG);
  const [baselineJson, setBaselineJson] = useState<string>(() =>
    JSON.stringify(DEFAULT_SUBSCRIPTION_CATALOG),
  );
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const { schedule: scheduleSavedReset } = useTimeout();
  const [confirmReset, setConfirmReset] = useState(false);
  const [previewCycle, setPreviewCycle] = useState<BillingCycle>('annual');
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    void fetchSubscriptionCatalogStrict()
      .then((loaded) => {
        if (!active) return;
        setCatalog(loaded);
        setBaselineJson(JSON.stringify(loaded));
      })
      .catch((err) => {
        if (!active) return;
        setLoadFailed(true);
        setError(
          err instanceof Error
            ? `${err.message} Publishing is disabled until the live catalog loads cleanly.`
            : 'Failed to load live subscription catalog. Publishing is disabled to protect existing pricing.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(catalog) !== baselineJson,
    [catalog, baselineJson],
  );

  const annualSavings = useMemo(
    () => calculateAnnualSavings(catalog.monthlyPrice, catalog.annualPrice),
    [catalog.monthlyPrice, catalog.annualPrice],
  );

  const monthlyUrlInvalid =
    catalog.monthlyCheckoutUrl.trim().length > 0 && !isValidHttpsUrl(catalog.monthlyCheckoutUrl);
  const annualUrlInvalid =
    catalog.annualCheckoutUrl.trim().length > 0 && !isValidHttpsUrl(catalog.annualCheckoutUrl);

  const addons = useMemo(
    () =>
      (catalog.addons && catalog.addons.length > 0
        ? catalog.addons
        : DEFAULT_SUBSCRIPTION_ADDONS
      ).slice().sort((a, b) => a.sortOrder - b.sortOrder),
    [catalog.addons],
  );

  const hasInvalidAddonUrl = useMemo(
    () =>
      addons.some(
        (pack) =>
          (pack.monthlyCheckoutUrl.trim().length > 0 &&
            !isValidHttpsUrl(pack.monthlyCheckoutUrl)) ||
          (pack.annualCheckoutUrl.trim().length > 0 && !isValidHttpsUrl(pack.annualCheckoutUrl)),
      ),
    [addons],
  );

  const recFeature = getFeatureFromCatalog(catalog, 'ai_recitation_tutor');
  const scholarFeature = getFeatureFromCatalog(catalog, 'ai_scholar_qa');
  const voiceFeature = getFeatureFromCatalog(catalog, 'ai_recitation_voice');
  const bilingualFeature = getFeatureFromCatalog(catalog, 'ai_recitation_bilingual');

  const updateFeature = (
    id: RuntimeControlledFeatureKey,
    patch: Partial<SubscriptionFeatureItem>,
  ) => {
    setCatalog((prev) => ({
      ...prev,
      features: prev.features.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const updateAddon = (id: AddonId, patch: Partial<SubscriptionAddonPack>) => {
    setCatalog((prev) => {
      const currentAddons =
        prev.addons && prev.addons.length > 0 ? prev.addons : DEFAULT_SUBSCRIPTION_ADDONS;
      return {
        ...prev,
        addons: currentAddons.map((pack) => (pack.id === id ? { ...pack, ...patch } : pack)),
      };
    });
  };

  const handlePublish = async () => {
    if (!isSuperAdmin) {
      setError('Sign in with the verified Super Admin email to publish catalog changes.');
      return;
    }
    if (loadFailed) {
      setError('Live catalog failed to load. Reload this page before publishing so existing pricing is not overwritten.');
      return;
    }
    if (monthlyUrlInvalid || annualUrlInvalid || hasInvalidAddonUrl) {
      setError('Checkout URLs must be empty or begin with https://');
      return;
    }
    if (catalog.trialEnabled && (!Number.isFinite(catalog.trialDays) || catalog.trialDays < 1 || catalog.trialDays > 90)) {
      setError('Free trial days must be between 1 and 90 when self-service trials are enabled.');
      return;
    }
    if (recFeature && recFeature.freeDailyQuota > recFeature.plusDailyQuota) {
      setError('AI Recitation Tutor free daily quota cannot exceed the Plus Core daily quota.');
      return;
    }
    if (scholarFeature && scholarFeature.freeDailyQuota > scholarFeature.plusDailyQuota) {
      setError('AI Scholar free daily quota cannot exceed the Plus Core daily quota.');
      return;
    }

    setSaving(true);
    setError(null);
    setWarning(null);
    try {
      const saved = await saveSubscriptionCatalog(catalog);
      setCatalog(saved);
      setBaselineJson(JSON.stringify(saved));

      const rec = getFeatureFromCatalog(saved, 'ai_recitation_tutor');
      const voice = getFeatureFromCatalog(saved, 'ai_recitation_voice');
      const scholar = getFeatureFromCatalog(saved, 'ai_scholar_qa');
      try {
        const currentGlobal = await fetchSystemConfigStrict();
        await saveSystemConfig({
          ...currentGlobal,
          premiumMembershipEnabled: saved.premiumMembershipEnabled,
          aiRecitationEnabled: rec ? rec.enabled : currentGlobal.aiRecitationEnabled,
          aiRecitationVoiceEnabled: voice ? voice.enabled : currentGlobal.aiRecitationVoiceEnabled,
          aiRecitationFreeDailyQuota: rec
            ? rec.accessMode === 'free_unlimited'
              ? 999
              : rec.accessMode === 'plus_only'
                ? 0
                : rec.freeDailyQuota
            : currentGlobal.aiRecitationFreeDailyQuota,
          aiScholarEnabled: scholar ? scholar.enabled : currentGlobal.aiScholarEnabled,
        });
      } catch (mirrorErr) {
        setWarning(
          mirrorErr instanceof Error
            ? `Catalog published, but global flag mirror sync was skipped: ${mirrorErr.message}`
            : 'Catalog published, but global flag mirror sync could not be completed. Verify System, Models & Flags.',
        );
      }

      await notifyServerPolicyRefresh();

      setSavedSuccess(true);
      scheduleSavedReset(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish subscription catalog');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SurfaceCard padding="none" className="p-6 text-xs text-ink-muted">
        Loading operational pricing &amp; quota settings…
      </SurfaceCard>
    );
  }

  const editorColumn = (
    <div className="space-y-5">
      {/* 1. Master Controls & Trial Policy */}
      <SurfaceCard padding="none" className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-hairline">
          <Sparkle className="w-5 h-5 text-accent" weight="fill" />
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Access Policy &amp; Launch Banner
            </h2>
            <p className="text-xs text-ink-muted">
              Essential runtime toggles — copy, comparison tables, and benchmarks stay code-authoritative
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-ink">Plus Membership &amp; Add-On Gating</p>
              <p className="text-xs text-ink-muted">
                Turn off to open all enabled AI features for everyone and hide upgrade prompts
              </p>
            </div>
            <Switch
              checked={catalog.premiumMembershipEnabled}
              ariaLabel="Toggle Plus Membership System"
              onChange={() =>
                setCatalog((prev) => ({
                  ...prev,
                  premiumMembershipEnabled: !prev.premiumMembershipEnabled,
                }))
              }
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-hairline">
            <div>
              <p className="text-sm font-semibold text-ink">Interactive Plus Preview (Testing Only)</p>
              <p className="text-xs text-ink-muted">
                Keep OFF in production so Plus requires a verified Admin Grant or checkout link
              </p>
            </div>
            <Switch
              checked={catalog.interactivePreviewEnabled}
              ariaLabel="Toggle Interactive Plus Preview Mode"
              onChange={() =>
                setCatalog((prev) => ({
                  ...prev,
                  interactivePreviewEnabled: !prev.interactivePreviewEnabled,
                }))
              }
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-hairline">
            <div className="flex items-center justify-between sm:justify-start gap-4 flex-1">
              <div>
                <p className="text-sm font-semibold text-ink">Self-Service Free Trial</p>
                <p className="text-xs text-ink-muted">
                  Grant new signed-in members a one-time timed Plus Core trial
                </p>
              </div>
              <Switch
                checked={catalog.trialEnabled}
                ariaLabel="Toggle Free Trial"
                onChange={() =>
                  setCatalog((prev) => ({ ...prev, trialEnabled: !prev.trialEnabled }))
                }
              />
            </div>

            {catalog.trialEnabled && (
              <FormField label="Trial Days" htmlFor="admin-trial-days" className="shrink-0 w-32">
                <NumberInput
                  id="admin-trial-days"
                  size="sm"
                  min={1}
                  max={90}
                  step={1}
                  value={catalog.trialDays}
                  onValueChange={(next) =>
                    setCatalog((prev) => ({
                      ...prev,
                      trialDays: Math.max(1, Math.min(90, next)),
                    }))
                  }
                />
              </FormField>
            )}
          </div>

          <div className="pt-3 border-t border-hairline">
            <FormField
              label="Promo / Ramadan Banner"
              htmlFor="admin-promo-banner"
              optional
              hint="Single line, leave empty to hide."
            >
              <Input
                id="admin-promo-banner"
                type="text"
                maxLength={160}
                placeholder="e.g., Ramadan Founding Rate — Plus Core ₹79/mo"
                value={catalog.promoBanner}
                onChange={(e) => setCatalog((prev) => ({ ...prev, promoBanner: e.target.value }))}
              />
            </FormField>
          </div>
        </div>
      </SurfaceCard>

      {/* 2. Plus Core Pricing, Currency & Daily Quotas */}
      <SurfaceCard padding="none" className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-hairline">
          <CurrencyDollar className="w-5 h-5 text-accent" />
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Plus Core Pricing, Checkout &amp; Quotas
            </h2>
            <p className="text-xs text-ink-muted">
              Update prices, HTTPS payment links, and daily AI limits without editing marketing copy
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="type-micro font-medium mr-1">Currency:</span>
          {CURRENCY_PRESETS.map((preset) => (
            <FilterChip
              key={preset.code}
              size="sm"
              active={catalog.currencyCode.toUpperCase() === preset.code}
              onClick={() =>
                setCatalog((prev) => ({
                  ...prev,
                  currencyCode: preset.code,
                  currencySymbol: preset.symbol,
                }))
              }
            >
              {preset.label}
            </FilterChip>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <FormField label="Code" htmlFor="admin-currency-code">
            <Input
              id="admin-currency-code"
              fieldSize="sm"
              type="text"
              maxLength={6}
              value={catalog.currencyCode}
              onChange={(e) =>
                setCatalog((prev) => ({ ...prev, currencyCode: e.target.value.toUpperCase() }))
              }
              className="uppercase"
            />
          </FormField>
          <FormField label="Symbol" htmlFor="admin-currency-symbol">
            <Input
              id="admin-currency-symbol"
              fieldSize="sm"
              type="text"
              maxLength={5}
              value={catalog.currencySymbol}
              onChange={(e) => setCatalog((prev) => ({ ...prev, currencySymbol: e.target.value }))}
            />
          </FormField>
          <FormField label={`Monthly (${catalog.currencyCode})`} htmlFor="admin-monthly-price">
            <NumberInput
              id="admin-monthly-price"
              size="sm"
              hideSteppers
              prefix={catalog.currencySymbol}
              min={0}
              max={50000}
              step={1}
              value={catalog.monthlyPrice}
              onValueChange={(next) =>
                setCatalog((prev) => ({
                  ...prev,
                  monthlyPrice: Math.max(0, Math.min(50000, next)),
                }))
              }
            />
          </FormField>
          <FormField label={`Annual (${catalog.currencyCode})`} htmlFor="admin-annual-price">
            <NumberInput
              id="admin-annual-price"
              size="sm"
              hideSteppers
              prefix={catalog.currencySymbol}
              min={0}
              max={500000}
              step={1}
              value={catalog.annualPrice}
              onValueChange={(next) =>
                setCatalog((prev) => ({
                  ...prev,
                  annualPrice: Math.max(0, Math.min(500000, next)),
                }))
              }
            />
          </FormField>
        </div>

        <div className="text-xs px-3 py-2 rounded-[var(--ds-radius-control)] bg-subtle border border-hairline flex flex-wrap items-center justify-between gap-2 tabular-nums">
          {annualSavings.invalidHigherThanYearly ? (
            <span className="text-warning font-medium inline-flex items-center gap-1.5">
              <Warning className="w-4 h-4 shrink-0" />
              <span>
                Annual ({formatPlanPrice(catalog.currencySymbol, catalog.annualPrice, catalog.currencyCode)}) exceeds 12 × monthly.
              </span>
            </span>
          ) : (
            <span className="text-ink-muted">
              Annual effective rate:{' '}
              <strong className="text-ink">
                {formatPlanPrice(catalog.currencySymbol, annualSavings.effectiveMonthly, catalog.currencyCode)}/mo
              </strong>
            </span>
          )}
          {annualSavings.hasDiscount && (
            <span className="font-semibold text-accent">Auto Badge: Save {annualSavings.percent}%</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField
            label="Plus Monthly Checkout URL (HTTPS)"
            htmlFor="admin-monthly-url"
            error={monthlyUrlInvalid ? 'Must begin with https://' : null}
          >
            <Input
              id="admin-monthly-url"
              type="url"
              invalid={monthlyUrlInvalid}
              placeholder="https://rzp.io/... or https://buy.stripe.com/..."
              value={catalog.monthlyCheckoutUrl}
              onChange={(e) =>
                setCatalog((prev) => ({ ...prev, monthlyCheckoutUrl: e.target.value }))
              }
            />
          </FormField>
          <FormField
            label="Plus Annual Checkout URL (HTTPS)"
            htmlFor="admin-annual-url"
            error={annualUrlInvalid ? 'Must begin with https://' : null}
          >
            <Input
              id="admin-annual-url"
              type="url"
              invalid={annualUrlInvalid}
              placeholder="https://rzp.io/... or https://buy.stripe.com/..."
              value={catalog.annualCheckoutUrl}
              onChange={(e) =>
                setCatalog((prev) => ({ ...prev, annualCheckoutUrl: e.target.value }))
              }
            />
          </FormField>
        </div>

        {/* Core AI Daily Quotas & Feature Switches */}
        <div className="pt-3 border-t border-hairline space-y-3">
          <p className="text-xs font-semibold text-ink-muted">
            Daily AI Quotas &amp; Capability Switches
          </p>

          {recFeature && (
            <div className="p-3 rounded-[var(--ds-radius-control)] border border-hairline bg-subtle/25 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">AI Recitation Tutor</p>
                <p className="type-micro">Daily checks on Free Forever vs Plus Core</p>
              </div>
              <div className="flex items-center gap-2.5 tabular-nums">
                <div className="flex items-center gap-1.5">
                  <span className="type-micro">Free:</span>
                  <NumberInput
                    size="sm"
                    min={0}
                    max={999}
                    step={1}
                    value={recFeature.freeDailyQuota}
                    aria-label="AI Recitation Tutor free daily quota"
                    onValueChange={(next) =>
                      updateFeature('ai_recitation_tutor', {
                        freeDailyQuota: Math.max(0, Math.min(999, Math.round(next))),
                      })
                    }
                    className="w-28"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="type-micro">Plus:</span>
                  <NumberInput
                    size="sm"
                    min={1}
                    max={999}
                    step={1}
                    value={recFeature.plusDailyQuota}
                    aria-label="AI Recitation Tutor plus daily quota"
                    onValueChange={(next) =>
                      updateFeature('ai_recitation_tutor', {
                        plusDailyQuota: Math.max(1, Math.min(999, Math.round(next))),
                      })
                    }
                    className="w-28"
                  />
                </div>
                <Switch
                  checked={recFeature.enabled}
                  ariaLabel="Enable AI Recitation Tutor"
                  onChange={() =>
                    updateFeature('ai_recitation_tutor', { enabled: !recFeature.enabled })
                  }
                />
              </div>
            </div>
          )}

          {scholarFeature && (
            <div className="p-3 rounded-[var(--ds-radius-control)] border border-hairline bg-subtle/25 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">AI Scholar Source-Cited Q&amp;A</p>
                <p className="type-micro">Daily questions on Free Forever vs Plus Core</p>
              </div>
              <div className="flex items-center gap-2.5 tabular-nums">
                <div className="flex items-center gap-1.5">
                  <span className="type-micro">Free:</span>
                  <NumberInput
                    size="sm"
                    min={0}
                    max={999}
                    step={1}
                    value={scholarFeature.freeDailyQuota}
                    aria-label="AI Scholar free daily quota"
                    onValueChange={(next) =>
                      updateFeature('ai_scholar_qa', {
                        freeDailyQuota: Math.max(0, Math.min(999, Math.round(next))),
                      })
                    }
                    className="w-28"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="type-micro">Plus:</span>
                  <NumberInput
                    size="sm"
                    min={1}
                    max={999}
                    step={1}
                    value={scholarFeature.plusDailyQuota}
                    aria-label="AI Scholar plus daily quota"
                    onValueChange={(next) =>
                      updateFeature('ai_scholar_qa', {
                        plusDailyQuota: Math.max(1, Math.min(999, Math.round(next))),
                      })
                    }
                    className="w-28"
                  />
                </div>
                <Switch
                  checked={scholarFeature.enabled}
                  ariaLabel="Enable AI Scholar Q&A"
                  onChange={() =>
                    updateFeature('ai_scholar_qa', { enabled: !scholarFeature.enabled })
                  }
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {voiceFeature && (
              <div className="p-3 rounded-[var(--ds-radius-control)] border border-hairline bg-subtle/25 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-ink">Spoken Teacher Voice (TTS)</p>
                  <p className="type-micro">5 voices · Voice Coach Add-On</p>
                </div>
                <Switch
                  checked={voiceFeature.enabled}
                  ariaLabel="Enable Spoken Teacher Voice"
                  onChange={() =>
                    updateFeature('ai_recitation_voice', { enabled: !voiceFeature.enabled })
                  }
                />
              </div>
            )}

            {bilingualFeature && (
              <div className="p-3 rounded-[var(--ds-radius-control)] border border-hairline bg-subtle/25 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-ink">Arabic &amp; Bilingual Coaching</p>
                  <p className="type-micro">Included in Plus Core &amp; Voice Coach</p>
                </div>
                <Switch
                  checked={bilingualFeature.enabled}
                  ariaLabel="Enable Arabic & Bilingual Coaching"
                  onChange={() =>
                    updateFeature('ai_recitation_bilingual', { enabled: !bilingualFeature.enabled })
                  }
                />
              </div>
            )}
          </div>
        </div>
      </SurfaceCard>

      {/* 3. Modular Add-On Packs */}
      <SurfaceCard padding="none" className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-hairline">
          <PuzzlePiece className="w-5 h-5 text-accent" />
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Modular Add-On Packs (3 Packs)
            </h2>
            <p className="text-xs text-ink-muted">
              Stackable monthly/yearly packs — configure prices, checkout links, and daily bonus limits
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {addons.map((pack) => {
            const mBad =
              pack.monthlyCheckoutUrl.trim().length > 0 && !isValidHttpsUrl(pack.monthlyCheckoutUrl);
            const aBad =
              pack.annualCheckoutUrl.trim().length > 0 && !isValidHttpsUrl(pack.annualCheckoutUrl);
            return (
              <SurfaceCard
                key={pack.id}
                tone="custom"
                padding="none"
                className="p-4 border border-hairline bg-subtle/20 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-ink">{pack.title}</p>
                    <p className="type-micro mt-0.5">{pack.tagline}</p>
                  </div>
                  <Switch
                    checked={pack.enabled}
                    ariaLabel={`Enable ${pack.title}`}
                    onChange={() => updateAddon(pack.id, { enabled: !pack.enabled })}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                  <FormField label={`Monthly (${catalog.currencyCode})`}>
                    <NumberInput
                      size="sm"
                      hideSteppers
                      prefix={catalog.currencySymbol}
                      min={0}
                      max={50000}
                      step={1}
                      value={pack.monthlyPrice}
                      aria-label={`${pack.title} monthly price`}
                      onValueChange={(next) =>
                        updateAddon(pack.id, {
                          monthlyPrice: Math.max(0, Math.min(50000, next)),
                        })
                      }
                    />
                  </FormField>

                  <FormField label={`Annual (${catalog.currencyCode})`}>
                    <NumberInput
                      size="sm"
                      hideSteppers
                      prefix={catalog.currencySymbol}
                      min={0}
                      max={500000}
                      step={1}
                      value={pack.annualPrice}
                      aria-label={`${pack.title} annual price`}
                      onValueChange={(next) =>
                        updateAddon(pack.id, {
                          annualPrice: Math.max(0, Math.min(500000, next)),
                        })
                      }
                    />
                  </FormField>

                  {(pack.id === 'voice_coach' || pack.id === 'extra_quota') && (
                    <FormField label="+Recitations / day">
                      <NumberInput
                        size="sm"
                        min={0}
                        max={999}
                        step={1}
                        value={pack.recitationDailyBonus}
                        aria-label={`${pack.title} daily recitation bonus`}
                        onValueChange={(next) =>
                          updateAddon(pack.id, {
                            recitationDailyBonus: Math.max(0, Math.min(999, Math.round(next))),
                          })
                        }
                      />
                    </FormField>
                  )}

                  {pack.id === 'voice_coach' && (
                    <FormField label="Spoken TTS / day">
                      <NumberInput
                        size="sm"
                        min={0}
                        max={999}
                        step={1}
                        value={pack.voiceDailyQuota}
                        aria-label={`${pack.title} daily spoken TTS quota`}
                        onValueChange={(next) =>
                          updateAddon(pack.id, {
                            voiceDailyQuota: Math.max(0, Math.min(999, Math.round(next))),
                          })
                        }
                      />
                    </FormField>
                  )}

                  {(pack.id === 'deep_scholar' || pack.id === 'extra_quota') && (
                    <FormField label="+Scholar Q&A / day">
                      <NumberInput
                        size="sm"
                        min={0}
                        max={999}
                        step={1}
                        value={pack.scholarDailyBonus}
                        aria-label={`${pack.title} daily scholar Q&A bonus`}
                        onValueChange={(next) =>
                          updateAddon(pack.id, {
                            scholarDailyBonus: Math.max(0, Math.min(999, Math.round(next))),
                          })
                        }
                      />
                    </FormField>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input
                    type="url"
                    fieldSize="sm"
                    invalid={mBad}
                    placeholder={`${pack.title} Monthly URL (https://...)`}
                    value={pack.monthlyCheckoutUrl}
                    onChange={(e) => updateAddon(pack.id, { monthlyCheckoutUrl: e.target.value })}
                  />
                  <Input
                    type="url"
                    fieldSize="sm"
                    invalid={aBad}
                    placeholder={`${pack.title} Annual URL (https://...)`}
                    value={pack.annualCheckoutUrl}
                    onChange={(e) => updateAddon(pack.id, { annualCheckoutUrl: e.target.value })}
                  />
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      </SurfaceCard>

      {/* 4. Sacred Core Lock Summary */}
      <SurfaceCard tone="custom" padding="none" className="p-4 border border-hairline bg-subtle/30 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" weight="fill" />
        <p className="type-micro leading-relaxed">
          <strong className="text-ink inline-flex items-center gap-1">
            <Lock className="w-3 h-3" /> Sacred Core Locked Free Forever:
          </strong>{' '}
          Holy Quran, Calm Mushaf, Tafsir, Hadith, Topic Explorer, Hifz, Daily Salah Log, 172-city Prayer Times, and Tajweed Mistake Drills cannot be paywalled and stay ad-free.
        </p>
      </SurfaceCard>
    </div>
  );

  const livePreviewColumn = (
    <div className="space-y-3 xl:sticky xl:top-20">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 text-xs font-semibold text-ink">
          <Eye className="w-4 h-4 text-accent" />
          <span>Live User-Facing Preview</span>
        </div>
        <span className="type-micro">Updates as you adjust numbers</span>
      </div>
      <SurfaceCard tone="custom" padding="none" className="p-4 border border-hairline-strong bg-canvas">
        <SubscriptionPlansView
          catalog={catalog}
          billingCycle={previewCycle}
          onChangeBillingCycle={setPreviewCycle}
          effectiveTier="free"
          membershipStatus="free"
          trialUsed={false}
          isAdminPreview
        />
      </SurfaceCard>
    </div>
  );

  return (
    <div className="space-y-6">
      {error && (
        <AlertBanner tone="danger" className="rounded-[var(--ds-radius-card)] p-4 flex items-start gap-2.5">
          <Warning className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </AlertBanner>
      )}
      {warning && (
        <AlertBanner tone="warning" className="rounded-[var(--ds-radius-card)] p-4 flex items-start gap-2.5">
          <Warning className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{warning}</span>
        </AlertBanner>
      )}

      {/* Sticky Publish & Status Bar */}
      <SurfaceCard padding="none" className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs">
          {savedSuccess ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-accent">
              <Check className="w-4 h-4" weight="bold" />
              <span>Operational pricing, quotas &amp; add-ons published to Firestore</span>
            </span>
          ) : hasUnsavedChanges ? (
            <span className="font-semibold text-warning">
              Unsaved changes — preview on the right, then publish when ready
            </span>
          ) : (
            <span className="text-ink-muted">
              Streamlined operational controls synced with Express API &amp; user checkout cards
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setConfirmReset(true)}>
            <ArrowCounterClockwise className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            disabled={saving || loadFailed || monthlyUrlInvalid || annualUrlInvalid || hasInvalidAddonUrl}
            onClick={() => void handlePublish()}
          >
            {saving ? 'Publishing…' : 'Save & Publish'}
          </Button>
        </div>
      </SurfaceCard>

      {/* Mobile / Tablet Pane Switcher (< xl) */}
      <div className="xl:hidden">
        <SegmentedTabs<'editor' | 'preview'>
          ariaLabel="Switch between operational editor and live preview"
          value={mobilePane}
          onChange={setMobilePane}
          options={[
            { id: 'editor', label: 'Pricing & Quotas' },
            { id: 'preview', label: 'Live Preview' },
          ]}
        />
      </div>

      {/* Responsive Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className={`xl:col-span-6 ${mobilePane === 'preview' ? 'hidden xl:block' : ''}`}>
          {editorColumn}
        </div>
        <div className={`xl:col-span-6 ${mobilePane === 'editor' ? 'hidden xl:block' : ''}`}>
          {livePreviewColumn}
        </div>
      </div>

      <ConfirmSheet
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          setCatalog(DEFAULT_SUBSCRIPTION_CATALOG);
          setConfirmReset(false);
        }}
        tone="danger"
        title="Reset Catalog to Defaults?"
        description="This replaces all unsaved and loaded draft values with the built-in default pricing, quotas, and add-on packs."
        consequence="Changes are not live until you click Save & Publish."
        confirmLabel="Reset Draft"
        cancelLabel="Cancel"
      />
    </div>
  );
};
