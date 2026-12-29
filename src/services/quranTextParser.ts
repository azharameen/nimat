export type TajweedCategory =
  | 'ghunnah'
  | 'ikhfa'
  | 'idgham'
  | 'qalqalah'
  | 'madd'
  | 'iqlab'
  | 'silent';

export interface TajweedToken {
  text: string;
  category: TajweedCategory | null;
  ruleLabel?: string;
}

export interface TajweedLegendItem {
  category: TajweedCategory;
  label: string;
  arabicLabel: string;
  cssVar: string;
  description: string;
}

export const TAJWEED_LEGEND: ReadonlyArray<TajweedLegendItem> = [
  {
    category: 'ghunnah',
    label: 'Ghunnah',
    arabicLabel: 'غنة',
    cssVar: 'var(--tj-ghunnah)',
    description: 'Nasal sound held for 2 counts on Noon/Meem Mushaddadah',
  },
  {
    category: 'ikhfa',
    label: 'Ikhfa',
    arabicLabel: 'إخفاء',
    cssVar: 'var(--tj-ikhfa)',
    description: 'Soft concealment with nasalization before Ikhfa letters',
  },
  {
    category: 'idgham',
    label: 'Idgham',
    arabicLabel: 'إدغام',
    cssVar: 'var(--tj-idgham)',
    description: 'Merging Noon Sakinah or Tanween into the following letter',
  },
  {
    category: 'qalqalah',
    label: 'Qalqalah',
    arabicLabel: 'قلقلة',
    cssVar: 'var(--tj-qalqalah)',
    description: 'Echoing bounce on ق ط ب ج د when carrying Sukoon',
  },
  {
    category: 'madd',
    label: 'Madd',
    arabicLabel: 'مدّ',
    cssVar: 'var(--tj-madd)',
    description: 'Elongation of vowel sounds (2 to 6 counts)',
  },
  {
    category: 'iqlab',
    label: 'Iqlab',
    arabicLabel: 'إقلاب',
    cssVar: 'var(--tj-iqlab)',
    description: 'Converting Noon Sakinah into a hidden Meem before Ba',
  },
  {
    category: 'silent',
    label: 'Silent / Wasl',
    arabicLabel: 'صامت',
    cssVar: 'var(--tj-silent)',
    description: 'Hamzat al-Wasl, silent letters, or Lam Shamsiyah',
  },
];

const TAJWEED_CLASS_MAP: Record<string, { category: TajweedCategory; label: string }> = {
  ghunnah: { category: 'ghunnah', label: 'Ghunnah' },
  ikhafa: { category: 'ikhfa', label: 'Ikhfa' },
  ikhfa: { category: 'ikhfa', label: 'Ikhfa' },
  ikhafa_shafawi: { category: 'ikhfa', label: 'Ikhfa Shafawi' },
  ikhfa_shafawi: { category: 'ikhfa', label: 'Ikhfa Shafawi' },
  idgham_ghunnah: { category: 'idgham', label: 'Idgham with Ghunnah' },
  idgham_wo_ghunnah: { category: 'idgham', label: 'Idgham without Ghunnah' },
  idgham_shafawi: { category: 'idgham', label: 'Idgham Shafawi' },
  idgham_mutajanisayn: { category: 'idgham', label: 'Idgham Mutajanisayn' },
  idgham_mutaqaribayn: { category: 'idgham', label: 'Idgham Mutaqaribayn' },
  qalqalah: { category: 'qalqalah', label: 'Qalqalah' },
  qalaqah: { category: 'qalqalah', label: 'Qalqalah' },
  madda_normal: { category: 'madd', label: 'Normal Madd (2)' },
  madda_permissible: { category: 'madd', label: 'Permissible Madd (2/4/6)' },
  madda_obligatory: { category: 'madd', label: 'Obligatory Madd (4/5)' },
  madda_necessary: { category: 'madd', label: 'Necessary Madd (6)' },
  iqlab: { category: 'iqlab', label: 'Iqlab' },
  ham_wasl: { category: 'silent', label: 'Hamzat al-Wasl' },
  slnt: { category: 'silent', label: 'Silent letter' },
  laam_shamsiyah: { category: 'silent', label: 'Lam Shamsiyah' },
};

