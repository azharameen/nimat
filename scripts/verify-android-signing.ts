#!/usr/bin/env node
/**
 * Verifies decoded `android/app/google-services.json` against the active signing
 * keystore SHA-1 before publishing an Android build (prevents Play Services [16]
 * Account reauth failed caused by ephemeral or mismatched SHA-1 fingerprints).
 *
 * Usage:
 *   npx tsx scripts/verify-android-signing.ts <google-services.json> <sha1-or-keytool-file> [package-name]
 */

import fs from 'node:fs';
import {
  extractSha1FromKeytoolOutput,
  formatSha1Display,
  normalizeSha1Hex,
  verifyAndroidSigningParity,
  type GoogleServicesConfig,
} from '../src/utils/androidSigningCheck.ts';

const [, , googleServicesPath, sha1SourcePath, targetPackageArg] = process.argv;
const targetPackage = targetPackageArg?.trim() || 'com.ibdalabs.nimat.debug';

if (!googleServicesPath || !sha1SourcePath) {
  console.error(
    'Usage: npx tsx scripts/verify-android-signing.ts <google-services.json> <sha1-or-keytool-file> [package-name]',
  );
  process.exit(1);
}

let config: GoogleServicesConfig;
try {
  config = JSON.parse(fs.readFileSync(googleServicesPath, 'utf8')) as GoogleServicesConfig;
} catch (err) {
  console.error(
    `::error::Failed to parse ${googleServicesPath}: ${err instanceof Error ? err.message : String(err)}`,
  );
  process.exit(1);
}

let rawSha1Input = '';
try {
  rawSha1Input = fs.readFileSync(sha1SourcePath, 'utf8');
} catch {
  rawSha1Input = sha1SourcePath;
}

const keystoreSha1 =
  normalizeSha1Hex(rawSha1Input) || extractSha1FromKeytoolOutput(rawSha1Input);

const result = verifyAndroidSigningParity(config, keystoreSha1, targetPackage);

console.log('Android signing parity check:', {
  targetPackage: result.targetPackage,
  hasProdPackage: result.hasProdPackage,
  hasDebugPackage: result.hasDebugPackage,
  hasWebOAuthClient: result.hasWebOAuthClient,
  keystoreSha1: result.keystoreSha1 ? formatSha1Display(result.keystoreSha1) : '(missing)',
  registeredSha1Count: result.registeredSha1s.length,
  registeredSha1s: result.registeredSha1s.map(formatSha1Display),
});

if (!result.ok) {
  for (const msg of result.errors) {
    console.error(`::error::${msg}`);
  }
  console.error(
    '::error::Fix: Register the signing keystore SHA-1 & SHA-256 under Firebase Console -> Project Settings -> Your apps -> com.ibdalabs.nimat.debug, re-download google-services.json into GOOGLE_SERVICES_JSON_BASE64, and store that keystore in ANDROID_DEBUG_KEYSTORE_BASE64.',
  );
  process.exit(1);
}

console.log('::notice::Android signing SHA-1 matches google-services.json for ' + result.targetPackage);
