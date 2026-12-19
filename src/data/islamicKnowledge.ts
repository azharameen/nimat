import type {
  AdhkarItem,
  AsmaName,
  CityLocation,
  DailyLearningLesson,
  DhikrPreset,
  LifeGuidanceTopic,
} from '../types/app';
import globalCitiesJson from './globalCities.json';
import islamicKnowledgeJson from './content/islamicKnowledge.json';

interface IslamicKnowledgePayload {
  dhikrPresets: DhikrPreset[];
  dailyAdhkar: AdhkarItem[];
  dailyLearningLessons: DailyLearningLesson[];
  asmaUlHusna: AsmaName[];
  lifeGuidanceTopics: LifeGuidanceTopic[];
}

const knowledge = islamicKnowledgeJson as IslamicKnowledgePayload;

export const GLOBAL_CITIES: CityLocation[] = globalCitiesJson as CityLocation[];

export const DHIKR_PRESETS: DhikrPreset[] = knowledge.dhikrPresets;

export const DAILY_ADHKAR: AdhkarItem[] = knowledge.dailyAdhkar;

export const DAILY_LEARNING_LESSONS: DailyLearningLesson[] = knowledge.dailyLearningLessons;

export const ASMA_UL_HUSNA: AsmaName[] = knowledge.asmaUlHusna;

export const LIFE_GUIDANCE_TOPICS: LifeGuidanceTopic[] = knowledge.lifeGuidanceTopics;

export {
  JUMUAH_CHECKLIST_ITEMS,
  MASNOON_DUAS,
  STEP_BY_STEP_GUIDES,
  SUNNAH_QUICK_SURAHS,
  type JumuahChecklistDef,
} from './worshipAndGuides';
