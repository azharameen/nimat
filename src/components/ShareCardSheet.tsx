import React, { useEffect, useState } from 'react';
import { DownloadSimple, ShareNetwork } from '@phosphor-icons/react';
import { useAppPreferences, useModals, useToasts } from '../context/AppContext';
import { THEME_MAP, type ThemePaletteSpec } from '../data/themes';
import { isNativeCapacitor, shareNativeText } from '../services/nativePlatform';
import type { ShareableScripture, ThemeMode } from '../types/app';
import { AtmosphereThemePicker, BottomSheet, BrandMark, Button, CopyButton } from './ui';

function mixHexColors(hexA: string, weightA: number, hexB: string): string {
  const parse = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '');
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : clean;
    const value = Number.parseInt(full, 16);
    if (Number.isNaN(value)) return [18, 91, 67];
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const w = Math.max(0, Math.min(1, weightA));
  const r = Math.round(r1 * w + r2 * (1 - w));
  const g = Math.round(g1 * w + g2 * (1 - w));
  const b = Math.round(b1 * w + b2 * (1 - w));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Draws Nimat's official quatrefoil medallion BrandMark directly onto a 2D canvas,
 * matching src/components/ui/BrandMark.tsx with exact theme-adaptive palette mixing.
 */
function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  palette: ThemePaletteSpec,
  isDark: boolean,
): void {
  const accentColor = palette.accent;
  const goldColor = palette.gold;
  const lightBase = isDark ? palette.ink : palette.surface;
  const scale = size / 512;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-256, -256);

  // Four-lobed Islamic ogee quatrefoil medallion outline
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 18;
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 4;
  ctx.stroke(
    new Path2D(
      'M 256 32 C 266 56 300 60 303 94 A 76 76 0 0 1 406 181 A 76 76 0 0 1 406 331 A 76 76 0 0 1 303 418 C 300 452 266 456 256 480 C 246 456 212 452 209 418 A 76 76 0 0 1 106 331 A 76 76 0 0 1 106 181 A 76 76 0 0 1 209 94 C 212 60 246 56 256 32 Z',
    ),
  );

  // Back receding Rehal wing (antique gold)
  ctx.fillStyle = goldColor;
  ctx.fill(new Path2D('M 206 346 L 232 357 L 314 298 L 288 287 Z'));

  // Outer book cover cradle backing (accent)
  ctx.fillStyle = accentColor;
  ctx.fill(
    new Path2D(
      'M 94 268 C 94 252 104 234 134 198 C 154 172 168 164 188 162 L 256 296 L 324 162 C 344 164 358 172 378 198 C 408 234 418 252 418 268 C 418 278 411 285 400 289 L 256 338 L 112 289 C 101 285 94 278 94 268 Z',
    ),
  );

  // Foreground Rehal leg crossing to bottom-right (accent)
  ctx.fillStyle = accentColor;
  ctx.fill(new Path2D('M 306 346 L 280 357 L 198 298 L 224 287 Z'));

  // 3D thick curved page-block edge — left & right (warm antique gold)
  ctx.fillStyle = goldColor;
  ctx.globalAlpha = 0.9;
  ctx.fill(
    new Path2D(
      'M 122 248 L 130 272 C 176 280 218 294 256 324 L 256 298 C 218 270 174 256 122 248 Z',
    ),
  );
  ctx.globalAlpha = 0.78;
  ctx.fill(
    new Path2D(
      'M 390 248 L 382 272 C 336 280 294 294 256 324 L 256 298 C 294 270 338 256 390 248 Z',
    ),
  );
  ctx.globalAlpha = 1;

  // Secondary curved page-rim bevel
  ctx.fillStyle = mixHexColors(goldColor, 0.62, lightBase);
  ctx.fill(
    new Path2D(
      'M 122 248 C 170 240 216 258 256 300 L 256 310 C 216 270 172 254 126 260 Z',
    ),
  );
  ctx.fillStyle = mixHexColors(goldColor, 0.48, lightBase);
  ctx.fill(
    new Path2D(
      'M 390 248 C 342 240 296 258 256 300 L 256 310 C 296 270 340 254 386 260 Z',
    ),
  );

  // Left open page — illuminated brighter jade-mint derived from theme tokens
  ctx.fillStyle = mixHexColors(accentColor, 0.34, lightBase);
  ctx.fill(
    new Path2D(
      'M 256 196 C 232 166 208 156 184 158 C 158 186 138 216 122 248 C 172 238 218 258 256 300 Z',
    ),
  );

  // Right open page — shaded deeper sanctuary jade derived from theme tokens
  ctx.fillStyle = mixHexColors(accentColor, 0.62, lightBase);
  ctx.fill(
    new Path2D(
      'M 256 196 C 280 166 304 156 328 158 C 354 186 374 216 390 248 C 340 238 294 258 256 300 Z',
    ),
  );

  // Crisp center spine crease
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 196);
  ctx.lineTo(256, 300);
  ctx.stroke();

  ctx.restore();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const remaining = [current, ...words.slice(i + 1)].join(' ');
        let clipped = remaining;
        while (clipped.length > 4 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -2);
        }
        lines.push(clipped.length < remaining.length ? `${clipped.trim()}…` : clipped);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Pure offline client-side 1080×1350 editorial PNG generator.
 * Zero external requests; renders crisp manuscript typography, brass frame,
 * and 8-point geometric star directly to a Canvas Blob.
 */
