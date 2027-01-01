/**
 * The unsold stock laid out as it lies in the merchant tabs: a shelf per
 * kind of item, in it columns by price, cheapest on the left, names in
 * order within a column. Hovering an item in the game says about which
 * column, so a name is found among a few, not all. The columns follow the
 * stock: where prices crowd together they are cut finer, down to five items
 * each, as long as the shelf has room for that many columns; short of it,
 * the smallest neighbours join first. Items at one and the same price stay
 * together. Pure; RepriceView.tsx draws it.
 */
import type { Item } from "@/domain/batch";
import { displayName } from "@/domain/item-text/types";
import { CHAOS, type CurrencyName, DIVINE, EXALTED, type Money } from "@/domain/money";

/** The most items in a column, as long as there is room for the columns that takes; then one more, and so on. */
const FEW = 5;
/** Columns in a merchant tab: never more, however wide the window. */
const WIDE = 12;
/** As many side by side as this, and the shelf keeps to one line; fewer, and it takes two. */
const ONE_LINE = 8;
/** What a column holds when all its items ask the same: past it they go on by name. */
const SAME = 10;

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

/** How many columns a shelf may have where `fit` go side by side. */
export const roomFor = (fit: number): number => Math.min(WIDE, fit >= ONE_LINE ? fit : fit * 2);

/** The columns for one kind's items, cheap to dear, up to `room` of them if it can be done. `priceOf` is the price an item is filed under. */
export function shelfColumns(
  items: readonly Item[],
  priceOf: (i: Item) => Money,
  room = WIDE,
): Column[] {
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

  for (let most = FEW; ; most++) {
    const cut = ranges.flatMap((r) => cutDown(r, most));
    const columns = joined(cut, most, room).flatMap(columnsOf);
    // Once a column may hold everything, nothing is left to join.
    if (columns.length <= room || most >= items.length) return columns;
  }
}

/** Neighbours in one currency as one range, the smallest first, until there are `room` or none together hold `most`. */
function joined(ranges: Range[], most: number, room: number): Range[] {
  const left = [...ranges];
  while (left.length > room) {
    const size = (n: number) => {
      const [a, b] = [left[n], left[n + 1]];
      const both = (a?.list.length ?? 0) + (b?.list.length ?? 0);
      return a?.currency === b?.currency && both <= most ? both : Infinity;
    };
    const pairs = left.slice(1).map((_, n) => n);
    const n = pairs.reduce((best, p) => (size(p) < size(best) ? p : best), 0);
    const [a, b] = [left[n], left[n + 1]];
    if (!a || !b || size(n) === Infinity) break;
    left.splice(n, 2, { ...a, to: b.to, list: [...a.list, ...b.list] });
  }
  return left;
}

/** A range in halves, and those again, until none holds over `most` or asks more than one price. */
function cutDown(r: Range, most: number): Range[] {
  const halves = r.list.length > most ? halved(r) : undefined;
  return halves ? halves.flatMap((h) => cutDown(h, most)) : [r];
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

/** A range as its column, named for its price when all ask the same; as several, by name, when that is too many. */
function columnsOf({ from, to, currency, list }: Range): Column[] {
  const items = list.map((p) => p.item).sort(byName);
  const [one, other] = new Set(list.map((p) => p.amount));
  const same = one !== undefined && other === undefined && list.length > 1;
  const price = same
    ? String(one)
    : from === 0
      ? to === undefined
        ? "any"
        : `under ${to}`
      : to
        ? `${from}–${to}`
        : `${from} up`;
  const count = same ? Math.ceil(items.length / SAME) : 1;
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

/** How many columns to put in a line where `fit` would go: lines of about one length, not a full one and a stray. */
export const perLine = (columns: number, fit: number): number =>
  Math.ceil(columns / Math.ceil(columns / fit)) || 1;

/** The columns as lines of a list, `fit` at most side by side, cheap to dear. */
export function shelfRows(columns: readonly Column[], fit: number): ShelfRow[] {
  const rows: ShelfRow[] = [];
  const tracks = perLine(columns.length, fit);
  for (let n = 0; n < columns.length; n += tracks) {
    const heads = columns.slice(n, n + tracks);
    const key = heads[0]?.key ?? "";
    rows.push({ kind: "heads", key, heads });
    for (let r = 0; r < Math.max(...heads.map((c) => c.items.length)); r++)
      rows.push({ kind: "tiles", key: `${key} ${r}`, tiles: heads.map((c) => c.items[r]) });
  }
  return rows;
}
