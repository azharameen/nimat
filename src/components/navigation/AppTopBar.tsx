import React from 'react';
import { MagnifyingGlass, SidebarSimple, Sparkle } from '@phosphor-icons/react';
import type { User } from 'firebase/auth';
import type { AppTab } from '../../types/app';
import { Avatar, BrandMark, KeyboardShortcut, Tooltip } from '../ui';
import { TAB_TITLES } from './navConfig';

export interface AppTopBarProps {
  activeTab: AppTab;
  focusMode: boolean;
  chromeHidden: boolean;
  isScrolled: boolean;
  sidebarCollapsed: boolean;
  user: User | null;
  syncLabel: string;
  isPlusTier?: boolean;
  tierLabel?: string;
  onSelectHome: () => void;
  onToggleSidebar: () => void;
  onOpenCommandPalette: () => void;
  onOpenScholar: () => void;
  onOpenProfile: () => void;
}

export const AppTopBar: React.FC<AppTopBarProps> = ({
  activeTab,
  focusMode,
  chromeHidden,
  isScrolled,
  sidebarCollapsed,
  user,
  syncLabel,
  isPlusTier = false,
  tierLabel = 'Guest',
  onSelectHome,
  onToggleSidebar,
  onOpenCommandPalette,
  onOpenScholar,
  onOpenProfile,
}) => (
  <>
    {/* TIER 2 & 3 (TABLET & DESKTOP md+): Fixed-Height Sticky App Header Bar */}
    {!focusMode && (
      <header
        aria-label="Application header"
        className={`hidden md:flex sticky top-0 z-[var(--ds-z-chrome)] h-[var(--app-header-h)] px-[var(--ds-gutter-x)] items-center justify-between gap-3 bg-canvas/94 backdrop-blur-md border-b transition-[border-color,box-shadow] duration-150 shrink-0 ${
          isScrolled
            ? 'border-hairline-strong shadow-[var(--ds-shadow-topbar)]'
            : 'border-hairline'
        }`}
      >
        {/* Left: Sidebar Toggle (lg+) & Active Workspace Context */}
        <div className="flex items-center gap-2.5 min-w-0">
          <Tooltip
            content={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            shortcut="["
            side="bottom"
            className="hidden lg:inline-flex"
          >
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!sidebarCollapsed}
              className="w-9 h-9 rounded-[var(--ds-radius-control)] border border-hairline bg-surface flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0"
            >
              <SidebarSimple
                className="w-[17px] h-[17px]"
                weight={sidebarCollapsed ? 'regular' : 'duotone'}
              />
            </button>
          </Tooltip>

          <div className="flex items-center gap-2 min-w-0 text-sm">
            <span className="font-medium text-ink truncate">{TAB_TITLES[activeTab]}</span>
          </div>
        </div>

        {/* Right: Controlled-Width Quick Search + AI Scholar + User Avatar */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <Tooltip
            content="Search & Quick Jump (Quran, Hadith, Guides)"
            shortcut="⌘K"
            side="bottom"
            className="shrink-0"
          >
            <button
              type="button"
              onClick={onOpenCommandPalette}
              aria-label="Search & Quick Jump"
              className="w-[196px] lg:w-[240px] h-9 px-3 rounded-[var(--ds-radius-control)] bg-surface border border-hairline hover:border-hairline-strong text-xs text-ink-muted hover:text-ink flex items-center justify-between gap-2 transition-colors active:scale-[0.99]"
            >
              <span className="flex items-center gap-2 min-w-0">
                <MagnifyingGlass className="w-3.5 h-3.5 text-accent shrink-0" />
                <span className="truncate lg:hidden">Search…</span>
                <span className="truncate hidden lg:inline">
                  Search Quran, Hadith…
                </span>
              </span>
              <KeyboardShortcut shortcut="⌘K" size="sm" tone="subtle" />
            </button>
          </Tooltip>

          <Tooltip content="Ask AI Scholar (Islamic Q&A)" shortcut="7" side="bottom">
            <button
              type="button"
              onClick={onOpenScholar}
              aria-label="Ask AI Scholar (Islamic Q&A)"
              aria-current={activeTab === 'scholar' ? 'page' : undefined}
              className={`h-9 px-2.5 rounded-[var(--ds-radius-control)] border flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors active:scale-[0.98] ${
                activeTab === 'scholar'
                  ? 'bg-accent text-accent-ink border-transparent'
                  : 'border-hairline bg-surface text-ink hover:bg-subtle hover:border-hairline-strong'
              }`}
            >
              <Sparkle
                className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'scholar' ? 'text-accent-ink' : 'text-accent'}`}
                weight={activeTab === 'scholar' ? 'fill' : 'duotone'}
              />
              <span>Scholar</span>
            </button>
          </Tooltip>
          <Tooltip
            content={
              user
                ? `${user.displayName || 'Account'} · ${tierLabel} · ${syncLabel}`
                : 'Account, Reading Theme & Cloud Sync'
            }
            side="bottom"
          >
            <button
              type="button"
              onClick={onOpenProfile}
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              aria-label={`Open account (${tierLabel}) and sync settings`}
              className={`rounded-full flex items-center justify-center transition-transform active:scale-[0.96] shrink-0 ${
                activeTab === 'settings'
                  ? 'ring-2 ring-accent ring-offset-2 ring-offset-canvas'
                  : ''
              }`}
            >
              <Avatar
                src={user?.photoURL}
                name={user?.displayName || undefined}
                size="md"
                ring={user && isPlusTier ? 'gold' : 'none'}
                fallbackTone={user && isPlusTier ? 'gold' : 'accent'}
              />
            </button>
          </Tooltip>
        </div>
      </header>
    )}

    {/* TIER 1 (MOBILE <md): Edge-to-Edge Safe-Area 3-Zone Top Bar */}
    <header
      className={`md:hidden sticky top-0 z-[var(--ds-z-chrome)] pt-safe px-safe bg-canvas/94 backdrop-blur-md border-b transition-[transform,border-color,box-shadow] duration-200 will-change-transform ${
        isScrolled ? 'border-hairline-strong shadow-xs' : 'border-hairline'
      } ${chromeHidden ? '-translate-y-full pointer-events-none' : 'translate-y-0'}`}
    >
      <div className="h-[var(--app-header-h)] px-[var(--ds-gutter-x)] flex items-center justify-between gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onSelectHome}
          aria-label="Nimat - Live with Islam Home"
          className="min-w-[44px] sm:min-w-0 min-h-[44px] flex items-center justify-center sm:justify-start gap-2 font-display text-[16px] sm:text-[17px] font-semibold tracking-tight text-ink whitespace-nowrap shrink-0"
        >
          <BrandMark className="w-7 h-7" />
          <span className="hidden sm:inline">Nimat</span>
        </button>

        <div className="flex-1 min-w-0 flex items-center justify-end">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Search & Quick Jump"
            className="group w-full max-w-[176px] sm:max-w-[220px] min-h-[44px] flex items-center"
          >
            <span className="w-full h-9 px-2.5 sm:px-3 rounded-[var(--ds-radius-control)] bg-surface border border-hairline group-hover:border-hairline-strong text-xs text-ink-muted group-hover:text-ink flex items-center gap-2 transition-colors group-active:scale-[0.98]">
              <MagnifyingGlass className="w-3.5 h-3.5 text-accent shrink-0" />
              <span className="truncate sm:hidden">Search Quran…</span>
              <span className="truncate hidden sm:inline">
                Search Quran, Hadith…
              </span>
            </span>
          </button>
        </div>

        <Tooltip content="Ask AI Scholar (Islamic Q&A)" shortcut="7" side="bottom" className="shrink-0">
          <button
            type="button"
            onClick={onOpenScholar}
            aria-label="Ask AI Scholar (Islamic Q&A)"
            aria-current={activeTab === 'scholar' ? 'page' : undefined}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 active:scale-[0.96] transition-transform"
          >
            <span
              className={`w-8 h-8 rounded-[var(--ds-radius-control)] border flex items-center justify-center transition-colors ${
                activeTab === 'scholar'
                  ? 'bg-accent text-accent-ink border-transparent'
                  : 'border-hairline bg-surface hover:bg-subtle text-accent'
              }`}
            >
              <Sparkle className="w-4 h-4" weight={activeTab === 'scholar' ? 'fill' : 'duotone'} />
            </span>
          </button>
        </Tooltip>

        <Tooltip
          content={
            user
              ? `${user.displayName || 'Account'} · ${tierLabel} · ${syncLabel}`
              : 'Account, Theme & Sync Settings'
          }
          side="bottom"
          className="shrink-0"
        >
          <button
            type="button"
            onClick={onOpenProfile}
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            aria-label={`Account (${tierLabel}), reading theme, and cloud sync`}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-ink shrink-0 active:scale-[0.96] transition-transform"
          >
            <Avatar
              src={user?.photoURL}
              name={user?.displayName || undefined}
              size="sm"
              ring={user && isPlusTier ? 'gold' : 'none'}
              fallbackTone={user && isPlusTier ? 'gold' : 'accent'}
              className={
                activeTab === 'settings'
                  ? 'ring-2 ring-accent ring-offset-2 ring-offset-canvas'
                  : ''
              }
            />
          </button>
        </Tooltip>
      </div>
    </header>
  </>
);
