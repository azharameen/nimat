import React from 'react';
import { Check } from '@phosphor-icons/react';
import {
  calculateAnnualSavings,
  formatPlanPrice,
  isValidHttpsUrl,
} from '../../services/subscriptionCatalogService';
import type {
  AddonId,
  BillingCycle,
  SubscriptionAddonPack,
  SubscriptionCatalog,
} from '../../types/app';
import { Button, FilterChip, LinkButton, SurfaceCard } from '../ui';

export interface SubscriptionAddonBuilderProps {
  catalog: SubscriptionCatalog;
  addonsList: SubscriptionAddonPack[];
  billingCycle: BillingCycle;
  activeAddonIds: AddonId[];
  focusedAddonId: AddonId | null;
  builderIncludePlusCore: boolean;
  builderSelectedAddons: AddonId[];
  builderTotals: {
    totalPrice: number;
    totalRecitation: number;
    totalScholar: number;
    totalVoice: number;
  };
  displayedPrice: string;
  isAdminPreview: boolean;
  isSignedIn: boolean;
  copiedUid: boolean;
  onToggleBuilderAddon: (id: AddonId) => void;
  onToggleIncludePlusCore: () => void;
  onSignIn?: () => void;
  onCopyUid: () => void;
  getAddonQuotaSummary: (pack: SubscriptionAddonPack) => string;
}

export const SubscriptionAddonBuilder: React.FC<SubscriptionAddonBuilderProps> = ({
  catalog,
  addonsList,
  billingCycle,
  activeAddonIds,
  focusedAddonId,
  builderIncludePlusCore,
  builderSelectedAddons,
  builderTotals,
  displayedPrice,
  isAdminPreview,
  isSignedIn,
  copiedUid,
  onToggleBuilderAddon,
  onToggleIncludePlusCore,
  onSignIn,
  onCopyUid,
  getAddonQuotaSummary,
}) => (
  <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <p className="text-xs font-semibold text-accent">Modular Add-On Packs</p>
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
        const packPrice = billingCycle === 'annual' ? pack.annualPrice : pack.monthlyPrice;
        const formattedPackPrice = formatPlanPrice(
          catalog.currencySymbol,
          packPrice,
          catalog.currencyCode,
        );
        const packSavings = calculateAnnualSavings(pack.monthlyPrice, pack.annualPrice);
        const isActiveOnAccount = activeAddonIds.includes(pack.id);
        const isSelectedInBuilder = builderSelectedAddons.includes(pack.id);
        const isFocused = focusedAddonId === pack.id;
        const addonUrl =
          billingCycle === 'annual' ? pack.annualCheckoutUrl : pack.monthlyCheckoutUrl;
        const hasAddonUrl = isValidHttpsUrl(addonUrl);

        return (
          <SurfaceCard
            key={pack.id}
            tone="custom"
            padding="none"
            className={`p-4 border flex flex-col justify-between gap-3.5 ${
              !pack.enabled
                ? 'bg-subtle/40 border-hairline opacity-70'
                : isActiveOnAccount || isFocused
                  ? 'bg-surface border-accent'
                  : isSelectedInBuilder
                    ? 'bg-surface border-accent/60'
                    : 'bg-surface border-hairline'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink">{pack.title}</p>
                  <p className="type-micro mt-0.5 leading-snug">
                    {!pack.enabled
                      ? 'Currently paused'
                      : isActiveOnAccount
                        ? 'Active on your account · Stackable'
                        : 'Works on Free or Plus Core'}
                  </p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-sm font-semibold text-ink">{formattedPackPrice}</span>
                  <span className="type-micro">
                    {billingCycle === 'annual' ? '/yr' : '/mo'}
                  </span>
                  {billingCycle === 'annual' && packSavings.hasDiscount && (
                    <p className="type-micro text-accent font-medium">
                      Save {packSavings.percent}%
                    </p>
                  )}
                </div>
              </div>

              <p className="type-micro font-medium text-accent">
                {getAddonQuotaSummary(pack)}
              </p>
              <p className="text-xs text-ink-muted leading-relaxed">{pack.description}</p>
            </div>

            <div className="pt-3 border-t border-hairline flex flex-col gap-2">
              {hasAddonUrl && pack.enabled && !isActiveOnAccount && (
                <LinkButton
                  href={addonUrl}
                  variant="primary"
                  size="sm"
                  fullWidth
                  showExternalIcon
                >
                  Get Pack · {formattedPackPrice}
                  {billingCycle === 'annual' ? '/yr' : '/mo'}
                </LinkButton>
              )}

              <Button
                variant={isSelectedInBuilder ? 'secondary' : 'ghost'}
                size="sm"
                fullWidth
                disabled={!pack.enabled}
                onClick={() => onToggleBuilderAddon(pack.id)}
                aria-pressed={isSelectedInBuilder}
                className={
                  isSelectedInBuilder
                    ? '!bg-accent-soft/80 !border-accent !text-accent font-semibold'
                    : '!border !border-hairline-strong !bg-canvas'
                }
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
              </Button>
            </div>
          </SurfaceCard>
        );
      })}
    </div>

    {/* Interactive Modular Plan Calculator Summary */}
    <SurfaceCard
      tone="custom"
      padding="none"
      className="p-4 border border-hairline-strong bg-subtle/45 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-ink">Custom Plan Calculator:</span>
          <FilterChip
            size="sm"
            active={builderIncludePlusCore}
            onClick={onToggleIncludePlusCore}
            className="whitespace-nowrap"
          >
            {builderIncludePlusCore
              ? `Base: ${catalog.plusPlanTitle} (${displayedPrice})`
              : `Base: ${catalog.freePlanTitle} (${catalog.currencySymbol}0)`}
          </FilterChip>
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
          <p className="type-micro">Estimated Total</p>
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
                onCopyUid();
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
    </SurfaceCard>
  </div>
);
