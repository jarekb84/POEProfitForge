/**
 * The unsold stock laid out as it lies in the merchant tabs: a shelf per
 * kind of item, in it columns by price, cheapest on the left, names in
 * order within a column. Hovering an item in the game says about which
 * column, so a name is found among a few, not all. The columns follow the
 * stock: none holds more than ten, and where prices crowd together they are
 * cut finer. Pure; RepriceView.tsx draws it.
 */
import type { Item } from "@/domain/batch";
import { displayName } from "@/domain/item-text/types";
import { CHAOS, type CurrencyName, DIVINE, EXALTED, type Money } from "@/domain/money";

/** The most items in a column: what a glance can take in. */
const MOST = 10;
/** A shelf spreads over at least this many columns, as long as one with over `FEW` items is left to cut. */
const SPREAD = 6;
const FEW = 5;

/** Where columns start out, per currency, before the stock is looked at. */
const EDGES: ReadonlyArray<readonly [CurrencyName, readonly number[]]> = [
  [EXALTED, []],
  [CHAOS, [10, 20, 50]],
  [DIVINE, [10, 30, 50, 100]],
];

export interface Column {
  key: string;
  label: string;
  currency: CurrencyName;
  items: Item[];
}

/** One line of a shelf: the headings of some columns, or one tile from each of them. */
export type ShelfRow =
  | { kind: "heads"; key: string; heads: Column[] }
  | { kind: "tiles"; key: string; tiles: Array<Item | undefined> };

/** What kind of item it is ("Rings"): a merchant tab of its own. */
export const kindOf = (i: Item): string => i.result?.itemClass ?? i.base.itemClass ?? "Other";

interface Priced {
  item: Item;
  amount: number;
}
/** Prices from `from` up to, not including, `to`. */
interface Range {
  from: number;
  to: number | undefined;
  currency: CurrencyName;
  list: Priced[];
}

/** The columns for one kind's items, cheap to dear. `priceOf` is the price an item is filed under. */
export function shelfColumns(items: readonly Item[], priceOf: (i: Item) => Money): Column[] {
  const ranges = EDGES.flatMap(([currency, edges]): Range[] => {
    const list = items.flatMap((item) => {
      const price = priceOf(item);
      // Another currency goes with the exalts: it is rare, and worth little.
      const own = EDGES.some(([c]) => c === price.currency) ? price.currency : EXALTED;
      return own === currency ? [{ item, amount: price.amount }] : [];
    });
    return [0, ...edges].map((from, n) => {
      const to = edges[n];
      const inside = (p: Priced) => p.amount >= from && (to === undefined || p.amount < to);
      return { from, to, currency, list: list.filter(inside) };
    });
  }).filter((r) => r.list.length > 0);

  for (;;) {
    // The fullest one that can be cut, while it is too full or the shelf too bunched up.
    const [at, cut] = ranges.reduce<[number, Range[] | undefined]>(
      (best, r, n) => {
        const over = ranges.length < SPREAD ? FEW : MOST;
        if (r.list.length <= Math.max(over, ranges[best[0]]?.list.length ?? 0)) return best;
        const halves = halved(r);
        return halves ? [n, halves] : best;
      },
      [-1, undefined],
    );
    if (!cut) break;
    ranges.splice(at, 1, ...cut);
  }
  return ranges.flatMap(columnsOf);
}

/** A price one thinks in makes the better edge: it may split the items this much less evenly. */
const unroundness = (amount: number) => (amount % 10 === 0 ? 0 : amount % 5 === 0 ? 1.5 : 3);

/** Cut in two about its middle item, at a round price where there is one; undefined when all ask the same. */
function halved(r: Range): [Range, Range] | undefined {
  const least = Math.min(...r.list.map((p) => p.amount));
  const edges = [...new Set(r.list.map((p) => p.amount))].filter((a) => a > least);
  const score = (edge: number) =>
    Math.abs(r.list.length - 2 * r.list.filter((p) => p.amount < edge).length) + unroundness(edge);
  const edge = edges.sort((a, b) => score(a) - score(b) || a - b)[0];
  if (edge === undefined) return undefined;
  return [
    { ...r, to: edge, list: r.list.filter((p) => p.amount < edge) },
    { ...r, from: edge, list: r.list.filter((p) => p.amount >= edge) },
  ];
}

/** A range as its column; as several, by name, when more ask one price than a column holds. */
function columnsOf({ from, to, currency, list }: Range): Column[] {
  const items = list.map((p) => p.item).sort(byName);
  const price =
    from === 0 ? (to === undefined ? "any" : `under ${to}`) : to ? `${from}–${to}` : `${from} up`;
  const count = Math.ceil(items.length / MOST);
  const each = Math.ceil(items.length / count);
  return Array.from({ length: count }, (_, n) => {
    const part = items.slice(n * each, (n + 1) * each);
    const names = count > 1 ? ` · ${initial(part[0])}–${initial(part.at(-1))}` : "";
    return { key: `${currency} ${from} ${n}`, label: price + names, currency, items: part };
  });
}

const nameOf = (i: Item) => displayName(i.result ?? i.base);
const initial = (i: Item | undefined) => (i ? nameOf(i).slice(0, 2) : "");
const byName = (a: Item, b: Item) => nameOf(a).localeCompare(nameOf(b)) || a.id.localeCompare(b.id);

/** The columns as lines of a list. `tracks` fit side by side; the rest go on under them, still cheap to dear. */
export function shelfRows(columns: readonly Column[], tracks: number): ShelfRow[] {
  const rows: ShelfRow[] = [];
  for (let n = 0; n < columns.length; n += tracks) {
    const heads = columns.slice(n, n + tracks);
    const key = heads[0]?.key ?? "";
    rows.push({ kind: "heads", key, heads });
    for (let r = 0; r < Math.max(...heads.map((c) => c.items.length)); r++)
      rows.push({ kind: "tiles", key: `${key} ${r}`, tiles: heads.map((c) => c.items[r]) });
  }
  return rows;
}
