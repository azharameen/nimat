import React from 'react';
import { CaretRight, CloudCheck, UserCircle } from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { useEntitlements } from '../../hooks/useEntitlements';
import type { SettingsTab, SettingsTabItem } from '../../hooks/useSettingsNavigation';
import { APP_VERSION, isDevVersion } from '../../utils/appVersion';
import { PWAInstallButton } from '../PWAInstallButton';
import { Avatar, SurfaceCard } from '../ui';

export interface SettingsSidebarProps {
  activeTab: SettingsTab;
  onSelectTab: (tab: SettingsTab) => void;
  tabs: ReadonlyArray<SettingsTabItem>;
}

export const SettingsSidebar: React.FC<SettingsSidebarProps> = ({
  activeTab,
  onSelectTab,
  tabs,
}) => {
  const { user, syncStatus, state } = useApp();
  const { membership, catalog } = useEntitlements();

  const syncLabel = !user
    ? 'Local Storage'
    : syncStatus === 'syncing'
      ? 'Syncing…'
      : syncStatus === 'error'
        ? 'Sync Paused'
        : 'Cloud Synced';

  const versionLabel = `v${APP_VERSION}${isDevVersion(APP_VERSION) ? ' · Dev' : ''}`;

  return (
    <aside
      className="space-y-4"
      aria-label="Settings Categories"
    >
      {/* 1. User Snapshot Card */}
      <SurfaceCard
        tone="custom"
        padding="none"
        className="bg-surface border border-hairline p-3 sm:p-3.5 space-y-2.5"
      >
        <div className="flex items-center gap-3">
          {user ? (
            <Avatar
              src={user.photoURL}
              name={user.displayName || 'User'}
              size="md"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-subtle flex items-center justify-center text-ink-muted shrink-0 border border-hairline">
              <UserCircle className="w-6 h-6" weight="duotone" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink truncate">
              {user ? (user.displayName || 'Synced Account') : 'Guest Account'}
            </p>
            <div className="flex items-center gap-1.5 text-xs text-ink-muted truncate">
              <CloudCheck className="w-3.5 h-3.5 text-accent shrink-0" weight="bold" />
              <span className="truncate">{syncLabel}</span>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-hairline flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="truncate">
            {membership.isAdminPreviewingFree
              ? 'Testing Free Tier'
              : membership.effectiveTier === 'premium'
                ? catalog.plusPlanTitle
                : catalog.freePlanTitle}
          </span>
          <span className="tabular-nums font-mono type-micro text-ink-muted shrink-0">
            {state.preferences.theme}
          </span>
        </div>
      </SurfaceCard>

      {/* 2. Navigation Category Cards */}
      <nav className="space-y-1.5" role="tablist" aria-orientation="vertical">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onSelectTab(tab.id)}
              className={`w-full text-left transition-all duration-150 rounded-[var(--ds-radius-control)] p-3 flex items-start gap-3 border min-h-[52px] group ${
                isActive
                  ? 'bg-accent/10 border-accent/40 shadow-sm text-ink'
                  : 'bg-surface hover:bg-subtle/70 border-hairline text-ink-muted hover:text-ink'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                  isActive
                    ? 'bg-accent text-accent-ink'
                    : 'bg-subtle text-ink-muted group-hover:text-ink'
                }`}
              >
                <Icon className="w-4 h-4" weight={isActive ? 'fill' : 'duotone'} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <p
                    className={`text-sm tracking-tight truncate ${
                      isActive ? 'font-semibold text-ink' : 'font-medium'
                    }`}
                  >
                    {tab.label}
                  </p>
                  <CaretRight
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      isActive
                        ? 'text-accent translate-x-0.5'
                        : 'text-ink-muted/50 group-hover:translate-x-0.5'
                    }`}
                  />
                </div>
                <p className="mt-0.5 text-xs text-ink-muted leading-snug line-clamp-2">
                  {tab.description}
                </p>
              </div>
            </button>
          );
        })}
      </nav>

      {/* 3. PWA Install & System Metadata */}
      <div className="pt-2 space-y-3">
        <PWAInstallButton showFallbackGuide compact fullWidth />
        <p className="text-center type-micro text-ink-muted/70 tabular-nums">
          Nimat {versionLabel}
        </p>
      </div>
    </aside>
  );
};
