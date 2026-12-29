import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { buildGeneratedTokenTargets } from '../scripts/generate-design-tokens';
import { DEFAULT_THEME_ID, THEME_DEFINITIONS } from '../src/data/themes';

const ROOT_DIR = process.cwd();

describe('Cross-platform design token parity', () => {
  const targets = buildGeneratedTokenTargets();

  it('keeps all generated Kotlin and Swift token files in exact sync with src/data/themes.ts', () => {
    for (const target of targets) {
      const absPath = path.resolve(ROOT_DIR, target.relativePath);
      assert.ok(fs.existsSync(absPath), `Missing generated token file: ${target.relativePath}`);
      const actual = fs.readFileSync(absPath, 'utf8');
      assert.equal(
        actual,
        target.content,
        `Out-of-sync token file: ${target.relativePath}. Run \`npm run tokens:generate\`.`,
      );
    }
  });

  it('exports all 8 Nimat themes and default theme ID in every native target', () => {
    for (const target of targets) {
      assert.ok(
        target.content.includes(`"${DEFAULT_THEME_ID}"`),
        `${target.relativePath} missing DEFAULT_THEME_ID "${DEFAULT_THEME_ID}"`,
      );
      for (const theme of THEME_DEFINITIONS) {
        assert.ok(
          target.content.includes(`id = "${theme.id}"`) ||
            target.content.includes(`id: "${theme.id}"`),
          `${target.relativePath} missing theme "${theme.id}"`,
        );
      }
    }
  });

  it('ensures native TV and Watch companions consume NimatDesignTokens instead of hardcoded palettes', () => {
    const companionFiles = [
      'android/tv/src/main/java/com/ibdalabs/nimat/tv/ui/TvDashboardScreen.kt',
      'android/wear/src/main/java/com/ibdalabs/nimat/wear/MainActivity.kt',
      'ios/TVApp/TVDashboardView.swift',
      'ios/WatchApp/WatchContentView.swift',
    ];
    for (const relPath of companionFiles) {
      const content = fs.readFileSync(path.resolve(ROOT_DIR, relPath), 'utf8');
      assert.ok(
        content.includes('NimatDesignTokens'),
        `${relPath} must consume NimatDesignTokens`,
      );
      assert.ok(
        !/Color\(0xFF[0-9A-Fa-f]{6}\)/.test(content),
        `${relPath} must not contain hardcoded Color(0xFF...) hex literals`,
      );
      assert.ok(
        !/Color\(red:\s*0\.\d+/.test(content),
        `${relPath} must not contain hardcoded Color(red: ...) RGB literals`,
      );
    }
  });

  it('removes hardcoded brand mark hex tints from ShareCardSheet.tsx', () => {
    const shareCard = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/ShareCardSheet.tsx'),
      'utf8',
    );
    for (const forbidden of ['#FAF5E8', '#CBEBE0', '#9DD9C4']) {
      assert.ok(
        !shareCard.includes(forbidden),
        `ShareCardSheet.tsx still contains hardcoded hex ${forbidden}`,
      );
    }
  });

  it('unifies Surah Ar-Ra\'d 13:28 reflection Arabic and translation across Apple TV and Android TV', () => {
    const appleTv = fs.readFileSync(
      path.resolve(ROOT_DIR, 'ios/TVApp/TVDashboardView.swift'),
      'utf8',
    );
    const androidTv = fs.readFileSync(
      path.resolve(ROOT_DIR, 'android/tv/src/main/java/com/ibdalabs/nimat/tv/ui/TvDashboardScreen.kt'),
      'utf8',
    );
    const arabicVerse = 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ';
    const translation = 'Unquestionably, by the remembrance of Allah hearts are assured.';
    assert.ok(appleTv.includes(arabicVerse) && androidTv.includes(arabicVerse));
    assert.ok(appleTv.includes(translation) && androidTv.includes(translation));
  });
});