export function getTajweedCssVar(category: TajweedCategory | null): string | undefined {
  if (!category) return undefined;
  return `var(--tj-${category})`;
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&amp;/g, '&');
}

/**
 * Iteratively strips HTML tags so nested/malformed sequences cannot re-form a tag.
 */
function stripHtmlTagsSafe(input: string): string {
  let out = input;
  let prev: string;
  do {
    prev = out;
    out = out.replace(/<[^>]*>/g, '');
  } while (out !== prev);
  return out.replace(/[<>]/g, '');
}

/**
 * Safely parses Quran.com's `text_uthmani_tajweed` into React-renderable tokens
 * with zero dangerouslySetInnerHTML. Handles both quoted and unquoted class attributes.
 */
export function parseTajweedMarkup(raw: string): TajweedToken[] {
  if (!raw) return [];
  // Strip trailing verse-end marker span since AyahRosette renders the verse number
  const cleaned = raw.replace(/<span\s+class=["']?end["']?[^>]*>[\s\S]*?<\/span>/gi, '').trim();

  const tokens: TajweedToken[] = [];
  const regex = /<tajweed\s+class=["']?([a-zA-Z0-9_-]+)["']?[^>]*>([\s\S]*?)<\/tajweed>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const plain = decodeHtmlEntities(stripHtmlTagsSafe(cleaned.slice(lastIndex, match.index)));
      if (plain) tokens.push({ text: plain, category: null });
    }
    const cls = match[1].toLowerCase();
    const inner = decodeHtmlEntities(stripHtmlTagsSafe(match[2]));
    const mapped = TAJWEED_CLASS_MAP[cls];
    if (inner) {
      tokens.push({
        text: inner,
        category: mapped?.category ?? null,
        ruleLabel: mapped?.label,
      });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < cleaned.length) {
    const tail = decodeHtmlEntities(stripHtmlTagsSafe(cleaned.slice(lastIndex)));
    if (tail) tokens.push({ text: tail, category: null });
  }

  return tokens;
}

/**
 * Splits parsed Tajweed tokens on whitespace into word-aligned TajweedToken arrays
 * so Tajweed coloration works cleanly inside 15-line interactive Mushaf rows.
 */
export function splitTajweedTokensByWord(raw: string): TajweedToken[][] {
  const tokens = parseTajweedMarkup(raw);
  if (tokens.length === 0) return [];

  const words: TajweedToken[][] = [];
  let current: TajweedToken[] = [];

  for (const token of tokens) {
    const parts = token.text.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (current.length > 0) {
          words.push(current);
          current = [];
        }
      } else {
        current.push({
          text: part,
          category: token.category,
          ruleLabel: token.ruleLabel,
        });
      }
    }
  }

  if (current.length > 0) {
    words.push(current);
  }
  return words;
}

const QURAN_ORNAMENT_OR_PAUSE_RE = /^[\u06D6-\u06ED\u06DE\u06E9۞۩]+$/;

function coalesceCharTokens(
  chars: ReadonlyArray<{ ch: string; category: TajweedCategory | null; ruleLabel?: string }>,
): TajweedToken[] {
  const out: TajweedToken[] = [];
  for (const item of chars) {
    const prev = out[out.length - 1];
    if (prev && prev.category === item.category && prev.ruleLabel === item.ruleLabel) {
      prev.text += item.ch;
    } else {
      out.push({
        text: item.ch,
        category: item.category,
        ruleLabel: item.ruleLabel,
      });
    }
  }
  return out;
}

/**
 * Aligns parsed Tajweed tokens to verse `words` across all reading layouts
 * (Mushaf, Verse-by-Verse, Word-by-Word, and AyahStudyDrawer).
 * Handles whitespace/pause-mark tokenization differences before falling back to null.
 */
