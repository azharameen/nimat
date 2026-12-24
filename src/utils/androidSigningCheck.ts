export interface GoogleServicesOAuthClient {
  client_type?: number;
  android_info?: {
    package_name?: string;
    certificate_hash?: string;
  };
}

export interface GoogleServicesClientEntry {
  client_info?: {
    android_client_info?: {
      package_name?: string;
    };
  };
  oauth_client?: GoogleServicesOAuthClient[];
}

export interface GoogleServicesConfig {
  client?: GoogleServicesClientEntry[];
}

export interface AndroidSigningVerificationResult {
  ok: boolean;
  hasProdPackage: boolean;
  hasDebugPackage: boolean;
  hasWebOAuthClient: boolean;
  targetPackage: string;
  keystoreSha1: string;
  registeredSha1s: string[];
  errors: string[];
}

/**
 * Normalizes a SHA-1 fingerprint (with or without colons/spaces, any case)
 * into a 40-character lowercase hexadecimal string. Returns empty string if invalid.
 */
export function normalizeSha1Hex(raw: string): string {
  const cleaned = raw.replace(/[^a-fA-F0-9]/g, '').toLowerCase();
  return /^[a-f0-9]{40}$/.test(cleaned) ? cleaned : '';
}

/**
 * Formats a normalized 40-char hex SHA-1 into standard colon-separated uppercase form.
 */
export function formatSha1Display(normalizedHex: string): string {
  const clean = normalizeSha1Hex(normalizedHex);
  if (!clean) return '';
  return clean
    .toUpperCase()
    .replace(/(.{2})(?=.)/g, '$1:');
}

/**
 * Extracts the SHA-1 fingerprint from `keytool -list -v` or `keytool -printcert` output.
 */
export function extractSha1FromKeytoolOutput(output: string): string {
  const match = output.match(/SHA-?1:\s*([0-9A-Fa-f:\s]{40,80})/);
  if (!match) return '';
  return normalizeSha1Hex(match[1].split('\n')[0] ?? '');
}

/**
 * Verifies that a decoded `google-services.json` includes both prod and debug
 * package entries, a Web OAuth client (client_type: 3) for Credential Manager,
 * and a certificate_hash matching the supplied keystore SHA-1 for `targetPackage`.
 */
export function verifyAndroidSigningParity(
  config: GoogleServicesConfig,
  rawKeystoreSha1: string,
  targetPackage: string = 'com.ibdalabs.nimat.debug',
): AndroidSigningVerificationResult {
  const clients = Array.isArray(config.client) ? config.client : [];
  const packages = clients
    .map((entry) => entry?.client_info?.android_client_info?.package_name?.trim())
    .filter((pkg): pkg is string => Boolean(pkg));

  const hasProdPackage = packages.includes('com.ibdalabs.nimat');
  const hasDebugPackage = packages.includes('com.ibdalabs.nimat.debug');
  const hasWebOAuthClient = clients.some(
    (entry) =>
      Array.isArray(entry?.oauth_client) &&
      entry.oauth_client.some((oauth) => oauth?.client_type === 3),
  );

  const keystoreSha1 =
    normalizeSha1Hex(rawKeystoreSha1) || extractSha1FromKeytoolOutput(rawKeystoreSha1);

  const registeredSha1Set = new Set<string>();
  for (const entry of clients) {
    const entryPkg = entry?.client_info?.android_client_info?.package_name?.trim();
    const oauthList = Array.isArray(entry?.oauth_client) ? entry.oauth_client : [];
    for (const oauth of oauthList) {
      if (oauth?.client_type !== 1) continue;
      const androidPkg = oauth.android_info?.package_name?.trim() || entryPkg;
      if (androidPkg !== targetPackage) continue;
      const hash = normalizeSha1Hex(oauth.android_info?.certificate_hash ?? '');
      if (hash) registeredSha1Set.add(hash);
    }
  }
  const registeredSha1s = Array.from(registeredSha1Set);

  const errors: string[] = [];
  if (!hasProdPackage || !hasDebugPackage) {
    errors.push(
      'google-services.json must contain both com.ibdalabs.nimat and com.ibdalabs.nimat.debug client entries.',
    );
  }
  if (!hasWebOAuthClient) {
    errors.push(
      'google-services.json is missing a Web OAuth client (client_type: 3) required for Android Credential Manager.',
    );
  }
  if (!keystoreSha1) {
    errors.push('Could not extract a valid 40-character SHA-1 fingerprint from the signing keystore.');
  } else if (registeredSha1s.length === 0) {
    errors.push(
      `No Android OAuth SHA-1 fingerprints (client_type: 1) are registered for ${targetPackage} in google-services.json.`,
    );
  } else if (!registeredSha1s.includes(keystoreSha1)) {
    errors.push(
      `Signing keystore SHA-1 (${formatSha1Display(keystoreSha1)}) does not match any SHA-1 registered for ${targetPackage} in google-services.json (${registeredSha1s.map(formatSha1Display).join(', ')}).`,
    );
  }

  return {
    ok: errors.length === 0,
    hasProdPackage,
    hasDebugPackage,
    hasWebOAuthClient,
    targetPackage,
    keystoreSha1,
    registeredSha1s,
    errors,
  };
}
