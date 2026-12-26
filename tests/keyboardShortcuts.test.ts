import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  formatShortcutKey,
  parseShortcutString,
} from '../src/utils/keyboardShortcuts';

test('formatShortcutKey normalizes modifier keys accurately for Apple vs Windows/Linux', () => {
  // Apple platform
  assert.equal(formatShortcutKey('cmd', true), '⌘');
  assert.equal(formatShortcutKey('command', true), '⌘');
  assert.equal(formatShortcutKey('meta', true), '⌘');
  assert.equal(formatShortcutKey('⌘', true), '⌘');
  assert.equal(formatShortcutKey('ctrl', true), '⌘');
  assert.equal(formatShortcutKey('alt', true), '⌥');
  assert.equal(formatShortcutKey('option', true), '⌥');
  assert.equal(formatShortcutKey('shift', true), '⇧');
  assert.equal(formatShortcutKey('enter', true), '↩');
  assert.equal(formatShortcutKey('backspace', true), '⌫');

  // Windows / Linux platform
  assert.equal(formatShortcutKey('cmd', false), 'Ctrl');
  assert.equal(formatShortcutKey('command', false), 'Ctrl');
  assert.equal(formatShortcutKey('meta', false), 'Ctrl');
  assert.equal(formatShortcutKey('⌘', false), 'Ctrl');
  assert.equal(formatShortcutKey('ctrl', false), 'Ctrl');
  assert.equal(formatShortcutKey('alt', false), 'Alt');
  assert.equal(formatShortcutKey('option', false), 'Alt');
  assert.equal(formatShortcutKey('shift', false), 'Shift');
  assert.equal(formatShortcutKey('enter', false), 'Enter');
  assert.equal(formatShortcutKey('backspace', false), 'Del');

  // Universal keys
  assert.equal(formatShortcutKey('esc', true), 'Esc');
  assert.equal(formatShortcutKey('esc', false), 'Esc');
  assert.equal(formatShortcutKey('space', true), 'Space');
  assert.equal(formatShortcutKey('tab', true), 'Tab');
  assert.equal(formatShortcutKey('1', true), '1');
  assert.equal(formatShortcutKey('k', true), 'K');
  assert.equal(formatShortcutKey('/', true), '/');
  assert.equal(formatShortcutKey('?', true), '?');
  assert.equal(formatShortcutKey('[', true), '[');
  assert.equal(formatShortcutKey('arrowup', true), '↑');
  assert.equal(formatShortcutKey('arrowdown', true), '↓');
  assert.equal(formatShortcutKey('arrowleft', true), '←');
  assert.equal(formatShortcutKey('arrowright', true), '→');
});

test('parseShortcutString parses single and compound shortcuts into platform-accurate key tokens', () => {
  // Apple: ⌘K -> ['⌘', 'K']
  assert.deepEqual(parseShortcutString('⌘K', true), ['⌘', 'K']);
  // Windows: ⌘K -> ['Ctrl', 'K']
  assert.deepEqual(parseShortcutString('⌘K', false), ['Ctrl', 'K']);

  // Apple: Ctrl+K -> ['⌘', 'K']
  assert.deepEqual(parseShortcutString('Ctrl+K', true), ['⌘', 'K']);
  // Windows: Ctrl+K -> ['Ctrl', 'K']
  assert.deepEqual(parseShortcutString('Ctrl+K', false), ['Ctrl', 'K']);

  // Multi-key with Shift
  assert.deepEqual(parseShortcutString('Ctrl + Shift + P', true), ['⌘', '⇧', 'P']);
  assert.deepEqual(parseShortcutString('Ctrl + Shift + P', false), ['Ctrl', 'Shift', 'P']);
  assert.deepEqual(parseShortcutString('Shift+?', true), ['⇧', '?']);
  assert.deepEqual(parseShortcutString('Shift+?', false), ['Shift', '?']);

  // Single keys
  assert.deepEqual(parseShortcutString('1', true), ['1']);
  assert.deepEqual(parseShortcutString('7', false), ['7']);
  assert.deepEqual(parseShortcutString('/', true), ['/']);
  assert.deepEqual(parseShortcutString('t', true), ['T']);
  assert.deepEqual(parseShortcutString('Space', true), ['Space']);
  assert.deepEqual(parseShortcutString('', true), []);
});

test('AppTopBar and DesktopSidebar use standard KeyboardShortcut component', () => {
  const topBarSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/navigation/AppTopBar.tsx'),
    'utf8',
  );
  assert.ok(topBarSource.includes('KeyboardShortcut'));
  assert.ok(topBarSource.includes('shortcut="⌘K"'));
  assert.equal(topBarSource.includes('<Kbd size="sm" tone="subtle">'), false);

  const sidebarSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/navigation/DesktopSidebar.tsx'),
    'utf8',
  );
  assert.ok(sidebarSource.includes('KeyboardShortcut'));
  assert.ok(sidebarSource.includes('shortcut={item.shortcut}'));
  assert.equal(sidebarSource.includes('<Kbd\n                          size="xs"\n                          tone="plain"'), false);

  const tooltipSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ui/Tooltip.tsx'),
    'utf8',
  );
  assert.ok(tooltipSource.includes('KeyboardShortcut'));
  assert.ok(tooltipSource.includes('deviceOnly'));

  const cssSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/index.css'),
    'utf8',
  );
  assert.ok(cssSource.includes('.shortcut-device-adaptive'));
  assert.ok(cssSource.includes('@media (pointer: coarse) and (hover: none) and (max-width: 767px)'));
});
