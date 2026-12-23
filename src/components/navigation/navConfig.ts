import type React from 'react';
import {
  BookOpen,
  Books,
  Compass,
  House,
  SquaresFour,
  type IconWeight,
} from '@phosphor-icons/react';
import { THEME_DEFINITIONS } from '../../data/themes';
import type { AppTab, ThemeMode } from '../../types/app';
import type { PillarId } from '../../utils/navigationRoutes';

export interface NavItem {
  id: PillarId;
  label: string;
  shortLabel: string;
  shortcut: string;
  tooltip: string;
  description: string;
  icon: React.FC<{ className?: string; weight?: IconWeight }>;
}

export interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

/**
 * 5-Pillar Top-Level Navigation: Home, Quran, Hadith, Worship, Hub.
 * Quran and Hadith open directly with zero extra sub-bar; AI Scholar opens inside
 * the full-height main shell with Smart Back and sidebar navigation.
 */
export const PILLAR_NAV_ITEMS: NavItem[] = [
  {
    id: 'home',
    label: 'Home',
    shortLabel: 'Home',
    shortcut: '1',
    tooltip: 'Home (Daily Overview)',
    description: 'Today, countdown & daily sparks',
    icon: House,
  },
  {
    id: 'quran',
    label: 'Quran',
    shortLabel: 'Quran',
    shortcut: '2',
    tooltip: 'Quran (Holy Book)',
    description: 'Surah, Juz, Mushaf & audio',
    icon: BookOpen,
  },
  {
    id: 'hadith',
    label: 'Hadith',
    shortLabel: 'Hadith',
    shortcut: '3',
    tooltip: 'Hadith (Prophetic Sayings)',
    description: '10 authentic collections',
    icon: Books,
  },
  {
    id: 'worship',
    label: 'Worship',
    shortLabel: 'Worship',
    shortcut: '4',
    tooltip: 'Worship (Prayer, Dhikr & Fasting)',
    description: 'Prayer, Qibla, Duas, Fasting & Calendar',
    icon: Compass,
  },
  {
    id: 'hub',
    label: 'Hub',
    shortLabel: 'Hub',
    shortcut: '5',
    tooltip: 'Hub (Study, Memorization, Saved & Alerts)',
    description: 'Study, Practice, Library & Alerts',
    icon: SquaresFour,
  },
];

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'pillars',
    title: 'Sanctuary',
    items: PILLAR_NAV_ITEMS,
  },
];

export const ALL_NAV_ITEMS: NavItem[] = PILLAR_NAV_ITEMS;

export const MOBILE_PRIMARY_TABS: NavItem[] = PILLAR_NAV_ITEMS;

export const MORE_TABS: AppTab[] = [];

export const TAB_TITLES: Record<AppTab, string> = {
  home: 'Home',
  read: 'Quran',
  quran: 'Quran',
  hadith: 'Hadith',
  hifz: 'Memorization (Hifz)',
  recitation: 'Recitation Tutor (Tajweed)',
  worship: 'Worship & Prayer',
  learn: 'Study & Guides',
  scholar: 'AI Scholar (Islamic Q&A)',
  hub: 'Hub',
  settings: 'Account & Settings',
  admin: 'Super Admin Console',
};

export const THEME_SHORT_LABEL: Record<ThemeMode, string> = THEME_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.id] = def.shortLabel;
    return acc;
  },
  {} as Record<ThemeMode, string>,
);
