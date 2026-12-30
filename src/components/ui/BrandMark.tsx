import React from 'react';

export interface BrandMarkProps {
  className?: string;
  /** Optional explicit accent color override (defaults to active theme `--ds-accent`). */
  accentColor?: string;
  /** Optional explicit gold color override (defaults to active theme `--ds-gold`). */
  goldColor?: string;
}

/**
 * Nimat - Live with Islam official brand emblem:
 * Theme-adaptive four-lobed Islamic ogee medallion framing an open 3D Mushaf
 * resting on a crossed wooden Rehal stand. Colors pull directly from active
 * theme tokens (`--ds-accent` and `--ds-gold`) across all 8 themes.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'w-9 h-9',
  accentColor = 'var(--ds-accent)',
  goldColor = 'var(--ds-gold)',
}) => (
  <svg
    viewBox="0 0 512 512"
    className={`shrink-0 ${className}`}
    fill="none"
    aria-hidden="true"
  >
    {/* Four-lobed Islamic ogee quatrefoil medallion outline */}
    <path
      d="M 256 32 C 266 56 300 60 303 94 A 76 76 0 0 1 406 181 A 76 76 0 0 1 406 331 A 76 76 0 0 1 303 418 C 300 452 266 456 256 480 C 246 456 212 452 209 418 A 76 76 0 0 1 106 331 A 76 76 0 0 1 106 181 A 76 76 0 0 1 209 94 C 212 60 246 56 256 32 Z"
      stroke={accentColor}
      strokeWidth="18"
      strokeLinejoin="miter"
      strokeMiterlimit="4"
    />

    {/* Open Quran resting on crossed X-frame Rehal */}
    <g>
      {/* Back receding Rehal wing (antique gold) */}
      <path
        d="M 206 346 L 232 357 L 314 298 L 288 287 Z"
        fill={goldColor}
      />

      {/* Outer book cover cradle backing (deep emerald) */}
      <path
        d="M 94 268 C 94 252 104 234 134 198 C 154 172 168 164 188 162 L 256 296 L 324 162 C 344 164 358 172 378 198 C 408 234 418 252 418 268 C 418 278 411 285 400 289 L 256 338 L 112 289 C 101 285 94 278 94 268 Z"
        fill={accentColor}
      />

      {/* Foreground Rehal leg crossing to bottom-right (deep emerald) */}
      <path
        d="M 306 346 L 280 357 L 198 298 L 224 287 Z"
        fill={accentColor}
      />

      {/* 3D thick curved page-block edge — left & right (warm antique gold) */}
      <path
        d="M 122 248 L 130 272 C 176 280 218 294 256 324 L 256 298 C 218 270 174 256 122 248 Z"
        fill={goldColor}
        fillOpacity="0.9"
      />
      <path
        d="M 390 248 L 382 272 C 336 280 294 294 256 324 L 256 298 C 294 270 338 256 390 248 Z"
        fill={goldColor}
        fillOpacity="0.78"
      />

      {/* Secondary curved page-rim bevel (soft gold-emerald highlight) */}
      <path
        d="M 122 248 C 170 240 216 258 256 300 L 256 310 C 216 270 172 254 126 260 Z"
        fill={`color-mix(in srgb, ${goldColor} 62%, var(--ds-brand-vellum))`}
      />
      <path
        d="M 390 248 C 342 240 296 258 256 300 L 256 310 C 296 270 340 254 386 260 Z"
        fill={`color-mix(in srgb, ${goldColor} 48%, var(--ds-brand-vellum))`}
      />

      {/* Left open page — illuminated brighter jade-mint */}
      <path
        d="M 256 196 C 232 166 208 156 184 158 C 158 186 138 216 122 248 C 172 238 218 258 256 300 Z"
        fill={`color-mix(in srgb, ${accentColor} 40%, var(--ds-brand-page-light))`}
      />

      {/* Right open page — shaded deeper sanctuary jade */}
      <path
        d="M 256 196 C 280 166 304 156 328 158 C 354 186 374 216 390 248 C 340 238 294 258 256 300 Z"
        fill={`color-mix(in srgb, ${accentColor} 68%, var(--ds-brand-page-mid))`}
      />

      {/* Crisp center spine crease */}
      <line
        x1="256"
        y1="196"
        x2="256"
        y2="300"
        stroke={accentColor}
        strokeOpacity="0.45"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

/**
 * Compact monochrome miniature Open Mushaf glyph for small tier indicators.
 */
export const MiniBookIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    className={`shrink-0 ${className}`}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 7.5c-2.2-1.8-5.1-2.2-8-1.5v10.5c2.9-.7 5.8-.3 8 1.5" />
    <path d="M12 7.5c2.2-1.8 5.1-2.2 8-1.5v10.5c-2.9-.7-5.8-.3-8 1.5" />
    <path d="M12 7.5V18" />
  </svg>
);
