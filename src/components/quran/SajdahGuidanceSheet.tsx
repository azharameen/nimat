import React from 'react';
import { BookOpen, Sparkle } from '@phosphor-icons/react';
import type { SajdahRuleMeta } from '../../services/sajdahRegistry';
import { BottomSheet, Button, SurfaceCard } from '../ui';

export interface SajdahGuidanceSheetProps {
  sajdah: SajdahRuleMeta | null;
  onClose: () => void;
  onStudyAyah: () => void;
}

export const SajdahGuidanceSheet: React.FC<SajdahGuidanceSheetProps> = ({
  sajdah,
  onClose,
  onStudyAyah,
}) => {
  if (!sajdah) return null;

  return (
    <BottomSheet
      open={Boolean(sajdah)}
      onClose={onClose}
      title={`Sajdah al-Tilawah · ${sajdah.verseKey}`}
      subtitle={`Surah ${sajdah.surahName} (${sajdah.ruling})`}
      maxHeightClass="max-h-[85dvh]"
      footer={
        <div className="flex items-center gap-2.5 w-full">
          <Button
            variant="secondary"
            fullWidth
            onClick={() => {
              onClose();
              onStudyAyah();
            }}
          >
            <BookOpen className="w-4 h-4" />
            <span>Study Full Tafsir</span>
          </Button>
          <Button variant="primary" fullWidth onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Ruling & Context Card */}
        <SurfaceCard tone="custom" padding="md" className="bg-subtle/40 border border-hairline space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-accent">{sajdah.ruling}</span>
            <span className="text-ink-muted tabular-nums">Verse {sajdah.verseKey}</span>
          </div>
          <p className="text-sm text-ink-body leading-relaxed">{sajdah.description}</p>
        </SurfaceCard>

        {/* Step-by-Step Instructions */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-ink-muted">
            How to Perform Sajdah al-Tilawah
          </h3>
          <ol className="space-y-2">
            {sajdah.steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-3 text-xs sm:text-sm text-ink-body">
                <span className="w-5 h-5 rounded-full bg-accent/12 text-accent font-semibold flex items-center justify-center shrink-0 tabular-nums text-xs">
                  {idx + 1}
                </span>
                <span className="leading-relaxed pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Prophetic Dua Card */}
        <SurfaceCard tone="custom" padding="md" className="border border-gold/30 bg-gold/5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-gold">
            <Sparkle className="w-4 h-4" weight="fill" />
            <span>Recommended Prostration Supplication</span>
          </div>
          <p
            dir="rtl"
            className="font-uthmani elder-arabic text-xl sm:text-2xl text-right text-ink leading-[2.1] py-1"
          >
            {sajdah.duaArabic}
          </p>
          <div className="space-y-1 text-xs">
            <p className="font-medium text-accent italic">{sajdah.duaTransliteration}</p>
            <p className="text-ink-muted elder-body leading-relaxed">{sajdah.duaTranslation}</p>
          </div>
        </SurfaceCard>
      </div>
    </BottomSheet>
  );
};
