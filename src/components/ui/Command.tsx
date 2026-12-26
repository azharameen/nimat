import React from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { KeyboardShortcut } from './KeyboardShortcut';

/* ============================================================================
   Command Kit — Domain-Pure Searchable Command List Primitives
   Powers CommandPalette and any future quick-jump / picker surface.
   ============================================================================ */
export interface CommandProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const Command: React.FC<CommandProps> = ({ className = '', children, ...rest }) => (
  <div className={`flex flex-col min-h-0 min-w-0 ${className}`} {...rest}>
    {children}
  </div>
);

export interface CommandInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  trailing?: React.ReactNode;
  bordered?: boolean;
}

export const CommandInput = React.forwardRef<HTMLInputElement, CommandInputProps>(
  ({ trailing, bordered = true, className = '', ...rest }, ref) => (
    <div
      className={`flex items-center gap-2.5 shrink-0 ${
        bordered ? 'px-3.5 py-2.5 border-b border-hairline' : ''
      }`}
    >
      <MagnifyingGlass className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
      <input
        ref={ref}
        type="text"
        className={`flex-1 min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none ${className}`}
        {...rest}
      />
      {trailing}
    </div>
  ),
);
CommandInput.displayName = 'CommandInput';

export interface CommandListProps extends React.HTMLAttributes<HTMLDivElement> {
  ariaLabel?: string;
}

export const CommandList: React.FC<CommandListProps> = ({
  ariaLabel = 'Commands',
  className = '',
  children,
  ...rest
}) => (
  <div
    role="listbox"
    aria-label={ariaLabel}
    className={`max-h-[58vh] overflow-y-auto px-2 py-2 space-y-2 ds-scrollbar ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export interface CommandGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  heading?: React.ReactNode;
}

export const CommandGroup: React.FC<CommandGroupProps> = ({
  heading,
  className = '',
  children,
  ...rest
}) => (
  <div role="group" className={`space-y-0.5 ${className}`} {...rest}>
    {heading && (
      <div className="px-2.5 pt-1 pb-1 type-micro font-semibold text-ink-muted">
        {heading}
      </div>
    )}
    {children}
  </div>
);

export interface CommandItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  icon?: React.ReactNode;
  description?: React.ReactNode;
  shortcut?: string;
  trailing?: React.ReactNode;
}

export const CommandItem: React.FC<CommandItemProps> = ({
  active = false,
  icon,
  description,
  shortcut,
  trailing,
  type = 'button',
  className = '',
  children,
  ...rest
}) => (
  <button
    type={type}
    role="option"
    aria-selected={active}
    className={`w-full min-h-[var(--ds-row-h)] px-2.5 py-2 rounded-[var(--ds-radius-control)] flex items-center gap-2.5 text-left transition-colors duration-100 focus:outline-none ${
      active ? 'bg-accent/10 text-ink' : 'hover:bg-subtle/70 text-ink'
    } ${className}`}
    {...rest}
  >
    {icon && (
      <span
        className={`shrink-0 flex items-center justify-center ${
          active ? 'text-accent' : 'text-ink-muted'
        }`}
        aria-hidden="true"
      >
        {icon}
      </span>
    )}
    <span className="min-w-0 flex-1">
      <span className={`block text-xs font-semibold truncate ${active ? 'text-accent' : 'text-ink'}`}>
        {children}
      </span>
      {description && (
        <span className="block type-micro truncate text-ink-muted">{description}</span>
      )}
    </span>
    {trailing}
    {shortcut && <KeyboardShortcut shortcut={shortcut} size="xs" tone="subtle" />}
  </button>
);

export const CommandEmpty: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div className={`py-8 px-4 text-center text-xs text-ink-muted ${className}`}>
    {children}
  </div>
);

export const CommandSeparator: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div role="separator" className={`my-1 h-px bg-hairline ${className}`} />
);

export const CommandShortcut: React.FC<{ keys: ReadonlyArray<string>; className?: string }> = ({
  keys,
  className = '',
}) => <KeyboardShortcut keys={keys} separator="" size="xs" tone="subtle" className={className} />;