async function renderShareCardBlob(
  item: ShareableScripture,
  theme: ThemeMode,
): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const W = 1080;
  const H = 1350;
  const themeDef = THEME_MAP[theme] ?? THEME_MAP.mushaf;
  const palette = themeDef.palette;
  const isDark = themeDef.polarity === 'dark';
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // 1. Background fill + subtle radial ambient glow
  ctx.fillStyle = palette.canvas;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, H * 0.34, 40, W / 2, H * 0.34, 620);
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 2. Inner Manuscript Card Surface + Double Hairline Brass Border
  const pad = 64;
  ctx.fillStyle = palette.surface;
  ctx.beginPath();
  ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, 36);
  ctx.fill();

  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(pad + 22, pad + 22, W - (pad + 22) * 2, H - (pad + 22) * 2, 24);
  ctx.stroke();

  // 3. Top Nimat Brand Emblem
  const cx = W / 2;
  const sealY = 166;
  drawBrandMark(ctx, cx, sealY, 80, palette, isDark);

  // Flanking brass hairlines
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 220, sealY);
  ctx.lineTo(cx - 56, sealY);
  ctx.moveTo(cx + 56, sealY);
  ctx.lineTo(cx + 220, sealY);
  ctx.stroke();

  // 4. Kind Kicker
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.gold;
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    item.kind === 'quran' ? 'NOBLE QURAN' : 'PROPHETIC TRADITION',
    cx,
    228,
  );

  // 5. Arabic Scripture (RTL)
  const contentWidth = W - 240;
  const arabicLen = item.arabic.trim().length;
  const arabicSize = arabicLen > 190 ? 44 : arabicLen > 110 ? 52 : 60;
  ctx.direction = 'rtl';
  ctx.fillStyle = palette.ink;
  ctx.font = `400 ${arabicSize}px "Amiri Quran", "Scheherazade New", serif`;
  const arabicLines = wrapCanvasText(ctx, item.arabic, contentWidth, 6);
  const arabicLineHeight = Math.round(arabicSize * 1.85);

  // 6. English Translation (LTR)
  const transLen = item.translation.trim().length;
  const transSize = transLen > 240 ? 29 : transLen > 140 ? 33 : 36;
  ctx.direction = 'ltr';
  ctx.font = `400 ${transSize}px "Fraunces", Georgia, serif`;
  const transLines = wrapCanvasText(ctx, `“${item.translation.trim()}”`, contentWidth, 7);
  const transLineHeight = Math.round(transSize * 1.52);

  // Vertically center Arabic + Divider + Translation in the body band (280..1080)
  const totalBlockHeight =
    arabicLines.length * arabicLineHeight + 56 + transLines.length * transLineHeight;
  let cursorY = Math.max(300, Math.round(280 + (800 - totalBlockHeight) / 2));

  // Draw Arabic lines
  ctx.direction = 'rtl';
  ctx.fillStyle = palette.ink;
  ctx.font = `400 ${arabicSize}px "Amiri Quran", "Scheherazade New", serif`;
  for (const line of arabicLines) {
    ctx.fillText(line, cx, cursorY + arabicLineHeight / 2);
    cursorY += arabicLineHeight;
  }

  // Divider accent line
  cursorY += 24;
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 72, cursorY);
  ctx.lineTo(cx + 72, cursorY);
  ctx.stroke();
  cursorY += 32;

  // Draw English translation lines
  ctx.direction = 'ltr';
  ctx.fillStyle = palette.body;
  ctx.font = `400 ${transSize}px "Fraunces", Georgia, serif`;
  for (const line of transLines) {
    ctx.fillText(line, cx, cursorY + transLineHeight / 2);
    cursorY += transLineHeight;
  }

  // 7. Citation & Brand Footer
  ctx.fillStyle = palette.accent;
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(item.citation, cx, H - 196);

  if (item.subtitle) {
    ctx.fillStyle = palette.muted;
    ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(item.subtitle, cx, H - 156);
  }

  const brandText = 'NIMAT · LIVE WITH ISLAM';
  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
  const brandWidth = ctx.measureText(brandText).width;
  const footerSealSize = 30;
  const footerGap = 12;
  const footerStartX = cx - (footerSealSize + footerGap + brandWidth) / 2;
  drawBrandMark(
    ctx,
    footerStartX + footerSealSize / 2,
    H - 110,
    footerSealSize,
    palette,
    isDark,
  );
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.muted;
  ctx.fillText(brandText, footerStartX + footerSealSize + footerGap, H - 110);
  ctx.textAlign = 'center';

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not encode reflection card image.'));
    }, 'image/png');
  });
}

