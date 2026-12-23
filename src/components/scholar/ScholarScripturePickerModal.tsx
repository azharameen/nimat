import React, { useMemo, useState } from 'react';
import { BookOpen, Check, MagnifyingGlass } from '@phosphor-icons/react';
import { SURAHS } from '../../data/surahs';
import { BottomSheet, Button, Input, Select } from '../ui';
import type { ScholarAttachment } from './types';

export interface ScholarScripturePickerModalProps {
  open: boolean;
  onClose: () => void;
  onAttach: (attachment: ScholarAttachment) => void;
}

export const ScholarScripturePickerModal: React.FC<ScholarScripturePickerModalProps> = ({
  open,
  onClose,
  onAttach,
}) => {
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number>(1);
  const [ayahNumber, setAyahNumber] = useState<number>(1);
  const [surahFilter, setSurahFilter] = useState('');

  const currentSurah = useMemo(
    () => SURAHS.find((s) => s.number === selectedSurahNumber) ?? SURAHS[0],
    [selectedSurahNumber],
  );

  const filteredSurahs = useMemo(() => {
    const q = surahFilter.trim().toLowerCase();
    if (!q) return SURAHS;
    return SURAHS.filter(
      (s) =>
        s.number.toString().includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        s.arabicName.includes(q) ||
        s.translation.toLowerCase().includes(q),
    );
  }, [surahFilter]);

  const handleSurahChange = (num: number) => {
    setSelectedSurahNumber(num);
    setAyahNumber(1);
  };

  const handleAyahChange = (num: number) => {
    const clamped = Math.max(1, Math.min(currentSurah.ayahCount, num || 1));
    setAyahNumber(clamped);
  };

  const handleConfirm = () => {
    const attachment: ScholarAttachment = {
      id: `att_scr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'scripture',
      name: `Surah ${currentSurah.englishName} (${currentSurah.number}:${ayahNumber})`,
      data: `Referenced Verse: Surah ${currentSurah.englishName} (${currentSurah.arabicName}), Chapter ${currentSurah.number}, Verse ${ayahNumber}. (Revelation: ${currentSurah.revelationType}, Juz: ${currentSurah.juzStart})`,
      scriptureRef: {
        surahNumber: currentSurah.number,
        surahName: currentSurah.englishName,
        ayahNumber,
      },
    };
    onAttach(attachment);
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Attach Scripture Context"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleConfirm}>
            <Check className="w-4 h-4" />
            <span>Attach Verse Reference</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-4 text-ink">
        <p className="text-xs text-ink-muted leading-relaxed">
          Select a Surah and Ayah number from the Holy Quran to attach directly to your question. The AI Scholar will ground its response in this specific passage.
        </p>

        {/* Surah Filter & Picker */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-ink">Surah</label>
          <div className="space-y-2">
            <div className="relative">
              <MagnifyingGlass className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                placeholder="Search by Surah name or number…"
                value={surahFilter}
                onChange={(e) => setSurahFilter(e.target.value)}
                surface="canvas"
                className="pl-9"
              />
            </div>
            <Select
              value={selectedSurahNumber.toString()}
              onChange={(e) => handleSurahChange(Number(e.target.value))}
              aria-label="Select Surah"
              options={filteredSurahs.map((s) => ({
                value: s.number.toString(),
                label: `${s.number}. ${s.englishName} (${s.arabicName}) · ${s.ayahCount} verses`,
              }))}
            />
          </div>
        </div>

        {/* Ayah Number Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label className="font-semibold text-ink">Ayah Number</label>
            <span className="type-micro text-ink-muted tabular-nums">
              1 to {currentSurah.ayahCount}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={1}
              max={currentSurah.ayahCount}
              value={ayahNumber.toString()}
              onChange={(e) => handleAyahChange(parseInt(e.target.value, 10))}
              surface="canvas"
              className="tabular-nums"
            />
            <div className="flex items-center gap-1 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleAyahChange(ayahNumber - 1)}
                disabled={ayahNumber <= 1}
              >
                -1
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleAyahChange(ayahNumber + 1)}
                disabled={ayahNumber >= currentSurah.ayahCount}
              >
                +1
              </Button>
            </div>
          </div>
        </div>

        {/* Live Preview Box */}
        <div className="rounded-[var(--ds-radius-card)] bg-subtle/70 border border-hairline p-3 space-y-1">
          <div className="flex items-center gap-1.5 text-accent font-semibold text-xs">
            <BookOpen className="w-4 h-4 shrink-0" weight="duotone" />
            <span>
              Surah {currentSurah.englishName} ({currentSurah.number}:{ayahNumber})
            </span>
          </div>
          <p className="type-micro text-ink-muted">
            {currentSurah.translation} · {currentSurah.revelationType} · Juz {currentSurah.juzStart}
          </p>
        </div>
      </div>
    </BottomSheet>
  );
};
