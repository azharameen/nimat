import React, { useCallback, useEffect, useState } from 'react';
import { THEME_CYCLE_ORDER } from '../data/themes';
import { auth } from '../services/firebase';
import { setTelemetryOptOut } from '../services/firebaseTelemetry';
import { formatTimeZoneShort, getBrowserTimeZone } from '../services/prayerService';
import { syncPushPreferencesIfActive } from '../services/messagingService';
import type {
  CityLocation,
  LocalAppState,
  ReadingProgress,
  ThemeMode,
  UserPreferences,
} from '../types/app';
import type { ShowToastOptions } from './ToastContext';

interface UseAppPreferencesSliceOptions {
  stateRef: React.MutableRefObject<LocalAppState>;
  setState: React.Dispatch<React.SetStateAction<LocalAppState>>;
  setLocationModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setLocationPermissionState: React.Dispatch<React.SetStateAction<PermissionState | 'unknown'>>;
  scheduleProfileCloudSync: (prefs: UserPreferences, progress: ReadingProgress) => void;
  showToast: (toast: string | ShowToastOptions) => void;
}

export function useAppPreferencesSlice({
  stateRef,
  setState,
  setLocationModalOpen,
  setLocationPermissionState,
  scheduleProfileCloudSync,
  showToast,
}: UseAppPreferencesSliceOptions) {
  const [locationPickerReason, setLocationPickerReason] = useState<string | null>(null);
  const [locationLocating, setLocationLocating] = useState(false);
  const [locationStatusNote, setLocationStatusNote] = useState<string | null>(null);

  // Passively observe browser geolocation permission state without triggering a prompt
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let active = true;
    let statusRef: PermissionStatus | null = null;
    const syncState = () => {
      if (!active || !statusRef) return;
      setLocationPermissionState(statusRef.state);
      if (statusRef.state === 'granted') {
        setLocationStatusNote(null);
      }
    };
    void navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (!active) return;
        statusRef = status;
        setLocationPermissionState(status.state);
        status.addEventListener('change', syncState);
      })
      .catch(() => {
        // Ignore when Permissions API is unavailable
      });
    return () => {
      active = false;
      statusRef?.removeEventListener('change', syncState);
    };
  }, [setLocationPermissionState]);

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      const prev = stateRef.current;
      const nextPrefs: UserPreferences = {
        ...prev.preferences,
        ...patch,
        prayerOffsets: patch.prayerOffsets
          ? { ...prev.preferences.prayerOffsets, ...patch.prayerOffsets }
          : prev.preferences.prayerOffsets,
      };
      const nextState: LocalAppState = {
        ...prev,
        preferences: nextPrefs,
        updatedAt: Date.now(),
      };
      stateRef.current = nextState;
      setState(nextState);
      if (typeof patch.telemetryOptOut === 'boolean') {
        setTelemetryOptOut(patch.telemetryOptOut);
      }
      if (
        patch.prayerReminderMinutes !== undefined ||
        patch.hifzReminderEnabled !== undefined ||
        patch.notificationsEnabled !== undefined
      ) {
        void syncPushPreferencesIfActive(auth.currentUser?.uid ?? null, nextPrefs);
      }
      scheduleProfileCloudSync(nextPrefs, prev.progress);
    },
    [scheduleProfileCloudSync, setState, stateRef],
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      updatePreferences({ theme });
    },
    [updatePreferences],
  );

  const toggleTheme = useCallback(() => {
    const current = stateRef.current.preferences.theme;
    const idx = THEME_CYCLE_ORDER.indexOf(current);
    const next = THEME_CYCLE_ORDER[(idx + 1) % THEME_CYCLE_ORDER.length];
    updatePreferences({ theme: next });
  }, [stateRef, updatePreferences]);

  const openLocationPicker = useCallback(
    (reason: string | null = null) => {
      setLocationPickerReason(reason);
      setLocationModalOpen(true);
    },
    [setLocationModalOpen],
  );

  const closeLocationPicker = useCallback(() => {
    setLocationModalOpen(false);
    setLocationPickerReason(null);
  }, [setLocationModalOpen]);

  const selectCityLocation = useCallback(
    (city: CityLocation) => {
      updatePreferences({
        location: city,
        prayerMethod: city.recommendedMethod,
        locationConfirmed: true,
      });
      setLocationStatusNote(null);
      setLocationPickerReason(null);
      setLocationModalOpen(false);
      showToast(
        `Prayer times & Qibla updated for ${city.name} (${formatTimeZoneShort(city.timeZone)})`,
      );
    },
    [setLocationModalOpen, showToast, updatePreferences],
  );

  const detectGpsLocation = useCallback(
    (options?: { openPickerOnFallback?: boolean }) => {
      const openPickerOnFallback = options?.openPickerOnFallback ?? true;

      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        const msg =
          'Geolocation is unavailable on this browser. Please select one of the cities below.';
        setLocationStatusNote(msg);
        showToast(msg);
        if (openPickerOnFallback) {
          openLocationPicker(msg);
        }
        return;
      }

      if (
        typeof window !== 'undefined' &&
        !window.isSecureContext &&
        !['localhost', '127.0.0.1'].includes(window.location.hostname)
      ) {
        const msg =
          'GPS requires a secure HTTPS connection. Please select one of the cities below.';
        setLocationStatusNote(msg);
        showToast(msg);
        if (openPickerOnFallback) {
          openLocationPicker(msg);
        }
        return;
      }

      setLocationLocating(true);
      setLocationStatusNote(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(4));
          const lng = Number(pos.coords.longitude.toFixed(4));
          const browserTz = getBrowserTimeZone();
          updatePreferences({
            location: {
              name: 'Current Location',
              country: `${lat}°, ${lng}°`,
              latitude: lat,
              longitude: lng,
              recommendedMethod: stateRef.current.preferences.prayerMethod,
              ...(browserTz ? { timeZone: browserTz } : {}),
            },
            locationConfirmed: true,
          });
          setLocationLocating(false);
          setLocationPermissionState('granted');
          setLocationStatusNote(null);
          setLocationPickerReason(null);
          setLocationModalOpen(false);
          showToast('Exact GPS coordinates updated for Prayer & Qibla.');
        },
        (err) => {
          setLocationLocating(false);
          let msg =
            'Unable to detect your location. Please select one of the cities below.';
          if (err.code === err.PERMISSION_DENIED) {
            setLocationPermissionState('denied');
            msg =
              'GPS access was not allowed. Please select one of the cities below for accurate prayer times and Qibla.';
          } else if (err.code === err.POSITION_UNAVAILABLE) {
            msg =
              'GPS signal is unavailable right now. Please select one of the cities below.';
          } else if (err.code === err.TIMEOUT) {
            msg =
              'GPS lookup timed out. Please select one of the cities below.';
          }
          setLocationStatusNote(msg);
          showToast(msg);
          if (openPickerOnFallback) {
            openLocationPicker(msg);
          }
        },
        { enableHighAccuracy: true, timeout: 9000 },
      );
    },
    [
      openLocationPicker,
      setLocationModalOpen,
      setLocationPermissionState,
      showToast,
      stateRef,
      updatePreferences,
    ],
  );

  return {
    locationPickerReason,
    locationLocating,
    locationStatusNote,
    updatePreferences,
    setTheme,
    toggleTheme,
    openLocationPicker,
    closeLocationPicker,
    selectCityLocation,
    detectGpsLocation,
  };
}
