import React, { useCallback, useEffect, useRef } from 'react';
import { Check } from '@phosphor-icons/react';
import { KeyboardShortcut } from './KeyboardShortcut';
import { PopoverSurface } from './forms/PopoverSurface';

/* ============================================================================
   DropdownMenu — Adaptive Action Menu (Desktop Portal Popover ↔ Mobile Sheet)
   Keyboard arrow navigation, checkmarks, icons, shortcuts & destructive tone.
   ============================================================================ */
export interface DropdownMenuProps {
  open: boolean;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  title: string;
  subtitle?: string;
  align?: 'start' | 'end';
  minWidth?: number;
  maxWidthClass?: string;
  maxHeightCap?: number;
  forcePopover?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const DropdownMenu: React.FC<DropdownMenuProps> = ({
  open,
  onClose,
  anchorRef,
  title,
  subtitle,
  align = 'start',
  minWidth = 240,
  maxWidthClass = 'max-w-[320px]',
  maxHeightCap = 360,
  forcePopover = false,
  className = '',
  children,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);

  const focusItem = useCallback((index: number) => {
    const items = menuRef.current?.querySelectorAll<HTMLButtonElement>(
      '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled])',
    );
    if (!items || items.length === 0) return;
    const bounded = ((index % items.length) + items.length) % items.length;
    items[bounded].focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      const checked = menuRef.current?.querySelector<HTMLButtonElement>(
        '[role="menuitemradio"][aria-checked="true"]:not([disabled])',
      );
      if (checked) {
        checked.focus();
        return;
      }
      const first = menuRef.current?.querySelector<HTMLButtonElement>(
        '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled])',
      );
      first?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled])',
      ) ?? [],
    );
    if (items.length === 0) return;
    const activeIdx = items.indexOf(document.activeElement as HTMLButtonElement);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusItem(activeIdx + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusItem(activeIdx <= 0 ? items.length - 1 : activeIdx - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusItem(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusItem(items.length - 1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      anchorRef.current?.focus();
    }
  };

  return (
    <PopoverSurface
      open={open}
      onClose={onClose}
      anchorRef={anchorRef}
      title={title}
      subtitle={subtitle}
      align={align}
      minWidth={minWidth}
      maxWidthClass={maxWidthClass}
      maxHeightCap={maxHeightCap}
      forcePopover={forcePopover}
      role="none"
      className={className}
    >
      <div
        ref={menuRef}
        role="menu"
        aria-label={title}
        onKeyDown={handleKeyDown}
        className="p-1.5 space-y-0.5 overflow-y-auto"
      >
        {children}
      </div>
    </PopoverSurface>
  );
};

export interface DropdownMenuLabelProps {
  children: React.ReactNode;
  className?: string;
}

export const DropdownMenuLabel: React.FC<DropdownMenuLabelProps> = ({
  children,
  className = '',
}) => (
  <div className={`px-2.5 pt-2 pb-1 type-micro font-semibold text-ink-muted ${className}`}>
    {children}
  </div>
);

export const DropdownMenuSeparator: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div role="separator" className={`my-1 h-px bg-hairline ${className}`} />
);

export interface DropdownMenuItemProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: React.ReactNode;
  description?: React.ReactNode;
  shortcut?: string;
  trailing?: React.ReactNode;
  selected?: boolean;
  selectable?: boolean;
  destructive?: boolean;
}

export const DropdownMenuItem: React.FC<DropdownMenuItemProps> = ({
  icon,
  description,
  shortcut,
  trailing,
  selected,
  selectable = false,
  destructive = false,
  type = 'button',
  className = '',
  children,
  ...rest
}) => {
  const isRadio = selectable || typeof selected === 'boolean';
  return (
    <button
      type={type}
      role={isRadio ? 'menuitemradio' : 'menuitem'}
      aria-checked={isRadio ? Boolean(selected) : undefined}
      className={`w-full min-h-[var(--ds-row-h)] px-2.5 py-[var(--ds-row-py)] rounded-[var(--ds-radius-inset)] flex items-start gap-2.5 text-left transition-colors duration-150 focus:outline-none focus-visible:bg-subtle disabled:opacity-45 disabled:pointer-events-none ${
        destructive
          ? 'text-danger hover:bg-danger/10'
          : selected
            ? 'bg-accent/10 text-accent'
            : 'text-ink hover:bg-subtle'
      } ${className}`}
      {...rest}
    >
      {icon && (
        <span
          className={`shrink-0 mt-0.5 ${
            destructive ? 'text-danger' : selected ? 'text-accent' : 'text-ink-muted'
          }`}
          aria-hidden="true"
        >
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-xs font-medium leading-snug">
          <span className="min-w-0 flex-1 truncate">{children}</span>
          {trailing}
        </span>
        {description && (
          <span className="block mt-0.5 type-micro leading-snug text-ink-muted">
            {description}
          </span>
        )}
      </span>
      {shortcut && <KeyboardShortcut shortcut={shortcut} size="xs" tone="subtle" />}
      {isRadio && (
        <span className="shrink-0 w-4 h-4 mt-0.5 flex items-center justify-center" aria-hidden="true">
          {selected && <Check className="w-3.5 h-3.5 text-accent" weight="bold" />}
        </span>
      )}
    </button>
  );
};
