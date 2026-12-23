import React from 'react';
import { Sparkle, Trash } from '@phosphor-icons/react';
import { Button, Tooltip } from '../ui';
import type { useEntitlements } from '../../hooks/useEntitlements';

export interface ScholarHeaderProps {
  hasMessages: boolean;
  catalog: ReturnType<typeof useEntitlements>['catalog'];
  scholar: ReturnType<typeof useEntitlements>['scholar'];
  membership: ReturnType<typeof useEntitlements>['membership'];
  isSignedIn: boolean;
  onOpenMembershipModal: (feature?: string) => void;
  onNewChat: () => void;
}

export const ScholarHeader: React.FC<ScholarHeaderProps> = ({
  hasMessages,
  catalog,
  scholar,
  membership,
  isSignedIn,
  onOpenMembershipModal,
  onNewChat,
}) => {
  return (
    <header
      role="toolbar"
      aria-label="AI Scholar workspace controls"
      className="mb-2 sm:mb-3 shrink-0 flex items-center justify-between gap-2 p-1.5 rounded-[var(--ds-radius-card)] bg-surface border border-hairline"
    >
      <div className="flex items-center gap-2 min-w-0 px-1 sm:px-2">
        <Sparkle className="w-4 h-4 text-accent shrink-0" weight="duotone" />
        <h1 className="font-display text-sm sm:text-base font-semibold text-ink truncate">
          AI Scholar
        </h1>
        <span className="hidden md:inline text-xs text-ink-muted whitespace-nowrap">
          · Islamic Q&amp;A Companion
        </span>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {catalog.premiumMembershipEnabled && (
          <Tooltip content="Daily AI Scholar Allowance & Plans" side="bottom">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenMembershipModal('ai_scholar_qa')}
              className="whitespace-nowrap"
            >
              <Sparkle className="w-3.5 h-3.5 text-accent" weight="fill" />
              <span className="tabular-nums type-micro text-inherit sm:text-xs">
                {!isSignedIn
                  ? 'Sign In'
                  : scholar.isUnlimited
                    ? membership.effectiveTier === 'premium'
                      ? 'Plus · Unlimited'
                      : 'Unlimited'
                    : scholar.reason === 'plus_required'
                      ? 'Plus Only'
                      : `${scholar.remainingToday}/${scholar.dailyLimit} left`}
              </span>
            </Button>
          </Tooltip>
        )}
        {hasMessages && (
          <Tooltip content="Start a new conversation" side="bottom">
            <Button
              variant="secondary"
              size="sm"
              aria-label="Start a new chat"
              onClick={onNewChat}
            >
              <Trash className="w-4 h-4" />
              <span className="hidden sm:inline">New Chat</span>
            </Button>
          </Tooltip>
        )}
      </div>
    </header>
  );
};
