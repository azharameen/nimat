import React, { useEffect, useRef, useState } from 'react';
import { Compass, MapPin } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import mushafStudyStillImg from '../../assets/images/mushaf_study_still_1797237567626.webp';
import { triggerNativeHaptic } from '../../services/nativePlatform';
import { getCardinalDirection } from '../../services/prayerService';
import type { CityLocation } from '../../types/app';
import { Button, COMPASS_SPRING, SERENE_SPRING, Slider, SurfaceCard } from '../ui';

export interface QiblaCompassPanelProps {
  location: CityLocation;
  qiblaDegrees: number;
  locationLocating: boolean;
  onUseGps: () => void;
  onChooseCity: () => void;
}

export const QiblaCompassPanel: React.FC<QiblaCompassPanelProps> = ({
  location,
  qiblaDegrees,
  locationLocating,
  onUseGps,
  onChooseCity,
}) => {
  const [deviceHeading, setDeviceHeading] = useState<number>(0);
  const [smoothHeading, setSmoothHeading] = useState<number>(0);
  const smoothHeadingRef = useRef<number>(0);
  const qiblaLockedRef = useRef<boolean>(false);
  const [sensorActive, setSensorActive] = useState<boolean>(false);
  const [sensorNote, setSensorNote] = useState<string>(
    'Enable live magnetometer on mobile, or rotate the calibration dial below to align North.',
  );

  const updateCompassHeading = (nextRaw: number) => {
    const normalized = ((nextRaw % 360) + 360) % 360;
    const prev = smoothHeadingRef.current;
    const prevMod = ((prev % 360) + 360) % 360;
    let delta = normalized - prevMod;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const nextSmooth = prev + delta;
    smoothHeadingRef.current = nextSmooth;
    setDeviceHeading(normalized);
    setSmoothHeading(nextSmooth);
  };

  const enableCompassSensor = async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSensorActive(false);
      setSensorNote(
        'Compass orientation sensors are unavailable here. Use the calibration dial below.',
      );
      return;
    }
    if (!window.isSecureContext) {
      setSensorActive(false);
      setSensorNote(
        'Live compass requires a secure HTTPS connection. Use the calibration dial below.',
      );
      return;
    }
    try {
      const DeviceOrientationEventTyped = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DeviceOrientationEventTyped?.requestPermission === 'function') {
        const perm = await DeviceOrientationEventTyped.requestPermission();
        if (perm !== 'granted') {
          setSensorActive(false);
          setSensorNote('Compass permission denied. Use the calibration dial below.');
          return;
        }
      }
      setSensorActive(true);
      setSensorNote('Connecting to live compass sensor… hold device flat.');
    } catch {
      setSensorActive(false);
      setSensorNote(
        'Live magnetometer unavailable on this device. Use the calibration dial below.',
      );
    }
  };

  useEffect(() => {
    if (!sensorActive) return;
    let receivedReading = false;
    const noSignalTimer = window.setTimeout(() => {
      if (!receivedReading) {
        setSensorActive(false);
        setSensorNote(
          'No live magnetometer readings detected on this device. Use the manual calibration dial below.',
        );
      }
    }, 1600);

    const handler = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        if (!receivedReading) {
          receivedReading = true;
          window.clearTimeout(noSignalTimer);
          setSensorNote('Live compass active — hold device flat away from magnetic interference.');
        }
        updateCompassHeading(webkitHeading);
      } else if (typeof event.alpha === 'number') {
        if (!receivedReading) {
          receivedReading = true;
          window.clearTimeout(noSignalTimer);
          setSensorNote('Live compass active — hold device flat away from magnetic interference.');
        }
        updateCompassHeading((360 - event.alpha) % 360);
      }
    };
    const eventName =
      'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(eventName, handler as EventListener, true);
    return () => {
      window.clearTimeout(noSignalTimer);
      window.removeEventListener(eventName, handler as EventListener, true);
    };
  }, [sensorActive]);

  const relativeQiblaAngle = (qiblaDegrees - deviceHeading + 360) % 360;
  const deviationDegrees = Math.min(relativeQiblaAngle, 360 - relativeQiblaAngle);
  const alignedWithQibla = deviationDegrees <= 8;

  useEffect(() => {
    if (deviationDegrees <= 3 && !qiblaLockedRef.current) {
      qiblaLockedRef.current = true;
      void triggerNativeHaptic('success');
    } else if (deviationDegrees > 8 && qiblaLockedRef.current) {
      qiblaLockedRef.current = false;
    }
  }, [deviationDegrees]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 items-stretch">
      <SurfaceCard
        padding="md"
        className="md:col-span-7 flex flex-col items-center justify-center text-center"
      >
        <div className="text-xs text-ink-muted flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5" />
          <span>
            {location.name} ({location.latitude.toFixed(2)}°, {location.longitude.toFixed(2)}°)
          </span>
        </div>

        <div className="relative my-4 w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
          <motion.div
            aria-hidden="true"
            animate={{
              opacity: alignedWithQibla ? 1 : 0,
              scale: alignedWithQibla ? 1.03 : 0.94,
            }}
            transition={SERENE_SPRING}
            style={{
              boxShadow: '0 0 28px color-mix(in srgb, var(--ds-gold) 30%, transparent)',
            }}
            className="pointer-events-none absolute inset-1 rounded-full border-2 border-gold/60"
          />

          <svg viewBox="0 0 260 260" className="w-full h-full relative z-[var(--ds-z-sticky)]">
            <circle
              cx="130"
              cy="130"
              r="120"
              fill="none"
              stroke="currentColor"
              className={
                alignedWithQibla
                  ? 'text-accent/45 transition-colors'
                  : 'text-ink/12 transition-colors'
              }
              strokeWidth="2"
            />
            <circle
              cx="130"
              cy="130"
              r="100"
              fill="none"
              stroke="currentColor"
              className="text-ink/8"
              strokeDasharray="4 6"
              strokeWidth="1.5"
            />
            <polygon points="130,6 125,15 135,15" className="fill-accent" />

            <motion.g
              animate={{ rotate: -smoothHeading }}
              transition={COMPASS_SPRING}
              style={{ originX: '130px', originY: '130px' }}
            >
              <text x="130" y="28" textAnchor="middle" className="fill-gold text-xs font-bold">
                N
              </text>
              <text
                x="234"
                y="134"
                textAnchor="middle"
                className="fill-ink-muted text-xs font-medium"
              >
                E
              </text>
              <text
                x="130"
                y="242"
                textAnchor="middle"
                className="fill-ink-muted text-xs font-medium"
              >
                S
              </text>
              <text
                x="26"
                y="134"
                textAnchor="middle"
                className="fill-ink-muted text-xs font-medium"
              >
                W
              </text>

              <g transform={`rotate(${qiblaDegrees} 130 130)`}>
                <line
                  x1="130"
                  y1="130"
                  x2="130"
                  y2="38"
                  stroke={alignedWithQibla ? 'var(--ds-compass-brass)' : 'var(--ds-accent)'}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <polygon
                  points="130,26 121,44 139,44"
                  fill={alignedWithQibla ? 'var(--ds-compass-brass)' : 'var(--ds-accent)'}
                />
                <rect
                  x="123"
                  y="52"
                  width="14"
                  height="14"
                  rx="2"
                  fill="var(--ds-compass-kaaba)"
                  stroke="var(--ds-compass-brass)"
                  strokeWidth="1.5"
                />
              </g>
            </motion.g>

            <circle cx="130" cy="130" r="6" className="fill-accent" />
          </svg>
        </div>

        <p className="font-display text-2xl sm:text-3xl font-semibold tabular-nums text-ink">
          {qiblaDegrees.toFixed(1)}° {getCardinalDirection(qiblaDegrees)}
        </p>
        <p
          className={`mt-1 text-xs font-medium ${
            alignedWithQibla ? 'text-accent' : 'text-ink-muted'
          }`}
        >
          {alignedWithQibla
            ? 'Aligned with the Kaaba in Makkah'
            : relativeQiblaAngle <= 180
              ? `Turn ${Math.round(relativeQiblaAngle)}° clockwise`
              : `Turn ${Math.round(360 - relativeQiblaAngle)}° counter-clockwise`}
        </p>
      </SurfaceCard>

      <SurfaceCard padding="md" className="md:col-span-5 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="aspect-[16/9] rounded-[var(--ds-radius-inset)] overflow-hidden bg-subtle">
            <img
              src={mushafStudyStillImg}
              alt="Brass pocket compass and handmade parchment in calm daylight"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <h3 className="type-heading font-semibold text-ink">Qibla Calibration</h3>
          <p className="text-xs text-ink-muted leading-relaxed">{sensorNote}</p>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              className="flex-1 min-w-[160px]"
              onClick={() => void enableCompassSensor()}
            >
              <Compass className="w-4 h-4" weight="duotone" />
              <span>{sensorActive ? 'Sensor Active' : 'Enable Live Sensor'}</span>
            </Button>
            <Button variant="secondary" onClick={onUseGps} disabled={locationLocating}>
              {locationLocating ? 'Locating…' : 'Use GPS'}
            </Button>
            <Button variant="secondary" onClick={onChooseCity}>
              Choose City
            </Button>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-ink-muted tabular-nums">
              <span>Manual Compass Alignment</span>
              <span>{Math.round(deviceHeading)}°</span>
            </div>
            <Slider
              min={0}
              max={359}
              step={1}
              value={Math.round(deviceHeading)}
              formatValue={(v) => `${v}°`}
              aria-label="Manual compass heading in degrees"
              onChange={(next) => {
                setSensorActive(false);
                updateCompassHeading(next);
              }}
            />
          </div>
        </div>
      </SurfaceCard>
    </div>
  );
};
