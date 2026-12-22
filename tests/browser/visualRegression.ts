import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright-core';

const BASE_URL = (process.env.VISUAL_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const OUTPUT_DIR = path.resolve(process.cwd(), 'tmp/visual-regression');

const ALL_THEMES = [
  { id: 'mushaf', dark: false },
  { id: 'light', dark: false },
  { id: 'sepia', dark: false },
  { id: 'sage', dark: false },
  { id: 'elder', dark: false },
  { id: 'kids', dark: false },
  { id: 'dark', dark: true },
  { id: 'oled', dark: true },
] as const;

const PILLAR_ROUTES = [
  { id: 'home', query: '?tab=home', waitText: null },
  { id: 'quran', query: '?tab=quran', waitText: /[\u0600-\u06FF]/ },
  { id: 'hadith', query: '?tab=hadith', waitText: /[\u0600-\u06FF]/ },
  { id: 'worship', query: '?tab=worship', waitText: null },
  { id: 'hub', query: '?tab=hub', waitText: null },
] as const;

type ThemeId = (typeof ALL_THEMES)[number]['id'];

interface VisualCheckResult {
  name: string;
  viewport: 'desktop' | 'mobile';
  theme: ThemeId;
  route: string;
  scrollWidth: number;
  innerWidth: number;
  contrastMin: number;
  controlHeightPx: number;
  rowHeightPx: number;
  screenshotBytes: number;
}

function resolveChromiumExecutable(): string {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  const fallback = chromium.executablePath();
  if (fallback && fs.existsSync(fallback)) {
    return fallback;
  }

  throw new Error(
    'No Chromium executable found. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH or install Playwright Chromium.',
  );
}

function parseColorChannels(colorStr: string): [number, number, number] {
  const clean = colorStr.trim();
  const hexMatch = clean.match(/^#([0-9a-f]{6})$/i);
  if (hexMatch) {
    const hex = hexMatch[1];
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  const rgbMatch = clean.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  throw new Error(`Unsupported computed CSS color format: "${colorStr}"`);
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(parseColorChannels(fg));
  const l2 = relativeLuminance(parseColorChannels(bg));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function seedThemeInitScript(theme: ThemeId, elderComfort: boolean) {
  return (arg: { theme: ThemeId; elderComfort: boolean }) => {
    const STORAGE_KEY = 'noor_al_huda_state_v1';
    try {
      const existingRaw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
      const existingPrefs =
        parsed.preferences && typeof parsed.preferences === 'object'
          ? (parsed.preferences as Record<string, unknown>)
          : {};
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...parsed,
          preferences: {
            ...existingPrefs,
            theme: arg.theme,
            elderComfort: arg.elderComfort,
            autoNightMode: false,
            locationConfirmed: true,
          },
        }),
      );
    } catch {
      // Ignore storage errors during pre-init
    }
  };
}

async function waitForSettledRender(page: Page, waitText?: RegExp | null): Promise<void> {
  try {
    await page.waitForSelector('main', { timeout: 15_000 });
  } catch (err) {
    const html = await page.evaluate(() => document.body.innerHTML.slice(0, 1200)).catch(() => '');
    const title = await page.title().catch(() => '');
    throw new Error(
      `Timeout waiting for <main> on ${page.url()} (title="${title}"). Body snippet: ${html}\nOriginal: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  await page.waitForFunction(() => document.fonts.ready.then(() => true), { timeout: 10_000 });
  if (waitText) {
    await page.waitForFunction(
      (patternSource) => {
        const re = new RegExp(patternSource);
        return re.test(document.body.innerText || '');
      },
      waitText.source,
      { timeout: 12_000 },
    );
  }
  await page.waitForTimeout(250);
}

async function collectDomAudit(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const rootStyle = getComputedStyle(root);

    const probeEl = document.createElement('div');
    probeEl.style.position = 'absolute';
    probeEl.style.visibility = 'hidden';
    document.body.appendChild(probeEl);

    probeEl.style.height = 'var(--ds-control-h)';
    const controlHeightPx = parseFloat(getComputedStyle(probeEl).height) || 0;
    probeEl.style.height = 'var(--ds-row-h)';
    const rowHeightPx = parseFloat(getComputedStyle(probeEl).height) || 0;

    const colorVars = [
      '--ds-canvas',
      '--ds-surface',
      '--ds-ink',
      '--ds-ink-body',
      '--ds-ink-muted',
      '--ds-accent',
      '--ds-accent-ink',
    ] as const;
    const colors: Record<string, string> = {};
    for (const varName of colorVars) {
      probeEl.style.color = `var(${varName})`;
      colors[varName] = getComputedStyle(probeEl).color;
    }
    probeEl.remove();

    const clippedTablists: Array<{ ariaLabel: string; scrollWidth: number; clientWidth: number }> = [];
    const tablists = Array.from(document.querySelectorAll('[role="tablist"]'));
    for (const tablist of tablists) {
      const rect = tablist.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const scrollHost = tablist.parentElement;
      if (!scrollHost) continue;
      if (scrollHost.scrollWidth > scrollHost.clientWidth + 2) {
        clippedTablists.push({
          ariaLabel: tablist.getAttribute('aria-label') || 'unnamed-tablist',
          scrollWidth: Math.round(scrollHost.scrollWidth),
          clientWidth: Math.round(scrollHost.clientWidth),
        });
      }
    }

    return {
      datasetTheme: root.dataset.theme ?? '',
      hasDarkClass: root.classList.contains('dark'),
      hasElderComfortClass: root.classList.contains('elder-comfort'),
      scrollWidth: root.scrollWidth,
      innerWidth: window.innerWidth,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      canvasColor: colors['--ds-canvas'],
      surfaceColor: colors['--ds-surface'],
      inkColor: colors['--ds-ink'],
      inkBodyColor: colors['--ds-ink-body'],
      inkMutedColor: colors['--ds-ink-muted'],
      accentColor: colors['--ds-accent'],
      accentInkColor: colors['--ds-accent-ink'],
      microFontSizePx: parseFloat(rootStyle.getPropertyValue('--ds-text-micro')) || 0,
      controlHeightPx,
      rowHeightPx,
      clippedTablists,
    };
  });
}

async function saveAndVerifyScreenshot(page: Page, filename: string): Promise<number> {
  const fullPath = path.join(OUTPUT_DIR, filename);
  const buffer = await page.screenshot({ path: fullPath, fullPage: false });
  assert.ok(buffer.length > 10_000, `Screenshot ${filename} is unexpectedly small (${buffer.length} bytes)`);
  // Verify PNG magic signature
  assert.equal(buffer[0], 0x89);
  assert.equal(buffer[1], 0x50);
  assert.equal(buffer[2], 0x4e);
  assert.equal(buffer[3], 0x47);
  return buffer.length;
}

async function runAudit(): Promise<void> {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const executablePath = resolveChromiumExecutable();
  const launchEnv: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (typeof v === 'string' && !/^(?:http|https|all)_proxy$/i.test(k)) {
      launchEnv[k] = v;
    }
  }

  const browser: Browser = await chromium.launch({
    executablePath,
    headless: true,
    env: launchEnv,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--no-proxy-server',
    ],
  });

  const results: VisualCheckResult[] = [];
  const pageErrors: string[] = [];

  try {
    // 1. Verify all 8 themes on Desktop (1280x800, fine pointer)
    for (const theme of ALL_THEMES) {
      const elderComfort = theme.id === 'elder';
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        hasTouch: false,
      });
      await context.addInitScript(seedThemeInitScript(theme.id, elderComfort), {
        theme: theme.id,
        elderComfort,
      });

      const page = await context.newPage();
      page.on('pageerror', (err) => pageErrors.push(`[desktop/${theme.id}] ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          console.warn(`[browser console.error desktop/${theme.id}] ${msg.text()}`);
        }
      });

      await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
      await waitForSettledRender(page);

      const audit = await collectDomAudit(page);
      assert.equal(audit.datasetTheme, theme.id, `Expected data-theme="${theme.id}"`);
      assert.equal(audit.hasDarkClass, theme.dark, `Unexpected .dark polarity on "${theme.id}"`);
      assert.equal(
        audit.hasElderComfortClass,
        elderComfort,
        `Unexpected .elder-comfort class on "${theme.id}"`,
      );
      assert.ok(
        audit.scrollWidth <= audit.innerWidth + 1,
        `Horizontal overflow on desktop theme "${theme.id}": scrollWidth=${audit.scrollWidth} > innerWidth=${audit.innerWidth}`,
      );

      // Verify theme brightness polarity in live rendered CSS
      const canvasLuminance = relativeLuminance(parseColorChannels(audit.canvasColor));
      if (theme.dark) {
        assert.ok(
          canvasLuminance < 0.08,
          `Expected dark canvas luminance < 0.08 on "${theme.id}", got ${canvasLuminance.toFixed(3)}`,
        );
      } else {
        assert.ok(
          canvasLuminance > 0.5,
          `Expected light canvas luminance > 0.50 on "${theme.id}", got ${canvasLuminance.toFixed(3)}`,
        );
      }

      // Live WCAG AA contrast ratio check across rendered CSS variables
      const contrastPairs = [
        contrastRatio(audit.inkColor, audit.canvasColor),
        contrastRatio(audit.inkColor, audit.surfaceColor),
        contrastRatio(audit.inkBodyColor, audit.surfaceColor),
        contrastRatio(audit.inkMutedColor, audit.surfaceColor),
        contrastRatio(audit.accentInkColor, audit.accentColor),
      ];
      const contrastMin = Math.min(...contrastPairs);
      assert.ok(
        contrastMin >= 4.5,
        `Rendered contrast failure on theme "${theme.id}": min ratio ${contrastMin.toFixed(2)}:1 < 4.5:1`,
      );

      // Adaptive compact density verification
      if (elderComfort) {
        assert.ok(
          audit.controlHeightPx >= 44 && audit.rowHeightPx >= 48,
          `Expected .elder-comfort expanded targets (>=44/48px), got control=${audit.controlHeightPx}, row=${audit.rowHeightPx}`,
        );
      } else {
        assert.ok(
          audit.controlHeightPx <= 38 && audit.rowHeightPx <= 40,
          `Expected fine-pointer compact desktop targets (<=38/40px) on "${theme.id}", got control=${audit.controlHeightPx}, row=${audit.rowHeightPx}`,
        );
      }

      const screenshotBytes = await saveAndVerifyScreenshot(page, `desktop-${theme.id}.png`);
      results.push({
        name: `theme:${theme.id}:desktop`,
        viewport: 'desktop',
        theme: theme.id,
        route: '/',
        scrollWidth: audit.scrollWidth,
        innerWidth: audit.innerWidth,
        contrastMin,
        controlHeightPx: audit.controlHeightPx,
        rowHeightPx: audit.rowHeightPx,
        screenshotBytes,
      });

      await context.close();
    }

    // 2. Verify all 5 pillars + RTL Arabic rendering on Desktop (mushaf & oled) and Mobile (390x844, mushaf & oled)
    const viewportMatrix: ReadonlyArray<{
      label: 'desktop' | 'mobile';
      viewport: { width: number; height: number };
      hasTouch: boolean;
      theme: ThemeId;
    }> = [
      { label: 'desktop', viewport: { width: 1280, height: 800 }, hasTouch: false, theme: 'mushaf' },
      { label: 'desktop', viewport: { width: 1280, height: 800 }, hasTouch: false, theme: 'oled' },
      { label: 'mobile', viewport: { width: 390, height: 844 }, hasTouch: true, theme: 'mushaf' },
      { label: 'mobile', viewport: { width: 390, height: 844 }, hasTouch: true, theme: 'oled' },
    ];

    for (const entry of viewportMatrix) {
      const context = await browser.newContext({
        viewport: entry.viewport,
        hasTouch: entry.hasTouch,
        isMobile: entry.label === 'mobile',
      });
      await context.addInitScript(seedThemeInitScript(entry.theme, false), {
        theme: entry.theme,
        elderComfort: false,
      });
      const page = await context.newPage();
      page.on('pageerror', (err) =>
        pageErrors.push(`[${entry.label}/${entry.theme}] ${err.message}`),
      );

      for (const route of PILLAR_ROUTES) {
        await page.goto(`${BASE_URL}/${route.query}`, { waitUntil: 'domcontentloaded' });
        await waitForSettledRender(page, route.waitText);

        const audit = await collectDomAudit(page);
        assert.ok(
          audit.scrollWidth <= audit.innerWidth + 1,
          `Horizontal overflow on ${entry.label}/${entry.theme} route "${route.query}": scrollWidth=${audit.scrollWidth} > innerWidth=${audit.innerWidth}`,
        );
        assert.equal(
          audit.clippedTablists.length,
          0,
          `Clipped SegmentedTabs detected on ${entry.label}/${entry.theme} route "${route.query}": ${JSON.stringify(audit.clippedTablists)}`,
        );

        if (entry.label === 'mobile') {
          // Mobile touch targets must stay >= 44px even without .elder-comfort
          assert.ok(
            audit.controlHeightPx >= 44,
            `Mobile touch target floor broken on ${entry.theme} ${route.query}: --ds-control-h=${audit.controlHeightPx}px < 44px`,
          );

          if (route.id === 'home') {
            const navTargetsOk = await page.evaluate(() => {
              const nav = document.querySelector('nav[aria-label="Mobile navigation"]');
              if (!nav) return { found: false, minHeight: 0 };
              const items = Array.from(nav.querySelectorAll('button'));
              const heights = items.map((b) => Math.round(b.getBoundingClientRect().height));
              return { found: items.length === 5, minHeight: Math.min(...heights) };
            });
            assert.ok(navTargetsOk.found, 'Expected 5 mobile bottom nav buttons');
            assert.ok(
              navTargetsOk.minHeight >= 44,
              `Mobile bottom nav button height ${navTargetsOk.minHeight}px < 44px`,
            );
          }
        }

        if (route.id === 'quran') {
          const rtlMetrics = await page.evaluate(() => {
            const rtlNodes = Array.from(document.querySelectorAll('[dir="rtl"]'));
            const visibleArabic = rtlNodes.filter((el) => {
              const rect = el.getBoundingClientRect();
              return (
                rect.width > 40 &&
                rect.height > 12 &&
                /[\u0600-\u06FF]/.test(el.textContent || '')
              );
            });
            const nonRtlComputed = visibleArabic.filter(
              (el) => getComputedStyle(el).direction !== 'rtl',
            );
            return {
              visibleCount: visibleArabic.length,
              nonRtlCount: nonRtlComputed.length,
            };
          });
          assert.ok(
            rtlMetrics.visibleCount >= 1,
            `Expected visible RTL Arabic text on Quran route (${entry.label}/${entry.theme})`,
          );
          assert.equal(
            rtlMetrics.nonRtlCount,
            0,
            `Found dir="rtl" Arabic node without computed direction: rtl`,
          );
        }

        if (route.id === 'home' || route.id === 'quran' || route.id === 'worship') {
          const screenshotBytes = await saveAndVerifyScreenshot(
            page,
            `${entry.label}-${route.id}-${entry.theme}.png`,
          );
          results.push({
            name: `route:${route.id}:${entry.label}:${entry.theme}`,
            viewport: entry.label,
            theme: entry.theme,
            route: route.query,
            scrollWidth: audit.scrollWidth,
            innerWidth: audit.innerWidth,
            contrastMin: 4.5,
            controlHeightPx: audit.controlHeightPx,
            rowHeightPx: audit.rowHeightPx,
            screenshotBytes,
          });
        }
      }

      // Quick interactive Command Palette check on Desktop mushaf
      if (entry.label === 'desktop' && entry.theme === 'mushaf') {
        await page.keyboard.press('ControlOrMeta+k');
        await page.waitForSelector('[role="dialog"]', { timeout: 5_000 });
        const input = page.locator('[role="dialog"] input').first();
        await input.fill('2:255');
        await page.waitForFunction(
          () => /2:255/.test(document.querySelector('[role="dialog"]')?.textContent || ''),
          { timeout: 5_000 },
        );
        await saveAndVerifyScreenshot(page, 'desktop-command-palette-mushaf.png');
        await page.keyboard.press('Escape');
      }

      await context.close();
    }

    assert.equal(
      pageErrors.length,
      0,
      `Uncaught browser runtime errors detected:\n${pageErrors.join('\n')}`,
    );

    const reportPath = path.join(OUTPUT_DIR, 'report.json');
    fs.writeFileSync(
      reportPath,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          baseUrl: BASE_URL,
          totalChecks: results.length,
          results,
        },
        null,
        2,
      ),
    );

    console.log(
      `[Visual Regression] Passed ${results.length} multi-theme, responsive, RTL, contrast, and overflow checks across all 8 themes (0 page errors). Report: ${path.relative(process.cwd(), reportPath)}`,
    );
  } finally {
    await browser.close();
  }
}

runAudit().catch((err) => {
  console.error('[Visual Regression Failed]', err);
  process.exitCode = 1;
});
