import type { PrayerSoundMode } from '../types/app';

/**
 * Pure unaccompanied human vocal Adhan audio URLs (zero musical instruments).
 * Mishary Rashid Alafasy recitation hosted on AlAdhan CDN, cached locally via CacheStorage when enabled.
 */
export const PURE_VOCAL_ADHAN_URL = 'https://cdn.aladhan.com/audio/adhans/a9.mp3';
const ADHAN_AUDIO_CACHE_NAME = 'nimat_prayer_audio_v1';

let activeAdhanElement: HTMLAudioElement | null = null;
let activeAdhanObjectUrl: string | null = null;
const playbackListeners = new Set<(playing: boolean) => void>();

function notifyPlaybackListeners(playing: boolean): void {
  for (const listener of playbackListeners) {
    try {
      listener(playing);
    } catch {
      // Ignore listener errors
    }
  }
}

export function subscribePrayerAudioPlayback(listener: (playing: boolean) => void): () => void {
  playbackListeners.add(listener);
  return () => {
    playbackListeners.delete(listener);
  };
}

export function isPrayerAudioPlaying(): boolean {
  return Boolean(activeAdhanElement && !activeAdhanElement.paused);
}

export function stopPrayerAudio(): void {
  if (activeAdhanElement) {
    try {
      activeAdhanElement.pause();
      activeAdhanElement.currentTime = 0;
    } catch {
      // Ignore cleanup errors
    }
    activeAdhanElement = null;
  }
  if (activeAdhanObjectUrl) {
    try {
      URL.revokeObjectURL(activeAdhanObjectUrl);
    } catch {
      // Ignore URL cleanup errors
    }
    activeAdhanObjectUrl = null;
  }
  notifyPlaybackListeners(false);
}

/**
 * Synthesizes a serene pure two-tone sine chime (zero instruments, 100% offline).
 */
export function playSoftPrayerChime(singlePing = false): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const nowTime = ctx.currentTime;
    const notes = singlePing ? [587.33] : [528, 660];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, nowTime + idx * 0.24);
      gain.gain.setValueAtTime(0.0001, nowTime + idx * 0.24);
      gain.gain.exponentialRampToValueAtTime(0.11, nowTime + idx * 0.24 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, nowTime + idx * 0.24 + 0.95);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(nowTime + idx * 0.24);
      osc.stop(nowTime + idx * 0.24 + 1.0);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1850);
    return true;
  } catch {
    return false;
  }
}

export async function isVocalAdhanCached(): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  try {
    const cache = await caches.open(ADHAN_AUDIO_CACHE_NAME);
    const match = await cache.match(PURE_VOCAL_ADHAN_URL);
    return Boolean(match);
  } catch {
    return false;
  }
}

export async function cacheVocalAdhanAudio(): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  try {
    const cache = await caches.open(ADHAN_AUDIO_CACHE_NAME);
    const existing = await cache.match(PURE_VOCAL_ADHAN_URL);
    if (existing) return true;
    const response = await fetch(PURE_VOCAL_ADHAN_URL, { mode: 'cors' });
    if (!response.ok) return false;
    await cache.put(PURE_VOCAL_ADHAN_URL, response.clone());
    return true;
  } catch {
    return false;
  }
}

export async function clearVocalAdhanCache(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    await caches.delete(ADHAN_AUDIO_CACHE_NAME);
  } catch {
    // Ignore cache cleanup errors
  }
}

async function resolveVocalAdhanSource(): Promise<{ src: string; objectUrl: string | null }> {
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await caches.open(ADHAN_AUDIO_CACHE_NAME);
      const cached = await cache.match(PURE_VOCAL_ADHAN_URL);
      if (cached) {
        const blob = await cached.blob();
        const objectUrl = URL.createObjectURL(blob);
        return { src: objectUrl, objectUrl };
      }
    } catch {
      // Fall back to direct URL if online
    }
  }
  return { src: PURE_VOCAL_ADHAN_URL, objectUrl: null };
}

/**
 * Plays foreground prayer alert audio respecting PrayerSoundMode & Masjid Quiet override.
 * Automatically falls back to bundled Soft Chime if Vocal Adhan cannot load or autoplay blocks.
 */
export async function playPrayerAlertSound(
  mode: PrayerSoundMode,
  options?: { isMasjidQuiet?: boolean; isPreview?: boolean },
): Promise<{ played: boolean; usedFallbackChime: boolean }> {
  if (options?.isMasjidQuiet || mode === 'silent') {
    return { played: false, usedFallbackChime: false };
  }

  if (mode === 'system') {
    // On foreground preview, give a subtle single tone cue; native OS notification uses OS system sound.
    if (options?.isPreview) {
      return { played: playSoftPrayerChime(true), usedFallbackChime: false };
    }
    return { played: false, usedFallbackChime: false };
  }

  if (mode === 'chime') {
    return { played: playSoftPrayerChime(false), usedFallbackChime: false };
  }

  // mode === 'adhan'
  stopPrayerAudio();
  try {
    const { src, objectUrl } = await resolveVocalAdhanSource();
    const audio = new Audio(src);
    audio.preload = 'auto';
    audio.volume = 0.85;
    activeAdhanElement = audio;
    activeAdhanObjectUrl = objectUrl;

    const cleanup = () => {
      if (activeAdhanElement === audio) {
        activeAdhanElement = null;
      }
      if (objectUrl && activeAdhanObjectUrl === objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // Ignore
        }
        activeAdhanObjectUrl = null;
      }
      notifyPlaybackListeners(false);
    };

    audio.addEventListener('ended', cleanup, { once: true });
    audio.addEventListener('error', cleanup, { once: true });

    await audio.play();
    notifyPlaybackListeners(true);
    return { played: true, usedFallbackChime: false };
  } catch {
    stopPrayerAudio();
    return { played: playSoftPrayerChime(false), usedFallbackChime: true };
  }
}
