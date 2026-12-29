import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_THEME_ID,
  THEME_DEFINITIONS,
  type ThemeDefinition,
} from '../src/data/themes';

const ROOT_DIR = process.cwd();
const CHECK_ONLY = process.argv.includes('--check');

interface RgbaComponents {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseHexToRgba(hex: string): RgbaComponents {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  if (full.length !== 6) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const value = Number.parseInt(full, 16);
  if (Number.isNaN(value)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
    a: 1,
  };
}

function parseColor(color: string): RgbaComponents {
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    return parseHexToRgba(trimmed);
  }
  const match =
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9]*\.?[0-9]+))?\s*\)$/i.exec(
      trimmed,
    );
  if (!match) {
    throw new Error(`Unsupported color format: ${color}`);
  }
  return {
    r: Math.max(0, Math.min(255, Number.parseInt(match[1], 10))),
    g: Math.max(0, Math.min(255, Number.parseInt(match[2], 10))),
    b: Math.max(0, Math.min(255, Number.parseInt(match[3], 10))),
    a: match[4] !== undefined ? Math.max(0, Math.min(1, Number.parseFloat(match[4]))) : 1,
  };
}

function toByteHex(value: number): string {
  return Math.round(value).toString(16).toUpperCase().padStart(2, '0');
}

function toKotlinColor(color: string): string {
  const { r, g, b, a } = parseColor(color);
  return `Color(0x${toByteHex(a * 255)}${toByteHex(r)}${toByteHex(g)}${toByteHex(b)})`;
}

function toSwiftFloat(value: number): string {
  return (value / 255).toFixed(4);
}

function toSwiftColor(color: string): string {
  const { r, g, b, a } = parseColor(color);
  if (a === 1) {
    return `Color(red: ${toSwiftFloat(r)}, green: ${toSwiftFloat(g)}, blue: ${toSwiftFloat(b)})`;
  }
  return `Color(red: ${toSwiftFloat(r)}, green: ${toSwiftFloat(g)}, blue: ${toSwiftFloat(b)}, opacity: ${a.toFixed(2)})`;
}

