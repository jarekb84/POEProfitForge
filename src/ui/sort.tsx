// Click-to-sort columns: one column at a time, a click cycles first → reversed → the default order.
import { useMemo, useState } from "react";

/** A column's sort value per row; `undefined` (nothing to compare) always sorts last. */
export type SortValue = number | string | undefined;
export type Sorters<T, K extends string> = Record<K, (row: T) => SortValue>;
/** 1 ascending, -1 descending. */
export interface SortState<K extends string> {
  key: K;
  dir: 1 | -1;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/**
 * `rows` ordered by one column, stable: ties keep the incoming (default)
 * order. Each row's value is read once, not once per comparison.
 */
export function sortRows<T, K extends string>(
  rows: readonly T[],
  by: Sorters<T, K>,
  sort: SortState<K> | undefined,
): T[] {
  if (!sort) return [...rows];
  const get = by[sort.key];
  return rows
    .map((row, i) => ({ row, i, v: get(row) }))
    .sort((a, b) => {
      if (a.v === undefined || b.v === undefined)
        return a.v === b.v ? a.i - b.i : a.v === undefined ? 1 : -1;
      const c =
        typeof a.v === "number" && typeof b.v === "number"
          ? a.v - b.v
          : collator.compare(String(a.v), String(b.v));
      return sort.dir * c || a.i - b.i;
    })
    .map((x) => x.row);
}

/**
 * Sort state for one table. The first click on a column opens in its
 * natural direction — numbers highest first, text A→Z — the second reverses
 * it, the third returns to the default order.
 */
export function useSort<T, K extends string>(
  rows: readonly T[],
  by: Sorters<T, K>,
  /** The column it opens sorted by, when the default order is one of them. */
  initial?: SortState<K>,
) {
  const [sort, setSort] = useState<SortState<K> | undefined>(initial);
  const sorted = useMemo(() => sortRows(rows, by, sort), [rows, by, sort]);
  const toggle = (key: K) => {
    const first = naturalDir(rows, by[key]);
    const reversed: 1 | -1 = first === 1 ? -1 : 1;
    setSort((s) =>
      s?.key !== key ? { key, dir: first } : s.dir === first ? { key, dir: reversed } : undefined,
    );
  };
  return { sorted, sort, toggle };
}

/** Text reads A→Z; numbers read highest first. */
function naturalDir<T>(rows: readonly T[], get: (row: T) => SortValue): 1 | -1 {
  for (const row of rows) {
    const v = get(row);
    if (v !== undefined) return typeof v === "string" ? 1 : -1;
  }
  return -1;
}

/** A column heading that sorts. The arrow shows the direction: ▲ ascending, ▼ descending. */
export function SortHeader<K extends string>({
  label,
  column,
  sort,
  onSort,
  title,
}: {
  label: string;
  column: K;
  sort: SortState<K> | undefined;
  onSort: (key: K) => void;
  title?: string;
}) {
  const active = sort?.key === column;
  return (
    <button
      type="button"
      className={`th-sort ${active ? "th-sort--active" : ""}`}
      onClick={() => onSort(column)}
      title={title ? `${title} — click to sort` : "Click to sort"}
    >
      {label}
      {active && <span className="th-sort__arrow">{sort.dir === 1 ? "▲" : "▼"}</span>}
    </button>
  );
}
