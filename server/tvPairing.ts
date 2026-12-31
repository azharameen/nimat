import crypto from 'crypto';
import fs from 'fs';
import type { Express, Request, Response } from 'express';
import {
  ACTIVE_FIREBASE_SERVER_CONFIG,
  verifyFirebaseIdToken,
} from './entitlementGuard.ts';
import { tvApiRateLimiter } from './middleware/security.ts';
import type {
  PublicSharedDisplaySchedule,
  SharedDisplaySchedule,
  TvChannelRecord,
  TvPairingCodeIndex,
  TvPairingSession,
} from '../src/types/app.ts';

const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
  ACTIVE_FIREBASE_SERVER_CONFIG.projectId,
)}/databases/${encodeURIComponent(ACTIVE_FIREBASE_SERVER_CONFIG.databaseId)}/documents`;

const UPSTREAM_FETCH_TIMEOUT_MS = 8_000;
const PAIRING_TTL_MS = 300_000; // 5 minutes
const POLL_GRACE_MS = 30_000; // 30s idempotent retry window
const MAX_FAILED_ATTEMPTS = 5;
const UNAMBIGUOUS_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// ===============================================================
// Pure Helpers (Unit-Testable)
// ===============================================================

export function generateUnambiguousPairingCode(length = 6): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += UNAMBIGUOUS_CODE_CHARS[crypto.randomInt(0, UNAMBIGUOUS_CODE_CHARS.length)];
  }
  return out;
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function parseTvChannelBearerToken(
  authHeader?: string,
): { channelId: string; secret: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const raw = authHeader.slice('Bearer '.length).trim();
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0 || dotIdx >= raw.length - 1) return null;
  const channelId = raw.slice(0, dotIdx);
  const secret = raw.slice(dotIdx + 1);
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(channelId)) return null;
  if (!/^[a-zA-Z0-9_-]{16,128}$/.test(secret)) return null;
  return { channelId, secret };
}

export function toPublicSharedDisplaySchedule(
  schedule: SharedDisplaySchedule,
): PublicSharedDisplaySchedule {
  const { ownerUid: _omitted, ...publicPart } = schedule;
  return publicPart;
}

export function sanitizePlainText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function sanitizeSharedDisplayScheduleInput(
  raw: unknown,
  ownerUid: string,
  scheduleId: string,
  existingRevokedVersion = 0,
): SharedDisplaySchedule {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const loc = (input.location && typeof input.location === 'object'
    ? input.location
    : {}) as Record<string, unknown>;
  const offsets = (input.prayerOffsets && typeof input.prayerOffsets === 'object'
    ? input.prayerOffsets
    : {}) as Record<string, unknown>;

  const displayMode = input.displayMode === 'masjid' ? 'masjid' : 'household';
  const displayTitle =
    sanitizePlainText(input.displayTitle, 80) ||
    (displayMode === 'masjid' ? 'Masjid Display' : 'Home Sanctuary');
  const masjidNotice = sanitizePlainText(input.masjidNotice, 240);
  const jumuahTime = sanitizePlainText(input.jumuahTime, 16);

  const themeModeRaw = input.themeMode;
  const themeMode: SharedDisplaySchedule['themeMode'] =
    themeModeRaw === 'oled' ||
    themeModeRaw === 'mushaf' ||
    themeModeRaw === 'elder'
      ? themeModeRaw
      : 'dark';

  const asrMadhab = input.asrMadhab === 'hanafi' ? 'hanafi' : 'shafi';
  const hijriOffsetDays = clampInt(input.hijriOffsetDays, -2, 2, 0);

  let iqamahOffsetsMinutes: SharedDisplaySchedule['iqamahOffsetsMinutes'];
  if (input.iqamahOffsetsMinutes && typeof input.iqamahOffsetsMinutes === 'object') {
    const iq = input.iqamahOffsetsMinutes as Record<string, unknown>;
    iqamahOffsetsMinutes = {
      fajr: clampInt(iq.fajr, 0, 120, 15),
      dhuhr: clampInt(iq.dhuhr, 0, 120, 15),
      asr: clampInt(iq.asr, 0, 120, 15),
      maghrib: clampInt(iq.maghrib, 0, 60, 5),
      isha: clampInt(iq.isha, 0, 120, 15),
    };
  }

  return {
    id: scheduleId,
    ownerUid,
    displayMode,
    displayTitle,
    location: {
      name: sanitizePlainText(loc.name, 80) || 'Makkah',
      country: sanitizePlainText(loc.country, 80) || 'Saudi Arabia',
      latitude: Number.isFinite(Number(loc.latitude)) ? Number(loc.latitude) : 21.4225,
      longitude: Number.isFinite(Number(loc.longitude)) ? Number(loc.longitude) : 39.8262,
      ...(typeof loc.timeZone === 'string' && loc.timeZone.trim()
        ? { timeZone: loc.timeZone.trim().slice(0, 64) }
        : {}),
      recommendedMethod:
        sanitizePlainText(loc.recommendedMethod, 40) || 'UmmAlQura',
    },
    prayerMethod: sanitizePlainText(input.prayerMethod, 40) || 'UmmAlQura',
    asrMadhab,
    prayerOffsets: {
      fajr: clampInt(offsets.fajr, -30, 30, 0),
      dhuhr: clampInt(offsets.dhuhr, -30, 30, 0),
      asr: clampInt(offsets.asr, -30, 30, 0),
      maghrib: clampInt(offsets.maghrib, -30, 30, 0),
      isha: clampInt(offsets.isha, -30, 30, 0),
    },
    hijriOffsetDays,
    ...(iqamahOffsetsMinutes ? { iqamahOffsetsMinutes } : {}),
    ...(jumuahTime ? { jumuahTime } : {}),
    ...(masjidNotice ? { masjidNotice } : {}),
    themeMode,
    autoNightMode: Boolean(input.autoNightMode),
    elderComfort: Boolean(input.elderComfort),
    channelRevokedVersion: Math.max(0, Math.floor(existingRevokedVersion)),
    updatedAt: Date.now(),
  };
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxHits: number;

  constructor(maxHits: number, windowMs: number) {
    this.maxHits = maxHits;
    this.windowMs = windowMs;
  }

  check(key: string, now = Date.now()): boolean {
    const cutoff = now - this.windowMs;
    const hits = (this.buckets.get(key) ?? []).filter((t) => t > cutoff);
    if (hits.length >= this.maxHits) {
      this.buckets.set(key, hits);
      return false;
    }
    hits.push(now);
    this.buckets.set(key, hits);
    if (this.buckets.size > 5000) {
      for (const [k, arr] of this.buckets.entries()) {
        if (arr.every((t) => t <= cutoff)) this.buckets.delete(k);
      }
    }
    return true;
  }
}

// ===============================================================
// Server IAM OAuth2 Credentials & Firestore REST Helpers
// ===============================================================

interface ServiceAccountJson {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

let cachedIamToken: { token: string; expiresAtMs: number } | null = null;
let iamTokenPromise: Promise<string> | null = null;

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function fetchIamAccessTokenFromServiceAccount(
  saPath: string,
): Promise<{ token: string; expiresAtMs: number }> {
  const raw = fs.readFileSync(saPath, 'utf8');
  const sa = JSON.parse(raw) as ServiceAccountJson;
  if (!sa.client_email || !sa.private_key) {
    throw new Error('Invalid GOOGLE_APPLICATION_CREDENTIALS JSON');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const tokenUri = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: tokenUri,
      iat: nowSec,
      exp: nowSec + 3600,
    }),
  );
  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  const signature = base64UrlEncode(signer.sign(sa.private_key));
  const assertion = `${signingInput}.${signature}`;

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const resp = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
  });
  if (!resp.ok) {
    throw new Error(`IAM token exchange failed (${resp.status})`);
  }
  const json = (await resp.json()) as { access_token: string; expires_in?: number };
  return {
    token: json.access_token,
    expiresAtMs: Date.now() + Math.max(60, (json.expires_in ?? 3600) - 120) * 1000,
  };
}

async function fetchIamAccessTokenFromMetadata(): Promise<{
  token: string;
  expiresAtMs: number;
}> {
  const resp = await fetch(
    'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
    {
      headers: { 'Metadata-Flavor': 'Google' },
      signal: AbortSignal.timeout(3_000),
    },
  );
  if (!resp.ok) {
    throw new Error(`Metadata server token fetch failed (${resp.status})`);
  }
  const json = (await resp.json()) as { access_token: string; expires_in?: number };
  return {
    token: json.access_token,
    expiresAtMs: Date.now() + Math.max(60, (json.expires_in ?? 3600) - 120) * 1000,
  };
}

async function getServerIamAccessToken(): Promise<string> {
  if (cachedIamToken && cachedIamToken.expiresAtMs > Date.now()) {
    return cachedIamToken.token;
  }
  if (iamTokenPromise) return iamTokenPromise;

  iamTokenPromise = (async () => {
    try {
      const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
      if (credPath && fs.existsSync(credPath)) {
        cachedIamToken = await fetchIamAccessTokenFromServiceAccount(credPath);
        return cachedIamToken.token;
      }
      cachedIamToken = await fetchIamAccessTokenFromMetadata();
      return cachedIamToken.token;
    } finally {
      iamTokenPromise = null;
    }
  })();

  return iamTokenPromise;
}

type FsVal =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { mapValue: { fields: Record<string, FsVal> } }
  | { arrayValue: { values: FsVal[] } };

function encodeFsValue(value: unknown): FsVal {
  if (value === null || value === undefined) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    if (Number.isInteger(value)) return { integerValue: String(value) };
    return { doubleValue: value };
  }
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map((v) => encodeFsValue(v)) } };
  }
  if (typeof value === 'object') {
    const fields: Record<string, FsVal> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeFsValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

function decodeFsValue(val: FsVal | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return Date.parse(val.timestampValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) return (val.arrayValue.values ?? []).map(decodeFsValue);
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = decodeFsValue(v);
    }
    return out;
  }
  return undefined;
}

const ALLOWED_IAM_COLLECTIONS = new Set([
  'tv_pairings',
  'tv_pairing_codes',
  'tv_channels',
  'shared_schedules',
  'users',
]);
const SAFE_PATH_SEGMENT_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function buildSafeFirestoreDocUrl(docPath: string): URL {
  const segments = docPath.split('/');
  if (
    segments.length < 2 ||
    segments.length % 2 !== 0 ||
    !ALLOWED_IAM_COLLECTIONS.has(segments[0]) ||
    !segments.every((seg) => SAFE_PATH_SEGMENT_RE.test(seg))
  ) {
    throw new Error('Invalid Firestore document path');
  }
  const encodedPath = segments.map((seg) => encodeURIComponent(seg)).join('/');
  const url = new URL(`${FIRESTORE_BASE}/${encodedPath}`);
  if (url.origin !== 'https://firestore.googleapis.com') {
    throw new Error('Unexpected Firestore origin');
  }
  return url;
}

async function iamGetDoc<T>(docPath: string): Promise<T | null> {
  const token = await getServerIamAccessToken();
  const safeUrl = buildSafeFirestoreDocUrl(docPath);
  const resp = await fetch(safeUrl, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
  });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    throw new Error(`Firestore IAM GET failed (${resp.status})`);
  }
  const json = (await resp.json()) as { fields?: Record<string, FsVal> };
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(json.fields ?? {})) {
    out[k] = decodeFsValue(v);
  }
  return out as T;
}

async function iamSetDoc(docPath: string, data: Record<string, unknown>): Promise<void> {
  const token = await getServerIamAccessToken();
  const safeUrl = buildSafeFirestoreDocUrl(docPath);
  const fields: Record<string, FsVal> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) fields[k] = encodeFsValue(v);
  }
  const resp = await fetch(safeUrl, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ fields }),
    signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
  });
  if (!resp.ok) {
    throw new Error(`Firestore IAM PATCH failed (${resp.status})`);
  }
}

async function iamDeleteDoc(docPath: string): Promise<void> {
  const token = await getServerIamAccessToken();
  const safeUrl = buildSafeFirestoreDocUrl(docPath);
  const resp = await fetch(safeUrl, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
  });
  if (!resp.ok && resp.status !== 404) {
    throw new Error(`Firestore IAM DELETE failed (${resp.status})`);
  }
}

function getClientIp(req: Request): string {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

const DEFAULT_PAIRING_ORIGIN = 'https://nimat-ai.web.app';
const DEFAULT_TRUSTED_PAIRING_HOSTS = new Set<string>([
  'nimat-ai.web.app',
  'nimat-ai.firebaseapp.com',
  'localhost',
  'localhost:3000',
  '127.0.0.1',
  '127.0.0.1:3000',
]);

export function resolveSafePairingOrigin(
  reqHost: string | undefined,
  reqProtocol: string | undefined,
  appUrlEnv?: string,
  allowedOriginsEnv?: string,
): string {
  if (appUrlEnv && appUrlEnv.trim()) {
    try {
      const parsed = new URL(appUrlEnv.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to allowlist check
    }
  }

  const allowedHosts = new Set(DEFAULT_TRUSTED_PAIRING_HOSTS);
  if (allowedOriginsEnv) {
    for (const raw of allowedOriginsEnv.split(',')) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      try {
        allowedHosts.add(new URL(trimmed).host.toLowerCase());
      } catch {
        // Skip invalid origin entry
      }
    }
  }

  const candidateHost = (reqHost || '').trim().toLowerCase();
  if (candidateHost && allowedHosts.has(candidateHost)) {
    const proto = reqProtocol === 'http' && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(candidateHost)
      ? 'http'
      : 'https';
    return `${proto}://${candidateHost}`;
  }

  return DEFAULT_PAIRING_ORIGIN;
}

