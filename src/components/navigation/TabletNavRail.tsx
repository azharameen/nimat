import React, { useRef, useState } from 'react';
import { Keyboard, MoonStars, Sun } from '@phosphor-icons/react';
import type { AppTab, ThemeMode } from '../../types/app';
import { BrandMark, ScrollArea, Tooltip } from '../ui';
import {
  getPillarForAppTab,
  pillarToDefaultAppTab,
  setPendingHubTab,
} from '../../utils/navigationRoutes';
import { ALL_NAV_ITEMS, THEME_SHORT_LABEL } from './navConfig';
import { ThemePickerPopover } from './ThemePickerPopover';

export interface TabletNavRailProps {
  activeTab: AppTab;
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

export const TabletNavRail: React.FC<TabletNavRailProps> = ({
  activeTab,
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
    aria-label="Tablet navigation rail"
    className="hidden md:flex lg:hidden md:flex-col md:w-[var(--ds-sidebar-collapsed-w)] md:fixed md:inset-y-0 border-r border-hairline bg-canvas z-[var(--ds-z-chrome)] items-center justify-between"
  >
    <div className="h-[var(--app-header-h)] w-full border-b border-hairline flex items-center justify-center shrink-0">
      <Tooltip content="Nimat - Live with Islam" shortcut="1" side="right">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          aria-label="Nimat - Live with Islam Home"
          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-[var(--ds-radius-control)] flex items-center justify-center shadow-xs active:scale-[0.96] transition-transform shrink-0"
        >
          <BrandMark className="w-9 h-9" />
        </button>
      </Tooltip>
    </div>

    <ScrollArea className="w-full flex-1 min-h-0 px-1.5 py-2.5" hideScrollbar>
      <nav aria-label="Primary tablet navigation" className="w-full flex flex-col gap-1">
        {ALL_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab !== 'scholar' && getPillarForAppTab(activeTab) === item.id;
          return (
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
              <button
                type="button"
                onClick={() => {
                  if (item.id === 'hub') setPendingHubTab('overview');
                  onSelectTab(pillarToDefaultAppTab(item.id));
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative w-full min-h-[46px] px-1 rounded-[var(--ds-radius-control)] flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-[0.97] ${
                  active
                    ? 'bg-accent text-accent-ink'
                    : 'text-ink-muted hover:bg-subtle hover:text-ink'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" weight={active ? 'duotone' : 'regular'} />
                <span className="text-[10px] font-medium leading-none tracking-tight">
                  {item.shortLabel}
                </span>
              </button>
            </Tooltip>
          );
        })}
      </nav>
    </ScrollArea>

    <div className="flex flex-col items-center gap-1.5 w-full px-1.5 py-2.5 border-t border-hairline shrink-0">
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
              <Sun className="w-[17px] h-[17px] text-gold" weight="duotone" />
            ) : (
              <MoonStars className="w-[17px] h-[17px] text-accent" weight="duotone" />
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
          <Keyboard className="w-[17px] h-[17px]" />
        </button>
      </Tooltip>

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
        placement="right-bottom"
        triggerRef={themeTriggerRef}
      />
    </div>
  </aside>
  );
};
