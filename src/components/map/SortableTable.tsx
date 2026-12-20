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
      <div className="min-h-0 overflow-auto overscroll-contain">
        <table className="w-full border-separate border-spacing-0 text-sm leading-snug">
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
                    className={`border-y border-foreground bg-background p-0 font-semibold ${column.numeric ? "text-right" : "text-left"} ${i === 0 ? "sticky left-0 z-10" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => sortBy(column)}
                      className={`inline-flex min-h-11 w-full items-center gap-1 px-2 py-1 whitespace-nowrap hover:bg-land focus-visible:-outline-offset-2 ${column.numeric ? "justify-end" : "justify-start"} ${i === 0 ? "pl-4" : ""} ${i === columns.length - 1 ? "pr-4" : ""}`}
                    >
                      {column.label}
                      <SortArrow direction={direction} />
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
                  const cell = `border-b border-border ${column.numeric ? "text-right tabular-nums whitespace-nowrap" : "text-left"}`;
                  return i === 0 ? (
                    <th key={column.key} scope="row" className={`sticky left-0 bg-background py-1.5 pr-2 pl-4 font-normal ${cell}`}>
                      {content}
                    </th>
                  ) : (
                    <td key={column.key} className={`py-1.5 pl-2 ${i === columns.length - 1 ? "pr-4" : "pr-2"} ${cell}`}>
                      {content}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          {footer && <tfoot className="font-semibold">{footer}</tfoot>}
        </table>
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

function SortArrow({ direction }: { direction?: SortDirection }) {
  return (
    <span aria-hidden="true" className={`w-3 text-xs ${direction ? "text-accent" : "text-muted opacity-60"}`}>
      {direction === "ascending" ? "▲" : direction === "descending" ? "▼" : "⇅"}
    </span>
  );
}

/** A cell of the totals row, aligned like the column above it. */
export function FooterCell({ children, numeric = false, first = false }: { children?: ReactNode; numeric?: boolean; first?: boolean }) {
  if (first) {
    return (
      <th scope="row" className="sticky left-0 border-t border-foreground bg-background py-2 pr-2 pl-4 text-left font-semibold">
        {children}
      </th>
    );
  }
  return <td className={`border-t border-foreground px-2 py-2 last:pr-4 ${numeric ? "text-right tabular-nums whitespace-nowrap" : "text-left"}`}>{children}</td>;
}
