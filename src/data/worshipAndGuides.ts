import type {
  IslamicPracticeGuide,
  MasnoonDuaItem,
  SunnahQuickSurahItem,
} from '../types/app';
import masnoonDuasJson from './content/masnoonDuas.json';
import practiceGuidesJson from './content/practiceGuides.json';
import worshipBasicsJson from './content/worshipBasics.json';

export interface JumuahChecklistDef {
  id: string;
  title: string;
  subtitle: string;
  source: string;
  actionKind?: 'kahf' | 'salawat';
}

interface WorshipBasicsPayload {
  jumuahChecklist: JumuahChecklistDef[];
  sunnahQuickSurahs: SunnahQuickSurahItem[];
}

const worshipBasics = worshipBasicsJson as WorshipBasicsPayload;

export const JUMUAH_CHECKLIST_ITEMS: JumuahChecklistDef[] = worshipBasics.jumuahChecklist;

export const SUNNAH_QUICK_SURAHS: SunnahQuickSurahItem[] = worshipBasics.sunnahQuickSurahs;

export const MASNOON_DUAS: MasnoonDuaItem[] = masnoonDuasJson as MasnoonDuaItem[];

export const STEP_BY_STEP_GUIDES: IslamicPracticeGuide[] =
  practiceGuidesJson as IslamicPracticeGuide[];
