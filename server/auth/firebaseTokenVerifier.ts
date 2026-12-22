import crypto from 'crypto';
import { SUPER_ADMIN_EMAIL } from '../../src/shared/entitlementPolicy.ts';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const UPSTREAM_FETCH_TIMEOUT_MS = 8_000;

export interface VerifiedFirebaseUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  idToken: string;
  isSuperAdmin: boolean;
}

export function base64UrlToBuffer(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

export function createFirebaseTokenVerifier(projectId: string) {
  let cachedCerts: Record<string, string> = {};
  let certsExpiresAt = 0;
  let certsFetchPromise: Promise<Record<string, string>> | null = null;

  async function getGoogleCerts(forceRefresh = false): Promise<Record<string, string>> {
    const now = Date.now();
    if (!forceRefresh && certsExpiresAt > now && Object.keys(cachedCerts).length > 0) {
      return cachedCerts;
    }

    if (certsFetchPromise) {
      return certsFetchPromise;
    }

    certsFetchPromise = (async () => {
      try {
        const resp = await fetch(GOOGLE_CERTS_URL, {
          signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
        });
        if (!resp.ok) {
          if (Object.keys(cachedCerts).length > 0) {
            return cachedCerts;
          }
          throw new Error(`Unable to fetch Firebase verification certificates (${resp.status}).`);
        }

        const cacheControl = resp.headers.get('cache-control') || '';
        const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
        const maxAgeSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;

        const certs = (await resp.json()) as Record<string, string>;
        cachedCerts = certs;
        certsExpiresAt = Date.now() + maxAgeSec * 1000;
        return certs;
      } finally {
        certsFetchPromise = null;
      }
    })();

    return certsFetchPromise;
  }

  return async function verifyFirebaseIdToken(
    authHeader: string | undefined,
  ): Promise<VerifiedFirebaseUser | null> {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken || idToken.length > 8192) {
      return null;
    }

    const parts = idToken.split('.');
    if (parts.length !== 3) {
      return null;
    }

    const [headerB64, payloadB64, sigB64] = parts;
    let header: { alg?: string; kid?: string };
    let payload: {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      auth_time?: number;
      email?: string;
      email_verified?: boolean;
    };

    try {
      header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as {
        alg?: string;
        kid?: string;
      };
      payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as typeof payload;
    } catch {
      return null;
    }

    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIssuer = `https://securetoken.google.com/${projectId}`;

    if (
      payload.aud !== projectId ||
      payload.iss !== expectedIssuer ||
      typeof payload.sub !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(payload.sub) ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      return null;
    }

    let certs = await getGoogleCerts(false);
    let certPem = certs[header.kid];
    if (!certPem) {
      certs = await getGoogleCerts(true);
      certPem = certs[header.kid];
    }
    if (!certPem) {
      return null;
    }

    try {
      const verifier = crypto.createVerify('RSA-SHA256');
      verifier.update(`${headerB64}.${payloadB64}`);
      verifier.end();

      const signature = base64UrlToBuffer(sigB64);
      if (!verifier.verify(certPem, signature)) {
        return null;
      }
    } catch {
      return null;
    }

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : null;
    const emailVerified = payload.email_verified === true;
    const isSuperAdmin = emailVerified && email === SUPER_ADMIN_EMAIL;

    return {
      uid: payload.sub,
      email,
      emailVerified,
      idToken,
      isSuperAdmin,
    };
  };
}
