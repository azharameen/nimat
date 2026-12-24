import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { m } from 'motion/react';
import { SERENE_SPRING } from './motionTokens';
import { ScrollArea } from './ScrollArea';

/* ============================================================================
   Tabs — Accessible Underline & Segmented Tabs with Roving Keyboard Focus
   ============================================================================ */
type TabsVariant = 'underline' | 'segmented';

interface TabsContextValue {
  value: string;
  onValueChange: (next: string) => void;
  variant: TabsVariant;
  baseId: string;
  registeredPanels: ReadonlySet<string>;
  registerPanel: (panelValue: string) => void;
  unregisterPanel: (panelValue: string) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error('Tabs subcomponents must be rendered inside <Tabs>');
  }
  return ctx;
}

export interface TabsProps {
  value: string;
  onValueChange: (next: string) => void;
  variant?: TabsVariant;
  className?: string;
  children: React.ReactNode;
}

export const Tabs: React.FC<TabsProps> = ({
  value,
  onValueChange,
  variant = 'underline',
  className = '',
  children,
}) => {
  const baseId = useId();
  const [panelSet, setPanelSet] = useState<Set<string>>(() => new Set());

  const registerPanel = useCallback((panelValue: string) => {
    setPanelSet((prev) => {
      if (prev.has(panelValue)) return prev;
      const next = new Set(prev);
      next.add(panelValue);
      return next;
    });
  }, []);

  const unregisterPanel = useCallback((panelValue: string) => {
    setPanelSet((prev) => {
      if (!prev.has(panelValue)) return prev;
      const next = new Set(prev);
      next.delete(panelValue);
      return next;
    });
  }, []);

  const ctx = useMemo<TabsContextValue>(
    () => ({
      value,
      onValueChange,
      variant,
      baseId,
      registeredPanels: panelSet,
      registerPanel,
      unregisterPanel,
    }),
    [value, onValueChange, variant, baseId, panelSet, registerPanel, unregisterPanel],
  );

  return (
    <TabsContext.Provider value={ctx}>
      <div className={`min-w-0 ${className}`}>{children}</div>
    </TabsContext.Provider>
  );
};

export interface TabsListProps {
  ariaLabel: string;
  fullWidth?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const TabsList: React.FC<TabsListProps> = ({
  ariaLabel,
  fullWidth = false,
  className = '',
  children,
}) => {
  const { variant } = useTabsContext();
  const listRef = useRef<HTMLDivElement | null>(null);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])') ?? [],
    );
    if (buttons.length === 0) return;
    const currentIdx = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIdx === -1) return;

    let nextIdx: number | null = null;
    if (event.key === 'ArrowRight') nextIdx = (currentIdx + 1) % buttons.length;
    else if (event.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + buttons.length) % buttons.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = buttons.length - 1;

    if (nextIdx !== null) {
      event.preventDefault();
      buttons[nextIdx].focus();
      buttons[nextIdx].click();
    }
  };

  const trackClass =
    variant === 'segmented'
      ? 'rounded-[var(--ds-radius-control)] bg-subtle p-[var(--ds-space-1)]'
      : 'border-b border-hairline';

  return (
    <ScrollArea
      orientation="horizontal"
      hideScrollbar
      fadeSize={16}
      className={`max-w-full ${fullWidth ? 'w-full' : 'inline-flex'} ${trackClass} ${className}`}
    >
      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={handleKeyDown}
        className={`flex items-center ${
          variant === 'segmented' ? 'gap-[var(--ds-space-1)]' : 'gap-1 sm:gap-2'
        } ${fullWidth ? 'w-full' : ''}`}
      >
        {children}
      </div>
    </ScrollArea>
  );
};

export interface TabsTriggerProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'value'> {
  value: string;
  icon?: React.ReactNode;
  count?: number;
}

export const TabsTrigger: React.FC<TabsTriggerProps> = ({
  value: tabValue,
  icon,
  count,
  className = '',
  children,
  onClick,
  ...rest
}) => {
  const { value, onValueChange, variant, baseId, registeredPanels } = useTabsContext();
  const active = value === tabValue;
  const hasPanel = registeredPanels.has(tabValue);

  const baseClass =
    variant === 'segmented'
      ? `relative min-h-[var(--ds-control-h)] px-2.5 sm:px-3.5 py-1 rounded-[var(--ds-radius-inset)] text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] ${
          active ? 'text-accent' : 'text-ink-muted hover:text-ink'
        }`
      : `relative min-h-[var(--ds-control-h)] px-2.5 sm:px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 transition-colors ${
          active ? 'text-accent font-semibold' : 'text-ink-muted hover:text-ink'
        }`;

  return (
    <button
      id={`${baseId}-tab-${tabValue}`}
      type="button"
      role="tab"
      aria-selected={active}
      aria-controls={hasPanel ? `${baseId}-panel-${tabValue}` : undefined}
      tabIndex={active ? 0 : -1}
      onClick={(e) => {
        onValueChange(tabValue);
        onClick?.(e);
      }}
      className={`${baseClass} focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-45 disabled:pointer-events-none ${className}`}
      {...rest}
    >
      {active && variant === 'segmented' && (
        <m.span
          layoutId={`tabs-seg-${baseId}`}
          transition={SERENE_SPRING}
          className="absolute inset-0 rounded-[var(--ds-radius-inset)] bg-surface shadow-xs"
          aria-hidden="true"
        />
      )}
      {active && variant === 'underline' && (
        <m.span
          layoutId={`tabs-line-${baseId}`}
          transition={SERENE_SPRING}
          className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-accent"
          aria-hidden="true"
        />
      )}
      {icon && <span className="relative z-[var(--ds-z-sticky)] shrink-0">{icon}</span>}
      <span className="relative z-[var(--ds-z-sticky)]">{children}</span>
      {typeof count === 'number' && (
        <span
          className={`relative z-[var(--ds-z-sticky)] type-micro tabular-nums ${
            active ? 'text-accent' : 'text-ink-muted'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
};

export interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
}

export const TabsContent: React.FC<TabsContentProps> = ({
  value: tabValue,
  className = '',
  children,
  ...rest
}) => {
  const { value, baseId, registerPanel, unregisterPanel } = useTabsContext();
  useEffect(() => {
    registerPanel(tabValue);
    return () => unregisterPanel(tabValue);
  }, [tabValue, registerPanel, unregisterPanel]);

  if (value !== tabValue) return null;
  return (
    <div
      id={`${baseId}-panel-${tabValue}`}
      role="tabpanel"
      aria-labelledby={`${baseId}-tab-${tabValue}`}
      className={`min-w-0 focus:outline-none ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
