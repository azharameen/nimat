#!/usr/bin/env node
/**
 * Nimat - Live with Islam Firebase App Distribution & Mobile Build Automation Script
 * Supports explicit environment routing inside the single `nimat-ai` Firebase project:
 *   - debug (default): connects to the dev Firestore database (safe for QA)
 *   - release:         connects to the production `(default)` Firestore database
 *
 * Usage (appId: com.ibdalabs.nimat):
 *   tsx scripts/build-mobile-firebase.ts --mode=debug
 *   VITE_FIREBASE_APP_ID=<nimat-web-app-id> VITE_API_BASE_URL=https://api.nimat.app tsx scripts/build-mobile-firebase.ts --mode=release
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

interface AppletFirebaseConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  appId?: string;
}

const rootDir = process.cwd();
const firebaseConfigPath = path.join(rootDir, 'firebase-applet-config.json');

function resolveBuildMode(argv: string[]): 'debug' | 'release' {
  const modeArg = argv.find((arg) => arg.startsWith('--mode='));
  const raw = (modeArg ? modeArg.slice('--mode='.length) : process.env.NIMAT_BUILD_ENV || 'debug')
    .trim()
    .toLowerCase();
  if (raw === 'release' || raw === 'prod' || raw === 'production') {
    return 'release';
  }
  if (raw === 'debug' || raw === 'dev' || raw === 'development') {
    return 'debug';
  }
  throw new Error(`Invalid build mode "${raw}". Use --mode=debug or --mode=release.`);
}

const mode = resolveBuildMode(process.argv.slice(2));
const isRelease = mode === 'release';

let defaultConfig: AppletFirebaseConfig = {};
try {
  defaultConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as AppletFirebaseConfig;
} catch {
  // Handled below via fallbacks
}

const projectId =
  process.env.FIREBASE_PROJECT_ID?.trim() ||
  process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
  defaultConfig.projectId?.trim() ||
  'nimat-ai';

const devDatabaseId =
  defaultConfig.firestoreDatabaseId?.trim() || 'ai-studio-nimat-d4f7af00-2e1d-4d9e-b874-5650d2770438';

const targetDatabaseId = isRelease
  ? process.env.VITE_FIREBASE_DATABASE_ID?.trim() || '(default)'
  : process.env.VITE_FIREBASE_DATABASE_ID?.trim() || devDatabaseId;

const targetAppEnv = isRelease ? 'production' : 'development';
const targetAppId = process.env.VITE_FIREBASE_APP_ID?.trim() || '';
const targetApiBaseUrl = process.env.VITE_API_BASE_URL?.trim() || '';
const targetAppVersion = process.env.VITE_APP_VERSION?.trim() || '';

console.log('🕌 [Nimat Mobile Pipeline]: Starting build & Firebase App Distribution...');
console.log(`   Mode:     ${mode.toUpperCase()} (${targetAppEnv})`);
console.log(`   Project:  ${projectId}`);
console.log(`   Database: ${targetDatabaseId}`);
console.log(`   API Base: ${targetApiBaseUrl || '(relative / unset)'}`);
console.log(`   Version:  ${targetAppVersion || '(package.json default)'}\n`);

if (isRelease && !targetAppId) {
  console.error(
    '❌ Release build aborted: VITE_FIREBASE_APP_ID is required for release builds so production never reuses the AI Studio dev web app ID.',
  );
  console.error(
    '   Example (com.ibdalabs.nimat): VITE_FIREBASE_APP_ID=1:678270213339:web:<NIMAT_WEB_APP_ID> npm run build:mobile:release',
  );
  process.exit(1);
}

if (!targetApiBaseUrl) {
  console.warn(
    '⚠️  Warning: VITE_API_BASE_URL is empty. Native mobile builds (com.ibdalabs.nimat) should set VITE_API_BASE_URL to reach /api/ai/* endpoints.\n',
  );
}

const buildEnv: NodeJS.ProcessEnv = {
  ...process.env,
  VITE_FIREBASE_APP_ENV: targetAppEnv,
  VITE_FIREBASE_PROJECT_ID: projectId,
  VITE_FIREBASE_DATABASE_ID: targetDatabaseId,
  ...(targetAppId ? { VITE_FIREBASE_APP_ID: targetAppId } : {}),
  ...(targetApiBaseUrl ? { VITE_API_BASE_URL: targetApiBaseUrl } : {}),
  ...(targetAppVersion ? { VITE_APP_VERSION: targetAppVersion } : {}),
};

try {
  // 1. Build PWA Web Assets targeting the selected environment
  console.log(`📦 Step 1: Building Vite web bundle for ${mode.toUpperCase()}...`);
  execSync('npm run build', { stdio: 'inherit', env: buildEnv });
  console.log('✅ Web bundle built successfully.\n');

  // 2. Initialize / Sync Capacitor
  console.log('📱 Step 2: Synchronizing Capacitor platforms (Android & iOS)...');
  if (!fs.existsSync(path.join(rootDir, 'android'))) {
    execSync('npx cap add android', { stdio: 'inherit' });
  }
  if (!fs.existsSync(path.join(rootDir, 'ios'))) {
    execSync('npx cap add ios', { stdio: 'inherit' });
  }
  execSync('npx cap sync', { stdio: 'inherit' });
  console.log('✅ Capacitor sync completed.\n');

  console.log('====================================================================');
  console.log(`🚀 FIREBASE APP DISTRIBUTION READY (${mode.toUpperCase()})`);
  console.log(`   Project: ${projectId} | Database: ${targetDatabaseId}`);
  console.log('====================================================================');
  if (isRelease) {
    console.log('\n  1. Android Release AAB/APK Build:');
    console.log('     cd android && ./gradlew bundleRelease');
    console.log('\n  2. iOS Archive & Distribute (macOS / Xcode required):');
    console.log('     npx cap open ios\n');
  } else {
    console.log('\n  1. Android Debug APK Build & Distribute:');
    console.log('     cd android && ./gradlew assembleDebug');
    console.log(
      '     firebase appdistribution:distribute android/app/build/outputs/apk/debug/app-debug.apk \\',
    );
    console.log('         --app <YOUR_FIREBASE_ANDROID_APP_ID> --testers "testers@nimat.app"');
    console.log('\n  2. iOS Debug Build (macOS / Xcode required):');
    console.log('     npx cap open ios\n');
  }

  console.log('🎉 Mobile pipeline setup complete!');
} catch (err) {
  console.error('❌ Mobile pipeline failed:', err);
  process.exit(1);
}
