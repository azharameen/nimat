import React from 'react';
import { splitVerseCitations } from '../../services/readingHelpers';

export type VerseClickHandler = (surahNumber: number, ayahNumber: number) => void;

export interface ScholarMarkdownRendererProps {
  content: string;
  onOpenVerse: VerseClickHandler;
  className?: string;
}

function renderCitationsInPlainText(
  text: string,
  onOpenVerse: VerseClickHandler,
  keyPrefix: string,
): React.ReactNode {
  const segments = splitVerseCitations(text);
  return segments.map((seg, idx) => {
    if (seg.kind === 'text') {
      return <React.Fragment key={`${keyPrefix}_${idx}`}>{seg.text}</React.Fragment>;
    }
    return (
      <button
        key={`${keyPrefix}_${idx}`}
        type="button"
        onClick={() => onOpenVerse(seg.surahNumber, seg.ayahNumber)}
        title={`Open Surah ${seg.surahName} (${seg.surahNumber}:${seg.ayahNumber}) in Quran Reader`}
        aria-label={`Open Surah ${seg.surahName} verse ${seg.ayahNumber} in Quran Reader`}
        className="inline font-semibold tabular-nums text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent hover:text-accent/85 transition-colors cursor-pointer"
      >
        {seg.text}
      </button>
    );
  });
}

function renderInlineCodeAndBold(
  text: string,
  onOpenVerse: VerseClickHandler,
  keyPrefix: string,
): React.ReactNode {
  // Split inline code blocks first: `...`
  const codeParts = text.split(/(`[^`]+`)/g);

  return codeParts.map((part, pIdx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      const codeContent = part.slice(1, -1);
      return (
        <code
          key={`${keyPrefix}_code_${pIdx}`}
          className="font-mono text-xs px-1.5 py-0.5 rounded-[var(--ds-radius-inset)] bg-subtle/80 border border-hairline text-accent"
        >
          {codeContent}
        </code>
      );
    }

    // Split bold: **...**
    const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
    return boldParts.map((bPart, bIdx) => {
      if (bPart.startsWith('**') && bPart.endsWith('**')) {
        return (
          <strong key={`${keyPrefix}_b_${pIdx}_${bIdx}`} className="font-semibold text-ink">
            {renderCitationsInPlainText(
              bPart.slice(2, -2),
              onOpenVerse,
              `${keyPrefix}_b_${pIdx}_${bIdx}`,
            )}
          </strong>
        );
      }

      // Split italic: *...*
      const italicParts = bPart.split(/(\*[^*]+\*)/g);
      return italicParts.map((iPart, iIdx) => {
        if (iPart.startsWith('*') && iPart.endsWith('*') && !iPart.startsWith('**')) {
          return (
            <em key={`${keyPrefix}_i_${pIdx}_${bIdx}_${iIdx}`} className="italic text-ink">
              {renderCitationsInPlainText(
                iPart.slice(1, -1),
                onOpenVerse,
                `${keyPrefix}_i_${pIdx}_${bIdx}_${iIdx}`,
              )}
            </em>
          );
        }

        return (
          <React.Fragment key={`${keyPrefix}_t_${pIdx}_${bIdx}_${iIdx}`}>
            {renderCitationsInPlainText(iPart, onOpenVerse, `${keyPrefix}_t_${pIdx}_${bIdx}_${iIdx}`)}
          </React.Fragment>
        );
      });
    });
  });
}

export const ScholarMarkdownRenderer: React.FC<ScholarMarkdownRendererProps> = ({
  content,
  onOpenVerse,
  className = '',
}) => {
  const lines = content.split('\n');

  return (
    <div className={`space-y-2.5 text-sm sm:text-[15px] leading-relaxed text-ink-body ${className}`}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;

        // Headings: ###, ##, #
        if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
          return (
            <h4
              key={idx}
              className="font-display text-base font-semibold text-accent pt-2.5 pb-0.5 border-b border-hairline"
            >
              {renderCitationsInPlainText(
                line.replace(/^#{1,3}\s+/, ''),
                onOpenVerse,
                `h_${idx}`,
              )}
            </h4>
          );
        }

        // Blockquotes / Hadith Callouts: >
        if (line.startsWith('> ') || line.startsWith('>')) {
          const quoteText = line.replace(/^>\s?/, '');
          return (
            <div
              key={idx}
              className="pl-3 py-1 my-1 border-l-2 border-accent/60 bg-subtle/40 rounded-r-[var(--ds-radius-inset)] text-sm italic text-ink"
            >
              {renderInlineCodeAndBold(quoteText, onOpenVerse, `q_${idx}`)}
            </div>
          );
        }

        // Bullet lists: - or *
        if (line.startsWith('- ') || line.startsWith('* ')) {
          const itemText = line.slice(2);
          return (
            <div key={idx} className="pl-4 relative text-ink-body">
              <span className="absolute left-0 text-gold font-bold select-none">•</span>
              {renderInlineCodeAndBold(itemText, onOpenVerse, `bullet_${idx}`)}
            </div>
          );
        }

        // Numbered lists: 1. , 2.
        const numMatch = line.match(/^(\d+\.)\s+(.+)$/);
        if (numMatch) {
          return (
            <div key={idx} className="pl-6 relative text-ink-body">
              <span className="absolute left-0 font-semibold tabular-nums text-accent select-none">
                {numMatch[1]}
              </span>
              {renderInlineCodeAndBold(numMatch[2], onOpenVerse, `num_${idx}`)}
            </div>
          );
        }

        // Horizontal rules: --- or ***
        if (/^[-*_]{3,}$/.test(line)) {
          return <hr key={idx} className="my-3 border-hairline" />;
        }

        // Regular paragraph
        return (
          <p key={idx} className="text-ink-body">
            {renderInlineCodeAndBold(line, onOpenVerse, `p_${idx}`)}
          </p>
        );
      })}
    </div>
  );
};
