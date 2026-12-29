import type { DailyDhikrStat, HifzCard, ReflectionNote } from '../types/app.ts';

const MAX_DEVICE_BUCKETS = 8;
const MAX_PRESETS_PER_DEVICE = 30;
const MAX_DAILY_DHIKR_COUNT = 1_000_000;
const MAX_ADHKAR_IDS = 100;

function sanitizePresetMap(raw: Record<string, number> | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  const entries = Object.entries(raw).slice(0, MAX_PRESETS_PER_DEVICE);
  for (const [preset, val] of entries) {
    const cleanKey = preset.trim().slice(0, 64);
    const num = Number(val);
    if (cleanKey && Number.isFinite(num) && num >= 0) {
      out[cleanKey] = Math.min(MAX_DAILY_DHIKR_COUNT, Math.round(num));
    }
  }
  return out;
}

/**
 * Ensures `countsByDeviceAndPreset` stays within the `firestore.rules` `<= 8` device key bound
 * by folding excess non-active device buckets into `'legacy'`.
 */
export function foldDeviceBucketsToLimit(
  buckets: Record<string, Record<string, number>>,
  activeDeviceId?: string,
): Record<string, Record<string, number>> {
  const keys = Object.keys(buckets);
  if (keys.length <= MAX_DEVICE_BUCKETS) {
    return buckets;
  }

  const protectedKeys = new Set<string>(['legacy']);
  if (activeDeviceId && buckets[activeDeviceId]) {
    protectedKeys.add(activeDeviceId);
  }

  // Keep up to MAX_DEVICE_BUCKETS - 1 specific devices plus 'legacy'
  const otherKeys = keys.filter((k) => !protectedKeys.has(k));
  const keepCount = Math.max(0, MAX_DEVICE_BUCKETS - protectedKeys.size);
  const keptOthers = otherKeys.slice(-keepCount);
  const foldTargets = new Set(otherKeys.filter((k) => !keptOthers.includes(k)));

  const folded: Record<string, Record<string, number>> = {};
  const legacyAccum: Record<string, number> = { ...(buckets.legacy ?? {}) };

  for (const key of keys) {
    if (foldTargets.has(key)) {
      for (const [preset, count] of Object.entries(buckets[key] ?? {})) {
        legacyAccum[preset] = Math.min(
          MAX_DAILY_DHIKR_COUNT,
          (legacyAccum[preset] ?? 0) + Math.max(0, Math.round(count)),
        );
      }
    } else if (key !== 'legacy') {
      folded[key] = sanitizePresetMap(buckets[key]);
    }
  }

  if (Object.keys(legacyAccum).length > 0) {
    folded.legacy = sanitizePresetMap(legacyAccum);
  }

  return folded;
}

/**
 * Deterministic Pn/G-Counter merge for `dhikrStats/{dateKey}` across multiple devices.
 * Preserves legacy `Math.max` fallback when neither document carries `countsByDeviceAndPreset`.
 */
