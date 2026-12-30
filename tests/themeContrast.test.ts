import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const CSS_PATH = path.resolve(process.cwd(), 'src/index.css');
const css = fs.readFileSync(CSS_PATH, 'utf8');

const THEMES = [
  'mushaf',
  'light',
  'sepia',
  'sage',
  'elder',
  'kids',
  'dark',
  'oled',
] as const;

type ThemeId = (typeof THEMES)[number];

function extractThemeBlock(source: string, theme: ThemeId): string {
  const marker = `[data-theme="${theme}"] {`;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Expected CSS block for theme "${theme}"`);
  const braceStart = source.indexOf('{', start);
  let depth = 0;
  for (let i = braceStart; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(braceStart + 1, i);
      }
    }
  }
  throw new Error(`Unclosed CSS block for theme "${theme}"`);
}

function parseHexTokens(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g;
  let match: RegExpExecArray | null = re.exec(block);
  while (match !== null) {
    out[match[1]] = match[2];
    match = re.exec(block);
  }
  return out;
}

function parseNumericTokens(block: string): Record<string, number> {
  const out: Record<string, number> = {};
  const re = /(--ds-z-[a-z-]+)\s*:\s*(\d+)\s*;/g;
  let match: RegExpExecArray | null = re.exec(block);
  while (match !== null) {
    out[match[1]] = Number(match[2]);
    match = re.exec(block);
  }
  return out;
}

function hexToLinearRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return [toLinear(r), toLinear(g), toLinear(b)];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToLinearRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const REQUIRED_COLOR_TOKENS = [
  '--ds-canvas',
  '--ds-surface',
  '--ds-subtle',
  '--ds-elevated',
  '--ds-ink',
  '--ds-ink-body',
  '--ds-ink-muted',
  '--ds-accent',
  '--ds-accent-ink',
  '--ds-gold',
  '--ds-danger',
  '--ds-danger-ink',
  '--ds-warning',
  '--ds-success',
  '--ds-info',
] as const;

test('all 8 themes define every required semantic color token', () => {
  for (const theme of THEMES) {
    const tokens = parseHexTokens(extractThemeBlock(css, theme));
    for (const token of REQUIRED_COLOR_TOKENS) {
      assert.ok(
        tokens[token],
        `Theme "${theme}" is missing required hex token "${token}"`,
      );
    }
  }
});

test('all 8 themes meet WCAG AA contrast (>= 4.5:1) for core text, accent, and semantic tokens', () => {
  const failures: string[] = [];

  for (const theme of THEMES) {
    const tokens = parseHexTokens(extractThemeBlock(css, theme));

    const checks: ReadonlyArray<{
      label: string;
      fg: string;
      bg: string;
      min: number;
    }> = [
      { label: 'ink on canvas', fg: '--ds-ink', bg: '--ds-canvas', min: 4.5 },
      { label: 'ink on surface', fg: '--ds-ink', bg: '--ds-surface', min: 4.5 },
      { label: 'ink-body on canvas', fg: '--ds-ink-body', bg: '--ds-canvas', min: 4.5 },
      { label: 'ink-body on surface', fg: '--ds-ink-body', bg: '--ds-surface', min: 4.5 },
      { label: 'ink-muted on canvas', fg: '--ds-ink-muted', bg: '--ds-canvas', min: 4.5 },
      { label: 'ink-muted on surface', fg: '--ds-ink-muted', bg: '--ds-surface', min: 4.5 },
      { label: 'accent-ink on accent', fg: '--ds-accent-ink', bg: '--ds-accent', min: 4.5 },
      { label: 'accent on surface', fg: '--ds-accent', bg: '--ds-surface', min: 4.5 },
      { label: 'danger-ink on danger', fg: '--ds-danger-ink', bg: '--ds-danger', min: 4.5 },
      { label: 'success on surface', fg: '--ds-success', bg: '--ds-surface', min: 4.5 },
      { label: 'danger on surface', fg: '--ds-danger', bg: '--ds-surface', min: 4.5 },
      { label: 'info on surface', fg: '--ds-info', bg: '--ds-surface', min: 4.5 },
      { label: 'warning on surface', fg: '--ds-warning', bg: '--ds-surface', min: 4.5 },
      { label: 'gold on surface (UI/badge)', fg: '--ds-gold', bg: '--ds-surface', min: 3.0 },
    ];

    for (const check of checks) {
      const ratio = contrastRatio(tokens[check.fg], tokens[check.bg]);
      if (ratio < check.min) {
        failures.push(
          `[${theme}] ${check.label} (${tokens[check.fg]} on ${tokens[check.bg]}) = ${ratio.toFixed(2)}:1 < ${check.min}:1`,
        );
      }
    }
  }

  assert.equal(
    failures.length,
    0,
    `WCAG contrast failures found:\n${failures.join('\n')}`,
  );
});

test('fixed editorial hero tokens meet WCAG AA contrast', () => {
  const rootTokens = parseHexTokens(extractThemeBlock(css, 'mushaf'));
  const heroChecks = [
    ['hero-ink on hero-bg', '--ds-hero-ink', '--ds-hero-bg', 4.5],
    ['hero-ink-muted on hero-bg', '--ds-hero-ink-muted', '--ds-hero-bg', 4.5],
    ['hero-gold on hero-bg', '--ds-hero-gold', '--ds-hero-bg', 4.5],
    ['hero-cta-ink on hero-cta-bg', '--ds-hero-cta-ink', '--ds-hero-cta-bg', 4.5],
  ] as const;

  for (const [label, fg, bg, min] of heroChecks) {
    assert.ok(rootTokens[fg], `Missing token ${fg}`);
    assert.ok(rootTokens[bg], `Missing token ${bg}`);
    const ratio = contrastRatio(rootTokens[fg], rootTokens[bg]);
    assert.ok(
      ratio >= min,
      `Hero token ${label} = ${ratio.toFixed(2)}:1 < ${min}:1`,
    );
  }
});

test('semantic z-index layer scale is strictly ordered from sticky to toast', () => {
  const z = parseNumericTokens(extractThemeBlock(css, 'mushaf'));
  const ordered = [
    '--ds-z-sticky',
    '--ds-z-bar',
    '--ds-z-chrome',
    '--ds-z-dock',
    '--ds-z-overlay',
    '--ds-z-sheet',
    '--ds-z-popover',
    '--ds-z-tooltip',
    '--ds-z-toast',
  ] as const;

  for (const key of ordered) {
    assert.ok(Number.isFinite(z[key]), `Missing z-layer token "${key}"`);
  }

  for (let i = 1; i < ordered.length; i += 1) {
    const prevKey = ordered[i - 1];
    const currKey = ordered[i];
    assert.ok(
      z[currKey] > z[prevKey],
      `Expected ${currKey} (${z[currKey]}) > ${prevKey} (${z[prevKey]})`,
    );
  }
});

test('components do not reintroduce raw Tailwind palette leaks or arbitrary z-[N] literals', () => {
  const componentsDir = path.resolve(process.cwd(), 'src/components');
  const rawPaletteRe =
    /\b(?:bg|text|border)-(?:emerald|red|amber|blue|green|slate|gray|zinc|neutral)-\d+/;
  const arbitraryZRe = /\bz-\[\d+\]/;
  const rawZRe = /\bz-(?:10|20|30|40|50)\b/;
  const semanticWhiteLeakRe = /\bbg-(?:accent|danger)\b[^\n"']*\btext-white\b|\btext-white\b[^\n"']*\bbg-(?:accent|danger)\b/;
  const literalShadowRe = /\bshadow-\[(?!var\(--ds-shadow-)/;

  const offenders: string[] = [];

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) {
        const content = fs.readFileSync(fullPath, 'utf8');
        const lines = content.split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (rawPaletteRe.test(line)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} raw palette -> ${line.trim()}`);
          }
          if (arbitraryZRe.test(line)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} arbitrary z-index -> ${line.trim()}`);
          }
          if (rawZRe.test(line)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} raw z-layer (use --ds-z-*) -> ${line.trim()}`);
          }
          if (semanticWhiteLeakRe.test(line)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} semantic text-white leak -> ${line.trim()}`);
          }
          if (literalShadowRe.test(line)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} literal shadow -> ${line.trim()}`);
          }
        });
      }
    }
  }

  walk(componentsDir);
  assert.equal(offenders.length, 0, `Token hygiene violations:\n${offenders.join('\n')}`);
});

