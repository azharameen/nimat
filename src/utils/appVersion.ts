function readInjectedBaseVersion(): string {
  if (typeof __APP_VERSION__ !== 'undefined' && typeof __APP_VERSION__ === 'string') {
    const trimmed = __APP_VERSION__.trim();
    if (trimmed) return trimmed;
  }
  return '1.0.0';
}

function readViteEnv(): { VITE_APP_VERSION?: unknown; DEV?: unknown } | undefined {
  try {
    if (typeof import.meta !== 'undefined' && import.meta && 'env' in import.meta) {
      return (import.meta as { env?: { VITE_APP_VERSION?: unknown; DEV?: unknown } }).env;
    }
  } catch {
    // Node/CommonJS fallback
  }
  return undefined;
}

export const APP_BASE_VERSION: string = readInjectedBaseVersion();

function resolveAppVersion(): string {
  const env = readViteEnv();
  if (env && typeof env.VITE_APP_VERSION === 'string' && env.VITE_APP_VERSION.trim()) {
    return env.VITE_APP_VERSION.trim();
  }
  if (env && env.DEV === true) {
    return `${APP_BASE_VERSION}-dev.local`;
  }
  return APP_BASE_VERSION;
}

export const APP_VERSION: string = resolveAppVersion();

export function isDevVersion(version: string = APP_VERSION): boolean {
  return version.trim().toLowerCase().includes('-dev');
}

interface ParsedSemver {
  core: [number, number, number];
  prerelease: string | null;
}

function parseSemver(raw: string): ParsedSemver | null {
  const cleaned = raw.trim().replace(/^v/i, '');
  if (!cleaned) return null;

  const withoutBuild = cleaned.split('+')[0] ?? cleaned;
  const dashIndex = withoutBuild.indexOf('-');
  const corePart = dashIndex === -1 ? withoutBuild : withoutBuild.slice(0, dashIndex);
  const prerelease =
    dashIndex === -1 ? null : withoutBuild.slice(dashIndex + 1).trim() || null;

  const segments = corePart.split('.');
  if (segments.length === 0 || segments.length > 3) return null;

  const nums: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!/^\d+$/.test(seg)) return null;
    nums[i] = Number.parseInt(seg, 10);
  }

  return { core: nums, prerelease };
}

function comparePrerelease(a: string | null, b: string | null): -1 | 0 | 1 {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;

  const aParts = a.split('.');
  const bParts = b.split('.');
  const maxLen = Math.max(aParts.length, bParts.length);

  for (let i = 0; i < maxLen; i++) {
    const ap = aParts[i];
    const bp = bParts[i];
    if (ap === undefined) return -1;
    if (bp === undefined) return 1;
    if (ap === bp) continue;

    const aIsNum = /^\d+$/.test(ap);
    const bIsNum = /^\d+$/.test(bp);

    if (aIsNum && bIsNum) {
      const an = Number.parseInt(ap, 10);
      const bn = Number.parseInt(bp, 10);
      if (an < bn) return -1;
      if (an > bn) return 1;
      continue;
    }
    if (aIsNum) return -1;
    if (bIsNum) return 1;
    return ap < bp ? -1 : 1;
  }

  return 0;
}

export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const pa = parseSemver(a);
  const pb = parseSemver(b);

  if (!pa || !pb) {
    const sa = a.trim().replace(/^v/i, '');
    const sb = b.trim().replace(/^v/i, '');
    if (sa === sb) return 0;
    return sa < sb ? -1 : 1;
  }

  for (let i = 0; i < 3; i++) {
    if (pa.core[i] < pb.core[i]) return -1;
    if (pa.core[i] > pb.core[i]) return 1;
  }

  return comparePrerelease(pa.prerelease, pb.prerelease);
}

export interface PlatformVersionPolicy {
  latestVersion: string;
  minRequiredVersion: string;
  updateUrl: string;
  releaseNotes?: string;
}

export type UpdateStatus = 'none' | 'soft' | 'force';

export function evaluateUpdateStatus(
  currentVersion: string,
  policy: PlatformVersionPolicy | null | undefined,
  isOnline: boolean,
): UpdateStatus {
  if (!isOnline || !policy) {
    return 'none';
  }
  const minRequired = typeof policy.minRequiredVersion === 'string' ? policy.minRequiredVersion.trim() : '';
  if (minRequired && compareSemver(currentVersion, minRequired) < 0) {
    return 'force';
  }
  const latest = typeof policy.latestVersion === 'string' ? policy.latestVersion.trim() : '';
  if (latest && compareSemver(currentVersion, latest) < 0) {
    return 'soft';
  }
  return 'none';
}
