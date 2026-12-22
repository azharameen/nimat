import React from 'react';
import type { AppTab } from '../../types/app';
import {
  getPillarForAppTab,
  pillarToDefaultAppTab,
  setPendingHubTab,
} from '../../utils/navigationRoutes';
import { MOBILE_PRIMARY_TABS } from './navConfig';

export interface MobileBottomNavProps {
  activeTab: AppTab;
  chromeHidden: boolean;
  dueHifzCount: number;
  onSelectTab: (tab: AppTab) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  chromeHidden,
  dueHifzCount,
  onSelectTab,
}) => {
  const activePillar = getPillarForAppTab(activeTab);

  return (
    <nav
      aria-label="Mobile navigation"
      className={`md:hidden fixed bottom-0 left-0 right-0 z-[var(--ds-z-chrome)] bg-canvas/95 backdrop-blur-md border-t border-hairline pb-safe px-safe transition-transform duration-200 will-change-transform ${
        chromeHidden ? 'translate-y-full pointer-events-none' : 'translate-y-0'
      }`}
    >
      <div className="grid grid-cols-5 h-[var(--mobile-nav-h)] max-w-lg mx-auto">
        {MOBILE_PRIMARY_TABS.map((item) => {
          const Icon = item.icon;
          const active = activePillar === item.id;
          const showDueDot = item.id === 'hub' && dueHifzCount > 0 && !active;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'hub') setPendingHubTab('overview');
                onSelectTab(pillarToDefaultAppTab(item.id));
              }}
              aria-label={
                item.id === 'hub' && dueHifzCount > 0
                  ? `${item.tooltip}, ${dueHifzCount} memorization cards due`
                  : item.tooltip
              }
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[44px] min-w-0 px-0.5 transition-colors active:scale-[0.95] ${
                active ? 'text-accent' : 'text-ink-muted'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 w-8 h-[2.5px] rounded-full bg-accent"
                />
              )}
              <span className="relative inline-flex">
                <Icon className="w-[21px] h-[21px]" weight={active ? 'duotone' : 'regular'} />
                {showDueDot && (
                  <span
                    aria-label={`${dueHifzCount} Hifz cards due`}
                    className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-accent text-accent-ink text-[9px] font-bold tabular-nums flex items-center justify-center leading-none"
                  >
                    {dueHifzCount > 9 ? '9+' : dueHifzCount}
                  </span>
                )}
              </span>
              <span className="landscape-hide-label mt-1 text-[10px] font-medium leading-none tracking-tight whitespace-nowrap truncate max-w-full">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