test('accent-soft utility is defined and SurfaceCard callers avoid Tailwind v4 class collisions', () => {
  assert.ok(
    css.includes('--color-accent-soft:'),
    'Expected --color-accent-soft to be defined in @theme inline so bg-accent-soft* utilities compile',
  );

  const componentsDir = path.resolve(process.cwd(), 'src/components');
  const offenders: string[] = [];

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name.endsWith('.tsx')) {
        const source = fs.readFileSync(fullPath, 'utf8');
        const tagRe = /<SurfaceCard\b[\s\S]*?>/g;
        let m: RegExpExecArray | null = tagRe.exec(source);
        while (m !== null) {
          const tag = m[0];
          const line = source.slice(0, m.index).split('\n').length;
          const isCustomTone = /tone="custom"/.test(tag) || /tone=\{[^}]*'custom'/.test(tag);
          const isNoPad = /padding="none"/.test(tag);

          if (!isCustomTone && /\bbg-/.test(tag)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${line} SurfaceCard bg-* override requires tone="custom"`);
          }
          if (!isCustomTone && /\bborder-(?!hairline\b|t\b|b\b|l\b|r\b|x\b|y\b|0\b|dashed\b|collapse\b)/.test(tag)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${line} SurfaceCard border-* override requires tone="custom"`);
          }
          if (!isNoPad && /\bp-(?:2|3|4|5|6|8|3\.5|4\.5)\b/.test(tag)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${line} SurfaceCard p-* override requires padding="none"`);
          }
          m = tagRe.exec(source);
        }
      }
    }
  }

  walk(componentsDir);
  assert.equal(offenders.length, 0, `SurfaceCard cascade collisions:\n${offenders.join('\n')}`);
});

test('all role="dialog" popovers and sheets use shared UI primitives', () => {
  const componentsDir = path.resolve(process.cwd(), 'src/components');
  const offenders: string[] = [];

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'ui') continue;
        walk(fullPath);
      } else if (entry.name.endsWith('.tsx')) {
        const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
          const trimmed = line.trim();
          if (/role="dialog"/.test(trimmed) && !trimmed.includes('querySelector')) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} -> ${trimmed}`);
          }
        });
      }
    }
  }

  walk(componentsDir);
  assert.equal(
    offenders.length,
    0,
    `Custom role="dialog" outside src/components/ui/:\n${offenders.join('\n')}`,
  );
});

