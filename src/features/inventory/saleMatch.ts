/**
 * Which tracked item each sale on the trade site's history was. The site
 * gives a name, a price and the exact time; items are matched by name, and
 * the price and time say whether it is that one or another of the same name
 * (random names do repeat). What is certain is applied; the rest is asked
 * about. Pure.
 */
import type { Item } from "@/domain/batch";
import type { TradeSale } from "@/domain/item-text/trade-history";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Money } from "@/domain/money";
import { currentExpected } from "@/features/items/expected";

/** A sale typed in within this long of the site's time, at the same price, is that sale. */
const SURE_MS = 12 * 3_600_000;

export interface SaleMatch {
  sale: TradeSale;
  item: Item;
}

export interface SaleCheck {
  sale: TradeSale;
  /** Items it may have been, likeliest first. */
  options: Item[];
}

export interface SalePlan {
  /** Still unsold here: sales to record. */
  record: SaleMatch[];
  /** Recorded here already, at about the right time: takes the site's. */
  retime: SaleMatch[];
  /** Has the site's time already. */
  settled: number;
  check: SaleCheck[];
  /** Nothing here has that name. */
  untracked: TradeSale[];
}

const latest = (it: Item): ParsedItem => it.result ?? it.base;
const nameKey = (name: string) => name.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/** The site puts a rare's or unique's base after its name; other items have only the one name. */
function itemKey(it: Item): string {
  const p = latest(it);
  return nameKey(p.name && p.baseType ? `${p.name} ${p.baseType}` : p.fullName);
}

const samePrice = (a: Money | undefined, b: Money) =>
  a !== undefined && a.amount === b.amount && a.currency === b.currency;

/** How long after the sale it was recorded here; negative when before. */
export const recordedLate = (it: Item, sale: TradeSale): number =>
  it.sale ? Date.parse(it.sale.soldAt) - Date.parse(sale.soldAt) : 0;

export function planSales(sales: readonly TradeSale[], items: Iterable<Item>): SalePlan {
  const plan: SalePlan = { record: [], retime: [], settled: 0, check: [], untracked: [] };
  const byName = new Map<string, Item[]>();
  for (const it of items) push(byName, itemKey(it), it);
  const sold = new Map<string, TradeSale[]>();
  for (const s of sales) push(sold, nameKey(s.item), s);
  for (const [name, group] of sold) planName(plan, group, byName.get(name) ?? []);
  return plan;
}

function push<T>(map: Map<string, T[]>, key: string, value: T) {
  const at = map.get(key);
  if (at) at.push(value);
  else map.set(key, [value]);
}

/** The sales and the items of one name; each item is at most one sale. */
function planName(plan: SalePlan, sales: TradeSale[], items: Item[]) {
  const taken = new Set<TradeSale | Item>();
  // Recorded already, the nearest in time first.
  const pairs = sales
    .flatMap((sale) =>
      items.map((item) => ({ sale, item, gap: Math.abs(recordedLate(item, sale)) })),
    )
    .filter(({ sale, item, gap }) =>
      item.sale?.exact ? gap === 0 : samePrice(item.sale?.price, sale.price) && gap <= SURE_MS,
    )
    .sort((a, b) => a.gap - b.gap);
  for (const { sale, item } of pairs) {
    if (taken.has(sale) || taken.has(item)) continue;
    taken.add(sale).add(item);
    if (item.sale?.exact) plan.settled++;
    else plan.retime.push({ sale, item });
  }

  const left = sales.filter((s) => !taken.has(s));
  const free = items.filter((it) => !taken.has(it));
  for (const sale of left) {
    const options = free.filter((it) => possible(it, sale)).sort(byLikelihood(sale));
    const only = left.length === 1 ? theOne(options, sale) : undefined;
    if (only) plan.record.push({ sale, item: only });
    else if (options.length > 0) plan.check.push({ sale, options });
    else plan.untracked.push(sale);
  }
}

/** Sold already at a time known exactly, or recorded long before this sale: another one of that name. */
const possible = (it: Item, sale: TradeSale): boolean =>
  !it.sale || (!it.sale.exact && recordedLate(it, sale) >= -SURE_MS);

const asks = (it: Item, sale: TradeSale) =>
  !it.sale && samePrice(currentExpected(it)?.price, sale.price);

/**
 * The item it must have been: a rare still for sale here when it sold, and
 * the only one of its name, or the only one at that price. Other rarities
 * share their names, so those are asked about.
 */
function theOne(options: Item[], sale: TradeSale): Item | undefined {
  const asking = options.filter((it) => asks(it, sale) || samePrice(it.sale?.price, sale.price));
  const it = options.length === 1 ? options[0] : asking.length === 1 ? asking[0] : undefined;
  const sure =
    it &&
    !it.sale &&
    !it.scrapped &&
    latest(it).rarity === "Rare" &&
    Date.parse(it.acquiredAt) <= Date.parse(sale.soldAt);
  return sure ? it : undefined;
}

function byLikelihood(sale: TradeSale) {
  const rank = (it: Item) =>
    asks(it, sale) || samePrice(it.sale?.price, sale.price) ? 0 : it.sale || it.scrapped ? 2 : 1;
  return (a: Item, b: Item) => rank(a) - rank(b);
}
