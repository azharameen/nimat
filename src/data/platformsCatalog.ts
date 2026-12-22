export type PlatformCategory = 'web' | 'mobile' | 'desktop' | 'watch' | 'tv';

export type PlatformAvailability = 'install_pwa' | 'live' | 'beta' | 'coming_soon';

export interface PlatformCatalogItem {
  id: string;
  name: string;
  category: PlatformCategory;
  subtitle: string;
  availability: PlatformAvailability;
  downloadUrl: string;
  appId?: string;
  notes?: string;
}

export const PLATFORM_CATEGORY_LABELS: Readonly<Record<PlatformCategory, string>> = {
  web: 'Web & PWA',
  mobile: 'Mobile',
  desktop: 'Desktop',
  watch: 'Watches',
  tv: 'TV',
};

export const PLATFORM_CATEGORY_ORDER: readonly PlatformCategory[] = [
  'web',
  'mobile',
  'desktop',
  'watch',
  'tv',
];

export const GITHUB_RELEASES_LATEST_URL = 'https://github.com/azharameen/nimat/releases/latest';
export const WEB_APP_URL = 'https://nimat-678270213339.asia-southeast1.run.app';

export const PLATFORMS_CATALOG: readonly PlatformCatalogItem[] = [
  {
    id: 'web-pwa',
    name: 'Web & PWA',
    category: 'web',
    subtitle: 'Instant offline-capable app for Chrome, Edge, Safari, and Firefox',
    availability: 'install_pwa',
    downloadUrl: WEB_APP_URL,
    notes: 'Install directly from your browser with zero store download required.',
  },
  {
    id: 'android',
    name: 'Android',
    category: 'mobile',
    subtitle: 'Signed APK via GitHub Releases (Google Play launch soon)',
    availability: 'beta',
    downloadUrl: GITHUB_RELEASES_LATEST_URL,
    appId: 'com.ibdalabs.nimat',
    notes: 'Offline Quran, Hadith, Prayer Times, Adhan reminders & native Google Sign-In.',
  },
  {
    id: 'ios-ipados',
    name: 'iOS & iPadOS',
    category: 'mobile',
    subtitle: 'iPhone & iPad via Apple App Store',
    availability: 'coming_soon',
    downloadUrl: '',
    appId: 'com.ibdalabs.nimat',
    notes: 'Use the Web PWA via Safari "Add to Home Screen" in the meantime.',
  },
  {
    id: 'windows',
    name: 'Windows',
    category: 'desktop',
    subtitle: '.msi / .exe desktop app via GitHub Releases (Tauri v2)',
    availability: 'beta',
    downloadUrl: GITHUB_RELEASES_LATEST_URL,
    appId: 'com.ibdalabs.nimat',
    notes: 'Lightweight native shell for Windows 10 & 11.',
  },
  {
    id: 'macos',
    name: 'macOS',
    category: 'desktop',
    subtitle: '.dmg desktop app via GitHub Releases (Tauri v2)',
    availability: 'beta',
    downloadUrl: GITHUB_RELEASES_LATEST_URL,
    appId: 'com.ibdalabs.nimat',
    notes: 'Universal build for Apple Silicon & Intel Macs.',
  },
  {
    id: 'linux',
    name: 'Linux',
    category: 'desktop',
    subtitle: '.AppImage / .deb desktop app via GitHub Releases (Tauri v2)',
    availability: 'beta',
    downloadUrl: GITHUB_RELEASES_LATEST_URL,
    appId: 'com.ibdalabs.nimat',
    notes: 'Packaged for Ubuntu, Debian, Fedora, and Arch-based distributions.',
  },
  {
    id: 'wear-os',
    name: 'Wear OS',
    category: 'watch',
    subtitle: 'Prayer times, Qibla direction & Tasbeeh APK via GitHub Releases',
    availability: 'beta',
    downloadUrl: GITHUB_RELEASES_LATEST_URL,
    appId: 'com.ibdalabs.nimat.wear',
  },
  {
    id: 'apple-watch',
    name: 'Apple Watch',
    category: 'watch',
    subtitle: 'Complications for next prayer, Hijri date & quick Tasbeeh',
    availability: 'coming_soon',
    downloadUrl: '',
  },
  {
    id: 'android-tv',
    name: 'Android TV / Google TV',
    category: 'tv',
    subtitle: 'Living-room prayer dashboard APK via GitHub Releases',
    availability: 'beta',
    downloadUrl: GITHUB_RELEASES_LATEST_URL,
    appId: 'com.ibdalabs.nimat.tv',
  },
  {
    id: 'apple-tv',
    name: 'Apple tvOS',
    category: 'tv',
    subtitle: 'Calm large-screen Quran reader & prayer timetable for Apple TV',
    availability: 'coming_soon',
    downloadUrl: '',
  },
];

export function getPlatformsByCategory(
  category: PlatformCategory,
): readonly PlatformCatalogItem[] {
  return PLATFORMS_CATALOG.filter((item) => item.category === category);
}
