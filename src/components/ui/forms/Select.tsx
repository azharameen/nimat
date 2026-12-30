import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CaretDown, Check, MagnifyingGlass, X } from '@phosphor-icons/react';
import { PopoverSurface } from './PopoverSurface';

export interface SelectOptionItem {
  value: string;
  label: string;
  description?: string;
  group?: string;
  disabled?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}

export interface SelectProps {
  id?: string;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  /** Structured option items (recommended) */
  options?: ReadonlyArray<SelectOptionItem>;
  /** Legacy JSX <option> and <optgroup> children (automatically parsed into custom menu items) */
  children?: React.ReactNode;
  onChange?: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  surface?: 'surface' | 'canvas' | 'inverse';
  size?: 'sm' | 'md';
  invalid?: boolean;
  disabled?: boolean;
  /** Defaults to true automatically when options exceed 8 items */
  searchable?: boolean;
  searchPlaceholder?: string;
  sheetTitle?: string;
  sheetSubtitle?: string;
  align?: 'start' | 'end';
  fullWidth?: boolean;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  title?: string;
}

function getTextContent(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(getTextContent).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return getTextContent(node.props.children);
  }
  return '';
}

function parseChildrenOptions(children: React.ReactNode, groupName?: string): SelectOptionItem[] {
  const items: SelectOptionItem[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement<Record<string, unknown>>(child)) return;
    if (child.type === React.Fragment) {
      items.push(...parseChildrenOptions(child.props.children as React.ReactNode, groupName));
      return;
    }
    if (child.type === 'optgroup') {
      const label = typeof child.props.label === 'string' ? child.props.label : undefined;
      items.push(...parseChildrenOptions(child.props.children as React.ReactNode, label));
      return;
    }
    if (child.type === 'option') {
      const text = getTextContent(child.props.children as React.ReactNode);
      const rawValue = child.props.value;
      const value =
        typeof rawValue === 'string' || typeof rawValue === 'number'
          ? String(rawValue)
          : text;
      items.push({
        value,
        label: text,
        group: groupName,
        disabled: Boolean(child.props.disabled),
      });
    }
  });
  return items;
}

function createSyntheticSelectEvent(
  value: string,
  name?: string,
  id?: string,
): React.ChangeEvent<HTMLSelectElement> {
  const target = { value, name: name ?? '', id: id ?? '' } as HTMLSelectElement;
  return {
    target,
    currentTarget: target,
    type: 'change',
    bubbles: true,
    cancelable: false,
    defaultPrevented: false,
    isTrusted: false,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
    isDefaultPrevented: () => false,
    isPropagationStopped: () => false,
    persist: () => undefined,
  } as React.ChangeEvent<HTMLSelectElement>;
}

/**
 * Adaptive custom Select control replacing OS-native dropdown menus:
 * - Desktop/Tablet (>= 768px): Theme-matched viewport-clamped popover.
 * - Mobile (< 768px): Swipe-to-dismiss BottomSheet with 48px touch rows.
 * Accepts both structured `options` and standard `<option>` / `<optgroup>` children.
 */
