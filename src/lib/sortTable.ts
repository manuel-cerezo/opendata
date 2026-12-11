// Sorting of the tables that repeat the map for screen readers and keyboards.

/** As `aria-sort` names them. */
export type SortDirection = "ascending" | "descending";

/** What a column sorts by. `null` is a missing value: always last, whichever the direction. */
export type SortValue = string | number | null;

export interface SortState {
  column: string;
  direction: SortDirection;
}

const collator = new Intl.Collator("es-ES", { sensitivity: "base", numeric: true });

function compare(a: SortValue, b: SortValue): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a), String(b));
}

/** A sorted copy. Equal values keep their order, and missing ones go to the end. */
export function sortRows<T>(rows: readonly T[], value: (row: T) => SortValue, direction: SortDirection): T[] {
  const sign = direction === "ascending" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, key: value(row) }))
    .sort((a, b) => {
      if (a.key === null || b.key === null) {
        if (a.key === b.key) return a.index - b.index;
        return a.key === null ? 1 : -1;
      }
      return sign * compare(a.key, b.key) || a.index - b.index;
    })
    .map(({ row }) => row);
}

/** After a click on a column: the other direction if it was already sorted by it, otherwise its first one. */
export function nextSort(current: SortState | null, column: string, first: SortDirection): SortState {
  if (current?.column !== column) return { column, direction: first };
  return { column, direction: current.direction === "ascending" ? "descending" : "ascending" };
}

/** "de mayor a menor", for numbers, or "de la A a la Z", for names. */
export function directionText(direction: SortDirection, numeric: boolean): string {
  if (numeric) return direction === "ascending" ? "de menor a mayor" : "de mayor a menor";
  return direction === "ascending" ? "de la A a la Z" : "de la Z a la A";
}
