import React, { useEffect, useState } from 'react';
import { Check, Copy, DownloadSimple, ShareNetwork } from '@phosphor-icons/react';
import { useApp } from '../context/AppContext';
import { THEME_MAP } from '../data/themes';
import { isNativeCapacitor, shareNativeText } from '../services/nativePlatform';
import type { ShareableScripture, ThemeMode } from '../types/app';
import { BottomSheet } from './ui/BottomSheet';
import { OpenBookSeal } from './ui/BrandMark';
import { AtmosphereThemePicker, Button } from './ui/Primitives';

function drawOpenBookSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  cradleColor: string,
  pageColor: string,
  ruleColor: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-256, -317);

  // Brass/gold binding cradle
  ctx.fillStyle = cradleColor;
  ctx.beginPath();
  ctx.moveTo(94, 266);
  ctx.bezierCurveTo(94, 258, 100, 254, 108, 256);
  ctx.bezierCurveTo(158, 268, 212, 288, 256, 364);
  ctx.bezierCurveTo(300, 288, 354, 268, 404, 256);
  ctx.bezierCurveTo(412, 254, 418, 258, 418, 266);
  ctx.lineTo(418, 358);
  ctx.bezierCurveTo(418, 366, 412, 372, 404, 372);
  ctx.bezierCurveTo(350, 374, 300, 378, 266, 394);
  ctx.bezierCurveTo(260, 397, 252, 397, 246, 394);
  ctx.bezierCurveTo(212, 378, 162, 374, 108, 372);
  ctx.bezierCurveTo(100, 372, 94, 366, 94, 358);
  ctx.closePath();
  ctx.fill();

  // Left & Right arched pages
  ctx.fillStyle = pageColor;
  ctx.beginPath();
  ctx.moveTo(256, 268);
  ctx.bezierCurveTo(216, 238, 164, 234, 114, 244);
  ctx.bezierCurveTo(110, 245, 108, 248, 108, 252);
  ctx.lineTo(108, 350);
  ctx.bezierCurveTo(108, 355, 111, 358, 116, 358);
  ctx.bezierCurveTo(166, 356, 214, 362, 256, 380);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(256, 268);
  ctx.bezierCurveTo(296, 238, 348, 234, 398, 244);
  ctx.bezierCurveTo(402, 245, 404, 248, 404, 252);
  ctx.lineTo(404, 350);
  ctx.bezierCurveTo(404, 355, 401, 358, 396, 358);
  ctx.bezierCurveTo(346, 356, 298, 362, 256, 380);
  ctx.closePath();
  ctx.fill();

  // Spine crease
  ctx.strokeStyle = cradleColor;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 268);
  ctx.lineTo(256, 382);
  ctx.stroke();

  // Manuscript page rules
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(138, 276);
  ctx.lineTo(226, 284);
  ctx.moveTo(374, 276);
  ctx.lineTo(286, 284);
  ctx.stroke();

  ctx.globalAlpha = 0.32;
  ctx.beginPath();
  ctx.moveTo(138, 306);
  ctx.lineTo(226, 314);
  ctx.moveTo(374, 306);
  ctx.lineTo(286, 314);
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
  const palette = (THEME_MAP[theme] ?? THEME_MAP.mushaf).palette;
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

  // 3. Top Open Mushaf Book Brand Seal
  const cx = W / 2;
  const sealY = 166;
  drawOpenBookSeal(ctx, cx, sealY, 0.21, palette.gold, palette.canvas, palette.muted);

  // Flanking brass hairlines
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 220, sealY);
  ctx.lineTo(cx - 52, sealY);
  ctx.moveTo(cx + 52, sealY);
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

  drawOpenBookSeal(ctx, cx - 102, H - 110, 0.082, palette.gold, palette.canvas, palette.muted);
  ctx.fillStyle = palette.muted;
  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('NIMAT · LIVE WITH ISLAM', cx + 18, H - 110);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not encode reflection card image.'));
    }, 'image/png');
  });
}

export const ShareCardSheet: React.FC = () => {
  const { activeShare, closeShareCard, effectiveTheme, showToast } = useApp();
  const [cardTheme, setCardTheme] = useState<ThemeMode>(effectiveTheme);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (activeShare) {
      setCardTheme(effectiveTheme);
      setCopied(false);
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

  const handleCopyText = async () => {
    if (!activeShare) return;
    try {
      await navigator.clipboard.writeText(formatShareText(activeShare));
      setCopied(true);
      showToast('Copied scripture with citation');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Could not access clipboard on this browser.');
    }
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
          <Button variant="secondary" size="md" onClick={handleCopyText} className="flex-1 min-w-[120px]">
            {copied ? <Check className="w-4 h-4 text-accent" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy Text'}
          </Button>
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
              {/* Top Open Mushaf Book brand seal */}
              <div className="flex items-center justify-center gap-2.5 mb-3" aria-hidden="true">
                <span className="h-px w-10" style={{ backgroundColor: palette.border }} />
                <OpenBookSeal
                  className="w-8 h-[18px]"
                  cradleColor={palette.gold}
                  pageColor={palette.canvas}
                  ruleColor={palette.muted}
                />
                <span className="h-px w-10" style={{ backgroundColor: palette.border }} />
              </div>

              <p
                className="text-[11px] font-semibold tracking-wide"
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
                  <p className="text-[11px] mt-0.5" style={{ color: palette.muted }}>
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