export const Select = React.forwardRef<HTMLButtonElement, SelectProps>(
  (
    {
      id,
      name,
      value,
      defaultValue,
      options,
      children,
      onChange,
      onValueChange,
      placeholder = 'Select an option…',
      surface = 'surface',
      size = 'md',
      invalid = false,
      disabled = false,
      searchable,
      searchPlaceholder = 'Filter options…',
      sheetTitle,
      sheetSubtitle,
      align = 'start',
      fullWidth = true,
      className = '',
      'aria-label': ariaLabel,
      'aria-describedby': ariaDescribedBy,
      title,
    },
    forwardedRef,
  ) => {
    const generatedId = useId();
    const listboxId = `${generatedId}-listbox`;
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [uncontrolledValue, setUncontrolledValue] = useState<string>(
      defaultValue !== undefined ? String(defaultValue) : '',
    );

    const resolvedRef = (node: HTMLButtonElement | null) => {
      triggerRef.current = node;
      if (typeof forwardedRef === 'function') forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    };

    const allOptions = useMemo<ReadonlyArray<SelectOptionItem>>(
      () => (options ? options : parseChildrenOptions(children)),
      [options, children],
    );

    const isControlled = value !== undefined;
    const currentValue = isControlled
      ? String(value)
      : uncontrolledValue || (allOptions[0]?.value ?? '');

    const selectedOption = useMemo(
      () => allOptions.find((opt) => opt.value === currentValue),
      [allOptions, currentValue],
    );

    const isSearchable = searchable ?? allOptions.length > 8;

    const filteredOptions = useMemo(() => {
      const trimmed = query.trim().toLowerCase();
      if (!trimmed) return allOptions;
      return allOptions.filter(
        (opt) =>
          opt.label.toLowerCase().includes(trimmed) ||
          (opt.description && opt.description.toLowerCase().includes(trimmed)) ||
          (opt.group && opt.group.toLowerCase().includes(trimmed)),
      );
    }, [allOptions, query]);

    useEffect(() => {
      if (!open) {
        setQuery('');
        setHighlightedIndex(-1);
        return;
      }
      const activeIdx = filteredOptions.findIndex(
        (opt) => opt.value === currentValue && !opt.disabled,
      );
      setHighlightedIndex(activeIdx >= 0 ? activeIdx : filteredOptions.findIndex((o) => !o.disabled));
      if (isSearchable) {
        const timer = window.setTimeout(() => searchInputRef.current?.focus(), 40);
        return () => window.clearTimeout(timer);
      }
      return undefined;
    }, [open, isSearchable]); // eslint-disable-line react-hooks/exhaustive-deps

    const commitValue = (nextVal: string) => {
      if (!isControlled) setUncontrolledValue(nextVal);
      onValueChange?.(nextVal);
      onChange?.(createSyntheticSelectEvent(nextVal, name, id));
      setOpen(false);
      triggerRef.current?.focus();
    };

    const moveHighlight = (delta: number) => {
      if (filteredOptions.length === 0) return;
      let next = highlightedIndex;
      for (let i = 0; i < filteredOptions.length; i += 1) {
        next = (next + delta + filteredOptions.length) % filteredOptions.length;
        if (!filteredOptions[next].disabled) {
          setHighlightedIndex(next);
          break;
        }
      }
    };

    const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setOpen(true);
      }
    };

    const handleListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        moveHighlight(1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        moveHighlight(-1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        const first = filteredOptions.findIndex((o) => !o.disabled);
        setHighlightedIndex(first);
      } else if (event.key === 'End') {
        event.preventDefault();
        for (let i = filteredOptions.length - 1; i >= 0; i -= 1) {
          if (!filteredOptions[i].disabled) {
            setHighlightedIndex(i);
            break;
          }
        }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const candidate = filteredOptions[highlightedIndex];
        if (candidate && !candidate.disabled) {
          commitValue(candidate.value);
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    // Group options while preserving order
    const groupedEntries = useMemo(() => {
      const result: Array<{ group: string | null; items: Array<{ opt: SelectOptionItem; flatIndex: number }> }> = [];
      filteredOptions.forEach((opt, flatIndex) => {
        const key = opt.group ?? null;
        const last = result[result.length - 1];
        if (last && last.group === key) {
          last.items.push({ opt, flatIndex });
        } else {
          result.push({ group: key, items: [{ opt, flatIndex }] });
        }
      });
      return result;
    }, [filteredOptions]);

    const heightClass =
      size === 'sm'
        ? 'min-h-[var(--ds-control-h)] sm:min-h-[var(--ds-control-h-sm)] px-2.5 py-1 text-xs'
        : 'min-h-[var(--ds-control-h)] px-3.5 py-2 text-sm sm:text-xs';

    const TriggerIcon = selectedOption?.icon;
    const isInverse = surface === 'inverse';

    return (
      <>
        <button
          ref={resolvedRef}
          id={id}
          name={name}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listboxId : undefined}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          title={title}
          onClick={() => !disabled && setOpen((prev) => !prev)}
          onKeyDown={handleTriggerKeyDown}
          className={`${fullWidth ? 'w-full' : 'inline-flex'} ${heightClass} flex items-center justify-between gap-2 rounded-[var(--ds-radius-control)] border text-left transition-colors focus:outline-none focus-visible:border-accent disabled:opacity-50 disabled:cursor-not-allowed ${
            isInverse
              ? 'bg-canvas/10 text-canvas'
              : surface === 'canvas'
                ? 'bg-canvas'
                : 'bg-surface'
          } ${
            invalid
              ? 'border-danger'
              : open
                ? isInverse
                  ? 'border-canvas/45'
                  : 'border-accent'
                : isInverse
                  ? 'border-canvas/15 hover:border-canvas/35'
                  : 'border-hairline-strong hover:border-accent/55'
          } ${className}`}
        >
          <span className="flex items-center gap-2 min-w-0 flex-1">
            {TriggerIcon && (
              <TriggerIcon
                className={`w-4 h-4 shrink-0 ${isInverse ? 'text-canvas/90' : 'text-accent'}`}
                aria-hidden="true"
              />
            )}
            <span
              className={`truncate ${
                isInverse
                  ? selectedOption
                    ? 'text-canvas font-medium'
                    : 'text-canvas/75'
                  : selectedOption
                    ? 'text-ink font-medium'
                    : 'text-ink-muted/80'
              }`}
            >
              {selectedOption ? selectedOption.label : placeholder}
            </span>
          </span>
          <CaretDown
            className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
              isInverse ? 'text-canvas/80' : 'text-ink-muted'
            } ${open ? (isInverse ? 'rotate-180 text-canvas' : 'rotate-180 text-accent') : ''}`}
            weight="bold"
            aria-hidden="true"
          />
        </button>

        <PopoverSurface
          open={open}
          onClose={() => setOpen(false)}
          anchorRef={triggerRef}
          title={sheetTitle ?? ariaLabel ?? 'Choose Option'}
          subtitle={sheetSubtitle}
          align={align}
          minWidth={200}
          maxWidthClass="max-w-[380px]"
          maxHeightCap={340}
        >
          <div onKeyDown={handleListKeyDown} className="flex flex-col min-h-0 flex-1">
            {isSearchable && (
              <div className="p-2 border-b border-hairline shrink-0">
                <div className="relative flex items-center rounded-[var(--ds-radius-inset)] border border-hairline-strong bg-canvas px-2.5 focus-within:border-accent transition-colors">
                  <MagnifyingGlass
                    className="w-3.5 h-3.5 text-ink-muted shrink-0"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setHighlightedIndex(0);
                    }}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className="flex-1 min-w-0 bg-transparent px-2 py-2 sm:py-1.5 text-sm sm:text-xs text-ink placeholder:text-ink-muted/70 focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Clear filter"
                      className="p-1 text-ink-muted hover:text-ink rounded"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel ?? sheetTitle ?? 'Options'}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-1.5 ds-scrollbar"
            >
              {filteredOptions.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-ink-muted">
                  No matching options
                </p>
              ) : (
                groupedEntries.map((section, sectionIdx) => (
                  <div
                    key={section.group ?? `group-${sectionIdx}`}
                    className={sectionIdx > 0 ? 'mt-1.5 pt-1.5 border-t border-hairline' : ''}
                  >
                    {section.group && (
                      <p className="px-2.5 pt-1 pb-1 type-micro font-medium">
                        {section.group}
                      </p>
                    )}
                    {section.items.map(({ opt, flatIndex }) => {
                      const isSelected = opt.value === currentValue;
                      const isHighlighted = flatIndex === highlightedIndex;
                      const OptIcon = opt.icon;
                      return (
                        <button
                          key={`${opt.value}-${flatIndex}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={opt.disabled}
                          onMouseEnter={() => !opt.disabled && setHighlightedIndex(flatIndex)}
                          onClick={() => !opt.disabled && commitValue(opt.value)}
                          className={`w-full min-h-[48px] sm:min-h-[36px] px-2.5 py-2 sm:py-1.5 rounded-[var(--ds-radius-inset)] flex items-center justify-between gap-2.5 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                            isSelected
                              ? 'bg-accent/12 text-accent font-medium'
                              : isHighlighted
                                ? 'bg-subtle text-ink'
                                : 'text-ink-body hover:bg-subtle/75 hover:text-ink'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0 flex-1">
                            {OptIcon && (
                              <OptIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm sm:text-xs leading-snug truncate">
                                {opt.label}
                              </span>
                              {opt.description && (
                                <span className="block type-micro font-normal leading-snug truncate">
                                  {opt.description}
                                </span>
                              )}
                            </span>
                          </span>
                          {isSelected && (
                            <Check className="w-4 h-4 text-accent shrink-0" weight="bold" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        </PopoverSurface>
      </>
    );
  },
);
Select.displayName = 'Select';