export function alignTajweedTokensToWords(
  tajweedHtml: string | undefined,
  words: ReadonlyArray<{ arabicUthmani: string }> | undefined,
): TajweedToken[][] | null {
  if (!tajweedHtml || !words || words.length === 0) return null;

  const split = splitTajweedTokensByWord(tajweedHtml);
  if (split.length === words.length) {
    return split;
  }

  // Strip standalone ornament/pause-only tokens (e.g. ۞ or ۩) if words array omits them
  const withoutStandaloneOrnaments = split.filter(
    (wordTokens) => !QURAN_ORNAMENT_OR_PAUSE_RE.test(wordTokens.map((t) => t.text).join('')),
  );
  if (withoutStandaloneOrnaments.length === words.length) {
    return withoutStandaloneOrnaments;
  }

  // Character-stream alignment handles waqf/pause marks attached without spaces in tajweed HTML
  const parsed = parseTajweedMarkup(tajweedHtml);
  const stream: Array<{ ch: string; category: TajweedCategory | null; ruleLabel?: string }> = [];
  for (const tok of parsed) {
    for (const ch of tok.text) {
      if (!/\s/.test(ch)) {
        stream.push({ ch, category: tok.category, ruleLabel: tok.ruleLabel });
      }
    }
  }

  const wordStrings = words.map((w) => w.arabicUthmani.replace(/\s+/g, ''));
  const expectedNoSpace = wordStrings.join('');
  const streamNoSpace = stream.map((c) => c.ch).join('');

  let alignedStream = stream;
  if (streamNoSpace !== expectedNoSpace) {
    const strippedStream = stream.filter((c) => c.ch !== '۞' && c.ch !== '۩');
    if (strippedStream.map((c) => c.ch).join('') !== expectedNoSpace) {
      return null;
    }
    alignedStream = strippedStream;
  }

  const alignedWords: TajweedToken[][] = [];
  let cursor = 0;
  for (const wText of wordStrings) {
    const slice = alignedStream.slice(cursor, cursor + wText.length);
    alignedWords.push(coalesceCharTokens(slice));
    cursor += wText.length;
  }

  return alignedWords.length === words.length ? alignedWords : null;
}

export type TranslationSegment =
  | { kind: 'text'; text: string }
  | { kind: 'footnote'; id: string; marker: string };

/**
 * Safely parses Quran.com translation strings containing `<sup foot_note=195932>1</sup>`
 * into plain text segments and interactive footnote buttons.
 */
export function parseTranslationWithFootnotes(raw: string): TranslationSegment[] {
  if (!raw) return [];
  const segments: TranslationSegment[] = [];
  const regex = /<sup\s+foot_note=["']?(\d+)["']?[^>]*>([\s\S]*?)<\/sup>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      const text = decodeHtmlEntities(stripHtmlTagsSafe(raw.slice(lastIndex, match.index)));
      if (text) segments.push({ kind: 'text', text });
    }
    const id = match[1];
    const marker = decodeHtmlEntities(stripHtmlTagsSafe(match[2])).trim() || '*';
    segments.push({ kind: 'footnote', id, marker });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < raw.length) {
    const tail = decodeHtmlEntities(stripHtmlTagsSafe(raw.slice(lastIndex)));
    if (tail) segments.push({ kind: 'text', text: tail });
  }

  return segments;
}

export function stripHtmlToPlainText(raw: string): string {
  if (!raw) return '';
  return decodeHtmlEntities(
    stripHtmlTagsSafe(raw.replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')).replace(/\s+/g, ' '),
  ).trim();
}

/**
 * Safely converts scholarly HTML (Surah info or Tafsir) into clean paragraphs with zero raw HTML.
 */
export function parseHtmlToParagraphs(raw: string): string[] {
  if (!raw) return [];
  const withBreaks = stripHtmlTagsSafe(
    raw
      .replace(/<\/(p|h1|h2|h3|h4|div|li|br)>/gi, '\n\n')
      .replace(/<br\s*\/?>/gi, '\n'),
  );

  return decodeHtmlEntities(withBreaks)
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 0);
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Safely parses `<em>...</em>` search match tags from Quran.com full-text search into React segments.
 */
export function parseSearchHighlights(raw: string): HighlightSegment[] {
  if (!raw) return [];
  const out: HighlightSegment[] = [];
  const regex = /<em>([\s\S]*?)<\/em>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      const plain = decodeHtmlEntities(stripHtmlTagsSafe(raw.slice(lastIndex, match.index)));
      if (plain) out.push({ text: plain, highlighted: false });
    }
    const hit = decodeHtmlEntities(stripHtmlTagsSafe(match[1]));
    if (hit) out.push({ text: hit, highlighted: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < raw.length) {
    const tail = decodeHtmlEntities(stripHtmlTagsSafe(raw.slice(lastIndex)));
    if (tail) out.push({ text: tail, highlighted: false });
  }

  return out;
}
