import React, { useState } from 'react';
import { ArrowLeft } from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { useBackOnEscape } from '../../hooks/useDialogA11y';
import {
  type SettingsTab,
  useSettingsNavigation,
} from '../../hooks/useSettingsNavigation';
import { APP_VERSION, isDevVersion } from '../../utils/appVersion';
import { PlatformsDownloadSheet } from '../platforms/PlatformsDownloadSheet';
import { PWAInstallButton } from '../PWAInstallButton';
import { PersonalizationProfileSection } from '../settings/PersonalizationProfileSection';
import { SettingsAccountPanel } from '../settings/SettingsAccountPanel';
import { SettingsAppearancePanel } from '../settings/SettingsAppearancePanel';
import { SettingsSidebar } from '../settings/SettingsSidebar';
import { SegmentedTabs } from '../ui';

export interface AccountSettingsPageProps {
  backLabel?: string;
  onBack?: () => void;
  initialTab?: SettingsTab;
}

export const AccountSettingsPage: React.FC<AccountSettingsPageProps> = ({
  backLabel = 'Home',
  onBack,
  initialTab,
}) => {
  const {
    user,
    syncStatus,
    commandPaletteOpen,
    shortcutsModalOpen,
  } = useApp();

  const [showPlatformsSheet, setShowPlatformsSheet] = useState(false);
  const { activeTab, setTab, tabs, segmentedOptions } = useSettingsNavigation(initialTab);

  // Allow Esc to return cleanly when no overlay/dialog or input is focused
  useBackOnEscape(
    Boolean(onBack) && !commandPaletteOpen && !shortcutsModalOpen && !showPlatformsSheet,
    () => onBack?.(),
  );

  const syncLabel = !user
    ? 'Saved on Device'
    : syncStatus === 'syncing'
      ? 'Syncing across devices'
      : syncStatus === 'error'
        ? 'Sync paused · Saved on device'
        : 'Cloud Synced';

  const versionLabel = `v${APP_VERSION}${isDevVersion(APP_VERSION) ? ' · Dev' : ''}`;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Header & Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-hairline">
        <div className="min-w-0 space-y-1">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors group cursor-pointer"
              aria-label={`Back to ${backLabel}`}
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
              <span>Back to {backLabel}</span>
            </button>
          )}
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink tracking-tight truncate text-balance">
            Account &amp; Settings
          </h1>
          <p className="type-meta tabular-nums truncate">
            {syncLabel} · {versionLabel}
          </p>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <PWAInstallButton showFallbackGuide compact fullWidth={false} />
        </div>
      </div>

      {/* Mobile-Only Segmented Tabs Category Switcher */}
      <div className="md:hidden sticky top-0 z-[var(--ds-z-sticky)] bg-canvas/95 backdrop-blur-sm pt-1 pb-3 -mx-4 px-4 sm:-mx-6 sm:px-6 border-b border-hairline/60">
        <SegmentedTabs
          ariaLabel="Settings Category Tabs"
          options={segmentedOptions}
          value={activeTab}
          onChange={setTab}
          fullWidth
        />
      </div>

      {/* Mobile Content View (< 768px) */}
      <main
        className="md:hidden min-w-0"
        role="tabpanel"
        id={`settings-panel-mobile-${activeTab}`}
        aria-labelledby={`settings-tab-${activeTab}`}
      >
        {activeTab === 'profile' && <PersonalizationProfileSection />}
        {activeTab === 'appearance' && <SettingsAppearancePanel />}
        {activeTab === 'account' && (
          <SettingsAccountPanel onOpenPlatforms={() => setShowPlatformsSheet(true)} />
        )}
      </main>

      {/* Tablet & Desktop Balanced 2-Column Split Layout (>= 768px) */}
      <div className="hidden md:grid md:grid-cols-12 md:gap-6 lg:gap-8 items-start">
        {/* Left Sticky Sidebar (col-span-4) */}
        <div className="md:col-span-4 lg:col-span-4 sticky top-20">
          <SettingsSidebar
            activeTab={activeTab}
            onSelectTab={setTab}
            tabs={tabs}
          />
        </div>

        {/* Right Active Panel (col-span-8) */}
        <main
          className="md:col-span-8 lg:col-span-8 min-w-0"
          role="tabpanel"
          id={`settings-panel-desktop-${activeTab}`}
          aria-labelledby={`settings-tab-${activeTab}`}
        >
          {activeTab === 'profile' && <PersonalizationProfileSection />}
          {activeTab === 'appearance' && <SettingsAppearancePanel />}
          {activeTab === 'account' && (
            <SettingsAccountPanel onOpenPlatforms={() => setShowPlatformsSheet(true)} />
          )}
        </main>
      </div>

      {/* Cross-Platform Download Sheet Dialog */}
      <PlatformsDownloadSheet
        open={showPlatformsSheet}
        onClose={() => setShowPlatformsSheet(false)}
      />
    </div>
  );
};
