import React from 'react';
import {
  formatShortcutKey,
  isApplePlatform,
  parseShortcutString,
  useSupportsKeyboardShortcuts,
} from '../../utils/keyboardShortcuts';
import { Kbd, type KbdProps } from './DisplayPrimitives';

export interface KeyboardShortcutProps extends React.HTMLAttributes<HTMLSpanElement> {
  /**
   * Shortcut string representation (e.g. "⌘K", "Ctrl+K", "1", "?", "/").
   * Automatically normalizes ⌘ to Ctrl on Windows/Linux and Ctrl to ⌘ on Mac.
   */
  shortcut?: string;
  /**
   * Explicit array of individual keys (e.g. ['⌘', 'K']).
   */
  keys?: ReadonlyArray<string>;
  /**
   * Optional separator rendered between keys (e.g. "+").
   * Defaults to empty for modern contiguous keycap combos like [⌘][K].
   */
  separator?: string;
  /**
   * Size of the individual keycaps.
   */
  size?: KbdProps['size'];
  /**
   * Visual tone / treatment.
   */
  tone?: KbdProps['tone'];
  /**
   * Whether the enclosing parent element is in an active state (e.g. active sidebar row).
   */
  active?: boolean;
  /**
   * When true (default), automatically hides the shortcut on mobile phones
   * and touch-only devices without physical keyboards.
   */
  deviceOnly?: boolean;
  /**
   * Whether to automatically adapt Cmd (⌘) vs Ctrl based on operating system.
   * Defaults to true.
   */
  autoPlatform?: boolean;
  /**
   * Extra container class name.
   */
  className?: string;
}

/**
 * Standard, beautiful, platform-aware keyboard shortcut component.
 * Features:
 * - Tactile physical keycap styling with subtle elevation and hairline border
 * - Platform adaptation (⌘ on Apple, Ctrl on Windows/Linux)
 * - Device adaptation (automatically shows on desktop/laptops and hides on touch phones)
 */
export const KeyboardShortcut: React.FC<KeyboardShortcutProps> = ({
  shortcut,
  keys,
  separator = '',
  size = 'sm',
  tone = 'surface',
  active = false,
  deviceOnly = true,
  autoPlatform = true,
  className = '',
  ...rest
}) => {
  const supportsShortcuts = useSupportsKeyboardShortcuts();

  // If deviceOnly is requested and the client cannot support keyboard shortcuts, hide cleanly
  if (deviceOnly && !supportsShortcuts) {
    return null;
  }

  const isApple = autoPlatform ? isApplePlatform() : true;

  // Resolve array of keys
  let resolvedKeys: string[] = [];
  if (keys && keys.length > 0) {
    resolvedKeys = keys.map((k) => (autoPlatform ? formatShortcutKey(k, isApple) : k));
  } else if (shortcut) {
    resolvedKeys = autoPlatform
      ? parseShortcutString(shortcut, isApple)
      : shortcut.split('+').map((s) => s.trim());
  }

  if (resolvedKeys.length === 0) {
    return null;
  }

  // Resolve effective tone when inside active navigation rows
  const effectiveTone: KbdProps['tone'] = active
    ? 'accent'
    : tone === 'sidebar'
      ? 'sidebar'
      : tone;

  return (
    <span
      className={`inline-flex items-center gap-1 shrink-0 select-none ${
        deviceOnly ? 'shortcut-device-adaptive' : ''
      } ${className}`}
      aria-label={`Shortcut: ${resolvedKeys.join(' plus ')}`}
      {...rest}
    >
      {resolvedKeys.map((key, idx) => (
        <React.Fragment key={`${key}-${idx}`}>
          {idx > 0 && separator && (
            <span
              aria-hidden="true"
              className="type-micro text-ink-muted/60 select-none font-sans px-0.5"
            >
              {separator}
            </span>
          )}
          <Kbd size={size} tone={effectiveTone} active={active}>
            {key}
          </Kbd>
        </React.Fragment>
      ))}
    </span>
  );
};