function toPascalCase(id: string): string {
  return id
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

function generateKotlinFile(packageName: string): string {
  const themeEntries = THEME_DEFINITIONS.map((theme: ThemeDefinition) => {
    const propName = toPascalCase(theme.id);
    const p = theme.palette;
    return `    val ${propName} = NimatThemeTokens(
        id = "${theme.id}",
        label = "${theme.label}",
        isDark = ${theme.polarity === 'dark'},
        canvas = ${toKotlinColor(p.canvas)},
        surface = ${toKotlinColor(p.surface)},
        subtle = ${toKotlinColor(p.subtle)},
        ink = ${toKotlinColor(p.ink)},
        body = ${toKotlinColor(p.body)},
        muted = ${toKotlinColor(p.muted)},
        accent = ${toKotlinColor(p.accent)},
        accentInk = ${toKotlinColor(p.accentInk)},
        gold = ${toKotlinColor(p.gold)},
        border = ${toKotlinColor(p.border)},
        glow = ${toKotlinColor(p.glow)},
    )`;
  }).join('\n\n');

  const mapEntries = THEME_DEFINITIONS.map(
    (theme) => `        "${theme.id}" to ${toPascalCase(theme.id)},`,
  ).join('\n');

  return `// AUTO-GENERATED from src/data/themes.ts by scripts/generate-design-tokens.ts.
// Do NOT edit manually. Run \`npm run tokens:generate\` after updating src/data/themes.ts.

package ${packageName}

import androidx.compose.ui.graphics.Color

data class NimatThemeTokens(
    val id: String,
    val label: String,
    val isDark: Boolean,
    val canvas: Color,
    val surface: Color,
    val subtle: Color,
    val ink: Color,
    val body: Color,
    val muted: Color,
    val accent: Color,
    val accentInk: Color,
    val gold: Color,
    val border: Color,
    val glow: Color,
)

object NimatDesignTokens {
    const val DEFAULT_THEME_ID = "${DEFAULT_THEME_ID}"

${themeEntries}

    val allThemes: Map<String, NimatThemeTokens> = mapOf(
${mapEntries}
    )

    fun byId(id: String?): NimatThemeTokens = allThemes[id] ?: ${toPascalCase(DEFAULT_THEME_ID)}
}
`;
}

function generateSwiftFile(): string {
  const themeEntries = THEME_DEFINITIONS.map((theme: ThemeDefinition) => {
    const p = theme.palette;
    return `    static let ${theme.id} = NimatThemeTokens(
        id: "${theme.id}",
        label: "${theme.label}",
        isDark: ${theme.polarity === 'dark'},
        canvas: ${toSwiftColor(p.canvas)},
        surface: ${toSwiftColor(p.surface)},
        subtle: ${toSwiftColor(p.subtle)},
        ink: ${toSwiftColor(p.ink)},
        body: ${toSwiftColor(p.body)},
        muted: ${toSwiftColor(p.muted)},
        accent: ${toSwiftColor(p.accent)},
        accentInk: ${toSwiftColor(p.accentInk)},
        gold: ${toSwiftColor(p.gold)},
        border: ${toSwiftColor(p.border)},
        glow: ${toSwiftColor(p.glow)}
    )`;
  }).join('\n\n');

  const arrayEntries = THEME_DEFINITIONS.map((theme) => `        .${theme.id},`).join('\n');

  return `// AUTO-GENERATED from src/data/themes.ts by scripts/generate-design-tokens.ts.
// Do NOT edit manually. Run \`npm run tokens:generate\` after updating src/data/themes.ts.

import SwiftUI

struct NimatThemeTokens: Sendable {
    let id: String
    let label: String
    let isDark: Bool
    let canvas: Color
    let surface: Color
    let subtle: Color
    let ink: Color
    let body: Color
    let muted: Color
    let accent: Color
    let accentInk: Color
    let gold: Color
    let border: Color
    let glow: Color
}

enum NimatDesignTokens {
    static let defaultThemeId = "${DEFAULT_THEME_ID}"

${themeEntries}

    static let allThemes: [NimatThemeTokens] = [
${arrayEntries}
    ]

    static func byId(_ id: String?) -> NimatThemeTokens {
        guard let id, let match = allThemes.first(where: { $0.id == id }) else {
            return .${DEFAULT_THEME_ID}
        }
        return match
    }
}
`;
}

export interface GeneratedTokenTarget {
  relativePath: string;
  content: string;
}

export function buildGeneratedTokenTargets(): GeneratedTokenTarget[] {
  return [
    {
      relativePath: 'android/tv/src/main/java/com/ibdalabs/nimat/tv/ui/NimatDesignTokens.kt',
      content: generateKotlinFile('com.ibdalabs.nimat.tv.ui'),
    },
    {
      relativePath: 'android/wear/src/main/java/com/ibdalabs/nimat/wear/ui/NimatDesignTokens.kt',
      content: generateKotlinFile('com.ibdalabs.nimat.wear.ui'),
    },
    {
      relativePath: 'ios/TVApp/NimatDesignTokens.swift',
      content: generateSwiftFile(),
    },
    {
      relativePath: 'ios/WatchApp/NimatDesignTokens.swift',
      content: generateSwiftFile(),
    },
  ];
}

function main(): void {
  const targets = buildGeneratedTokenTargets();
  const drifted: string[] = [];

  for (const target of targets) {
    const absPath = path.resolve(ROOT_DIR, target.relativePath);
    if (CHECK_ONLY) {
      const existing = fs.existsSync(absPath) ? fs.readFileSync(absPath, 'utf8') : null;
      if (existing !== target.content) {
        drifted.push(target.relativePath);
      }
      continue;
    }
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, target.content, 'utf8');
    console.log(`Generated ${target.relativePath}`);
  }

  if (CHECK_ONLY) {
    if (drifted.length > 0) {
      console.error('Design tokens out of sync with src/data/themes.ts:');
      for (const file of drifted) {
        console.error(`  - ${file}`);
      }
      console.error('Run `npm run tokens:generate` to regenerate.');
      process.exit(1);
    }
    console.log(`All ${targets.length} native design-token files match src/data/themes.ts.`);
  }
}

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isDirectRun) {
  main();
}
