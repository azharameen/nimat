import React, { useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useAppActions } from '../context/AppContext';

export const PWAUpdatePrompt: React.FC = () => {
  const { showToast } = useAppActions();
  const promptedRef = useRef(false);
  const checkIntervalRef = useRef<number | null>(null);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      if (checkIntervalRef.current !== null) {
        window.clearInterval(checkIntervalRef.current);
      }
      // Check gently for updated app builds every hour while open
      checkIntervalRef.current = window.setInterval(() => {
        void registration.update().catch(() => {});
      }, 60 * 60 * 1000);
    },
    onRegisterError(error) {
      console.warn('[PWA SW Registration Warning]:', error);
    },
  });

  useEffect(() => {
    return () => {
      if (checkIntervalRef.current !== null) {
        window.clearInterval(checkIntervalRef.current);
        checkIntervalRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!needRefresh || promptedRef.current) return;
    promptedRef.current = true;
    showToast({
      title: 'App update ready',
      description: 'A newer version of Nimat - Live with Islam is ready offline.',
      variant: 'info',
      durationMs: 12000,
      action: {
        label: 'Update & Reload',
        onClick: () => {
          void updateServiceWorker(true);
        },
      },
    });
  }, [needRefresh, showToast, updateServiceWorker]);

  return null;
};
