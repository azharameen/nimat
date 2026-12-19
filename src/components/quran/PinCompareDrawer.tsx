import React from 'react';
import { ArrowRight, Copy, PushPinSlash, Trash } from '@phosphor-icons/react';
import { useApp } from '../../context/AppContext';
import { BottomSheet, Button, IconButton, SurfaceCard } from '../ui';

export const PinCompareDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const {
    state,
    openSurahAtAyah,
    togglePinVerse,
    clearPinnedVerses,
    showToast,
  } = useApp();

  const pinned = state.preferences.pinnedVerses;

  const handleCopyAll = async () => {
    if (pinned.length === 0) return;
    const formatted = pinned
      .map(
        (v) =>
          `${v.surahName} (${v.verseKey})\n${v.arabic}\n"${v.translation}"`,
      )
      .join('\n\n---\n\n');
    try {
      await navigator.clipboard.writeText(formatted);
      showToast(`Copied ${pinned.length} pinned verses`);
    } catch {
      showToast('Unable to copy to clipboard on this browser.');
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      desktopVariant="drawer"
      maxWidthClass="md:max-w-lg"
      title={`Pinned Verses (${pinned.length})`}
      subtitle="Compare related Ayat side by side across Surahs"
      footer={
        pinned.length > 0 ? (
          <div className="flex items-center justify-between gap-2">
            <Button variant="ghost" size="sm" onClick={clearPinnedVerses}>
              <Trash className="w-4 h-4 text-danger" />
              <span className="text-danger">Clear All</span>
            </Button>
            <Button variant="primary" size="sm" onClick={() => void handleCopyAll()}>
              <Copy className="w-4 h-4" />
              <span>Copy All</span>
            </Button>
          </div>
        ) : undefined
      }
    >
      {pinned.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <p className="text-sm font-medium text-ink">No pinned verses yet</p>
          <p className="text-xs text-ink-muted leading-relaxed max-w-xs mx-auto">
            Pin any Ayah while reading to keep it handy here for thematic comparison and cross-referencing.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {pinned.map((v) => (
            <SurfaceCard
              key={v.verseKey}
              as="article"
              padding="md"
              className="space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
                <span className="text-xs font-semibold text-accent tabular-nums">
                  {v.surahName} · {v.verseKey}
                </span>
                <div className="flex items-center gap-0.5">
                  <IconButton
                    tooltip="Jump to verse"
                    aria-label={`Jump to ${v.surahName} ${v.verseKey}`}
                    onClick={() => {
                      onClose();
                      openSurahAtAyah(v.surahNumber, v.ayahNumber);
                    }}
                  >
                    <ArrowRight className="w-4 h-4" />
                  </IconButton>
                  <IconButton
                    tone="danger"
                    tooltip="Unpin verse"
                    aria-label={`Unpin ${v.verseKey}`}
                    onClick={() => togglePinVerse(v)}
                  >
                    <PushPinSlash className="w-4 h-4" />
                  </IconButton>
                </div>
              </div>

              <p dir="rtl" className="font-uthmani text-xl text-right text-ink leading-[2.1]">
                {v.arabic}
              </p>
              <p className="text-xs sm:text-sm text-ink-body leading-relaxed">
                {v.translation}
              </p>
            </SurfaceCard>
          ))}
        </div>
      )}
    </BottomSheet>
  );
};
