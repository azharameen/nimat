import React, { useMemo } from 'react';
import { Check, SignIn } from '@phosphor-icons/react';
import type { SubscriptionCatalog } from '../../types/app';
import { Button } from '../ui';

export interface SignInBenefitsCardProps {
  catalog: SubscriptionCatalog;
  isSignedIn: boolean;
  variant?: 'card' | 'compact';
  showDescriptions?: boolean;
  isAdminPreview?: boolean;
  onSignIn?: () => void;
  secondaryAction?: React.ReactNode;
  className?: string;
}

export const SignInBenefitsCard: React.FC<SignInBenefitsCardProps> = ({
  catalog,
  isSignedIn,
  variant = 'card',
  showDescriptions = true,
  isAdminPreview = false,
  onSignIn,
  secondaryAction,
  className = '',
}) => {
  const enabledBenefits = useMemo(
    () =>
      [...(catalog.signInBenefits ?? [])]
        .filter((item) => item.enabled)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [catalog.signInBenefits],
  );

  if (enabledBenefits.length === 0) {
    return null;
  }

  if (variant === 'compact') {
    return (
      <div className={`space-y-2.5 text-left ${className}`}>
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-ink">{catalog.signInBenefitsTitle}</p>
          {catalog.signInBenefitsSubtitle && (
            <p className="text-[11px] text-ink-muted leading-relaxed">
              {catalog.signInBenefitsSubtitle}
            </p>
          )}
        </div>

        <ul className="space-y-1.5">
          {enabledBenefits.map((benefit) => (
            <li key={benefit.id} className="flex items-start gap-2 text-xs leading-relaxed">
              <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" weight="bold" />
              <div className="min-w-0">
                <span className="font-medium text-ink">{benefit.title}</span>
                {showDescriptions && benefit.description && (
                  <p className="text-[11px] text-ink-muted leading-relaxed">
                    {benefit.description}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>

        {!isSignedIn && (onSignIn || secondaryAction) && (
          <div className="pt-1 flex flex-wrap items-center gap-2">
            {onSignIn && (
              <Button variant="primary" size="sm" onClick={onSignIn}>
                <SignIn className="w-3.5 h-3.5" />
                <span>Sign In with Google</span>
              </Button>
            )}
            {secondaryAction}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`p-4 sm:p-5 rounded-[var(--ds-radius-card)] bg-surface border border-hairline space-y-4 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5 max-w-2xl">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-ink">{catalog.signInBenefitsTitle}</h3>
            {isSignedIn && !isAdminPreview && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-accent">
                <span aria-hidden="true">·</span>
                <Check className="w-3 h-3" weight="bold" />
                <span>Active on your account</span>
              </span>
            )}
          </div>
          {catalog.signInBenefitsSubtitle && (
            <p className="text-xs text-ink-muted leading-relaxed">
              {catalog.signInBenefitsSubtitle}
            </p>
          )}
        </div>

        {!isSignedIn && onSignIn && (
          <Button
            variant="primary"
            size="sm"
            disabled={isAdminPreview}
            onClick={onSignIn}
            className="shrink-0"
          >
            <SignIn className="w-3.5 h-3.5" />
            <span>Sign In with Google</span>
          </Button>
        )}
      </div>

      <ul
        className={`grid grid-cols-1 gap-3 pt-3 border-t border-hairline ${
          enabledBenefits.length === 2
            ? 'sm:grid-cols-2'
            : enabledBenefits.length >= 3
              ? 'md:grid-cols-3'
              : ''
        }`}
      >
        {enabledBenefits.map((benefit) => (
          <li key={benefit.id} className="flex items-start gap-2.5 text-xs leading-relaxed">
            <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" weight="bold" />
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold text-ink">{benefit.title}</p>
              {benefit.description && (
                <p className="text-[11px] text-ink-muted leading-relaxed">
                  {benefit.description}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};