test('src/index.css defines adaptive density tokens, elder-comfort floor overrides, and @layer components type scale', () => {
  const requiredTokens = [
    '--ds-control-h:',
    '--ds-row-h:',
    '--ds-table-cell-py:',
    '--ds-text-micro:',
    '--ds-text-meta:',
    '--ds-text-title:',
  ];
  for (const token of requiredTokens) {
    assert.ok(css.includes(token), `Missing adaptive token "${token}" in src/index.css`);
  }
  assert.ok(
    css.includes('@media (min-width: 768px) and (pointer: fine)'),
    'Expected desktop fine-pointer adaptive density media query in src/index.css',
  );
  assert.ok(
    css.includes('.elder-comfort'),
    'Expected .elder-comfort density floor override block in src/index.css',
  );
  for (const cls of ['.type-title', '.type-body', '.type-meta', '.type-micro']) {
    assert.ok(css.includes(cls), `Missing typography utility class "${cls}" in src/index.css`);
  }
});

test('no raw <a> or <table> elements exist in components outside src/components/ui/', () => {
  const componentsDir = path.resolve(process.cwd(), 'src/components');
  const rawAnchorOrTableRe = /<(?:a|table)(?=[\s>])/;
  const offenders: string[] = [];

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'ui') continue;
        walk(fullPath);
      } else if (entry.name.endsWith('.tsx')) {
        const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (rawAnchorOrTableRe.test(line)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} -> ${line.trim()}`);
          }
        });
      }
    }
  }

  walk(componentsDir);
  assert.equal(
    offenders.length,
    0,
    `Raw <a> or <table> outside src/components/ui/ (use LinkButton or DataTable):\n${offenders.join('\n')}`,
  );
});

test('sub-12px typography literals remain strictly bounded to documented geometric exceptions', () => {
  const srcDir = path.resolve(process.cwd(), 'src');
  const sub12Re = /\btext-\[(?:9|10|11)px\]/;
  const allowlistedFiles = new Set([
    'src/components/ui/IslamicOrnaments.tsx',
    'src/components/ui/forms/DatePicker.tsx',
    'src/components/worship/HijriAndJumuahSection.tsx',
    'src/components/navigation/TabletNavRail.tsx',
    'src/components/navigation/MobileBottomNav.tsx',
  ]);
  const offenders: string[] = [];

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) {
        const rel = path.relative(process.cwd(), fullPath).replace(/\\/g, '/');
        if (allowlistedFiles.has(rel)) continue;
        const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (sub12Re.test(line)) {
            offenders.push(`${rel}:${idx + 1} -> ${line.trim()}`);
          }
        });
      }
    }
  }

  walk(srcDir);
  assert.equal(
    offenders.length,
    0,
    `Unexpected sub-12px text-[9|10|11px] literals (use .type-micro instead):\n${offenders.join('\n')}`,
  );
});

test('src/components/ui primitives remain free of services and AppContext dependencies', () => {
  const uiDir = path.resolve(process.cwd(), 'src/components/ui');
  const forbiddenImportRe = /from\s+['"][^'"]*(?:services\/|context\/AppContext)/;
  const offenders: string[] = [];

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) {
        const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (forbiddenImportRe.test(line)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} -> ${line.trim()}`);
          }
        });
      }
    }
  }

  walk(uiDir);
  assert.equal(
    offenders.length,
    0,
    `Domain/AppContext coupling detected in src/components/ui/:\n${offenders.join('\n')}`,
  );
});

