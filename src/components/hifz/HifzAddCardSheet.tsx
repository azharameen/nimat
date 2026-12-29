import React from 'react';
import { SURAHS } from '../../data/surahs';
import {
  BottomSheet,
  Button,
  FormField,
  Input,
  NumberInput,
  SegmentedTabs,
  Select,
  Textarea,
} from '../ui';

interface HifzAddCardSheetProps {
  open: boolean;
  addType: 'quran' | 'hadith';
  addSurah: number;
  addAyahInput: string;
  customTitle: string;
  customArabic: string;
  customTranslation: string;
  addingLoading: boolean;
  selectedAddSurahAyahCount: number;
  onClose: () => void;
  onChangeType: (next: 'quran' | 'hadith') => void;
  onChangeSurah: (surahNumber: number) => void;
  onChangeAyahInput: (raw: string) => void;
  onChangeCustomTitle: (value: string) => void;
  onChangeCustomArabic: (value: string) => void;
  onChangeCustomTranslation: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const HifzAddCardSheet: React.FC<HifzAddCardSheetProps> = ({
  open,
  addType,
  addSurah,
  addAyahInput,
  customTitle,
  customArabic,
  customTranslation,
  addingLoading,
  selectedAddSurahAyahCount,
  onClose,
  onChangeType,
  onChangeSurah,
  onChangeAyahInput,
  onChangeCustomTitle,
  onChangeCustomArabic,
  onChangeCustomTranslation,
  onSubmit,
}) => (
  <BottomSheet
    open={open}
    onClose={onClose}
    title="Add to Hifz Studio"
    subtitle="Memorize any Quran Ayah, authentic Hadith, or Dua"
    footer={
      <div className="flex items-center gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="add-hifz-card-form"
          variant="primary"
          className="flex-1"
          disabled={addingLoading}
        >
          {addingLoading ? 'Fetching Ayah…' : 'Add Card'}
        </Button>
      </div>
    }
  >
    <div className="space-y-4">
      <SegmentedTabs
        ariaLabel="Card type"
        options={[
          { id: 'quran', label: 'Quran Ayah' },
          { id: 'hadith', label: 'Hadith, Dua, or Custom' },
        ]}
        value={addType}
        onChange={onChangeType}
        fullWidth
      />

      <form id="add-hifz-card-form" onSubmit={onSubmit} className="space-y-4">
        {addType === 'quran' ? (
          <>
            <FormField label="Surah" htmlFor="hifz-add-surah">
              <Select
                id="hifz-add-surah"
                sheetTitle="Select Surah"
                sheetSubtitle="Choose a Surah to add an Ayah to your Hifz deck"
                value={addSurah}
                onChange={(e) => onChangeSurah(Number(e.target.value))}
                options={SURAHS.map((s) => ({
                  value: String(s.number),
                  label: `${s.number}. ${s.englishName}`,
                  description: `${s.ayahCount} Ayahs`,
                }))}
              />
            </FormField>
            <FormField
              label={`Ayah Number (1 – ${selectedAddSurahAyahCount})`}
              htmlFor="hifz-add-ayah"
            >
              <NumberInput
                id="hifz-add-ayah"
                min={1}
                max={selectedAddSurahAyahCount}
                step={1}
                value={Number.parseInt(addAyahInput, 10) || 1}
                onValueChange={(next) => onChangeAyahInput(String(next))}
                onRawChange={onChangeAyahInput}
              />
            </FormField>
          </>
        ) : (
          <>
            <FormField label="Title / Reference" htmlFor="hifz-custom-title" required>
              <Input
                id="hifz-custom-title"
                type="text"
                required
                value={customTitle}
                onChange={(e) => onChangeCustomTitle(e.target.value)}
                placeholder="e.g., Nawawi 40 · Hadith 13"
              />
            </FormField>
            <FormField label="Arabic Text" htmlFor="hifz-custom-arabic" required>
              <Textarea
                id="hifz-custom-arabic"
                required
                rows={3}
                dir="rtl"
                value={customArabic}
                onChange={(e) => onChangeCustomArabic(e.target.value)}
                placeholder="أدخل النص العربي هنا..."
                className="text-base font-uthmani"
              />
            </FormField>
            <FormField label="English Meaning" htmlFor="hifz-custom-translation" optional>
              <Textarea
                id="hifz-custom-translation"
                rows={2}
                value={customTranslation}
                onChange={(e) => onChangeCustomTranslation(e.target.value)}
                placeholder="English translation..."
              />
            </FormField>
          </>
        )}
      </form>
    </div>
  </BottomSheet>
);