export function mergeDhikrDeviceStats(
  local: DailyDhikrStat | undefined,
  cloud: DailyDhikrStat | undefined,
  activeDeviceId?: string,
): DailyDhikrStat | undefined {
  if (!local && !cloud) return undefined;
  if (!local) return cloud;
  if (!cloud) return local;

  const dateKey = cloud.dateKey || local.dateKey;
  const completedAdhkarIds = Array.from(
    new Set([...(cloud.completedAdhkarIds ?? []), ...(local.completedAdhkarIds ?? [])]),
  ).slice(0, MAX_ADHKAR_IDS);

  const hasPerDeviceLocal = Boolean(
    local.countsByDeviceAndPreset && Object.keys(local.countsByDeviceAndPreset).length > 0,
  );
  const hasPerDeviceCloud = Boolean(
    cloud.countsByDeviceAndPreset && Object.keys(cloud.countsByDeviceAndPreset).length > 0,
  );

  if (!hasPerDeviceLocal && !hasPerDeviceCloud) {
    const mergedPresets: Record<string, number> = {};
    const allKeys = new Set([
      ...Object.keys(cloud.countsByPreset ?? {}),
      ...Object.keys(local.countsByPreset ?? {}),
    ]);
    for (const k of allKeys) {
      mergedPresets[k] = Math.max(cloud.countsByPreset?.[k] ?? 0, local.countsByPreset?.[k] ?? 0);
    }
    const presetSum = Object.values(mergedPresets).reduce((acc, n) => acc + n, 0);
    return {
      dateKey,
      totalCount: Math.min(
        MAX_DAILY_DHIKR_COUNT,
        Math.max(cloud.totalCount, local.totalCount, presetSum),
      ),
      countsByPreset: mergedPresets,
      completedAdhkarIds,
    };
  }

  // Upgrade any legacy-only side into 'legacy' bucket before per-device G-Counter merge
  const localBuckets: Record<string, Record<string, number>> = {
    ...(local.countsByDeviceAndPreset ?? {}),
  };
  if (!hasPerDeviceLocal && Object.keys(local.countsByPreset ?? {}).length > 0) {
    localBuckets.legacy = sanitizePresetMap(local.countsByPreset);
  }

  const cloudBuckets: Record<string, Record<string, number>> = {
    ...(cloud.countsByDeviceAndPreset ?? {}),
  };
  if (!hasPerDeviceCloud && Object.keys(cloud.countsByPreset ?? {}).length > 0) {
    cloudBuckets.legacy = sanitizePresetMap(cloud.countsByPreset);
  }

  const allDevices = new Set([...Object.keys(cloudBuckets), ...Object.keys(localBuckets)]);
  const mergedBucketsRaw: Record<string, Record<string, number>> = {};

  for (const devId of allDevices) {
    const cMap = sanitizePresetMap(cloudBuckets[devId]);
    const lMap = sanitizePresetMap(localBuckets[devId]);
    const presets = new Set([...Object.keys(cMap), ...Object.keys(lMap)]);
    const devOut: Record<string, number> = {};
    for (const p of presets) {
      devOut[p] = Math.max(cMap[p] ?? 0, lMap[p] ?? 0);
    }
    if (Object.keys(devOut).length > 0) {
      mergedBucketsRaw[devId] = devOut;
    }
  }

  const mergedBuckets = foldDeviceBucketsToLimit(mergedBucketsRaw, activeDeviceId);
  const countsByPreset: Record<string, number> = {};
  for (const devMap of Object.values(mergedBuckets)) {
    for (const [preset, val] of Object.entries(devMap)) {
      countsByPreset[preset] = Math.min(
        MAX_DAILY_DHIKR_COUNT,
        (countsByPreset[preset] ?? 0) + val,
      );
    }
  }

  const totalFromPresets = Object.values(countsByPreset).reduce((acc, n) => acc + n, 0);
  const mergedEpochs: Record<string, number> = {};
  const allEpochDevices = new Set([
    ...Object.keys(cloud.resetEpochs ?? {}),
    ...Object.keys(local.resetEpochs ?? {}),
  ]);
  for (const devId of Array.from(allEpochDevices).slice(0, MAX_DEVICE_BUCKETS)) {
    mergedEpochs[devId] = Math.max(cloud.resetEpochs?.[devId] ?? 0, local.resetEpochs?.[devId] ?? 0);
  }

  return {
    dateKey,
    totalCount: Math.min(MAX_DAILY_DHIKR_COUNT, totalFromPresets),
    countsByPreset,
    completedAdhkarIds,
    countsByDeviceAndPreset: mergedBuckets,
    ...(Object.keys(mergedEpochs).length > 0 ? { resetEpochs: mergedEpochs } : {}),
  };
}

/**
 * Deterministic Hifz SM-2 merge using lexicographic `(lastReviewedAt, repetitions)` dominance.
 */
export function mergeHifzCardDeterministic(
  local: HifzCard | undefined,
  cloud: HifzCard | undefined,
): { winner: HifzCard | undefined; shouldWriteBackToCloud: boolean } {
  if (!local && !cloud) return { winner: undefined, shouldWriteBackToCloud: false };
  if (!cloud && local) return { winner: local, shouldWriteBackToCloud: true };
  if (!local && cloud) return { winner: cloud, shouldWriteBackToCloud: false };
  if (!local || !cloud) return { winner: cloud ?? local, shouldWriteBackToCloud: false };

  const localReviewed = local.lastReviewedAt ?? 0;
  const cloudReviewed = cloud.lastReviewedAt ?? 0;

  if (localReviewed > cloudReviewed) {
    return { winner: local, shouldWriteBackToCloud: true };
  }
  if (cloudReviewed > localReviewed) {
    return { winner: cloud, shouldWriteBackToCloud: false };
  }
  if (local.repetitions > cloud.repetitions) {
    return { winner: local, shouldWriteBackToCloud: true };
  }
  return { winner: cloud, shouldWriteBackToCloud: false };
}

/**
 * Deterministic Last-Write-Wins merge for ReflectionNotes on `updatedAt`.
 */
export function mergeReflectionNoteDeterministic(
  local: ReflectionNote | undefined,
  cloud: ReflectionNote | undefined,
): { winner: ReflectionNote | undefined; shouldWriteBackToCloud: boolean } {
  if (!local && !cloud) return { winner: undefined, shouldWriteBackToCloud: false };
  if (!cloud && local) return { winner: local, shouldWriteBackToCloud: true };
  if (!local && cloud) return { winner: cloud, shouldWriteBackToCloud: false };
  if (!local || !cloud) return { winner: cloud ?? local, shouldWriteBackToCloud: false };

  if (local.updatedAt > cloud.updatedAt) {
    return { winner: local, shouldWriteBackToCloud: true };
  }
  return { winner: cloud, shouldWriteBackToCloud: false };
}
