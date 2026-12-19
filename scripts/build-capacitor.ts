#!/usr/bin/env node
/**
 * Noor al-Huda Official Capacitor Mobile & Firebase Distribution Script
 * Uses proper Capacitor CLI commands to build web assets and generate native Android/iOS projects.
 */

import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const rootDir = process.cwd();

console.log('🕌 [Noor al-Huda Capacitor Pipeline]: Starting official Capacitor build...\n');

try {
  console.log('📦 Step 1: Building production web bundle...');
  execSync('npm run build', { stdio: 'inherit' });
  console.log('✅ Web bundle built successfully in /dist\n');

  console.log('📱 Step 2: Adding official Android & iOS native platforms via Capacitor CLI...');
  
  if (!fs.existsSync(path.join(rootDir, 'android'))) {
    console.log('Running: npx cap add android');
    execSync('npx cap add android', { stdio: 'inherit' });
  } else {
    console.log('Android project folder already exists.');
  }

  if (!fs.existsSync(path.join(rootDir, 'ios'))) {
    console.log('Running: npx cap add ios');
    execSync('npx cap add ios', { stdio: 'inherit' });
  } else {
    console.log('iOS project folder already exists.');
  }

  console.log('🔄 Step 3: Synchronizing web assets into native projects...');
  execSync('npx cap sync', { stdio: 'inherit' });
  console.log('✅ Capacitor sync completed successfully!\n');

  console.log('====================================================================');
  console.log('🚀 NATIVE PLATFORM PROJECTS GENERATED SUCCESSFULLY');
  console.log('====================================================================');
  console.log('• Android Native Workspace: /android');
  console.log('• iOS Native Workspace:     /ios');
  console.log('• Web Asset Bundle:         /dist');
  console.log('--------------------------------------------------------------------');
  console.log('To open and build in native IDEs:');
  console.log('  • Android Studio: npx cap open android');
  console.log('  • Xcode (macOS):  npx cap open ios');
  console.log('====================================================================\n');

  console.log('🎉 Official Capacitor build pipeline completed!');
} catch (err) {
  console.error('❌ Capacitor build pipeline failed:', err);
  process.exit(1);
}
