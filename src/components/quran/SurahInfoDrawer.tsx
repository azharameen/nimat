import React, { useEffect, useState } from 'react';
import { REVELATION_ORDER, SURAHS } from '../../data/surahs';
import { fetchSurahInfo } from '../../services/quranApi';
import type { SurahInfoData } from '../../types/app';
import { BottomSheet, Button } from '../ui';

export const SurahInfoDrawer: React.FC<{
  surahNumber: number | null;
  onClose: () => void;
}> = ({ surahNumber, onClose }) => {
  const [info, setInfo] = useState<SurahInfoData | null>(null);
  const [loading, setLoading] = useState(false);

  const meta = surahNumber ? SURAHS.find((s) => s.number === surahNumber) ?? SURAHS[0] : null;
  const revOrder = surahNumber ? REVELATION_ORDER[surahNumber] ?? surahNumber : 1;

  useEffect(() => {
    if (!surahNumber) return;
    let active = true;
    setLoading(true);
    fetchSurahInfo(surahNumber)
      .then((data) => {
        if (!active) return;
        setInfo(data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [surahNumber]);

  return (
    <BottomSheet
      open={Boolean(surahNumber)}
      onClose={onClose}
      desktopVariant="drawer"
      maxWidthClass="md:max-w-lg"
      title={meta ? `Surah ${meta.englishName}` : 'Surah Information'}
      subtitle={meta ? `${meta.translation} · ${meta.arabicName}` : undefined}
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-ink-muted truncate">
            {info?.source ? `Source: ${info.source}` : 'Surah revelation overview'}
          </p>
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      }
    >
      {meta && (
        <div className="space-y-5">
          {/* Structured Metadata Grid (Single-Level Surface) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 border border-hairline rounded-[var(--ds-radius-card)] bg-surface overflow-hidden">
            <div className="p-3.5 border-b sm:border-b-0 border-r border-hairline">
              <p className="text-[11px] text-ink-muted">Revelation</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{meta.revelationType}</p>
            </div>
            <div className="p-3.5 border-b sm:border-b-0 sm:border-r border-hairline">
              <p className="text-[11px] text-ink-muted">Order Revealed</p>
              <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">#{revOrder} of 114</p>
            </div>
            <div className="p-3.5 border-r border-hairline">
              <p className="text-[11px] text-ink-muted">Verses</p>
              <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">{meta.ayahCount}</p>
            </div>
            <div className="p-3.5">
              <p className="text-[11px] text-ink-muted">Starts in</p>
              <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">Juz {meta.juzStart}</p>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3 py-2">
              <div className="h-4 w-5/6 rounded bg-subtle animate-pulse" />
              <div className="h-4 w-full rounded bg-subtle animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-subtle animate-pulse" />
            </div>
          ) : info ? (
            <div className="space-y-4">
              {info.shortText && (
                <p className="text-sm font-medium text-ink leading-relaxed">{info.shortText}</p>
              )}
              <div className="space-y-3 text-sm text-ink-body leading-relaxed">
                {info.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </BottomSheet>
  );
};
