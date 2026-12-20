import { useMemo, useState, type ReactNode } from "react";
import { directionText, nextSort, sortRows, type SortDirection, type SortState, type SortValue } from "@/lib/sortTable";

export interface Column<T> {
  key: string;
  label: string;
  /** What the column sorts by. */
  value: (row: T) => SortValue;
  /** What the cell shows; the value itself if left out. */
  render?: (row: T) => ReactNode;
  /** Right-aligned, with tabular figures, and sorted from the largest first. */
  numeric?: boolean;
}

interface Props<T> {
  /** Says what the table is, with its source and date. */
  caption: ReactNode;
  columns: Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string | number;
  initialSort?: SortState;
  /** A row of totals, outside the sorting. */
  footer?: ReactNode;
}

/**
 * A table whose columns sort with the buttons of their headers. The first column
 * names each row and stays in place when narrow screens scroll it sideways,
 * inside its own box.
 */
export function SortableTable<T>({ caption, columns, rows, rowKey, initialSort, footer }: Props<T>) {
  const [sort, setSort] = useState<SortState | null>(initialSort ?? null);
  // Only after a click: aria-sort already tells the first one.
  const [announcement, setAnnouncement] = useState("");
  const sorted = useMemo(() => {
    const column = columns.find((c) => c.key === sort?.column);
    return column && sort ? sortRows(rows, column.value, sort.direction) : rows;
  }, [columns, rows, sort]);

  function sortBy(column: Column<T>) {
    const next = nextSort(sort, column.key, column.numeric ? "descending" : "ascending");
    setSort(next);
    setAnnouncement(`Ordenada por ${column.label.toLowerCase()}, ${directionText(next.direction, !!column.numeric)}.`);
  }

  return (
    <div className="flex min-h-0 flex-col">
      {/* The caption, outside the box that scrolls sideways; screen readers have the real one. */}
      <div aria-hidden="true" className="px-4 pb-3">
        {caption}
      </div>
      <div className="sv-scrollbar--thin min-h-0 overflow-auto overscroll-contain">
        {/* Savia's table (sv-table). Separate borders, so that the sticky header and first column keep theirs. */}
        <table className="sv-table border-separate border-spacing-0">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-20 bg-background">
            <tr>
              {columns.map((column, i) => {
                const direction: SortDirection | undefined = sort?.column === column.key ? sort.direction : undefined;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={direction}
                    className={`bg-background p-0 ${column.numeric ? "sv-table__num" : ""} ${i === 0 ? "sticky left-0 z-10" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => sortBy(column)}
                      className={`sv-table__sort min-h-11 w-full px-2 py-1 focus-visible:-outline-offset-2 ${i === 0 ? "pl-4" : ""} ${i === columns.length - 1 ? "pr-4" : ""}`}
                    >
                      {column.label}
                      <SortIcon />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((column, i) => {
                  const content = column.render ? column.render(row) : column.value(row);
                  const cell = `px-2 ${column.numeric ? "sv-table__num whitespace-nowrap" : ""} ${i === columns.length - 1 ? "pr-4" : ""}`;
                  return i === 0 ? (
                    // Sticky, so it needs its own background, also under the pointer.
                    <th key={column.key} scope="row" className={`sticky left-0 bg-background pl-4 [tr:hover>&]:bg-surface ${cell}`}>
                      {content}
                    </th>
                  ) : (
                    <td key={column.key} className={cell}>
                      {content}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          {footer && <tfoot className="font-medium">{footer}</tfoot>}
        </table>
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

/** Savia's sort icon: two chevrons; aria-sort on the header turns off the one that doesn't apply. */
function SortIcon() {
  return (
    <svg className="sv-table__sort-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M3.5 4.5 6 2l2.5 2.5" />
      <path d="M3.5 7.5 6 10l2.5-2.5" />
    </svg>
  );
}

/** A cell of the totals row, aligned like the column above it. */
export function FooterCell({ children, numeric = false, first = false }: { children?: ReactNode; numeric?: boolean; first?: boolean }) {
  if (first) {
    return (
      <th scope="row" className="sticky left-0 border-t border-border-strong bg-background px-2 py-2 pl-4 text-left font-medium">
        {children}
      </th>
    );
  }
  return (
    <td className={`border-t border-border-strong px-2 py-2 last:pr-4 ${numeric ? "sv-table__num whitespace-nowrap" : "text-left"}`}>
      {children}
    </td>
  );
}
