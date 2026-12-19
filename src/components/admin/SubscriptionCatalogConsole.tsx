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
import {
  DEFAULT_SYSTEM_CONFIG,
  fetchSystemConfig,
  saveSystemConfig,
} from '../../services/adminConfigService';
import { notifyServerPolicyRefresh } from '../../services/entitlementService';
import {
  CURRENCY_PRESETS,
  DEFAULT_SUBSCRIPTION_ADDONS,
  DEFAULT_SUBSCRIPTION_CATALOG,
  calculateAnnualSavings,
  fetchSubscriptionCatalog,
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
import { AlertBanner, Button, Input, SegmentedTabs, SurfaceCard, Switch } from '../ui';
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
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [previewCycle, setPreviewCycle] = useState<BillingCycle>('annual');
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchSubscriptionCatalog()
      .then((loaded) => {
        if (!active) return;
        setCatalog(loaded);
        setBaselineJson(JSON.stringify(loaded));
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load subscription catalog');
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
    if (monthlyUrlInvalid || annualUrlInvalid || hasInvalidAddonUrl) {
      setError('Checkout URLs must be empty or begin with https://');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = await saveSubscriptionCatalog(catalog);
      setCatalog(saved);
      setBaselineJson(JSON.stringify(saved));

      const rec = getFeatureFromCatalog(saved, 'ai_recitation_tutor');
      const voice = getFeatureFromCatalog(saved, 'ai_recitation_voice');
      const scholar = getFeatureFromCatalog(saved, 'ai_scholar_qa');
      const currentGlobal = await fetchSystemConfig().catch(() => DEFAULT_SYSTEM_CONFIG);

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

      await notifyServerPolicyRefresh();

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish subscription catalog');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SurfaceCard className="p-6 text-xs text-ink-muted">
        Loading operational pricing &amp; quota settings…
      </SurfaceCard>
    );
  }

  const editorColumn = (
    <div className="space-y-5">
      {/* 1. Master Controls & Trial Policy */}
      <SurfaceCard className="p-5 sm:p-6 space-y-4">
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
              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="admin-trial-days" className="text-xs text-ink-muted">
                  Days:
                </label>
                <input
                  id="admin-trial-days"
                  type="number"
                  min={1}
                  max={90}
                  value={catalog.trialDays}
                  onChange={(e) =>
                    setCatalog((prev) => ({
                      ...prev,
                      trialDays: Math.max(1, Math.min(90, Number(e.target.value) || 1)),
                    }))
                  }
                  className="w-20 min-h-[38px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2.5 py-1.5 text-sm font-medium text-ink tabular-nums text-right"
                />
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-hairline">
            <label htmlFor="admin-promo-banner" className="block text-[11px] font-medium text-ink-muted mb-1">
              Optional Promo / Ramadan Banner (single line, leave empty to hide)
            </label>
            <Input
              id="admin-promo-banner"
              type="text"
              maxLength={160}
              placeholder="e.g., Ramadan Founding Rate — Plus Core ₹79/mo"
              value={catalog.promoBanner}
              onChange={(e) => setCatalog((prev) => ({ ...prev, promoBanner: e.target.value }))}
            />
          </div>
        </div>
      </SurfaceCard>

      {/* 2. Plus Core Pricing, Currency & Daily Quotas */}
      <SurfaceCard className="p-5 sm:p-6 space-y-4">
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
          <span className="text-[11px] font-medium text-ink-muted mr-1">Currency:</span>
          {CURRENCY_PRESETS.map((preset) => {
            const active = catalog.currencyCode.toUpperCase() === preset.code;
            return (
              <button
                key={preset.code}
                type="button"
                onClick={() =>
                  setCatalog((prev) => ({
                    ...prev,
                    currencyCode: preset.code,
                    currencySymbol: preset.symbol,
                  }))
                }
                className={`min-h-[44px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-[var(--ds-radius-control)] border text-xs sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-hairline bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="admin-currency-code" className="block text-[11px] font-medium text-ink-muted mb-1">
              Code
            </label>
            <input
              id="admin-currency-code"
              type="text"
              maxLength={6}
              value={catalog.currencyCode}
              onChange={(e) =>
                setCatalog((prev) => ({ ...prev, currencyCode: e.target.value.toUpperCase() }))
              }
              className="w-full min-h-[40px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3 py-1.5 text-xs text-ink uppercase"
            />
          </div>
          <div>
            <label htmlFor="admin-currency-symbol" className="block text-[11px] font-medium text-ink-muted mb-1">
              Symbol
            </label>
            <input
              id="admin-currency-symbol"
              type="text"
              maxLength={5}
              value={catalog.currencySymbol}
              onChange={(e) => setCatalog((prev) => ({ ...prev, currencySymbol: e.target.value }))}
              className="w-full min-h-[40px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3 py-1.5 text-xs text-ink"
            />
          </div>
          <div>
            <label htmlFor="admin-monthly-price" className="block text-[11px] font-medium text-ink-muted mb-1">
              Monthly ({catalog.currencyCode})
            </label>
            <input
              id="admin-monthly-price"
              type="number"
              min={0}
              max={50000}
              step="any"
              value={catalog.monthlyPrice}
              onChange={(e) =>
                setCatalog((prev) => ({
                  ...prev,
                  monthlyPrice: Math.max(0, Math.min(50000, Number(e.target.value) || 0)),
                }))
              }
              className="w-full min-h-[40px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3 py-1.5 text-xs text-ink tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="admin-annual-price" className="block text-[11px] font-medium text-ink-muted mb-1">
              Annual ({catalog.currencyCode})
            </label>
            <input
              id="admin-annual-price"
              type="number"
              min={0}
              max={500000}
              step="any"
              value={catalog.annualPrice}
              onChange={(e) =>
                setCatalog((prev) => ({
                  ...prev,
                  annualPrice: Math.max(0, Math.min(500000, Number(e.target.value) || 0)),
                }))
              }
              className="w-full min-h-[40px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-3 py-1.5 text-xs text-ink tabular-nums"
            />
          </div>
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
          <div>
            <label htmlFor="admin-monthly-url" className="block text-[11px] font-medium text-ink-muted mb-1">
              Plus Monthly Checkout URL (HTTPS)
            </label>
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
            {monthlyUrlInvalid && <p className="mt-1 text-[11px] text-danger">Must begin with https://</p>}
          </div>
          <div>
            <label htmlFor="admin-annual-url" className="block text-[11px] font-medium text-ink-muted mb-1">
              Plus Annual Checkout URL (HTTPS)
            </label>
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
            {annualUrlInvalid && <p className="mt-1 text-[11px] text-danger">Must begin with https://</p>}
          </div>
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
                <p className="text-[11px] text-ink-muted">Daily checks on Free Forever vs Plus Core</p>
              </div>
              <div className="flex items-center gap-2.5 tabular-nums">
                <label className="text-[11px] text-ink-muted">
                  Free:
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={recFeature.freeDailyQuota}
                    onChange={(e) =>
                      updateFeature('ai_recitation_tutor', {
                        freeDailyQuota: Math.max(0, Math.min(999, Math.round(Number(e.target.value) || 0))),
                      })
                    }
                    className="ml-1.5 w-16 min-h-[34px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2 py-1 text-xs text-ink text-right"
                  />
                </label>
                <label className="text-[11px] text-ink-muted">
                  Plus:
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={recFeature.plusDailyQuota}
                    onChange={(e) =>
                      updateFeature('ai_recitation_tutor', {
                        plusDailyQuota: Math.max(1, Math.min(999, Math.round(Number(e.target.value) || 1))),
                      })
                    }
                    className="ml-1.5 w-16 min-h-[34px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2 py-1 text-xs text-ink text-right"
                  />
                </label>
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
                <p className="text-[11px] text-ink-muted">Daily questions on Free Forever vs Plus Core</p>
              </div>
              <div className="flex items-center gap-2.5 tabular-nums">
                <label className="text-[11px] text-ink-muted">
                  Free:
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={scholarFeature.freeDailyQuota}
                    onChange={(e) =>
                      updateFeature('ai_scholar_qa', {
                        freeDailyQuota: Math.max(0, Math.min(999, Math.round(Number(e.target.value) || 0))),
                      })
                    }
                    className="ml-1.5 w-16 min-h-[34px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2 py-1 text-xs text-ink text-right"
                  />
                </label>
                <label className="text-[11px] text-ink-muted">
                  Plus:
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={scholarFeature.plusDailyQuota}
                    onChange={(e) =>
                      updateFeature('ai_scholar_qa', {
                        plusDailyQuota: Math.max(1, Math.min(999, Math.round(Number(e.target.value) || 1))),
                      })
                    }
                    className="ml-1.5 w-16 min-h-[34px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2 py-1 text-xs text-ink text-right"
                  />
                </label>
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
                  <p className="text-[11px] text-ink-muted">5 voices · Voice Coach Add-On</p>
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
                  <p className="text-[11px] text-ink-muted">Included in Plus Core &amp; Voice Coach</p>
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
      <SurfaceCard className="p-5 sm:p-6 space-y-4">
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
              <div
                key={pack.id}
                className="p-4 rounded-[var(--ds-radius-card)] border border-hairline bg-subtle/20 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-ink">{pack.title}</p>
                    <p className="text-[11px] text-ink-muted mt-0.5">{pack.tagline}</p>
                  </div>
                  <Switch
                    checked={pack.enabled}
                    ariaLabel={`Enable ${pack.title}`}
                    onChange={() => updateAddon(pack.id, { enabled: !pack.enabled })}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                  <div>
                    <label className="block text-[10px] font-medium text-ink-muted mb-1">
                      Monthly ({catalog.currencyCode})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      step="any"
                      value={pack.monthlyPrice}
                      onChange={(e) =>
                        updateAddon(pack.id, {
                          monthlyPrice: Math.max(0, Math.min(50000, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full min-h-[36px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2.5 py-1 text-xs text-ink"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-medium text-ink-muted mb-1">
                      Annual ({catalog.currencyCode})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      step="any"
                      value={pack.annualPrice}
                      onChange={(e) =>
                        updateAddon(pack.id, {
                          annualPrice: Math.max(0, Math.min(500000, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full min-h-[36px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2.5 py-1 text-xs text-ink"
                    />
                  </div>

                  {(pack.id === 'voice_coach' || pack.id === 'extra_quota') && (
                    <div>
                      <label className="block text-[10px] font-medium text-ink-muted mb-1">
                        +Recitations / day
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={999}
                        value={pack.recitationDailyBonus}
                        onChange={(e) =>
                          updateAddon(pack.id, {
                            recitationDailyBonus: Math.max(
                              0,
                              Math.min(999, Math.round(Number(e.target.value) || 0)),
                            ),
                          })
                        }
                        className="w-full min-h-[36px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2.5 py-1 text-xs text-ink"
                      />
                    </div>
                  )}

                  {pack.id === 'voice_coach' && (
                    <div>
                      <label className="block text-[10px] font-medium text-ink-muted mb-1">
                        Spoken TTS / day
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={999}
                        value={pack.voiceDailyQuota}
                        onChange={(e) =>
                          updateAddon(pack.id, {
                            voiceDailyQuota: Math.max(
                              0,
                              Math.min(999, Math.round(Number(e.target.value) || 0)),
                            ),
                          })
                        }
                        className="w-full min-h-[36px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2.5 py-1 text-xs text-ink"
                      />
                    </div>
                  )}

                  {(pack.id === 'deep_scholar' || pack.id === 'extra_quota') && (
                    <div>
                      <label className="block text-[10px] font-medium text-ink-muted mb-1">
                        +Scholar Q&amp;A / day
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={999}
                        value={pack.scholarDailyBonus}
                        onChange={(e) =>
                          updateAddon(pack.id, {
                            scholarDailyBonus: Math.max(
                              0,
                              Math.min(999, Math.round(Number(e.target.value) || 0)),
                            ),
                          })
                        }
                        className="w-full min-h-[36px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2.5 py-1 text-xs text-ink"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input
                    type="url"
                    invalid={mBad}
                    placeholder={`${pack.title} Monthly URL (https://...)`}
                    value={pack.monthlyCheckoutUrl}
                    onChange={(e) => updateAddon(pack.id, { monthlyCheckoutUrl: e.target.value })}
                    className="sm:min-h-[36px]"
                  />
                  <Input
                    type="url"
                    invalid={aBad}
                    placeholder={`${pack.title} Annual URL (https://...)`}
                    value={pack.annualCheckoutUrl}
                    onChange={(e) => updateAddon(pack.id, { annualCheckoutUrl: e.target.value })}
                    className="sm:min-h-[36px]"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </SurfaceCard>

      {/* 4. Sacred Core Lock Summary */}
      <SurfaceCard className="p-4 flex items-start gap-2.5 bg-subtle/30">
        <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" weight="fill" />
        <p className="text-[11px] text-ink-muted leading-relaxed">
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
        <span className="text-[11px] text-ink-muted">Updates as you adjust numbers</span>
      </div>
      <div className="p-4 rounded-[var(--ds-radius-card)] border border-hairline-strong bg-canvas">
        <SubscriptionPlansView
          catalog={catalog}
          billingCycle={previewCycle}
          onChangeBillingCycle={setPreviewCycle}
          effectiveTier="free"
          membershipStatus="free"
          trialUsed={false}
          isAdminPreview
        />
      </div>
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

      {/* Sticky Publish & Status Bar */}
      <SurfaceCard className="p-4 flex flex-wrap items-center justify-between gap-3">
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
          {confirmReset ? (
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setCatalog(DEFAULT_SUBSCRIPTION_CATALOG);
                  setConfirmReset(false);
                }}
              >
                Confirm Reset
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(true)}>
              <ArrowCounterClockwise className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </Button>
          )}

          <Button
            variant="primary"
            size="sm"
            disabled={saving || monthlyUrlInvalid || annualUrlInvalid || hasInvalidAddonUrl}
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
    </div>
  );
};
