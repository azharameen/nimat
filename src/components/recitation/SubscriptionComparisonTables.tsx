import React, { useMemo } from 'react';
import { Lock } from '@phosphor-icons/react';
import {
  COMPETITOR_BENCHMARKS,
  type CompetitorBenchmarkRow,
  resolveFeatureComparisonLabels,
} from '../../services/subscriptionCatalogService';
import type { SubscriptionCatalog, SubscriptionFeatureItem } from '../../types/app';
import {
  DataTable,
  type DataTableColumn,
  type DataTableSection,
  SectionHeading,
  SurfaceCard,
} from '../ui';

export interface SubscriptionComparisonTablesProps {
  catalog: SubscriptionCatalog;
  voiceFeature: SubscriptionFeatureItem | undefined;
  sacredRows: SubscriptionFeatureItem[];
  aiRows: SubscriptionFeatureItem[];
  focusFeatureId: string | null;
}

const BENCHMARK_COLUMNS: ReadonlyArray<DataTableColumn<CompetitorBenchmarkRow>> = [
  {
    key: 'provider',
    header: 'App / Service',
    cellClassName: 'font-semibold text-ink whitespace-nowrap',
    render: (row) => row.provider,
  },
  {
    key: 'price',
    header: 'Typical Price',
    numeric: true,
    cellClassName: 'font-medium text-ink',
    render: (row) => row.priceIndia,
  },
  {
    key: 'solved',
    header: 'What Nimat Solves Better',
    cellClassName: 'text-ink-muted leading-relaxed',
    render: (row) => (
      <>
        <span className="text-ink font-medium">{row.model}.</span> {row.painSolvedHere}
      </>
    ),
  },
];

export const SubscriptionComparisonTables: React.FC<SubscriptionComparisonTablesProps> = ({
  catalog,
  voiceFeature,
  sacredRows,
  aiRows,
  focusFeatureId,
}) => {
  const featureColumns = useMemo<ReadonlyArray<DataTableColumn<SubscriptionFeatureItem>>>(
    () => [
      {
        key: 'feature',
        header: 'Feature',
        render: (item) => (
          <>
            <div className="flex items-center gap-1.5">
              <p className="font-medium text-ink">{item.title}</p>
              {focusFeatureId === item.id && (
                <span className="type-micro font-semibold text-accent">· Highlighted</span>
              )}
            </div>
            {item.description && (
              <p className="type-micro mt-0.5 leading-relaxed">{item.description}</p>
            )}
          </>
        ),
      },
      {
        key: 'free',
        header: catalog.freePlanTitle,
        numeric: true,
        headerClassName: 'w-32 sm:w-40',
        render: (item) => {
          const labels = resolveFeatureComparisonLabels(item, catalog, voiceFeature);
          const isPlusOnly =
            item.category !== 'sacred' &&
            !labels.isPaused &&
            (labels.freeLabel === 'Plus only' ||
              labels.freeLabel === 'Locked' ||
              (item.accessMode === 'plus_only' && !item.freeSummaryOverride));

          if (item.category !== 'sacred' && labels.isPaused) {
            return <span className="text-ink-muted">{labels.freeLabel}</span>;
          }
          if (isPlusOnly) {
            return (
              <span className="inline-flex items-center gap-1 text-ink-muted">
                <Lock className="w-3 h-3" />
                <span>{labels.freeLabel}</span>
              </span>
            );
          }
          return <span className="font-medium text-ink">{labels.freeLabel}</span>;
        },
      },
      {
        key: 'plus',
        header: `${catalog.plusPlanTitle} / Add-On`,
        numeric: true,
        headerClassName: 'w-32 sm:w-44 text-accent',
        render: (item) => {
          const labels = resolveFeatureComparisonLabels(item, catalog, voiceFeature);
          if (item.category === 'sacred') {
            return <span className="font-medium text-ink">{labels.plusLabel}</span>;
          }
          return (
            <span
              className={`font-semibold ${
                labels.isPaused ? 'text-ink-muted font-normal' : 'text-accent'
              }`}
            >
              {labels.plusLabel}
            </span>
          );
        },
      },
    ],
    [catalog, focusFeatureId, voiceFeature],
  );

  const featureSections = useMemo<ReadonlyArray<DataTableSection<SubscriptionFeatureItem>>>(
    () => [
      {
        key: 'sacred',
        title: 'Sacred Texts, Salah Log & Mistake Drills — Always Free Forever',
        tone: 'accent',
        rows: sacredRows,
      },
      {
        key: 'ai',
        title: 'Usage-Based AI Tutoring, Voice & Scholarly Studio',
        tone: 'muted',
        rows: aiRows,
      },
    ],
    [sacredRows, aiRows],
  );

  return (
    <>
      <SurfaceCard padding="none" className="overflow-hidden">
        <div className="px-3.5 sm:px-4 py-3 border-b border-hairline bg-subtle/50">
          <SectionHeading
            as="h4"
            title="Transparent Market Comparison & Privacy Charter"
            subtitle="Zero Ads Forever · Zero GPS Data Sale · Built for India-first accessibility"
          />
        </div>
        <DataTable<CompetitorBenchmarkRow>
          framed={false}
          caption="Competitor pricing and privacy benchmark comparison"
          columns={BENCHMARK_COLUMNS}
          rows={COMPETITOR_BENCHMARKS}
          getRowKey={(row) => row.provider}
          rowClassName={(_, index) => (index === 0 ? 'bg-accent-soft/45' : '')}
        />
      </SurfaceCard>

      <SurfaceCard padding="none" className="overflow-hidden">
        <div className="px-3.5 sm:px-4 py-3 border-b border-hairline bg-subtle/50">
          <SectionHeading
            as="h4"
            title="Plan & Quota Comparison Chart"
            subtitle="Generated directly from active entitlements and server-enforced daily quotas"
          />
        </div>
        <DataTable<SubscriptionFeatureItem>
          framed={false}
          caption="Feature and daily quota comparison chart"
          columns={featureColumns}
          sections={featureSections}
          getRowKey={(item) => item.id}
          rowClassName={(item) => (focusFeatureId === item.id ? 'bg-accent-soft/45' : '')}
        />
      </SurfaceCard>
    </>
  );
};
