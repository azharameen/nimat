import { useEffect, useState } from 'react';

function isNativeMobileEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  try {
    return win.Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

/**
 * Detects whether the current device/browser is running on Apple hardware (macOS, iOS, iPadOS)
 * to render native glyphs (⌘, ⌥, ⇧) instead of PC keys (Ctrl, Alt, Shift).
 */
export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform || nav.platform || '';
  if (/Mac|iPhone|iPad|iPod/i.test(platform)) return true;
  const ua = nav.userAgent || '';
  return /Macintosh|Mac OS X|iPad|iPhone|iPod/i.test(ua);
}

/**
 * Normalizes an individual key token into a platform-appropriate display string.
 */
export function formatShortcutKey(key: string, isApple = isApplePlatform()): string {
  const trimmed = key.trim();
  const lower = trimmed.toLowerCase();

  switch (lower) {
    case 'cmd':
    case 'command':
    case 'meta':
    case '⌘':
      return isApple ? '⌘' : 'Ctrl';

    case 'ctrl':
    case 'control':
    case '⌃':
      return isApple ? '⌘' : 'Ctrl';

    case 'alt':
    case 'opt':
    case 'option':
    case '⌥':
      return isApple ? '⌥' : 'Alt';

    case 'shift':
    case '⇧':
      return isApple ? '⇧' : 'Shift';

    case 'esc':
    case 'escape':
      return 'Esc';

    case 'space':
    case 'spacebar':
      return 'Space';

    case 'enter':
    case 'return':
    case '↩':
      return isApple ? '↩' : 'Enter';

    case 'tab':
    case '⇥':
      return 'Tab';

    case 'backspace':
    case 'delete':
    case '⌫':
      return isApple ? '⌫' : 'Del';

    case 'up':
    case 'arrowup':
      return '↑';

    case 'down':
    case 'arrowdown':
      return '↓';

    case 'left':
    case 'arrowleft':
      return '←';

    case 'right':
    case 'arrowright':
      return '→';

    default:
      // Single character or custom label
      return trimmed.length === 1 ? trimmed.toUpperCase() : trimmed;
  }
}

/**
 * Splits a shortcut string (e.g. "⌘K", "Ctrl+K", "Shift + ?", "1", "/")
 * into an array of platform-formatted key tokens.
 */
export function parseShortcutString(
  shortcut: string,
  isApple = isApplePlatform(),
): string[] {
  if (!shortcut || !shortcut.trim()) return [];
  const raw = shortcut.trim();

  // If separated by '+' or '-', split on separator
  if (raw.includes('+')) {
    return raw
      .split('+')
      .map((k) => k.trim())
      .filter(Boolean)
      .map((k) => formatShortcutKey(k, isApple));
  }

  // Handle common Mac combination patterns like "⌘K", "⌥⌘P", "⇧⌘F"
  if (/^[⌘⌥⇧⌃]+[A-Za-z0-9]$/.test(raw)) {
    const modifierSymbols = raw.slice(0, -1).split('');
    const lastKey = raw.slice(-1);
    return [
      ...modifierSymbols.map((m) => formatShortcutKey(m, isApple)),
      formatShortcutKey(lastKey, isApple),
    ];
  }

  // Handle CtrlK or AltK without plus
  const wordPrefixMatch = raw.match(/^(ctrl|cmd|meta|alt|shift)([a-z0-9])$/i);
  if (wordPrefixMatch) {
    return [
      formatShortcutKey(wordPrefixMatch[1], isApple),
      formatShortcutKey(wordPrefixMatch[2], isApple),
    ];
  }

  // Single key token
  return [formatShortcutKey(raw, isApple)];
}

// Module-level cache to remember if physical keyboard activity was detected in this session
let physicalKeyboardDetected = false;

if (typeof window !== 'undefined') {
  const onInitialKey = (e: KeyboardEvent) => {
    // Ignore virtual keyboard synthetic events where key is 'Unidentified' or keycode is 229
    if (e.key && e.key !== 'Unidentified' && e.keyCode !== 229) {
      physicalKeyboardDetected = true;
      window.removeEventListener('keydown', onInitialKey, true);
    }
  };
  window.addEventListener('keydown', onInitialKey, true);
}

/**
 * Evaluates whether the current device supports keyboard shortcuts.
 * Returns true for desktops, laptops, fine-pointer devices, or devices with an external keyboard.
 * Returns false for touch-only smartphones and touch tablets without physical keyboards.
 */
export function canDeviceSupportKeyboardShortcuts(): boolean {
  if (typeof window === 'undefined') return true;

  // If physical keyboard was already pressed in this session, support is verified
  if (physicalKeyboardDetected) return true;

  // Native mobile app on phone without keyboard
  if (isNativeMobileEnvironment()) {
    // Only enabled if physical keyboard was pressed
    return physicalKeyboardDetected;
  }

  // Pure touch-only mobile viewport check (coarse pointer, no hover, mobile screen width)
  const isTouchPhone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse) and (hover: none)').matches &&
    window.innerWidth < 768;

  if (isTouchPhone) {
    return false;
  }

  // Fine pointer (mouse/trackpad) or desktop viewports support keyboard shortcuts
  const isFinePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  return isFinePointer || window.innerWidth >= 1024;
}

/**
 * Reactive hook to determine if keyboard shortcuts should be displayed and active.
 */
export function useSupportsKeyboardShortcuts(): boolean {
  const [supported, setSupported] = useState<boolean>(() => canDeviceSupportKeyboardShortcuts());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // If already confirmed by physical keypress, keep true
    if (physicalKeyboardDetected) {
      setSupported(true);
      return;
    }

    const update = () => {
      setSupported(canDeviceSupportKeyboardShortcuts());
    };

    update();

    const onKey = (e: KeyboardEvent) => {
      if (e.key && e.key !== 'Unidentified' && e.keyCode !== 229) {
        physicalKeyboardDetected = true;
        setSupported(true);
      }
    };

    window.addEventListener('keydown', onKey, true);

    const mqlHover = typeof window.matchMedia === 'function' ? window.matchMedia('(hover: hover)') : null;
    const mqlPointer = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: fine)') : null;

    mqlHover?.addEventListener('change', update);
    mqlPointer?.addEventListener('change', update);
    window.addEventListener('resize', update);

    return () => {
      window.removeEventListener('keydown', onKey, true);
      mqlHover?.removeEventListener('change', update);
      mqlPointer?.removeEventListener('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return supported;
}
