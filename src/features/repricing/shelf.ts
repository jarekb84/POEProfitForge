/**
 * The unsold stock laid out as it lies in the merchant tabs: a section per
 * kind of item, in it columns by price, cheapest on the left, names in
 * order within a column. Hovering an item in the game says which section
 * and about which column, so a name is found among a few, not all. Pure;
 * RepriceView.tsx draws it.
 */
import type { Item } from "@/domain/batch";
import { displayName } from "@/domain/item-text/types";
import { CHAOS, type CurrencyName, DIVINE, EXALTED, type Money } from "@/domain/money";

/** Tiles in a column before the next one starts, like a tab's twelve rows, less what a glance can't take in. */
const DOWN = 10;

interface Bucket {
  key: string;
  label: string;
  currency: CurrencyName;
}

/** Column edges, per currency an item is priced in. */
const EDGES: ReadonlyArray<readonly [CurrencyName, readonly number[]]> = [
  [EXALTED, []],
  [CHAOS, [10, 20, 50]],
  [DIVINE, [10, 30, 50, 100]],
];
const BUCKETS: Bucket[] = EDGES.flatMap(([currency, edges]) =>
  [0, ...edges].map((from, i) => {
    const to = edges[i];
    const label =
      from === 0 ? (to === undefined ? "any" : `under ${to}`) : to ? `${from}–${to}` : `${from} up`;
    return { key: `${currency} ${i}`, label, currency };
  }),
);

/** Which column a price stands in. Another currency goes with the exalts: it is rare, and worth little. */
function bucketOf(price: Money): string {
  const [currency, edges] = EDGES.find(([c]) => c === price.currency) ?? [EXALTED, []];
  return `${currency} ${edges.filter((e) => price.amount >= e).length}`;
}

/** One line of the shelf: a section's heading, the headings of some columns, or one tile from each of them. */
export type ShelfRow =
  | { kind: "section"; key: string; name: string; items: Item[] }
  | { kind: "heads"; key: string; heads: Array<Bucket & { span: number }> }
  | { kind: "tiles"; key: string; tiles: Array<Item | undefined> };

/**
 * `tracks`: how many columns fit side by side; what doesn't goes on under
 * them, still cheap to dear. `priceOf` is the price an item is filed under.
 */
export function shelfRows(
  items: readonly Item[],
  tracks: number,
  priceOf: (i: Item) => Money,
): ShelfRow[] {
  const sections = new Map<string, Item[]>();
  for (const i of items) {
    const name = i.result?.itemClass ?? i.base.itemClass ?? "Other";
    sections.set(name, [...(sections.get(name) ?? []), i]);
  }
  // The most items first: the tab one opens first. Alphabetical among equals, so nothing trades places.
  return [...sections]
    .sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b))
    .flatMap(([name, list]) => [
      { kind: "section" as const, key: name, name, items: list },
      ...columns(name, list, tracks, priceOf),
    ]);
}

function columns(
  section: string,
  items: Item[],
  tracks: number,
  priceOf: (i: Item) => Money,
): ShelfRow[] {
  const filed = new Map<string, Item[]>();
  for (const i of items) {
    const key = bucketOf(priceOf(i));
    filed.set(key, [...(filed.get(key) ?? []), i]);
  }
  const rows: ShelfRow[] = [];
  let line: Array<{ bucket: Bucket; span: number; down: number; list: Item[] }> = [];
  const flush = () => {
    if (line.length === 0) return;
    const key = `${section} ${line[0]?.bucket.key}`;
    rows.push({ kind: "heads", key, heads: line.map((c) => ({ ...c.bucket, span: c.span })) });
    for (let r = 0; r < Math.max(...line.map((c) => c.down)); r++) {
      const tiles = line.flatMap((c) =>
        Array.from({ length: c.span }, (_, n) => (r < c.down ? c.list[n * c.down + r] : undefined)),
      );
      rows.push({ kind: "tiles", key: `${key} ${r}`, tiles });
    }
    line = [];
  };
  for (const bucket of BUCKETS) {
    const list = filed.get(bucket.key)?.sort(byName);
    if (!list) continue;
    const span = Math.min(tracks, Math.ceil(list.length / DOWN));
    if (line.reduce((n, c) => n + c.span, span) > tracks) flush();
    line.push({ bucket, span, down: Math.ceil(list.length / span), list });
  }
  flush();
  return rows;
}

const byName = (a: Item, b: Item) =>
  displayName(a.result ?? a.base).localeCompare(displayName(b.result ?? b.base)) ||
  a.id.localeCompare(b.id);
