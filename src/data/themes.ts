import type { ThemeMode } from '../types/app';

export interface ThemePaletteSpec {
  canvas: string;
  surface: string;
  subtle: string;
  ink: string;
  body: string;
  muted: string;
  accent: string;
  accentInk: string;
  gold: string;
  border: string;
  glow: string;
}

export interface ThemeDefinition {
  id: ThemeMode;
  shortLabel: string;
  label: string;
  caption: string;
  audienceTag: string;
  commandTitle: string;
  commandDescription: string;
  keywords: string;
  polarity: 'light' | 'dark';
  metaColor: string;
  palette: ThemePaletteSpec;
}

export const DEFAULT_THEME_ID: ThemeMode = 'mushaf';

export const THEME_DEFINITIONS: ReadonlyArray<ThemeDefinition> = [
  {
    id: 'mushaf',
    shortLabel: 'Mushaf',
    label: 'Mushaf Cream',
    caption: 'Printed Quran paper',
    audienceTag: 'Default',
    commandTitle: 'Classic Mushaf Cream Theme',
    commandDescription: 'Warm glare-free Madinah Mushaf paper for everyday recitation',
    keywords: 'mushaf cream classic default paper madinah eyes comfort light',
    polarity: 'light',
    metaColor: '#F7EFDB',
    palette: {
      canvas: '#F7EFDB',
      surface: '#FCF8ED',
      subtle: '#ECE1C5',
      ink: '#1B1914',
      body: '#2F2B22',
      muted: '#5D5648',
      accent: '#125B43',
      accentInk: '#FAF5E8',
      gold: '#96681B',
      border: 'rgba(150, 104, 27, 0.36)',
      glow: 'rgba(150, 104, 27, 0.09)',
    },
  },
  {
    id: 'light',
    shortLabel: 'Parchment',
    label: 'Parchment',
    caption: 'Warm daylight',
    audienceTag: 'Daylight',
    commandTitle: 'Warm Parchment Theme',
    commandDescription: 'Crisp sunlit paper daylight theme for bright rooms',
    keywords: 'light parchment daylight crisp warm',
    polarity: 'light',
    metaColor: '#FAF7F2',
    palette: {
      canvas: '#FAF7F2',
      surface: '#FFFFFF',
      subtle: '#F2ECE1',
      ink: '#18221D',
      body: '#2C3A33',
      muted: '#52615A',
      accent: '#0F5C45',
      accentInk: '#FAF7F2',
      gold: '#9E7328',
      border: 'rgba(158, 115, 40, 0.36)',
      glow: 'rgba(158, 115, 40, 0.09)',
    },
  },
  {
    id: 'sepia',
    shortLabel: 'Sepia',
    label: 'Sepia',
    caption: 'Manuscript paper',
    audienceTag: 'Warm',
    commandTitle: 'Sepia Manuscript Theme',
    commandDescription: 'Soft aged manuscript warmth for pre-sunset study',
    keywords: 'sepia manuscript amber paper brown warm',
    polarity: 'light',
    metaColor: '#F3EAD6',
    palette: {
      canvas: '#F3EAD6',
      surface: '#FBF6E9',
      subtle: '#E8DCC2',
      ink: '#271E14',
      body: '#3E3122',
      muted: '#6C5A46',
      accent: '#185742',
      accentInk: '#FAF5E8',
      gold: '#8E611E',
      border: 'rgba(142, 97, 30, 0.42)',
      glow: 'rgba(142, 97, 30, 0.10)',
    },
  },
  {
    id: 'sage',
    shortLabel: 'Sage',
    label: 'Calm Sage',
    caption: 'Long recitation',
    audienceTag: 'Focus',
    commandTitle: 'Calm Sage Green Theme',
    commandDescription: 'Restful botanical green tint engineered for marathon Hifz & Khatam',
    keywords: 'sage green botanical hifz focus long recitation pistachio restful',
    polarity: 'light',
    metaColor: '#EAF2EC',
    palette: {
      canvas: '#EAF2EC',
      surface: '#F6FAF7',
      subtle: '#DCE9DF',
      ink: '#14231B',
      body: '#253B30',
      muted: '#4A6356',
      accent: '#0E5A42',
      accentInk: '#F4FAF6',
      gold: '#8C6621',
      border: 'rgba(14, 90, 66, 0.30)',
      glow: 'rgba(14, 90, 66, 0.08)',
    },
  },
  {
    id: 'elder',
    shortLabel: 'Elder',
    label: 'Elder Comfort',
    caption: 'High-contrast ink',
    audienceTag: 'Elders',
    commandTitle: 'Elder High-Contrast Comfort Theme',
    commandDescription: 'Ultra-crisp charcoal ink, zero glare, and reinforced dividers',
    keywords: 'elder senior accessible high contrast clarity vision large clear',
    polarity: 'light',
    metaColor: '#FBF8EE',
    palette: {
      canvas: '#FBF8EE',
      surface: '#FFFFFF',
      subtle: '#EDE6D4',
      ink: '#0D120F',
      body: '#1A221E',
      muted: '#38443D',
      accent: '#094A36',
      accentInk: '#FFFFFF',
      gold: '#7D520F',
      border: 'rgba(13, 18, 15, 0.34)',
      glow: 'rgba(125, 82, 15, 0.07)',
    },
  },
  {
    id: 'kids',
    shortLabel: 'Meadow',
    label: 'Young Learners',
    caption: 'Gentle kids meadow',
    audienceTag: 'Kids',
    commandTitle: 'Young Learners Meadow Theme',
    commandDescription: 'Bright, soothing sunlit meadow for children & family Tajweed learning',
    keywords: 'kids young learners children family meadow playful tajweed bright',
    polarity: 'light',
    metaColor: '#F2F8F3',
    palette: {
      canvas: '#F2F8F3',
      surface: '#FFFFFF',
      subtle: '#E2EFE6',
      ink: '#162B22',
      body: '#254236',
      muted: '#48685B',
      accent: '#0B7259',
      accentInk: '#FFFFFF',
      gold: '#C27612',
      border: 'rgba(194, 118, 18, 0.34)',
      glow: 'rgba(11, 114, 89, 0.09)',
    },
  },
  {
    id: 'dark',
    shortLabel: 'Night',
    label: 'Night Sanctuary',
    caption: 'Anti-halation night',
    audienceTag: 'Night',
    commandTitle: 'Night Sanctuary Theme',
    commandDescription: 'Deep emerald-charcoal dark theme preventing astigmatism text halo',
    keywords: 'dark night sanctuary charcoal astigmatism halation evening',
    polarity: 'dark',
    metaColor: '#0B1210',
    palette: {
      canvas: '#0B1210',
      surface: '#131E1A',
      subtle: '#1A2823',
      ink: '#F3EFE6',
      body: '#DCD7CC',
      muted: '#A7B4AE',
      accent: '#2FA67D',
      accentInk: '#08120F',
      gold: '#D6AE5E',
      border: 'rgba(214, 174, 94, 0.38)',
      glow: 'rgba(47, 166, 125, 0.12)',
    },
  },
  {
    id: 'oled',
    shortLabel: 'OLED',
    label: 'OLED Black',
    caption: 'True black Qiyam',
    audienceTag: 'Tahajjud',
    commandTitle: 'True Black OLED Theme',
    commandDescription: 'Zero-emission black mode for completely dark Tahajjud reading',
    keywords: 'oled black tahajjud qiyam zero glare dark',
    polarity: 'dark',
    metaColor: '#000000',
    palette: {
      canvas: '#000000',
      surface: '#0A0E0D',
      subtle: '#131917',
      ink: '#EEEAE0',
      body: '#D6D1C6',
      muted: '#98A59F',
      accent: '#34B388',
      accentInk: '#030A08',
      gold: '#DFB868',
      border: 'rgba(223, 184, 104, 0.40)',
      glow: 'rgba(47, 166, 125, 0.12)',
    },
  },
];

export const THEME_MAP: Record<ThemeMode, ThemeDefinition> = THEME_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<ThemeMode, ThemeDefinition>,
);

export const THEME_CYCLE_ORDER: ReadonlyArray<ThemeMode> = THEME_DEFINITIONS.map((def) => def.id);

export const VALID_THEMES: ReadonlySet<string> = new Set<ThemeMode>(THEME_CYCLE_ORDER);

export function getThemeDefinition(theme: ThemeMode | undefined | null): ThemeDefinition {
  if (theme && VALID_THEMES.has(theme)) {
    return THEME_MAP[theme];
  }
  return THEME_MAP[DEFAULT_THEME_ID];
}

export function isDarkTheme(theme: ThemeMode | undefined | null): boolean {
  return getThemeDefinition(theme).polarity === 'dark';
}

export function getNextTheme(current: ThemeMode): ThemeDefinition {
  const idx = THEME_CYCLE_ORDER.indexOf(current);
  const nextId = THEME_CYCLE_ORDER[(idx + 1) % THEME_CYCLE_ORDER.length];
  return THEME_MAP[nextId];
}
