import React from 'react';
import {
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
import { Badge, type BadgeTone, BottomSheet, Button, LinkButton, SurfaceCard } from '../ui';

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
  Record<PlatformAvailability, { label: string; tone: BadgeTone }>
> = {
  install_pwa: {
    label: 'Install Now',
    tone: 'accent',
  },
  live: {
    label: 'Available',
    tone: 'success',
  },
  beta: {
    label: 'Beta',
    tone: 'gold',
  },
  coming_soon: {
    label: 'Coming Soon',
    tone: 'neutral',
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
              <Badge tone="gold">
                Dev
              </Badge>
            )}
          </div>
          <Button
            variant="primary"
            size="md"
            onClick={onClose}
            className="shrink-0 min-w-[96px] font-semibold"
          >
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Detected device banner */}
        <SurfaceCard tone="custom" padding="sm" className="bg-accent/8 border border-accent/25">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <p className="type-micro font-semibold text-accent">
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
                        tone="custom"
                        padding="sm"
                        className="min-w-0 bg-canvas/60 border border-hairline"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 min-w-0">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-ink">
                                {item.name}
                              </span>
                              <Badge tone={status.tone}>{status.label}</Badge>
                            </div>

                            <p className="text-xs text-ink-muted leading-relaxed">
                              {item.subtitle}
                            </p>

                            {item.appId && (
                              <p className="type-micro font-mono break-all">
                                {item.appId}
                              </p>
                            )}

                            {item.notes && (
                              <p className="type-micro leading-relaxed">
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
                              />
                            ) : hasValidDownload ? (
                              <LinkButton
                                href={item.downloadUrl}
                                variant="primary"
                                size="sm"
                                showExternalIcon
                              >
                                Get App
                              </LinkButton>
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
