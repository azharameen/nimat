import type { IslamicEventItem } from '../data/islamicEvents';
import type {
  AdhkarItem,
  DailyLearningLesson,
  IslamicPracticeGuide,
  LifeGuidanceTopic,
  MasnoonDuaItem,
} from '../types/app';

export type UnifiedSearchKind = 'guide' | 'dua' | 'adhkar' | 'topic' | 'lesson' | 'event';

export interface UnifiedSearchHit {
  id: string;
  kind: UnifiedSearchKind;
  title: string;
  subtitle: string;
  arabic?: string;
  targetId: string;
  searchQuery?: string;
  score: number;
}

export interface UnifiedSearchSources {
  guides: ReadonlyArray<IslamicPracticeGuide>;
  duas: ReadonlyArray<MasnoonDuaItem>;
  adhkar: ReadonlyArray<AdhkarItem>;
  topics: ReadonlyArray<LifeGuidanceTopic>;
  lessons: ReadonlyArray<DailyLearningLesson>;
  events: ReadonlyArray<IslamicEventItem>;
}

function scoreMatch(
  q: string,
  raw: string,
  primary: string,
  secondary: string,
  arabic?: string,
): number {
  const p = primary.toLowerCase();
  const s = secondary.toLowerCase();
  if (p === q) return 100;
  if (p.startsWith(q)) return 85;
  if (p.includes(q)) return 70;
  if (arabic && arabic.includes(raw)) return 65;
  if (s.includes(q)) return 45;
  return 0;
}

/**
 * Pure zero-dependency search across all bundled offline Islamic collections:
 * Practice Guides (9), Masnoon Duas (42), Daily Adhkar (9), Life Topics (8),
 * Daily Lessons (6), and Verified/Custom Hijri Events (21+).
 */
export function searchUnifiedLocalContent(
  query: string,
  sources: UnifiedSearchSources,
  maxPerKind = 4,
): UnifiedSearchHit[] {
  const raw = query.trim();
  const q = raw.toLowerCase();
  if (q.length < 2) return [];

  const collect = (items: UnifiedSearchHit[]): UnifiedSearchHit[] =>
    items
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
      .slice(0, maxPerKind);

  const guideHits = collect(
    sources.guides.map((g) => {
      const secondary = [
        g.subtitle,
        g.overview,
        g.steps.map((s) => `${s.title} ${s.instruction}`).join(' '),
        (g.subTabs ?? []).map((t) => `${t.label} ${t.subtitle ?? ''}`).join(' '),
      ].join(' ');
      return {
        id: `guide-${g.id}`,
        kind: 'guide' as const,
        title: g.title,
        subtitle: g.subtitle,
        arabic: g.arabicTitle,
        targetId: g.id,
        score: scoreMatch(q, raw, g.title, secondary, g.arabicTitle),
      };
    }),
  );

  const duaHits = collect(
    sources.duas.map((d) => {
      const secondary = `${d.category} ${d.transliteration} ${d.translation} ${d.source} ${d.occasionNote ?? ''}`;
      return {
        id: `dua-${d.id}`,
        kind: 'dua' as const,
        title: d.title,
        subtitle: `${d.category} · ${d.source}`,
        arabic: d.arabic.slice(0, 42),
        targetId: d.id,
        searchQuery: d.title,
        score: scoreMatch(q, raw, d.title, secondary, d.arabic),
      };
    }),
  );

  const adhkarHits = collect(
    sources.adhkar.map((a) => {
      const periodLabel =
        a.period === 'morning'
          ? 'Morning Adhkar'
          : a.period === 'evening'
            ? 'Evening Adhkar'
            : 'After Salah Adhkar';
      const secondary = `${periodLabel} ${a.transliteration} ${a.translation} ${a.source}`;
      return {
        id: `adhkar-${a.id}`,
        kind: 'adhkar' as const,
        title: a.title,
        subtitle: `${periodLabel} · ${a.repeatCount}×`,
        arabic: a.arabic.slice(0, 42),
        targetId: a.period,
        score: scoreMatch(q, raw, a.title, secondary, a.arabic),
      };
    }),
  );

  const topicHits = collect(
    sources.topics.map((t) => {
      const secondary = `${t.summary} ${t.hadithKeywords.join(' ')}`;
      return {
        id: `topic-${t.id}`,
        kind: 'topic' as const,
        title: t.title,
        subtitle: t.summary,
        arabic: t.arabicTitle,
        targetId: t.id,
        searchQuery: t.title,
        score: scoreMatch(q, raw, t.title, secondary, t.arabicTitle),
      };
    }),
  );

  const lessonHits = collect(
    sources.lessons.map((l) => {
      const secondary = `${l.category} ${l.summary} ${l.explanation} ${l.actionStep} ${l.arabicTerm ?? ''}`;
      return {
        id: `lesson-${l.id}`,
        kind: 'lesson' as const,
        title: l.title,
        subtitle: `${l.category} · ${l.summary}`,
        arabic: l.arabicTerm?.slice(0, 36),
        targetId: l.category,
        score: scoreMatch(q, raw, l.title, secondary, l.arabicTerm),
      };
    }),
  );

  const eventHits = collect(
    sources.events.map((e) => {
      const secondary = `${e.category} ${e.description} ${e.virtueOrSignificance} ${e.gregorianApprox} ${(e.sources ?? []).join(' ')}`;
      return {
        id: `event-${e.id}`,
        kind: 'event' as const,
        title: e.title,
        subtitle: `Hijri ${e.hijriDay}/${e.hijriMonth} · ${e.category}`,
        arabic: e.arabicTitle,
        targetId: e.id,
        score: scoreMatch(q, raw, e.title, secondary, e.arabicTitle),
      };
    }),
  );

  return [
    ...guideHits,
    ...duaHits,
    ...adhkarHits,
    ...eventHits,
    ...topicHits,
    ...lessonHits,
  ];
}
