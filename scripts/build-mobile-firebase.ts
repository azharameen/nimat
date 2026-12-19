#!/usr/bin/env node
/**
 * Noor al-Huda Firebase App Distribution & Mobile Build Automation Script
 * Builds the PWA, syncs with Capacitor (Android / iOS), and distributes APKs/IPAs via Firebase App Distribution.
 */

import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const rootDir = process.cwd();
const firebaseConfigPath = path.join(rootDir, 'firebase-applet-config.json');

console.log('🕌 [Noor al-Huda Mobile Pipeline]: Starting build & Firebase App Distribution...\n');

try {
  // 1. Build PWA Web Assets
  console.log('📦 Step 1: Building Vite web production bundle...');
  execSync('npm run build', { stdio: 'inherit' });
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

  // 3. Load Project ID for Firebase App Distribution (env override > firebase-applet-config.json)
  let projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    '';
  if (!projectId) {
    try {
      const rawConfig = fs.readFileSync(firebaseConfigPath, 'utf-8');
      const parsed = JSON.parse(rawConfig);
      if (parsed.projectId) projectId = parsed.projectId;
    } catch {
      // Fallback default
    }
  }
  if (!projectId) projectId = 'studio-8325749739-eefac';

  console.log('====================================================================');
  console.log(`🚀 FIREBASE APP DISTRIBUTION READY FOR PROJECT: ${projectId}`);
  console.log('====================================================================');
  console.log('To upload builds directly to Firebase App Distribution for testers, run:');
  console.log('\n  1. Android APK Build & Distribute:');
  console.log('     cd android && ./gradlew assembleDebug');
  console.log('     firebase appdistribution:distribute android/app/build/outputs/apk/debug/app-debug.apk \\');
  console.log(`         --app <YOUR_FIREBASE_ANDROID_APP_ID> --testers "testers@nooralhuda.app"`);
  console.log('\n  2. iOS IPA Build & Distribute (macOS / Xcode required):');
  console.log('     npx cap open ios');
  console.log(`         (Export Archive in Xcode and distribute via Firebase CLI or App Distribution)\n`);

  console.log('🎉 Mobile pipeline setup complete!');
} catch (err) {
  console.error('❌ Mobile pipeline failed:', err);
  process.exit(1);
}
