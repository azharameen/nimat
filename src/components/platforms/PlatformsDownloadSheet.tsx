import React from 'react';
import {
  ArrowSquareOut,
  Desktop,
  DeviceMobile,
  Globe,
  Television,
  Watch,
} from '@phosphor-icons/react';
import {
  getPlatformsByCategory,
  PLATFORM_CATEGORY_LABELS,
  PLATFORM_CATEGORY_ORDER,
  type PlatformAvailability,
  type PlatformCategory,
} from '../../data/platformsCatalog';
import {
  getRuntimePlatform,
  type RuntimePlatform,
} from '../../services/nativePlatform';
import { isValidHttpsUrl } from '../../services/subscriptionCatalogService';
import { APP_VERSION, isDevVersion } from '../../utils/appVersion';
import { PWAInstallButton } from '../PWAInstallButton';
import { BottomSheet, Button, SurfaceCard } from '../ui';

export interface PlatformsDownloadSheetProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORY_ICONS: Readonly<Record<PlatformCategory, React.ElementType>> = {
  web: Globe,
  mobile: DeviceMobile,
  desktop: Desktop,
  watch: Watch,
  tv: Television,
};

const AVAILABILITY_META: Readonly<
  Record<PlatformAvailability, { label: string; className: string }>
> = {
  install_pwa: {
    label: 'Install Now',
    className: 'bg-accent/15 text-accent border border-accent/30',
  },
  live: {
    label: 'Available',
    className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
  },
  beta: {
    label: 'Beta',
    className: 'bg-gold/15 text-gold border border-gold/30',
  },
  coming_soon: {
    label: 'Coming Soon',
    className: 'bg-subtle text-ink-muted border border-hairline',
  },
};

const RUNTIME_PLATFORM_LABELS: Readonly<Record<RuntimePlatform, string>> = {
  web: 'Web Browser',
  android: 'Android',
  ios: 'iOS / iPadOS',
  desktop: 'Desktop',
};

export const PlatformsDownloadSheet: React.FC<PlatformsDownloadSheetProps> = ({
  open,
  onClose,
}) => {
  const runtimePlatform = getRuntimePlatform();
  const isDev = isDevVersion(APP_VERSION);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Get Nimat on All Devices"
      subtitle="Learn · Worship · Inspire — across phones, desktops, watches & TV"
      maxWidthClass="md:max-w-xl"
      footer={
        <div className="flex items-center justify-between gap-3 w-full">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-mono font-medium text-ink-muted tabular-nums truncate">
              v{APP_VERSION}
            </span>
            {isDev && (
              <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-gold/15 text-gold border border-gold/30">
                Dev
              </span>
            )}
          </div>
          <Button
            variant="primary"
            size="md"
            onClick={onClose}
            className="shrink-0 min-h-[44px] min-w-[96px] font-semibold"
          >
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Detected device banner */}
        <SurfaceCard padding="sm" className="bg-accent/8 border-accent/25">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">
                Current Device
              </p>
              <p className="mt-0.5 text-sm font-semibold text-ink truncate">
                {RUNTIME_PLATFORM_LABELS[runtimePlatform]}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">
                {runtimePlatform === 'web'
                  ? 'Install Nimat directly as a fast, offline-capable Progressive Web App.'
                  : 'Your core Quran, Hadith, and prayer tools remain free and offline-capable.'}
              </p>
            </div>
            {runtimePlatform === 'web' && (
              <div className="shrink-0">
                <PWAInstallButton
                  showFallbackGuide
                  compact
                  fullWidth={false}
                  className="min-h-[44px]"
                />
              </div>
            )}
          </div>
        </SurfaceCard>

        {/* Categorized platform directory */}
        <div className="space-y-4">
          {PLATFORM_CATEGORY_ORDER.map((category) => {
            const CategoryIcon = CATEGORY_ICONS[category];
            const items = getPlatformsByCategory(category);

            return (
              <section key={category} className="space-y-2 min-w-0">
                <div className="flex items-center gap-2 px-0.5">
                  <CategoryIcon
                    className="w-4 h-4 text-accent shrink-0"
                    weight="duotone"
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    {PLATFORM_CATEGORY_LABELS[category]}
                  </h3>
                </div>

                <div className="space-y-2">
                  {items.map((item) => {
                    const status = AVAILABILITY_META[item.availability];
                    const hasValidDownload =
                      (item.availability === 'live' || item.availability === 'beta') &&
                      isValidHttpsUrl(item.downloadUrl);

                    return (
                      <SurfaceCard
                        key={item.id}
                        padding="sm"
                        className="min-w-0 bg-canvas/60 border-hairline"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 min-w-0">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-ink">
                                {item.name}
                              </span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${status.className}`}
                              >
                                {status.label}
                              </span>
                            </div>

                            <p className="text-xs text-ink-muted leading-relaxed">
                              {item.subtitle}
                            </p>

                            {item.appId && (
                              <p className="text-[11px] text-ink-muted font-mono break-all">
                                {item.appId}
                              </p>
                            )}

                            {item.notes && (
                              <p className="text-[11px] text-ink-muted/90 leading-relaxed">
                                {item.notes}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0 flex items-center sm:pt-0.5">
                            {item.availability === 'install_pwa' && runtimePlatform === 'web' ? (
                              <PWAInstallButton
                                showFallbackGuide
                                compact
                                fullWidth={false}
                                className="min-h-[44px]"
                              />
                            ) : hasValidDownload ? (
                              <a
                                href={item.downloadUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-[var(--ds-radius-control)] bg-accent text-white text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
                              >
                                <span>Get App</span>
                                <ArrowSquareOut className="w-3.5 h-3.5 shrink-0" />
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </SurfaceCard>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </BottomSheet>
  );
};
