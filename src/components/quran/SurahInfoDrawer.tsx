import React, { useEffect, useState } from 'react';
import { REVELATION_ORDER, SURAHS } from '../../data/surahs';
import { fetchSurahInfo } from '../../services/quranApi';
import type { SurahInfoData } from '../../types/app';
import { BottomSheet, Button, SkeletonLines, SurfaceCard } from '../ui';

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
          <SurfaceCard padding="none" className="grid grid-cols-2 sm:grid-cols-4 overflow-hidden">
            <div className="p-3.5 border-b sm:border-b-0 border-r border-hairline">
              <p className="type-micro">Revelation</p>
              <p className="mt-0.5 text-sm font-semibold text-ink">{meta.revelationType}</p>
            </div>
            <div className="p-3.5 border-b sm:border-b-0 sm:border-r border-hairline">
              <p className="type-micro">Order Revealed</p>
              <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">#{revOrder} of 114</p>
            </div>
            <div className="p-3.5 border-r border-hairline">
              <p className="type-micro">Verses</p>
              <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">{meta.ayahCount}</p>
            </div>
            <div className="p-3.5">
              <p className="type-micro">Starts in</p>
              <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">Juz {meta.juzStart}</p>
            </div>
          </SurfaceCard>

          {loading ? (
            <SkeletonLines lines={3} />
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
