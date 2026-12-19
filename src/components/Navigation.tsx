import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useChrome } from '../context/ChromeContext';
import { useEntitlements } from '../hooks/useEntitlements';
import { isDarkTheme } from '../data/themes';
import { useScrollThreshold } from '../hooks/useReusableLogic';
import { AccountSettingsSheet } from './navigation/AccountSettingsSheet';
import { AppTopBar } from './navigation/AppTopBar';
import { DesktopSidebar } from './navigation/DesktopSidebar';
import { MobileBottomNav } from './navigation/MobileBottomNav';
import { TabletNavRail } from './navigation/TabletNavRail';

export interface NavigationShellProps {
  /** Viewport-locked full-height flex workspace mode */
  fullHeight?: boolean;
  /** Tailored balanced editorial max-width class per active view */
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const NavigationShell: React.FC<NavigationShellProps> = ({
  fullHeight = false,
  maxWidthClass = 'max-w-[var(--ds-page-max)]',
  children,
}) => {
  const {
    activeTab,
    setActiveTab,
    state,
    user,
    syncStatus,
    setTheme,
    toggleTheme,
    effectiveTheme,
    isAutoNightActive,
    autoNightUntilLabel,
    updatePreferences,
    showToast,
    setCommandPaletteOpen,
    setShortcutsModalOpen,
  } = useApp();
  const { chromeHidden, focusMode, sidebarCollapsed, toggleSidebarCollapsed } = useChrome();
  const { membership } = useEntitlements();
  const isScrolled = useScrollThreshold(12);
  const [profileOpen, setProfileOpen] = useState(false);

  const currentTheme = effectiveTheme;
  const isDarkPolarity = isDarkTheme(effectiveTheme);

  const handleToggleAutoNight = () => {
    const next = !state.preferences.autoNightMode;
    updatePreferences({ autoNightMode: next });
    showToast(next ? 'Auto-Night at Maghrib enabled' : 'Auto-Night paused');
  };

  const dueHifzCount = useMemo(() => {
    const now = Date.now();
    return state.hifzCards.filter((c) => c.nextReviewAt <= now).length;
  }, [state.hifzCards]);

  const isPlusTier = Boolean(user && membership.effectiveTier === 'premium');
  const tierLabel = !user
    ? 'Guest'
    : membership.isAdminPreviewingFree
      ? 'Free Preview'
      : membership.effectiveTier === 'premium'
        ? membership.isTrialActive
          ? 'Trial'
          : 'Plus'
        : 'Free';

  const syncLabel = !user
    ? 'Saved on Device'
    : syncStatus === 'syncing'
      ? 'Syncing across devices'
      : syncStatus === 'error'
        ? 'Sync paused · Saved on device'
        : 'Cloud Synced';

  return (
    <div
      className={`${fullHeight ? 'h-dvh overflow-hidden' : 'min-h-dvh'} flex bg-canvas text-ink`}
    >
      {!focusMode && (
        <>
          <TabletNavRail
            activeTab={activeTab}
            dueHifzCount={dueHifzCount}
            currentTheme={currentTheme}
            isDarkPolarity={isDarkPolarity}
            onSelectTab={setActiveTab}
            onSelectTheme={setTheme}
            onToggleTheme={toggleTheme}
            autoNightMode={Boolean(state.preferences.autoNightMode)}
            onToggleAutoNight={handleToggleAutoNight}
            isAutoNightActive={isAutoNightActive}
            autoNightUntilLabel={autoNightUntilLabel}
            onOpenShortcuts={() => setShortcutsModalOpen(true)}
          />
          <DesktopSidebar
            activeTab={activeTab}
            sidebarCollapsed={sidebarCollapsed}
            dueHifzCount={dueHifzCount}
            currentTheme={currentTheme}
            isDarkPolarity={isDarkPolarity}
            onSelectTab={setActiveTab}
            onSelectTheme={setTheme}
            onToggleTheme={toggleTheme}
            autoNightMode={Boolean(state.preferences.autoNightMode)}
            onToggleAutoNight={handleToggleAutoNight}
            isAutoNightActive={isAutoNightActive}
            autoNightUntilLabel={autoNightUntilLabel}
            onOpenShortcuts={() => setShortcutsModalOpen(true)}
          />
        </>
      )}

      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ease-out ${
          focusMode
            ? ''
            : sidebarCollapsed
              ? 'md:pl-[var(--ds-sidebar-collapsed-w)]'
              : 'md:pl-[var(--ds-sidebar-collapsed-w)] lg:pl-[var(--ds-sidebar-w)]'
        }`}
      >
        <AppTopBar
          activeTab={activeTab}
          focusMode={focusMode}
          chromeHidden={chromeHidden}
          isScrolled={isScrolled}
          sidebarCollapsed={sidebarCollapsed}
          user={user}
          syncLabel={syncLabel}
          isPlusTier={isPlusTier}
          tierLabel={tierLabel}
          onSelectHome={() => setActiveTab('home')}
          onToggleSidebar={toggleSidebarCollapsed}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onOpenScholar={() => setActiveTab('scholar')}
          onOpenProfile={() => setProfileOpen(true)}
        />

        <main
          className={`flex-1 min-w-0 w-full mx-auto px-[var(--ds-gutter-x)] ${
            fullHeight
              ? 'max-w-[1180px] min-h-0 flex flex-col pt-3 sm:pt-4 pb-2.5 md:pb-4 overflow-hidden'
              : focusMode
                ? 'max-w-[920px] pt-[var(--ds-space-4)] pb-14 md:pb-[var(--ds-space-8)]'
                : `${maxWidthClass} pt-[var(--ds-space-4)] pb-24 md:pb-[var(--ds-space-8)]`
          }`}
        >
          {children}
        </main>
      </div>

      <MobileBottomNav
        activeTab={activeTab}
        chromeHidden={chromeHidden}
        dueHifzCount={dueHifzCount}
        onSelectTab={setActiveTab}
      />

      <AccountSettingsSheet
        open={profileOpen}
        syncLabel={syncLabel}
        onClose={() => setProfileOpen(false)}
      />
    </div>
  );
};
