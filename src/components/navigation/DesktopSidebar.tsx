import React, { useRef, useState } from 'react';
import { Keyboard, MoonStars, Sun } from '@phosphor-icons/react';
import type { AppTab, ThemeMode } from '../../types/app';
import { PWAInstallButton } from '../PWAInstallButton';
import { BrandMark, Kbd, ScrollArea, Tooltip } from '../ui';
import {
  getPillarForAppTab,
  pillarToDefaultAppTab,
  setPendingHubTab,
} from '../../utils/navigationRoutes';
import { NAV_GROUPS, THEME_SHORT_LABEL } from './navConfig';
import { ThemePickerPopover } from './ThemePickerPopover';

export interface DesktopSidebarProps {
  activeTab: AppTab;
  sidebarCollapsed: boolean;
  dueHifzCount: number;
  currentTheme: ThemeMode;
  isDarkPolarity: boolean;
  onSelectTab: (tab: AppTab) => void;
  onSelectTheme?: (theme: ThemeMode) => void;
  onToggleTheme: () => void;
  autoNightMode?: boolean;
  onToggleAutoNight?: () => void;
  isAutoNightActive?: boolean;
  autoNightUntilLabel?: string | null;
  onOpenShortcuts: () => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeTab,
  sidebarCollapsed,
  dueHifzCount,
  currentTheme,
  isDarkPolarity,
  onSelectTab,
  onSelectTheme,
  onToggleTheme,
  autoNightMode,
  onToggleAutoNight,
  isAutoNightActive,
  autoNightUntilLabel,
  onOpenShortcuts,
}) => {
  const [themePopoverOpen, setThemePopoverOpen] = useState(false);
  const themeTriggerRef = useRef<HTMLButtonElement | null>(null);

  const handleSelectTheme = (theme: ThemeMode) => {
    if (onSelectTheme) {
      onSelectTheme(theme);
    } else {
      onToggleTheme();
    }
  };

  return (
  <aside
    aria-label="Desktop navigation sidebar"
    className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 border-r border-hairline bg-canvas z-[var(--ds-z-chrome)] transition-[width] duration-200 ease-out ${
      sidebarCollapsed ? 'lg:w-[var(--ds-sidebar-collapsed-w)]' : 'lg:w-[var(--ds-sidebar-w)]'
    }`}
  >
    {/* Sidebar Header (locked to app header height so bottom hairline aligns seamlessly) */}
    <div
      className={`h-[var(--app-header-h)] border-b border-hairline flex items-center shrink-0 ${
        sidebarCollapsed ? 'px-2 justify-center' : 'px-4 justify-between'
      }`}
    >
      {sidebarCollapsed ? (
        <Tooltip content="Nimat - Live with Islam" shortcut="1" side="right">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            aria-label="Nimat - Live with Islam Home"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-[var(--ds-radius-control)] flex items-center justify-center active:scale-[0.96] transition-transform"
          >
            <BrandMark className="w-9 h-9" />
          </button>
        </Tooltip>
      ) : (
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="min-h-[44px] flex items-center gap-2.5 text-left min-w-0 focus-visible:outline-none group"
        >
          <BrandMark className="w-9 h-9 transition-transform group-active:scale-95" />
          <div className="min-w-0">
            <span className="block font-display text-lg font-semibold tracking-tight text-ink whitespace-nowrap leading-none">
              Nimat
            </span>
            <span className="mt-1 block type-micro truncate leading-none">
              Learn · Worship · Inspire
            </span>
          </div>
        </button>
      )}
    </div>

    {/* Grouped Navigation List inside Edge-Faded ScrollArea */}
    <ScrollArea className="flex-1 min-h-0" hideScrollbar={sidebarCollapsed}>
      <nav
        aria-label="Primary navigation"
        className={sidebarCollapsed ? 'px-2 py-2.5 space-y-2.5' : 'px-2.5 py-2.5 space-y-3.5'}
      >
        {NAV_GROUPS.map((group, groupIndex) => (
          <div key={group.id}>
            {sidebarCollapsed ? (
              groupIndex > 0 && (
                <div className="mx-3 mb-2 h-px bg-hairline" aria-hidden="true" />
              )
            ) : (
              <p className="px-2.5 mb-1.5 type-micro font-semibold text-ink-muted/85">
                {group.title}
              </p>
            )}

            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab !== 'scholar' && getPillarForAppTab(activeTab) === item.id;
                const buttonEl = (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'hub') setPendingHubTab('overview');
                      onSelectTab(pillarToDefaultAppTab(item.id));
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative w-full min-h-[42px] flex items-center rounded-[var(--ds-radius-control)] text-[13px] font-medium transition-colors whitespace-nowrap active:scale-[0.99] ${
                      sidebarCollapsed
                        ? 'justify-center px-0 py-2'
                        : 'justify-between gap-2.5 px-3 py-2'
                    } ${
                      active
                        ? 'bg-accent text-accent-ink'
                        : 'text-ink-muted hover:bg-subtle hover:text-ink'
                    }`}
                  >
                    <span
                      className={`flex items-center min-w-0 ${
                        sidebarCollapsed ? 'justify-center' : 'gap-2.5'
                      }`}
                    >
                      <Icon
                        className="w-[17px] h-[17px] shrink-0"
                        weight={active ? 'duotone' : 'regular'}
                      />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>

                    {!sidebarCollapsed && (
                      <span className="flex items-center gap-1.5 shrink-0">
                        {item.id === 'hub' && dueHifzCount > 0 && (
                          <Tooltip content={`${dueHifzCount} memorization cards due (Hifz)`} side="right">
                            <span
                              className={`type-micro text-inherit font-semibold tabular-nums ${
                                active ? 'text-accent-ink/90' : 'text-accent'
                              }`}
                            >
                              {dueHifzCount}
                            </span>
                          </Tooltip>
                        )}
                        <Kbd
                          size="xs"
                          tone="plain"
                          className={`rounded-[var(--ds-radius-inset)] transition-opacity ${
                            active
                              ? 'bg-accent-ink/15 text-accent-ink/85 opacity-100'
                              : 'bg-subtle text-ink-muted opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {item.shortcut}
                        </Kbd>
                      </span>
                    )}
                  </button>
                );

                return sidebarCollapsed ? (
                  <Tooltip
                    key={item.id}
                    content={
                      item.id === 'hub' && dueHifzCount > 0
                        ? `${item.tooltip} · ${dueHifzCount} due`
                        : item.tooltip
                    }
                    shortcut={item.shortcut}
                    side="right"
                    className="w-full flex"
                  >
                    {buttonEl}
                  </Tooltip>
                ) : (
                  buttonEl
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </ScrollArea>

    {/* Sidebar Footer: Theme Toggle & Keyboard Shortcuts */}
    <div
      className={`border-t border-hairline shrink-0 ${
        sidebarCollapsed ? 'p-2 flex flex-col items-center gap-1.5' : 'p-3 space-y-2'
      }`}
    >
      {!sidebarCollapsed && <PWAInstallButton compact />}

      {sidebarCollapsed ? (
        <>
          <div className="relative">
            <Tooltip
              content={themePopoverOpen ? 'Close themes' : `Theme: ${THEME_SHORT_LABEL[currentTheme]}`}
              shortcut="t"
              side="right"
              disabled={themePopoverOpen}
            >
              <button
                ref={themeTriggerRef}
                type="button"
                onClick={() => setThemePopoverOpen((prev) => !prev)}
                aria-label={`Reading theme: ${THEME_SHORT_LABEL[currentTheme]} (click to choose)`}
                aria-haspopup="dialog"
                aria-expanded={themePopoverOpen}
                className={`w-11 h-11 rounded-[var(--ds-radius-control)] border flex items-center justify-center transition-all ${
                  themePopoverOpen
                    ? 'bg-subtle border-accent ring-1 ring-accent/30 shadow-xs'
                    : 'border-hairline hover:bg-subtle'
                }`}
              >
                {isDarkPolarity ? (
                  <Sun className="w-[18px] h-[18px] text-gold" weight="duotone" />
                ) : (
                  <MoonStars className="w-[18px] h-[18px] text-accent" weight="duotone" />
                )}
              </button>
            </Tooltip>
          </div>
          <Tooltip content="Keyboard Shortcuts" shortcut="?" side="right">
            <button
              type="button"
              onClick={onOpenShortcuts}
              aria-label="Keyboard Shortcuts"
              className="w-11 h-11 rounded-[var(--ds-radius-control)] border border-hairline flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
            >
              <Keyboard className="w-[18px] h-[18px]" />
            </button>
          </Tooltip>
        </>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <div className="relative flex-1 min-w-0">
            <Tooltip
              content={themePopoverOpen ? 'Close themes' : 'Choose reading theme'}
              shortcut="t"
              side="top"
              disabled={themePopoverOpen}
              className="w-full flex"
            >
              <button
                ref={themeTriggerRef}
                type="button"
                onClick={() => setThemePopoverOpen((prev) => !prev)}
                aria-label={`Reading theme: ${THEME_SHORT_LABEL[currentTheme]} (click to choose)`}
                aria-haspopup="dialog"
                aria-expanded={themePopoverOpen}
                className={`w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-[var(--ds-radius-control)] border text-xs font-medium transition-all whitespace-nowrap ${
                  themePopoverOpen
                    ? 'bg-subtle border-accent ring-1 ring-accent/30 text-ink shadow-xs'
                    : 'border-hairline text-ink hover:bg-subtle'
                }`}
              >
                {isDarkPolarity ? (
                  <Sun className="w-[18px] h-[18px] text-gold" weight="duotone" />
                ) : (
                  <MoonStars className="w-[18px] h-[18px] text-accent" weight="duotone" />
                )}
                <span>{THEME_SHORT_LABEL[currentTheme]}</span>
              </button>
            </Tooltip>
          </div>

          <Tooltip content="Keyboard shortcuts" shortcut="?" side="top">
            <button
              type="button"
              onClick={onOpenShortcuts}
              aria-label="Keyboard shortcuts"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[var(--ds-radius-control)] border border-hairline text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
            >
              <Keyboard className="w-[18px] h-[18px]" />
            </button>
          </Tooltip>
        </div>
      )}

      {/* Global Portal-based Theme Popover anchored to the active trigger */}
      <ThemePickerPopover
        open={themePopoverOpen}
        onClose={() => setThemePopoverOpen(false)}
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
        onToggleTheme={onToggleTheme}
        autoNightMode={autoNightMode}
        onToggleAutoNight={onToggleAutoNight}
        isAutoNightActive={isAutoNightActive}
        autoNightUntilLabel={autoNightUntilLabel}
        placement={sidebarCollapsed ? 'right-bottom' : 'top-start'}
        triggerRef={themeTriggerRef}
      />
    </div>
  </aside>
  );
};