test('types/app.ts and Primitives.tsx act as clean re-export barrels covering all split submodules', () => {
  const appTypesSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/types/app.ts'),
    'utf8',
  );
  for (const mod of ['entitlements', 'navigation', 'platforms', 'quran', 'worship']) {
    assert.ok(
      appTypesSource.includes(`export * from './${mod}'`),
      `src/types/app.ts must re-export './${mod}'`,
    );
  }

  const primitivesSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ui/Primitives.tsx'),
    'utf8',
  );
  for (const mod of ['LayoutPrimitives', 'ControlPrimitives', 'FeedbackPrimitives']) {
    assert.ok(
      primitivesSource.includes(`from './${mod}'`),
      `src/components/ui/Primitives.tsx must re-export from './${mod}'`,
    );
  }
});

test('components do not introduce Tailwind !important utility hacks or hardcoded sidebar pixel offsets', () => {
  const componentsDir = path.resolve(process.cwd(), 'src/components');
  const twImportantRe =
    /(?:^|[\s`"'{])!(?:min|max|w|h|p|px|py|pt|pb|pl|pr|m|mx|my|bg|text|border|rounded|overflow|shadow|font|flex|grid|items|justify|gap|leading|tracking|ring|opacity|space|divide|sr|not|inline|block|hidden)[a-zA-Z0-9_:/[\]().,-]*|\b[a-z]+(?:-[a-z0-9[\]().,/]+)+!(?=[\s`"'}])/;
  const hardcodedSidebarOffsetRe = /\bmd:left-\[\d+px\]|\blg:left-\[\d+px\]/;
  const offenders: string[] = [];

  function walk(dir: string): void {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) {
        const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
          const impMatch = twImportantRe.exec(line);
          if (impMatch) {
            const token = impMatch[0].trim();
            if (token.includes('-') && !token.startsWith('!is') && !token.startsWith('!has')) {
              offenders.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} important hack (${token}) -> ${line.trim()}`);
            }
          }
          if (hardcodedSidebarOffsetRe.test(line)) {
            offenders.push(`${path.relative(process.cwd(), fullPath)}:${idx + 1} hardcoded sidebar pixel offset -> ${line.trim()}`);
          }
        });
      }
    }
  }

  walk(componentsDir);
  assert.equal(
    offenders.length,
    0,
    `Design system cascade / layout offset anti-patterns found:\n${offenders.join('\n')}`,
  );
});



