import type { PrayerDailySchedule } from '../services/prayerService';

export interface MasjidPin {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  source: 'user' | 'osm';
  wifiSsid?: string;
}

export type MasjidQuietReason =
  | 'manual_timer'
  | 'saved_wifi'
  | 'saved_pin'
  | 'osm_cached'
  | 'none';

export interface MasjidQuietEvaluation {
  quietActive: boolean;
  reason: MasjidQuietReason;
  matchedName: string | null;
  distanceMeters: number | null;
  endsAtMs: number | null;
  windowActive: boolean;
}

export interface EvaluateMasjidQuietInput {
  enabled: boolean;
  manualQuietUntilMs: number;
  nowMs: number;
  schedule: PrayerDailySchedule | null;
  userCoords?: { latitude: number; longitude: number } | null;
  savedPins: ReadonlyArray<MasjidPin>;
  osmPins: ReadonlyArray<MasjidPin>;
  currentWifiSsid?: string | null;
  savedWifiSsids?: ReadonlyArray<string>;
}

const EARTH_RADIUS_METERS = 6_371_000;

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export function isWithinMasjidRadius(
  userLat: number,
  userLng: number,
  pins: ReadonlyArray<MasjidPin>,
  fallbackRadiusMeters = 120,
): { matched: boolean; pin: MasjidPin | null; distanceMeters: number | null } {
  let closestPin: MasjidPin | null = null;
  let closestDist = Infinity;

  for (const pin of pins) {
    if (!Number.isFinite(pin.latitude) || !Number.isFinite(pin.longitude)) continue;
    const dist = haversineDistanceMeters(userLat, userLng, pin.latitude, pin.longitude);
    if (dist < closestDist) {
      closestDist = dist;
      closestPin = pin;
    }
  }

  if (!closestPin || !Number.isFinite(closestDist)) {
    return { matched: false, pin: null, distanceMeters: null };
  }

  const effectiveRadius = Math.max(40, Math.min(350, closestPin.radiusMeters || fallbackRadiusMeters));
  return {
    matched: closestDist <= effectiveRadius,
    pin: closestPin,
    distanceMeters: Math.round(closestDist),
  };
}

export function isPrayerOrJumuahQuietWindow(
  schedule: PrayerDailySchedule | null,
  nowMs: number,
  preMinutes = 10,
  postMinutes = 40,
  jumuahPostMinutes = 55,
): { active: boolean; prayerKey?: string; endsAtMs?: number } {
  if (!schedule) return { active: false };
  const isFriday = new Date(nowMs).getDay() === 5;

  for (const item of schedule.items) {
    if (!item.isObligatory) continue;
    const startMs = item.time.getTime() - preMinutes * 60_000;
    const post = isFriday && item.key === 'dhuhr' ? jumuahPostMinutes : postMinutes;
    const endMs = item.time.getTime() + post * 60_000;
    if (nowMs >= startMs && nowMs <= endMs) {
      return {
        active: true,
        prayerKey: item.key,
        endsAtMs: endMs,
      };
    }
  }
  return { active: false };
}

export function evaluateMasjidQuietState(input: EvaluateMasjidQuietInput): MasjidQuietEvaluation {
  // 1. Explicit manual timer works even if geolocation auto-detection is off
  if (input.manualQuietUntilMs > input.nowMs) {
    return {
      quietActive: true,
      reason: 'manual_timer',
      matchedName: 'Manual Masjid Quiet Mode',
      distanceMeters: null,
      endsAtMs: input.manualQuietUntilMs,
      windowActive: true,
    };
  }

  if (!input.enabled) {
    return {
      quietActive: false,
      reason: 'none',
      matchedName: null,
      distanceMeters: null,
      endsAtMs: null,
      windowActive: false,
    };
  }

  const windowStatus = isPrayerOrJumuahQuietWindow(input.schedule, input.nowMs);
  if (!windowStatus.active) {
    return {
      quietActive: false,
      reason: 'none',
      matchedName: null,
      distanceMeters: null,
      endsAtMs: null,
      windowActive: false,
    };
  }

  // 2. Saved Masjid Wi-Fi SSID match (Android or native capability without needing live GPS)
  const normalizedSsid = input.currentWifiSsid?.trim().toLowerCase();
  if (normalizedSsid && normalizedSsid !== '<unknown ssid>') {
    const ssidMatch =
      input.savedPins.find((p) => p.wifiSsid?.trim().toLowerCase() === normalizedSsid) ??
      (input.savedWifiSsids?.some((s) => s.trim().toLowerCase() === normalizedSsid)
        ? {
            id: 'wifi',
            name: input.currentWifiSsid?.trim() || 'Saved Masjid Wi-Fi',
            latitude: 0,
            longitude: 0,
            radiusMeters: 120,
            source: 'user' as const,
          }
        : undefined);
    if (ssidMatch) {
      return {
        quietActive: true,
        reason: 'saved_wifi',
        matchedName: ssidMatch.name,
        distanceMeters: 0,
        endsAtMs: windowStatus.endsAtMs ?? null,
        windowActive: true,
      };
    }
  }

  // 3. GPS Haversine match against user-saved Masjid pins, then free OpenStreetMap cached pins
  if (
    input.userCoords &&
    Number.isFinite(input.userCoords.latitude) &&
    Number.isFinite(input.userCoords.longitude)
  ) {
    const userHit = isWithinMasjidRadius(
      input.userCoords.latitude,
      input.userCoords.longitude,
      input.savedPins,
      120,
    );
    if (userHit.matched && userHit.pin) {
      return {
        quietActive: true,
        reason: 'saved_pin',
        matchedName: userHit.pin.name,
        distanceMeters: userHit.distanceMeters,
        endsAtMs: windowStatus.endsAtMs ?? null,
        windowActive: true,
      };
    }

    const osmHit = isWithinMasjidRadius(
      input.userCoords.latitude,
      input.userCoords.longitude,
      input.osmPins,
      120,
    );
    if (osmHit.matched && osmHit.pin) {
      return {
        quietActive: true,
        reason: 'osm_cached',
        matchedName: osmHit.pin.name,
        distanceMeters: osmHit.distanceMeters,
        endsAtMs: windowStatus.endsAtMs ?? null,
        windowActive: true,
      };
    }
  }

  return {
    quietActive: false,
    reason: 'none',
    matchedName: null,
    distanceMeters: null,
    endsAtMs: windowStatus.endsAtMs ?? null,
    windowActive: true,
  };
}
