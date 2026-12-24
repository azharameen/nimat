import React, { createContext, useContext, useId, useState } from 'react';
import { CaretDown } from '@phosphor-icons/react';
import { AnimatePresence, m } from 'motion/react';
import { useControllableState } from '../../hooks/useReusableLogic';
import { GENTLE_EASE } from './motionTokens';

/* ============================================================================
   Collapsible — Smooth Animated Single Disclosure Panel
   ============================================================================ */
export interface CollapsibleProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (nextOpen: boolean) => void;
  trigger: React.ReactNode | ((isOpen: boolean) => React.ReactNode);
  triggerClassName?: string;
  contentClassName?: string;
  hideChevron?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const Collapsible: React.FC<CollapsibleProps> = ({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  trigger,
  triggerClassName = '',
  contentClassName = '',
  hideChevron = false,
  className = '',
  children,
}) => {
  const [isOpen, setIsOpen] = useControllableState<boolean>({
    value: controlledOpen,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const contentId = useId();
  const triggerId = useId();

  const handleToggle = () => {
    setIsOpen(!isOpen);
  };

  return (
    <div className={`min-w-0 ${className}`}>
      <button
        id={triggerId}
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={handleToggle}
        className={`w-full flex items-center justify-between gap-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-[var(--ds-radius-inset)] ${triggerClassName}`}
      >
        <span className="min-w-0 flex-1">
          {typeof trigger === 'function' ? trigger(isOpen) : trigger}
        </span>
        {!hideChevron && (
          <CaretDown
            className={`w-3.5 h-3.5 shrink-0 text-ink-muted transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-accent' : ''
            }`}
            aria-hidden="true"
          />
        )}
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <m.div
            id={contentId}
            role="region"
            aria-labelledby={triggerId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: GENTLE_EASE }}
            className="overflow-hidden"
          >
            <div className={contentClassName}>{children}</div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ============================================================================
   Accordion — Coordinated Single or Multiple Collapsible Panels
   ============================================================================ */
interface AccordionContextValue {
  openValues: ReadonlyArray<string>;
  toggleValue: (value: string) => void;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);

export interface AccordionProps {
  type?: 'single' | 'multiple';
  defaultValue?: string | ReadonlyArray<string>;
  value?: string | ReadonlyArray<string>;
  onValueChange?: (next: ReadonlyArray<string>) => void;
  framed?: boolean;
  className?: string;
  children: React.ReactNode;
}

function normalizeValues(raw?: string | ReadonlyArray<string>): ReadonlyArray<string> {
  if (!raw) return [];
  return typeof raw === 'string' ? [raw] : raw;
}

export const Accordion: React.FC<AccordionProps> = ({
  type = 'single',
  defaultValue,
  value: controlledValue,
  onValueChange,
  framed = true,
  className = '',
  children,
}) => {
  const [internalValues, setInternalValues] = useState<ReadonlyArray<string>>(() =>
    normalizeValues(defaultValue),
  );
  const openValues =
    controlledValue !== undefined ? normalizeValues(controlledValue) : internalValues;

  const toggleValue = (itemValue: string) => {
    const exists = openValues.includes(itemValue);
    let next: ReadonlyArray<string>;
    if (type === 'single') {
      next = exists ? [] : [itemValue];
    } else {
      next = exists ? openValues.filter((v) => v !== itemValue) : [...openValues, itemValue];
    }
    if (controlledValue === undefined) setInternalValues(next);
    onValueChange?.(next);
  };

  return (
    <AccordionContext.Provider value={{ openValues, toggleValue }}>
      <div
        className={`min-w-0 divide-y divide-hairline ${
          framed
            ? 'rounded-[var(--ds-radius-control)] border border-hairline bg-surface overflow-hidden'
            : 'border-y border-hairline'
        } ${className}`}
      >
        {children}
      </div>
    </AccordionContext.Provider>
  );
};

export interface AccordionItemProps {
  value: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  summary?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export const AccordionItem: React.FC<AccordionItemProps> = ({
  value,
  title,
  subtitle,
  summary,
  className = '',
  children,
}) => {
  const ctx = useContext(AccordionContext);
  if (!ctx) {
    throw new Error('AccordionItem must be rendered inside <Accordion>');
  }
  const isOpen = ctx.openValues.includes(value);

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={() => ctx.toggleValue(value)}
      className={className}
      triggerClassName="min-h-[var(--ds-row-h)] px-3.5 py-[var(--ds-row-py)] hover:bg-subtle/45 rounded-none"
      contentClassName="px-3.5 pb-3.5 pt-1 text-xs text-ink-body leading-relaxed"
      trigger={
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink truncate">{title}</p>
            {subtitle && <p className="type-micro truncate mt-0.5">{subtitle}</p>}
          </div>
          {summary && (
            <span className="type-micro font-medium text-accent shrink-0">{summary}</span>
          )}
        </div>
      }
    >
      {children}
    </Collapsible>
  );
};
