import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crosshair, MapPin } from '@phosphor-icons/react';
import { GLOBAL_CITIES } from '../data/islamicKnowledge';
import { useApp } from '../context/AppContext';
import { useFilteredList } from '../hooks/useReusableLogic';
import {
  formatTimeZoneShort,
  getSuggestedCitiesForBrowserTimeZone,
  matchesCitySearchQuery,
} from '../services/prayerService';
import type { CityLocation } from '../types/app';
import { AlertBanner, BottomSheet, Button, SearchBar } from './ui';

export const CityPickerModal: React.FC = () => {
  const {
    state,
    locationModalOpen,
    locationPickerReason,
    closeLocationPicker,
    locationLocating,
    locationPermissionState,
    locationStatusNote,
    detectGpsLocation,
    selectCityLocation,
  } = useApp();

  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const now = useMemo(() => new Date(), [locationModalOpen]);

  useEffect(() => {
    if (!locationModalOpen) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [locationModalOpen]);

  const { filtered: matchedCities, hasQuery } = useFilteredList(
    GLOBAL_CITIES,
    query,
    (city, q) => matchesCitySearchQuery(city, q, now),
  );

  const suggested = useMemo(
    () => getSuggestedCitiesForBrowserTimeZone(GLOBAL_CITIES, now),
    [now],
  );

  const suggestedKeySet = useMemo(
    () => new Set(suggested.cities.map((c) => `${c.name}_${c.country}`)),
    [suggested.cities],
  );

  const otherCities = useMemo(
    () =>
      hasQuery
        ? matchedCities
        : GLOBAL_CITIES.filter((c) => !suggestedKeySet.has(`${c.name}_${c.country}`)),
    [hasQuery, matchedCities, suggestedKeySet],
  );

  const activeNote =
    locationPickerReason ||
    locationStatusNote ||
    (locationPermissionState === 'denied'
      ? 'GPS access is blocked in your browser. Select your city below for accurate Salah & Qibla times.'
      : null);

  const renderCityButton = (city: CityLocation) => {
    const selected =
      Boolean(state.preferences.locationConfirmed) &&
      city.name === state.preferences.location.name &&
      city.country === state.preferences.location.country;
    return (
      <button
        key={`${city.name}_${city.country}`}
        type="button"
        onClick={() => selectCityLocation(city)}
        className={`min-h-[48px] px-3 py-2 rounded-[var(--ds-radius-control)] border text-left transition-colors active:scale-[0.98] flex items-center justify-between gap-2 ${
          selected
            ? 'bg-accent text-accent-ink border-transparent'
            : 'bg-surface border-hairline hover:border-accent/45'
        }`}
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold truncate">{city.name}</p>
          <p
            className={`mt-0.5 text-[11px] truncate tabular-nums ${
              selected ? 'text-accent-ink/80' : 'text-ink-muted'
            }`}
          >
            {city.country} · {formatTimeZoneShort(city.timeZone, now)}
          </p>
        </div>
        {selected && <Check className="w-4 h-4 shrink-0" weight="bold" />}
      </button>
    );
  };

  return (
    <BottomSheet
      open={locationModalOpen}
      onClose={closeLocationPicker}
      title="Select Your City"
      subtitle={`Current: ${state.preferences.location.name} (${formatTimeZoneShort(
        state.preferences.location.timeZone,
        now,
      )})`}
      maxWidthClass="md:max-w-xl"
      maxHeightClass="max-h-[88dvh]"
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] text-ink-muted truncate tabular-nums">
            {GLOBAL_CITIES.length} global cities across world timezones
          </p>
          <Button variant="secondary" size="sm" onClick={closeLocationPicker}>
            Cancel
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {activeNote && <AlertBanner tone="warning">{activeNote}</AlertBanner>}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <SearchBar
            inputRef={searchInputRef}
            value={query}
            onChange={setQuery}
            placeholder="Search city, country, or timezone (e.g. Mumbai, IST, London)…"
            resultCount={hasQuery ? matchedCities.length : undefined}
            totalCount={GLOBAL_CITIES.length}
            surface="canvas"
            className="flex-1"
          />
          <Button
            variant="secondary"
            onClick={() => detectGpsLocation({ openPickerOnFallback: true })}
            disabled={locationLocating}
            className="shrink-0 whitespace-nowrap"
          >
            <Crosshair className="w-4 h-4" />
            <span>{locationLocating ? 'Locating…' : 'Use GPS'}</span>
          </Button>
        </div>

        {hasQuery ? (
          matchedCities.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-muted tabular-nums">
                Matching Cities ({matchedCities.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {matchedCities.map(renderCityButton)}
              </div>
            </div>
          ) : (
            <div className="rounded-[var(--ds-radius-control)] border border-hairline bg-subtle/40 px-4 py-7 text-center space-y-2.5">
              <MapPin className="w-6 h-6 text-ink-muted mx-auto" weight="duotone" />
              <p className="text-sm font-medium text-ink">No matching city found</p>
              <p className="text-xs text-ink-muted max-w-sm mx-auto leading-relaxed">
                Try searching a nearby major city, country name, or timezone—or use GPS for exact coordinates.
              </p>
              <div className="pt-1 flex items-center justify-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                  Clear Search
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => detectGpsLocation({ openPickerOnFallback: true })}
                  disabled={locationLocating}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Use GPS</span>
                </Button>
              </div>
            </div>
          )
        ) : (
          <div className="space-y-4">
            {suggested.cities.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-accent">
                  Suggested for your timezone · {suggested.browserTzLabel}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {suggested.cities.map(renderCityButton)}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-muted tabular-nums">
                {suggested.cities.length > 0
                  ? `Other Global Cities (${otherCities.length})`
                  : `All Global Cities (${GLOBAL_CITIES.length})`}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {otherCities.map(renderCityButton)}
              </div>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
