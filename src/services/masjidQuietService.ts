import {
  evaluateMasjidQuietState,
  type MasjidPin,
  type MasjidQuietEvaluation,
} from '../utils/masjidQuietEngine';
import type { PrayerDailySchedule } from './prayerService';

const MASJID_VAULT_KEY = 'nimat_masjid_quiet_vault_v1';
const OSM_OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';
const OSM_CACHE_TTL_MS = 14 * 24 * 60 * 60_000;

export interface AndroidRingerSnapshot {
  active: boolean;
  previousRingerMode: number;
  previousInterruptionFilter: number;
  restoreAtMs: number;
  masjidName?: string;
}

export interface MasjidQuietVault {
  savedPins: MasjidPin[];
  osmCachedPins: MasjidPin[];
  osmCacheAreaKey: string;
  osmCachedAtMs: number;
  manualQuietUntilMs: number;
  savedWifiSsids: string[];
  lastKnownCoords: { latitude: number; longitude: number; updatedAtMs: number } | null;
  ringerSnapshot: AndroidRingerSnapshot | null;
}

const DEFAULT_VAULT: MasjidQuietVault = {
  savedPins: [],
  osmCachedPins: [],
  osmCacheAreaKey: '',
  osmCachedAtMs: 0,
  manualQuietUntilMs: 0,
  savedWifiSsids: [],
  lastKnownCoords: null,
  ringerSnapshot: null,
};

function sanitizePins(raw: unknown, source: 'user' | 'osm', maxCount: number): MasjidPin[] {
  if (!Array.isArray(raw)) return [];
  const out: MasjidPin[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<MasjidPin>;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 64) : '';
    const name =
      typeof item.name === 'string' && item.name.trim()
        ? item.name.trim().slice(0, 80)
        : 'Local Masjid';
    const lat = Number(item.latitude);
    const lng = Number(item.longitude);
    if (!id || seen.has(id) || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    seen.add(id);
    const radius = Number(item.radiusMeters);
    out.push({
      id,
      name,
      latitude: Math.max(-89.9, Math.min(89.9, lat)),
      longitude: Math.max(-180, Math.min(180, lng)),
      radiusMeters: Number.isFinite(radius) ? Math.max(40, Math.min(350, Math.round(radius))) : 120,
      source,
      ...(typeof item.wifiSsid === 'string' && item.wifiSsid.trim()
        ? { wifiSsid: item.wifiSsid.trim().slice(0, 64) }
        : {}),
    });
    if (out.length >= maxCount) break;
  }
  return out;
}

export function loadMasjidVault(): MasjidQuietVault {
  if (typeof window === 'undefined') return { ...DEFAULT_VAULT };
  try {
    const raw = localStorage.getItem(MASJID_VAULT_KEY);
    if (!raw) return { ...DEFAULT_VAULT };
    const parsed = JSON.parse(raw) as Partial<MasjidQuietVault>;
    return {
      savedPins: sanitizePins(parsed.savedPins, 'user', 20),
      osmCachedPins: sanitizePins(parsed.osmCachedPins, 'osm', 400),
      osmCacheAreaKey:
        typeof parsed.osmCacheAreaKey === 'string' ? parsed.osmCacheAreaKey.slice(0, 48) : '',
      osmCachedAtMs: Number(parsed.osmCachedAtMs) || 0,
      manualQuietUntilMs: Number(parsed.manualQuietUntilMs) || 0,
      savedWifiSsids: Array.isArray(parsed.savedWifiSsids)
        ? Array.from(
            new Set(
              parsed.savedWifiSsids
                .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                .map((s) => s.trim().slice(0, 64)),
            ),
          ).slice(0, 12)
        : [],
      lastKnownCoords:
        parsed.lastKnownCoords &&
        Number.isFinite(parsed.lastKnownCoords.latitude) &&
        Number.isFinite(parsed.lastKnownCoords.longitude)
          ? {
              latitude: Number(parsed.lastKnownCoords.latitude),
              longitude: Number(parsed.lastKnownCoords.longitude),
              updatedAtMs: Number(parsed.lastKnownCoords.updatedAtMs) || Date.now(),
            }
          : null,
      ringerSnapshot:
        parsed.ringerSnapshot && typeof parsed.ringerSnapshot === 'object'
          ? {
              active: Boolean(parsed.ringerSnapshot.active),
              previousRingerMode: Number(parsed.ringerSnapshot.previousRingerMode) || 2,
              previousInterruptionFilter:
                Number(parsed.ringerSnapshot.previousInterruptionFilter) || 1,
              restoreAtMs: Number(parsed.ringerSnapshot.restoreAtMs) || 0,
              masjidName:
                typeof parsed.ringerSnapshot.masjidName === 'string'
                  ? parsed.ringerSnapshot.masjidName.slice(0, 80)
                  : undefined,
            }
          : null,
    };
  } catch {
    return { ...DEFAULT_VAULT };
  }
}

const masjidVaultListeners = new Set<() => void>();

export function subscribeMasjidVaultChanges(listener: () => void): () => void {
  masjidVaultListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      masjidVaultListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === MASJID_VAULT_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    masjidVaultListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function saveMasjidVault(next: MasjidQuietVault): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MASJID_VAULT_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  for (const listener of masjidVaultListeners) {
    listener();
  }
}

export function updateLastKnownMasjidCoords(latitude: number, longitude: number): void {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
  const vault = loadMasjidVault();
  // Round to ~110m precision so exact GPS coordinates are never persisted in localStorage
  vault.lastKnownCoords = {
    latitude: Math.round(latitude * 1000) / 1000,
    longitude: Math.round(longitude * 1000) / 1000,
    updatedAtMs: Date.now(),
  };
  saveMasjidVault(vault);
}