// ===============================================================
// Express Routes: /api/tv/*
// ===============================================================

const pairInitLimiter = new SlidingWindowRateLimiter(5, 60_000);
const pairClaimIpLimiter = new SlidingWindowRateLimiter(10, 60_000);
const pairClaimUidFailLimiter = new SlidingWindowRateLimiter(5, 300_000);
const pairPollLimiter = new SlidingWindowRateLimiter(30, 60_000);

export function registerTvPairingRoutes(app: Express): void {
  // 1. TV initiates a pairing session
  app.post('/api/tv/pair/init', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!pairInitLimiter.check(ip)) {
      res.status(429).json({ error: 'Too many pairing requests. Please wait a minute.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const tvDeviceId = sanitizePlainText(body.tvDeviceId, 64);
    const tvPlatform = body.tvPlatform === 'apple_tv' ? 'apple_tv' : 'android_tv';
    if (!tvDeviceId || !/^[a-zA-Z0-9_-]{6,64}$/.test(tvDeviceId)) {
      res.status(400).json({ error: 'Invalid tvDeviceId' });
      return;
    }

    const now = Date.now();
    const expiresAt = now + PAIRING_TTL_MS;
    const expireAtDate = new Date(expiresAt);
    const sessionId = `tvs_${crypto.randomBytes(12).toString('hex')}`;
    const pollSecret = crypto.randomBytes(24).toString('base64url');
    const code = generateUnambiguousPairingCode(6);
    const env = ACTIVE_FIREBASE_SERVER_CONFIG.environment;

    const sessionDoc: TvPairingSession = {
      sessionId,
      code,
      pollSecretHash: sha256Hex(pollSecret),
      tvDeviceId,
      tvPlatform,
      env,
      failedAttempts: 0,
      status: 'pending',
      expiresAt,
      expireAt: expireAtDate,
      createdAt: now,
    };

    const codeIndexDoc: TvPairingCodeIndex = {
      code,
      sessionId,
      env,
      expiresAt,
      expireAt: expireAtDate,
    };

    try {
      await Promise.all([
        iamSetDoc(`tv_pairings/${sessionId}`, sessionDoc as unknown as Record<string, unknown>),
        iamSetDoc(`tv_pairing_codes/${code}`, codeIndexDoc as unknown as Record<string, unknown>),
      ]);

      const origin = resolveSafePairingOrigin(
        req.get('host'),
        req.protocol,
        process.env.APP_URL,
        process.env.ALLOWED_ORIGINS,
      );
      const qrUri = `${origin}/?tab=hub&section=devices&pairCode=${encodeURIComponent(
        code,
      )}&sessionId=${encodeURIComponent(sessionId)}&env=${encodeURIComponent(env)}`;

      res.status(201).json({
        sessionId,
        code,
        pollSecret,
        qrUri,
        expiresAt,
        env,
      });
    } catch (error) {
      console.error('[tv/pair/init] error:', error);
      res.status(503).json({ error: 'TV pairing service temporarily unavailable.' });
    }
  });

  // 2. Authenticated Primary App claims a TV pairing code
  app.post('/api/tv/pair/claim', tvApiRateLimiter, async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!pairClaimIpLimiter.check(ip)) {
      res.status(429).json({ error: 'Too many claim attempts. Please wait a minute.' });
      return;
    }

    const verified = await verifyFirebaseIdToken(req.headers.authorization);
    if (!verified || !verified.emailVerified) {
      res.status(401).json({ error: 'Verified Firebase account required to pair a TV.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const code = sanitizePlainText(body.code, 12).toUpperCase();
    const suppliedSessionId = sanitizePlainText(body.sessionId, 64);
    const requestedEnv =
      body.env === 'production' || body.env === 'development'
        ? body.env
        : ACTIVE_FIREBASE_SERVER_CONFIG.environment;

    if (requestedEnv !== ACTIVE_FIREBASE_SERVER_CONFIG.environment) {
      res.status(409).json({
        error: `Environment mismatch: TV is in ${requestedEnv} while server is ${ACTIVE_FIREBASE_SERVER_CONFIG.environment}.`,
      });
      return;
    }

    if (!/^[A-Z2-9]{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter a valid 6-character pairing code.' });
      return;
    }
    if (suppliedSessionId && !SAFE_PATH_SEGMENT_RE.test(suppliedSessionId)) {
      res.status(400).json({ error: 'Invalid pairing sessionId.' });
      return;
    }

    try {
      const codeIndex = await iamGetDoc<TvPairingCodeIndex>(`tv_pairing_codes/${code}`);
      const targetSessionId = codeIndex?.sessionId || suppliedSessionId;

      if (!codeIndex || !targetSessionId) {
        if (!pairClaimUidFailLimiter.check(verified.uid)) {
          res.status(429).json({ error: 'Too many failed pairing attempts. Try again later.' });
          return;
        }
        if (suppliedSessionId && SAFE_PATH_SEGMENT_RE.test(suppliedSessionId)) {
          const existingSession = await iamGetDoc<TvPairingSession>(
            `tv_pairings/${suppliedSessionId}`,
          );
          if (existingSession) {
            const nextFails = (existingSession.failedAttempts ?? 0) + 1;
            await iamSetDoc(`tv_pairings/${suppliedSessionId}`, {
              ...existingSession,
              failedAttempts: nextFails,
              status: nextFails >= MAX_FAILED_ATTEMPTS ? 'locked' : existingSession.status,
              expireAt: new Date(existingSession.expiresAt),
            });
          }
        }
        res.status(404).json({ error: 'Pairing code not found or expired.' });
        return;
      }

      if (!SAFE_PATH_SEGMENT_RE.test(targetSessionId)) {
        res.status(400).json({ error: 'Invalid pairing session reference.' });
        return;
      }

      const session = await iamGetDoc<TvPairingSession>(`tv_pairings/${targetSessionId}`);
      if (!session) {
        res.status(404).json({ error: 'Pairing session not found.' });
        return;
      }
      if (session.status === 'locked' || (session.failedAttempts ?? 0) >= MAX_FAILED_ATTEMPTS) {
        res.status(423).json({ error: 'Pairing session locked after too many failed attempts.' });
        return;
      }
      if (session.expiresAt < Date.now() || session.status === 'expired') {
        res.status(410).json({ error: 'Pairing code expired. Refresh code on your TV.' });
        return;
      }
      if (session.status !== 'pending') {
        res.status(409).json({ error: 'Pairing code has already been claimed.' });
        return;
      }
      if (session.code !== code) {
        const nextFails = (session.failedAttempts ?? 0) + 1;
        await iamSetDoc(`tv_pairings/${targetSessionId}`, {
          ...session,
          failedAttempts: nextFails,
          status: nextFails >= MAX_FAILED_ATTEMPTS ? 'locked' : session.status,
          expireAt: new Date(session.expiresAt),
        });
        if (!pairClaimUidFailLimiter.check(verified.uid)) {
          res.status(429).json({ error: 'Too many failed pairing attempts. Try again later.' });
          return;
        }
        res.status(400).json({ error: 'Pairing code does not match this TV session.' });
        return;
      }

      const rawScheduleId = sanitizePlainText(body.scheduleId, 64);
      if (rawScheduleId && !SAFE_PATH_SEGMENT_RE.test(rawScheduleId)) {
        res.status(400).json({ error: 'Invalid scheduleId format.' });
        return;
      }
      const scheduleId = rawScheduleId || `sched_${crypto.randomBytes(8).toString('hex')}`;
      const existingSchedule = await iamGetDoc<SharedDisplaySchedule>(
        `shared_schedules/${scheduleId}`,
      );
      if (existingSchedule && existingSchedule.ownerUid !== verified.uid) {
        res.status(403).json({ error: 'Cannot overwrite another owner schedule.' });
        return;
      }

      const scheduleDoc = sanitizeSharedDisplayScheduleInput(
        {
          ...(body.scheduleConfig && typeof body.scheduleConfig === 'object'
            ? (body.scheduleConfig as Record<string, unknown>)
            : {}),
          displayMode: body.displayMode,
          displayTitle: body.displayTitle,
        },
        verified.uid,
        scheduleId,
        existingSchedule?.channelRevokedVersion ?? 0,
      );

      await iamSetDoc(
        `shared_schedules/${scheduleId}`,
        scheduleDoc as unknown as Record<string, unknown>,
      );

      await iamSetDoc(`tv_pairings/${targetSessionId}`, {
        ...session,
        status: 'claimed',
        claimedByUid: verified.uid,
        displayMode: scheduleDoc.displayMode,
        scheduleId,
        expireAt: new Date(session.expiresAt),
      });

      res.status(200).json({
        scheduleId,
        tvDeviceId: session.tvDeviceId,
        tvPlatform: session.tvPlatform,
        displayMode: scheduleDoc.displayMode,
        displayTitle: scheduleDoc.displayTitle,
      });
    } catch (error) {
      console.error('[tv/pair/claim] error:', error);
      res.status(503).json({ error: 'Unable to complete TV pairing right now.' });
    }
  });

  // 3. TV polls for pairing completion and receives <channelId>.<secret>
  app.post('/api/tv/pair/poll', async (req: Request, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const sessionId = sanitizePlainText(body.sessionId, 64);
    const pollSecret = typeof body.pollSecret === 'string' ? body.pollSecret.trim() : '';
    const ackChannelId = sanitizePlainText(body.ackChannelId, 64);
    const ip = getClientIp(req);

    if (
      !sessionId ||
      !SAFE_PATH_SEGMENT_RE.test(sessionId) ||
      !pollSecret ||
      (ackChannelId && !SAFE_PATH_SEGMENT_RE.test(ackChannelId))
    ) {
      res.status(400).json({ error: 'Missing or invalid sessionId, pollSecret, or ackChannelId' });
      return;
    }

    if (!pairPollLimiter.check(`${sessionId}:${ip}`)) {
      res.status(429).json({ error: 'Polling too frequently.' });
      return;
    }

    try {
      const session = await iamGetDoc<TvPairingSession>(`tv_pairings/${sessionId}`);
      if (!session) {
        res.status(404).json({ error: 'Pairing session not found.' });
        return;
      }

      if (!timingSafeEqualHex(sha256Hex(pollSecret), session.pollSecretHash)) {
        res.status(403).json({ error: 'Invalid pollSecret' });
        return;
      }

      const now = Date.now();
      if (session.expiresAt < now && session.status === 'pending') {
        res.status(410).json({ status: 'expired' });
        return;
      }

      if (session.status === 'pending') {
        res.status(200).json({ status: 'pending' });
        return;
      }

      if (ackChannelId && session.handoffChannelId === ackChannelId) {
        await iamSetDoc(`tv_pairings/${sessionId}`, {
          ...session,
          status: 'consumed',
          handoffChannelId: '',
          expireAt: new Date(session.expiresAt),
        });
        await iamDeleteDoc(`tv_pairing_codes/${session.code}`);
        res.status(200).json({ status: 'consumed' });
        return;
      }

      if (
        session.status === 'consumed' ||
        (session.consumedGraceUntil && now > session.consumedGraceUntil)
      ) {
        res.status(410).json({ status: 'consumed' });
        return;
      }

      if (!session.claimedByUid || !session.scheduleId) {
        res.status(200).json({ status: 'pending' });
        return;
      }

      const schedule = await iamGetDoc<SharedDisplaySchedule>(
        `shared_schedules/${session.scheduleId}`,
      );
      if (!schedule) {
        res.status(404).json({ error: 'Schedule missing' });
        return;
      }

      const channelId = session.handoffChannelId || `tvc_${crypto.randomBytes(10).toString('hex')}`;
      const secret = crypto.randomBytes(24).toString('base64url');
      const tvChannelToken = `${channelId}.${secret}`;

      const channelRecord: TvChannelRecord = {
        channelId,
        ownerUid: session.claimedByUid,
        scheduleId: session.scheduleId,
        tvDeviceId: session.tvDeviceId,
        tvPlatform: session.tvPlatform,
        env: session.env,
        tokenHash: sha256Hex(secret),
        revoked: false,
        createdAt: now,
        lastPolledAt: now,
      };

      await Promise.all([
        iamSetDoc(
          `tv_channels/${channelId}`,
          channelRecord as unknown as Record<string, unknown>,
        ),
        iamSetDoc(`tv_pairings/${sessionId}`, {
          ...session,
          handoffChannelId: channelId,
          consumedGraceUntil: session.consumedGraceUntil ?? now + POLL_GRACE_MS,
          expireAt: new Date(session.expiresAt),
        }),
        iamSetDoc(`users/${session.claimedByUid}/devices/${session.tvDeviceId}`, {
          id: session.tvDeviceId,
          ownerId: session.claimedByUid,
          deviceName: schedule.displayTitle.slice(0, 60),
          platformTier: session.tvPlatform,
          appVersion: '1.0.0',
          syncTransport: 'tv_paired_channel',
          pairingMode: schedule.displayMode === 'masjid' ? 'masjid_tv' : 'household_tv',
          connectionState: 'synced_cached',
          capabilities: ['masjid_board', 'prayer_times', 'hijri_calendar', 'auto_night_mode'],
          syncCategories: {
            prayerSettings: true,
            masjidSchedule: true,
            tasbeehAndAdhkar: false,
            salahAndFastingLogs: false,
            quranPosition: false,
            hifzAndBookmarks: false,
            themeAndAccessibility: true,
            reminders: true,
          },
          scheduleId: session.scheduleId,
          channelId,
          revoked: false,
          lastSyncedAt: now,
          createdAt: new Date(now),
          updatedAt: new Date(now),
        }),
      ]);

      res.status(200).json({
        status: 'paired',
        channelId,
        tvChannelToken,
        schedule: toPublicSharedDisplaySchedule(schedule),
      });
    } catch (error) {
      console.error('[tv/pair/poll] error:', error);
      res.status(503).json({ error: 'Unable to poll pairing status.' });
    }
  });

  // 4. TV fetches its latest PublicSharedDisplaySchedule using <channelId>.<secret>
  app.get('/api/tv/schedule', async (req: Request, res: Response) => {
    const parsed = parseTvChannelBearerToken(req.headers.authorization);
    if (!parsed) {
      res.status(401).json({ error: 'INVALID_TV_CHANNEL_TOKEN' });
      return;
    }

    try {
      const channel = await iamGetDoc<TvChannelRecord>(`tv_channels/${parsed.channelId}`);
      if (!channel || channel.revoked) {
        res.status(401).json({ error: 'TV_CHANNEL_REVOKED' });
        return;
      }
      if (channel.env !== ACTIVE_FIREBASE_SERVER_CONFIG.environment) {
        res.status(401).json({ error: 'TV_CHANNEL_ENV_MISMATCH' });
        return;
      }
      if (!timingSafeEqualHex(sha256Hex(parsed.secret), channel.tokenHash)) {
        res.status(401).json({ error: 'INVALID_TV_CHANNEL_TOKEN' });
        return;
      }

      const schedule = await iamGetDoc<SharedDisplaySchedule>(
        `shared_schedules/${channel.scheduleId}`,
      );
      if (!schedule) {
        res.status(404).json({ error: 'SCHEDULE_NOT_FOUND' });
        return;
      }

      void iamSetDoc(`tv_channels/${parsed.channelId}`, {
        ...channel,
        lastPolledAt: Date.now(),
      }).catch(() => undefined);

      res.status(200).json({
        schedule: toPublicSharedDisplaySchedule(schedule),
        serverTimeMs: Date.now(),
      });
    } catch (error) {
      console.error('[tv/schedule] error:', error);
      res.status(503).json({ error: 'Unable to fetch TV schedule.' });
    }
  });

  // 5. Primary user revokes a TV channel and removes the linked TV device
  app.post('/api/tv/channel/revoke', tvApiRateLimiter, async (req: Request, res: Response) => {
    const verified = await verifyFirebaseIdToken(req.headers.authorization);
    if (!verified || !verified.emailVerified) {
      res.status(401).json({ error: 'Verified Firebase account required.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const channelId = sanitizePlainText(body.channelId, 80);
    const tvDeviceId = sanitizePlainText(body.tvDeviceId, 64);

    if (
      !channelId ||
      !SAFE_PATH_SEGMENT_RE.test(channelId) ||
      (tvDeviceId && !SAFE_PATH_SEGMENT_RE.test(tvDeviceId))
    ) {
      res.status(400).json({ error: 'Valid channelId is required' });
      return;
    }

    try {
      const channel = await iamGetDoc<TvChannelRecord>(`tv_channels/${channelId}`);
      if (!channel) {
        res.status(404).json({ error: 'TV channel not found.' });
        return;
      }
      if (channel.ownerUid !== verified.uid) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      const schedule = await iamGetDoc<SharedDisplaySchedule>(
        `shared_schedules/${channel.scheduleId}`,
      );

      await Promise.all([
        iamSetDoc(`tv_channels/${channelId}`, {
          ...channel,
          revoked: true,
        }),
        ...(schedule
          ? [
              iamSetDoc(`shared_schedules/${channel.scheduleId}`, {
                ...schedule,
                channelRevokedVersion: (schedule.channelRevokedVersion ?? 0) + 1,
                updatedAt: Date.now(),
              }),
            ]
          : []),
        iamDeleteDoc(`users/${verified.uid}/devices/${tvDeviceId || channel.tvDeviceId}`),
      ]);

      res.status(200).json({ revoked: true });
    } catch (error) {
      console.error('[tv/channel/revoke] error:', error);
      res.status(503).json({ error: 'Unable to revoke TV channel right now.' });
    }
  });
}
