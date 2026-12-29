import { splitVerseCitations } from '../../services/readingHelpers';

export interface ParsedQuranCitation {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  label: string;
  sublabel: string;
}

/**
 * Extracts and deduplicates real Quran Surah:Ayah references from a Scholar
 * response using the app's canonical verse citation parser.
 */
export function extractQuranCitations(content: string): ParsedQuranCitation[] {
  if (!content) return [];
  const segments = splitVerseCitations(content);
  const seen = new Set<string>();
  const citations: ParsedQuranCitation[] = [];

  for (const seg of segments) {
    if (seg.kind !== 'verse') continue;
    const id = `${seg.surahNumber}:${seg.ayahNumber}`;
    if (seen.has(id)) continue;
    seen.add(id);
    citations.push({
      id,
      surahNumber: seg.surahNumber,
      ayahNumber: seg.ayahNumber,
      surahName: seg.surahName,
      label: `${seg.surahNumber}:${seg.ayahNumber}`,
      sublabel: seg.surahName,
    });
  }

  return citations;
}