export const ShareCardSheet: React.FC = () => {
  const { activeShare, setActiveShare } = useModals();
  const { effectiveTheme } = useAppPreferences();
  const { showToast } = useToasts();
  const closeShareCard = () => setActiveShare(null);
  const [cardTheme, setCardTheme] = useState<ThemeMode>(effectiveTheme);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (activeShare) {
      setCardTheme(effectiveTheme);
    }
  }, [activeShare, effectiveTheme]);

  const palette = (THEME_MAP[cardTheme] ?? THEME_MAP.mushaf).palette;
  const canNativeShare =
    isNativeCapacitor() ||
    (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

  const formatShareText = (item: ShareableScripture) => {
    const lines = [
      item.arabic.trim(),
      '',
      `“${item.translation.trim()}”`,
      `— ${item.citation}${item.subtitle ? ` (${item.subtitle})` : ''}`,
    ];
    return lines.join('\n');
  };

  const handleDownloadPng = async () => {
    if (!activeShare || exporting) return;
    setExporting(true);
    try {
      const blob = await renderShareCardBlob(activeShare, cardTheme);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = activeShare.citation
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      link.href = url;
      link.download = `nimat-${slug || 'reflection'}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('Downloaded high-resolution reflection card');
    } catch {
      showToast('Could not export image card.');
    } finally {
      setExporting(false);
    }
  };

  const handleNativeShare = async () => {
    if (!activeShare || !canNativeShare) return;
    setExporting(true);
    try {
      const text = formatShareText(activeShare);
      if (isNativeCapacitor()) {
        await shareNativeText({
          title: activeShare.citation,
          text,
          dialogTitle: 'Share Reflection from Nimat',
        });
        return;
      }
      const blob = await renderShareCardBlob(activeShare, cardTheme);
      const file = new File([blob], 'nimat-reflection.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: activeShare.citation,
          text,
          files: [file],
        });
      } else {
        await navigator.share({
          title: activeShare.citation,
          text,
        });
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name !== 'AbortError') {
        showToast('Share cancelled or unavailable.');
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <BottomSheet
      open={Boolean(activeShare)}
      onClose={closeShareCard}
      title="Share Reflection Card"
      subtitle={activeShare?.citation}
      desktopVariant="dialog"
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            value={activeShare ? formatShareText(activeShare) : ''}
            label="Copy Text"
            copiedLabel="Copied"
            variant="subtle"
            size="md"
            disabled={!activeShare}
            className="flex-1 min-w-[120px]"
            onCopied={() => showToast('Copied scripture with citation')}
            onCopyError={() => showToast('Could not access clipboard on this browser.')}
          />
          <Button
            variant="primary"
            size="md"
            onClick={handleDownloadPng}
            disabled={exporting}
            className="flex-1 min-w-[130px]"
          >
            <DownloadSimple className="w-4 h-4" />
            {exporting ? 'Preparing…' : 'Save Image'}
          </Button>
          {canNativeShare && (
            <Button
              variant="accent-subtle"
              size="md"
              onClick={handleNativeShare}
              disabled={exporting}
              aria-label="Share via device sheet"
            >
              <ShareNetwork className="w-4 h-4" />
            </Button>
          )}
        </div>
      }
    >
      {activeShare && (
        <div className="space-y-4">
          {/* Live Typographic Manuscript Card Preview */}
          <div
            className="rounded-[var(--ds-radius-card)] p-3 sm:p-4 border transition-colors duration-200"
            style={{
              backgroundColor: palette.canvas,
              borderColor: palette.border,
            }}
          >
            <div
              className="rounded-[var(--ds-radius-inset)] p-4 sm:p-5 border text-center relative overflow-hidden"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
              }}
            >
              {/* Top Nimat Brand Emblem */}
              <div className="flex items-center justify-center gap-2.5 mb-3" aria-hidden="true">
                <span className="h-px w-10" style={{ backgroundColor: palette.border }} />
                <BrandMark
                  className="w-8 h-8"
                  accentColor={palette.accent}
                  goldColor={palette.gold}
                />
                <span className="h-px w-10" style={{ backgroundColor: palette.border }} />
              </div>

              <p
                className="type-micro text-inherit font-semibold tracking-wide"
                style={{ color: palette.gold }}
              >
                {activeShare.kind === 'quran' ? 'Noble Quran' : 'Prophetic Tradition'}
              </p>

              <p
                dir="rtl"
                className="mt-3 font-uthmani text-xl sm:text-2xl leading-[2.1] line-clamp-5"
                style={{ color: palette.ink }}
              >
                {activeShare.arabic}
              </p>

              <div
                className="mx-auto my-3.5 h-px w-12"
                style={{ backgroundColor: palette.border }}
                aria-hidden="true"
              />

              <p
                className="font-display text-sm sm:text-[15px] leading-relaxed line-clamp-5"
                style={{ color: palette.body }}
              >
                “{activeShare.translation}”
              </p>

              <div className="mt-4 pt-2">
                <p className="text-xs font-semibold" style={{ color: palette.accent }}>
                  {activeShare.citation}
                </p>
                {activeShare.subtitle && (
                  <p className="type-micro text-inherit mt-0.5" style={{ color: palette.muted }}>
                    {activeShare.subtitle}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Card Theme Picker */}
          <div>
            <p className="text-xs font-semibold text-ink mb-2">Card Theme</p>
            <AtmosphereThemePicker value={cardTheme} onChange={setCardTheme} compact />
          </div>
        </div>
      )}
    </BottomSheet>
  );
};
