import React from 'react';

/* ============================================================================
   DataTable — Single-Elevation Compact Table Primitive
   Enforces tabular numerals, adaptive cell density, grouped sections, and scroll.
   ============================================================================ */
export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: 'left' | 'right' | 'center';
  numeric?: boolean;
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface DataTableSection<T> {
  key: string;
  title: React.ReactNode;
  tone?: 'accent' | 'muted';
  rows: ReadonlyArray<T>;
}

export interface DataTableProps<T> {
  columns: ReadonlyArray<DataTableColumn<T>>;
  rows?: ReadonlyArray<T>;
  sections?: ReadonlyArray<DataTableSection<T>>;
  getRowKey: (row: T, index: number) => string;
  caption?: string;
  emptyState?: React.ReactNode;
  compact?: boolean;
  framed?: boolean;
  minWidthClass?: string;
  className?: string;
  rowClassName?: (row: T, index: number) => string;
}

const ALIGN_CLASSES: Record<'left' | 'right' | 'center', string> = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

export function DataTable<T>({
  columns,
  rows = [],
  sections,
  getRowKey,
  caption,
  emptyState,
  compact = true,
  framed = true,
  minWidthClass = 'min-w-full',
  className = '',
  rowClassName,
}: DataTableProps<T>) {
  const totalCount = sections
    ? sections.reduce((sum, sec) => sum + sec.rows.length, 0)
    : rows.length;

  if (totalCount === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  const cellPadClass = compact
    ? 'px-2.5 sm:px-3 py-[var(--ds-table-cell-py)]'
    : 'px-3 py-2.5';

  const renderRows = (list: ReadonlyArray<T>) =>
    list.map((row, rowIdx) => (
      <tr
        key={getRowKey(row, rowIdx)}
        className={`hover:bg-subtle/35 transition-colors ${rowClassName?.(row, rowIdx) ?? ''}`}
      >
        {columns.map((col) => (
          <td
            key={col.key}
            className={`${cellPadClass} ${ALIGN_CLASSES[col.align ?? 'left']} align-top ${
              col.numeric ? 'tabular-nums' : ''
            } ${col.cellClassName ?? ''}`}
          >
            {col.render(row, rowIdx)}
          </td>
        ))}
      </tr>
    ));

  return (
    <div
      className={`min-w-0 overflow-x-auto ds-scrollbar ${
        framed ? 'rounded-[var(--ds-radius-control)] border border-hairline bg-surface' : ''
      } ${className}`}
    >
      <table className={`w-full border-collapse text-xs ${minWidthClass}`}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-hairline bg-subtle/45">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`${cellPadClass} ${ALIGN_CLASSES[col.align ?? 'left']} type-micro font-semibold text-ink-muted whitespace-nowrap ${
                  col.headerClassName ?? ''
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {sections
            ? sections
                .filter((sec) => sec.rows.length > 0)
                .map((sec) => (
                  <React.Fragment key={sec.key}>
                    <tr className="bg-subtle/40">
                      <td
                        colSpan={columns.length}
                        className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold ${
                          sec.tone === 'accent' ? 'text-accent' : 'text-ink-muted'
                        }`}
                      >
                        {sec.title}
                      </td>
                    </tr>
                    {renderRows(sec.rows)}
                  </React.Fragment>
                ))
            : renderRows(rows)}
        </tbody>
      </table>
    </div>
  );
}
