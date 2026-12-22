import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ToastAction, ToastItem, ToastVariant } from '../types/app';

export interface ShowToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
  action?: ToastAction;
}

export interface ToastContextValue {
  toasts: ToastItem[];
  showToast: (input: string | ShowToastOptions) => void;
  dismissToast: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeqRef = useRef(0);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((input: string | ShowToastOptions) => {
    const id = Date.now() + ++toastSeqRef.current;
    const normalized: ToastItem =
      typeof input === 'string'
        ? {
            id,
            title: input,
            variant: 'info',
            durationMs: 3400,
          }
        : {
            id,
            title: input.title,
            description: input.description,
            variant: input.variant ?? 'info',
            durationMs: input.durationMs ?? (input.action ? 5200 : 3400),
            action: input.action,
          };
    setToasts((prev) => [...prev.slice(-2), normalized]);
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({ toasts, showToast, dismissToast }),
    [toasts, showToast, dismissToast],
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
};

export function useToasts(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToasts must be used inside ToastProvider');
  return ctx;
}
