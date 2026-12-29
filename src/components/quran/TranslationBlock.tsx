import React, { useState } from 'react';
import { X } from '@phosphor-icons/react';
import { fetchFootnote } from '../../services/quranApi';
import { parseTranslationWithFootnotes } from '../../services/quranTextParser';
import type { AyahData, VerseTranslation } from '../../types/app';

const SingleTranslationView: React.FC<{
  translation: VerseTranslation;
  fontSize: number;
  showAttribution: boolean;
}> = ({ translation, fontSize, showAttribution }) => {
  const [openFootnoteId, setOpenFootnoteId] = useState<string | null>(null);
  const [footnoteText, setFootnoteText] = useState<Record<string, string>>({});
  const [loadingFootnoteId, setLoadingFootnoteId] = useState<string | null>(null);

  const segments = parseTranslationWithFootnotes(translation.rawText || translation.plainText);
  const isRtl = translation.direction === 'rtl';

  const handleToggleFootnote = async (id: string) => {
    if (openFootnoteId === id) {
      setOpenFootnoteId(null);
      return;
    }
    setOpenFootnoteId(id);
    if (footnoteText[id]) return;
    setLoadingFootnoteId(id);
    const text = await fetchFootnote(id);
    setFootnoteText((prev) => ({ ...prev, [id]: text }));
    setLoadingFootnoteId((prev) => (prev === id ? null : prev));
  };

  return (
    <div className="space-y-1.5">
      {showAttribution && (
        <p className="type-micro font-medium">
          {translation.name} · {translation.language}
        </p>
      )}
      <p
        dir={isRtl ? 'rtl' : 'ltr'}
        className={`text-ink-body elder-body leading-relaxed max-w-[70ch] ${
          isRtl ? 'font-indopak text-right leading-[2.2] max-w-none' : ''
        }`}
        style={{ fontSize: `${fontSize}px` }}
      >
        {segments.map((seg, idx) =>
          seg.kind === 'text' ? (
            <React.Fragment key={idx}>{seg.text}</React.Fragment>
          ) : (
            <sup key={`${seg.id}-${idx}`} className="mx-0.5 align-super">
              <button
                type="button"
                onClick={() => void handleToggleFootnote(seg.id)}
                aria-expanded={openFootnoteId === seg.id}
                className={`px-1 py-0.5 rounded type-micro text-inherit font-semibold tabular-nums transition-colors ${
                  openFootnoteId === seg.id
                    ? 'bg-accent text-accent-ink'
                    : 'bg-subtle text-accent hover:bg-accent/15'
                }`}
              >
                {seg.marker}
              </button>
            </sup>
          ),
        )}
      </p>

      {openFootnoteId && (
        <div className="mt-2 p-3.5 rounded-[var(--ds-radius-control)] bg-canvas border border-hairline text-xs text-ink-body leading-relaxed max-w-[68ch] animate-fade-in">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="font-semibold text-accent">Footnote</span>
            <button
              type="button"
              onClick={() => setOpenFootnoteId(null)}
              aria-label="Close footnote"
              className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] inline-flex items-center justify-center rounded-[var(--ds-radius-inset)] text-ink-muted hover:text-ink hover:bg-subtle"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-ink-muted">
            {loadingFootnoteId === openFootnoteId
              ? 'Loading scholarly footnote…'
              : footnoteText[openFootnoteId]}
          </p>
        </div>
      )}
    </div>
  );
};

export const TranslationBlock: React.FC<{
  ayah: AyahData;
  fontSize: number;
  showTranslation?: boolean;
  showTransliteration: boolean;
  compact?: boolean;
}> = ({
  ayah,
  fontSize,
  showTranslation = true,
  showTransliteration,
  compact = false,
}) => {
  const showPhonetic = Boolean(showTransliteration && ayah.transliteration);
  if (!showTranslation && !showPhonetic) return null;

  const translations: VerseTranslation[] =
    ayah.translations && ayah.translations.length > 0
      ? ayah.translations
      : [
          {
            resourceId: 20,
            name: 'Saheeh International',
            language: 'English',
            direction: 'ltr',
            rawText: ayah.translation,
            plainText: ayah.translation,
          },
        ];

  const showAttribution = translations.length > 1 || translations[0]?.resourceId !== 20;

  return (
    <div className={`${compact ? 'space-y-2.5' : 'mt-4 sm:mt-5 space-y-3.5'}`}>
      {showPhonetic && (
        <p className="text-xs sm:text-[13px] italic text-accent/90 leading-relaxed max-w-[70ch]">
          {ayah.transliteration}
        </p>
      )}
      {showTranslation &&
        translations.map((t, idx) => (
          <div
            key={`${t.resourceId}-${idx}`}
            className={idx > 0 ? 'pt-3 border-t border-hairline' : undefined}
          >
            <SingleTranslationView
              translation={t}
              fontSize={fontSize}
              showAttribution={showAttribution}
            />
          </div>
        ))}
    </div>
  );
};