export function setManualMasjidQuietTimer(durationMinutes: number | null): MasjidQuietVault {
  const vault = loadMasjidVault();
  vault.manualQuietUntilMs =
    durationMinutes && durationMinutes > 0 ? Date.now() + durationMinutes * 60_000 : 0;
  saveMasjidVault(vault);
  return vault;
}

export function addSavedMasjidPin(pin: {
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters?: number;
  wifiSsid?: string;
}): MasjidQuietVault {
  const vault = loadMasjidVault();
  const nextPin: MasjidPin = {
    id: `usr_${Date.now().toString(36)}`,
    name: pin.name.trim().slice(0, 80) || 'My Masjid',
    latitude: Math.max(-89.9, Math.min(89.9, pin.latitude)),
    longitude: Math.max(-180, Math.min(180, pin.longitude)),
    radiusMeters: Math.max(40, Math.min(350, Math.round(pin.radiusMeters ?? 120))),
    source: 'user',
    ...(pin.wifiSsid?.trim() ? { wifiSsid: pin.wifiSsid.trim().slice(0, 64) } : {}),
  };
  vault.savedPins = [nextPin, ...vault.savedPins].slice(0, 20);
  if (nextPin.wifiSsid && !vault.savedWifiSsids.includes(nextPin.wifiSsid)) {
    vault.savedWifiSsids = [nextPin.wifiSsid, ...vault.savedWifiSsids].slice(0, 12);
  }
  saveMasjidVault(vault);
  return vault;
}

export function removeSavedMasjidPin(id: string): MasjidQuietVault {
  const vault = loadMasjidVault();
  vault.savedPins = vault.savedPins.filter((p) => p.id !== id);
  saveMasjidVault(vault);
  return vault;
}

/**
 * Queries the free OpenStreetMap Overpass API once per region/14-day TTL with zero API key or billing.
 * Caches nearby mosques locally offline for zero-latency Haversine distance evaluation.
 */
export async function refreshNearbyMasajidCache(
  latitude: number,
  longitude: number,
  force = false,
): Promise<{ fetched: boolean; count: number; fromCache: boolean }> {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return { fetched: false, count: 0, fromCache: false };
  }
  const areaKey = `${latitude.toFixed(1)},${longitude.toFixed(1)}`;
  const vault = loadMasjidVault();
  const isFresh =
    !force &&
    vault.osmCacheAreaKey === areaKey &&
    Date.now() - vault.osmCachedAtMs < OSM_CACHE_TTL_MS &&
    vault.osmCachedPins.length > 0;

  if (isFresh) {
    return { fetched: true, count: vault.osmCachedPins.length, fromCache: true };
  }

  const query = `[out:json][timeout:12];(node["amenity"="place_of_worship"]["religion"="muslim"](around:8000,${latitude.toFixed(4)},${longitude.toFixed(4)});way["amenity"="place_of_worship"]["religion"="muslim"](around:8000,${latitude.toFixed(4)},${longitude.toFixed(4)}););out center 250;`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    const res = await fetch(OSM_OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { fetched: false, count: vault.osmCachedPins.length, fromCache: false };
    }
    const json = (await res.json()) as {
      elements?: Array<{
        id?: number;
        lat?: number;
        lon?: number;
        center?: { lat?: number; lon?: number };
        tags?: { name?: string; 'name:en'?: string };
      }>;
    };

    const nextPins: MasjidPin[] = [];
    for (const el of json.elements ?? []) {
      const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
      const lon = typeof el.lon === 'number' ? el.lon : el.center?.lon;
      if (typeof lat !== 'number' || typeof lon !== 'number') continue;
      const name = (el.tags?.['name:en'] || el.tags?.name || 'Masjid').trim().slice(0, 80);
      nextPins.push({
        id: `osm_${el.id ?? nextPins.length}`,
        name,
        latitude: lat,
        longitude: lon,
        radiusMeters: 120,
        source: 'osm',
      });
      if (nextPins.length >= 250) break;
    }

    const updatedVault = loadMasjidVault();
    updatedVault.osmCachedPins = nextPins;
    updatedVault.osmCacheAreaKey = areaKey;
    updatedVault.osmCachedAtMs = Date.now();
    saveMasjidVault(updatedVault);
    return { fetched: true, count: nextPins.length, fromCache: false };
  } catch {
    return { fetched: false, count: vault.osmCachedPins.length, fromCache: false };
  }
}

export function evaluateDeviceMasjidQuiet(
  enabled: boolean,
  schedule: PrayerDailySchedule | null,
  currentWifiSsid?: string | null,
  nowMs: number = Date.now(),
): MasjidQuietEvaluation {
  const vault = loadMasjidVault();
  // Use fresh GPS reading only if updated within last 45 minutes
  const freshCoords =
    vault.lastKnownCoords && nowMs - vault.lastKnownCoords.updatedAtMs <= 45 * 60_000
      ? vault.lastKnownCoords
      : null;

  return evaluateMasjidQuietState({
    enabled,
    manualQuietUntilMs: vault.manualQuietUntilMs,
    nowMs,
    schedule,
    userCoords: freshCoords,
    savedPins: vault.savedPins,
    osmPins: vault.osmCachedPins,
    currentWifiSsid,
    savedWifiSsids: vault.savedWifiSsids,
  });
}

export async function refreshBrowserPositionQuietly(): Promise<{
  latitude: number;
  longitude: number;
} | null> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return null;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updateLastKnownMasjidCoords(pos.coords.latitude, pos.coords.longitude);
        resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      },
      () => resolve(null),
      { enableHighAccuracy: false, maximumAge: 180_000, timeout: 4_000 },
    );
  });
}
