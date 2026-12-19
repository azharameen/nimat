import React from 'react';

export interface BrandMarkProps {
  className?: string;
}

/**
 * Nimat - Live with Islam official brand emblem:
 * Theme-adaptive four-lobed Islamic ogee medallion framing an open 3D Mushaf
 * resting on a crossed wooden Rehal stand. Colors pull directly from active
 * theme tokens (`--ds-accent` and `--ds-gold`) across all 8 themes.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 512 512"
    className={`shrink-0 ${className}`}
    fill="none"
    aria-hidden="true"
  >
    {/* Four-lobed Islamic ogee quatrefoil medallion outline */}
    <path
      d="M 256 32 C 266 56 300 60 303 94 A 76 76 0 0 1 406 181 A 76 76 0 0 1 406 331 A 76 76 0 0 1 303 418 C 300 452 266 456 256 480 C 246 456 212 452 209 418 A 76 76 0 0 1 106 331 A 76 76 0 0 1 106 181 A 76 76 0 0 1 209 94 C 212 60 246 56 256 32 Z"
      stroke="var(--ds-accent, #125B43)"
      strokeWidth="18"
      strokeLinejoin="miter"
      strokeMiterlimit="4"
    />

    {/* Open Quran resting on crossed X-frame Rehal */}
    <g>
      {/* Back receding Rehal wing (antique gold) */}
      <path
        d="M 206 346 L 232 357 L 314 298 L 288 287 Z"
        fill="var(--ds-gold, #96681B)"
      />

      {/* Outer book cover cradle backing (deep emerald) */}
      <path
        d="M 94 268 C 94 252 104 234 134 198 C 154 172 168 164 188 162 L 256 296 L 324 162 C 344 164 358 172 378 198 C 408 234 418 252 418 268 C 418 278 411 285 400 289 L 256 338 L 112 289 C 101 285 94 278 94 268 Z"
        fill="var(--ds-accent, #125B43)"
      />

      {/* Foreground Rehal leg crossing to bottom-right (deep emerald) */}
      <path
        d="M 306 346 L 280 357 L 198 298 L 224 287 Z"
        fill="var(--ds-accent, #125B43)"
      />

      {/* 3D thick curved page-block edge — left & right (warm antique gold) */}
      <path
        d="M 122 248 L 130 272 C 176 280 218 294 256 324 L 256 298 C 218 270 174 256 122 248 Z"
        fill="var(--ds-gold, #96681B)"
        fillOpacity="0.9"
      />
      <path
        d="M 390 248 L 382 272 C 336 280 294 294 256 324 L 256 298 C 294 270 338 256 390 248 Z"
        fill="var(--ds-gold, #96681B)"
        fillOpacity="0.78"
      />

      {/* Secondary curved page-rim bevel (soft gold-emerald highlight) */}
      <path
        d="M 122 248 C 170 240 216 258 256 300 L 256 310 C 216 270 172 254 126 260 Z"
        fill="color-mix(in srgb, var(--ds-gold, #96681B) 62%, #FAF5E8)"
      />
      <path
        d="M 390 248 C 342 240 296 258 256 300 L 256 310 C 296 270 340 254 386 260 Z"
        fill="color-mix(in srgb, var(--ds-gold, #96681B) 48%, #FAF5E8)"
      />

      {/* Left open page — illuminated brighter jade-mint */}
      <path
        d="M 256 196 C 232 166 208 156 184 158 C 158 186 138 216 122 248 C 172 238 218 258 256 300 Z"
        fill="color-mix(in srgb, var(--ds-accent, #125B43) 40%, #CBEBE0)"
      />

      {/* Right open page — shaded deeper sanctuary jade */}
      <path
        d="M 256 196 C 280 166 304 156 328 158 C 354 186 374 216 390 248 C 340 238 294 258 256 300 Z"
        fill="color-mix(in srgb, var(--ds-accent, #125B43) 68%, #9DD9C4)"
      />

      {/* Crisp center spine crease */}
      <line
        x1="256"
        y1="196"
        x2="256"
        y2="300"
        stroke="var(--ds-accent, #125B43)"
        strokeOpacity="0.45"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

export interface OpenBookSealProps {
  className?: string;
  cradleColor?: string;
  pageColor?: string;
  ruleColor?: string;
}

/**
 * Theme-adaptive Open Mushaf Seal for editorial Share Reflection Cards and watermarks.
 */
export const OpenBookSeal: React.FC<OpenBookSealProps> = ({
  className = 'w-7 h-5',
  cradleColor = 'currentColor',
  pageColor = '#FAF7F2',
  ruleColor = 'currentColor',
}) => (
  <svg
    viewBox="0 0 360 200"
    className={`shrink-0 ${className}`}
    fill="none"
    aria-hidden="true"
  >
    <g transform="translate(-76 -216)">
      <path
        d="M 94 266 C 94 258, 100 254, 108 256 C 158 268, 212 288, 256 364 C 300 288, 354 268, 404 256 C 412 254, 418 258, 418 266 L 418 358 C 418 366, 412 372, 404 372 C 350 374, 300 378, 266 394 C 260 397, 252 397, 246 394 C 212 378, 162 374, 108 372 C 100 372, 94 366, 94 358 Z"
        fill={cradleColor}
      />
      <path
        d="M 256 268 C 216 238, 164 234, 114 244 C 110 245, 108 248, 108 252 L 108 350 C 108 355, 111 358, 116 358 C 166 356, 214 362, 256 380 Z"
        fill={pageColor}
      />
      <path
        d="M 256 268 C 296 238, 348 234, 398 244 C 402 245, 404 248, 404 252 L 404 350 C 404 355, 401 358, 396 358 C 346 356, 298 362, 256 380 Z"
        fill={pageColor}
      />
      <line x1="256" y1="268" x2="256" y2="382" stroke={cradleColor} strokeWidth="7" strokeLinecap="round" />
      <line x1="138" y1="276" x2="226" y2="284" stroke={ruleColor} strokeOpacity="0.45" strokeWidth="7" strokeLinecap="round" />
      <line x1="138" y1="306" x2="226" y2="314" stroke={ruleColor} strokeOpacity="0.35" strokeWidth="7" strokeLinecap="round" />
      <line x1="374" y1="276" x2="286" y2="284" stroke={ruleColor} strokeOpacity="0.45" strokeWidth="7" strokeLinecap="round" />
      <line x1="374" y1="306" x2="286" y2="314" stroke={ruleColor} strokeOpacity="0.35" strokeWidth="7" strokeLinecap="round" />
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
