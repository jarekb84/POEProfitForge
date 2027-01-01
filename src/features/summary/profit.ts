/**
 * Profit math over frozen figures. Costs use craft-time divines, revenue uses
 * sale-time divines; nothing here converts anything — that already happened
 * when the figures were frozen.
 */
import type { Item } from "@/domain/batch";
import { itemBaseCost, itemCraftCost, itemRevenue } from "@/domain/item";
import { ratio } from "@/domain/money";
import { currentExpected, firstExpected } from "@/features/items/expected";
import type { PriceNow } from "@/features/repricing/slide";

export interface ProfitLine {
  items: number;
  sold: number;
  /** Vendored for gold: cost sunk for good, no revenue. Not "unsold" — nothing is waiting. */
  scrapped: number;
  /** Cost of the scrapped items: a realized loss, already inside `cost`. */
  scrappedCost: number;
  /** Still to sell: neither sold nor scrapped. */
  unsold: number;
  baseCost: number;
  craftCost: number;
  cost: number;
  revenue: number;
  /** revenue − cost of every item, sold or not. Unsold stock is sunk until it sells. */
  profit: number;
  /** revenue / cost, undefined when cost is 0. */
  multiple: number | undefined;
  /** Average profit of the sold items alone, undefined before the first sale. What each made more closely: `salesStats`. */
  perSale: number | undefined;
  /** Average days from listing (`listedAt`) to sale, over sold items. */
  avgDaysToSell: number | undefined;
  /** Average days the unsold items have waited so far — how stale the stock is. */
  avgUnsoldAgeDays: number | undefined;
  /** Unsold items with an asking price, those prices' sum, and what those items cost. */
  priced: number;
  asking: number;
  /** What those items would go for now: the asking prices, slid by how long each has waited (`features/repricing/`). */
  askingNow: number;
  pricedCost: number;
  /** What the unsold items without an asking price cost: left out of the projection. */
  unpricedCost: number;
}

/** A projection's two ends, in divines. */
export interface ProjectedRange {
  /** Every priced item sells at `floor` of its price now. */
  low: number;
  /** Every priced item sells at its price now: the ceiling. */
  high: number;
}

/**
 * `base` plus the prices now, once at `floor` of them (0.5: half) and
 * once in full. Only the prices scale: what was paid is spent either
 * way, so the low end is never "half the profit" but half the sales.
 */
export function projectRange(base: number, askingNow: number, floor: number): ProjectedRange {
  return { low: base + askingNow * floor, high: base + askingNow };
}

/**
 * What the priced unsold items still make once sold: what they would go for
 * now, from `floor` of it up to all of it, less what those items cost. Sold
 * items are history and stay out; so do unpriced ones, until they have a
 * price. Undefined while none is priced.
 */
export function projectedProfit(line: ProfitLine, floor: number): ProjectedRange | undefined {
  return line.priced > 0 ? projectRange(-line.pricedCost, line.askingNow, floor) : undefined;
}

/**
 * Every figure of what happened is frozen. `priceNow` says what the unsold
 * stock would go for (`usePriceNow`; `atAsking` where no projection shows),
 * and `now` ages it.
 */
export function summarize(items: Iterable<Item>, priceNow: PriceNow, now = Date.now()): ProfitLine {
  const line: ProfitLine = {
    items: 0,
    sold: 0,
    scrapped: 0,
    scrappedCost: 0,
    unsold: 0,
    baseCost: 0,
    craftCost: 0,
    cost: 0,
    revenue: 0,
    profit: 0,
    multiple: undefined,
    perSale: undefined,
    avgDaysToSell: undefined,
    avgUnsoldAgeDays: undefined,
    priced: 0,
    asking: 0,
    askingNow: 0,
    pricedCost: 0,
    unpricedCost: 0,
  };
  let sellDays = 0;
  let unsoldDays = 0;
  let soldCost = 0;
  for (const it of items) {
    line.items++;
    const baseCost = itemBaseCost(it);
    const craftCost = itemCraftCost(it);
    line.baseCost += baseCost;
    line.craftCost += craftCost;
    const rev = itemRevenue(it);
    if (rev !== undefined) {
      line.sold++;
      line.revenue += rev;
      soldCost += baseCost + craftCost;
      const d = daysToSell(it);
      if (d !== undefined) sellDays += d;
    } else if (it.scrapped) {
      line.scrapped++;
      line.scrappedCost += baseCost + craftCost;
    } else {
      line.unsold++;
      unsoldDays += itemAgeDays(it, now);
      const ask = currentExpected(it);
      if (ask) {
        line.priced++;
        line.asking += ask.price.divine;
        line.askingNow += priceNow(it) ?? 0;
        line.pricedCost += baseCost + craftCost;
      } else {
        line.unpricedCost += baseCost + craftCost;
      }
    }
  }
  line.cost = line.baseCost + line.craftCost;
  line.profit = line.revenue - line.cost;
  line.multiple = ratio(line.revenue, line.cost);
  line.perSale = line.sold > 0 ? (line.revenue - soldCost) / line.sold : undefined;
  line.avgDaysToSell = line.sold > 0 ? sellDays / line.sold : undefined;
  line.avgUnsoldAgeDays = line.unsold > 0 ? unsoldDays / line.unsold : undefined;
  return line;
}

const DAY_MS = 86400000;

/**
 * When the item went up for sale, as near as the records tell: when its
 * first asking price was set (typed while listing it), else when its result
 * was captured, else when it was bought. An asking price typed in after the
 * sale says nothing about the listing and is passed over.
 */
export function listedAt(item: Item): string {
  const asked = firstExpected(item)?.at;
  if (asked && (!item.sale || asked <= item.sale.soldAt)) return asked;
  return item.resultCapturedAt ?? item.acquiredAt;
}

/** Days since the item was listed: for unsold stock, how long it has waited. */
export function itemAgeDays(item: Item, now = Date.now()): number {
  return (now - new Date(listedAt(item)).getTime()) / DAY_MS;
}

/** Days from listing to sale. None at all when it sold before it was priced here: that quick. */
export function daysToSell(item: Item): number | undefined {
  if (!item.sale) return undefined;
  return Math.max(0, daysBetween(listedAt(item), item.sale.soldAt));
}

/** Days from the last price cut to the sale; undefined when it sold at its first price. */
export function daysSinceReprice(item: Item): number | undefined {
  if (!item.sale) return undefined;
  const { soldAt } = item.sale;
  const last = item.expected?.slice(1).findLast((e) => e.at <= soldAt);
  return last && daysBetween(last.at, soldAt);
}

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;

/** Items split by `key`, in first-seen order. */
export function bucketBy<K>(items: Iterable<Item>, key: (i: Item) => K): Map<K, Item[]> {
  const buckets = new Map<K, Item[]>();
  for (const it of items) {
    const k = key(it);
    const arr = buckets.get(k);
    if (arr) arr.push(it);
    else buckets.set(k, [it]);
  }
  return buckets;
}

export function groupBy<K>(
  items: Iterable<Item>,
  key: (i: Item) => K,
  priceNow: PriceNow,
): Map<K, ProfitLine> {
  const out = new Map<K, ProfitLine>();
  for (const [k, arr] of bucketBy(items, key)) out.set(k, summarize(arr, priceNow));
  return out;
}

/**
 * When an item counts for over-time grouping: when it left play — sold, or
 * scrapped (a sale for nothing) — else when it was bought.
 */
export function itemWhen(item: Item): string {
  return item.sale?.soldAt ?? item.scrapped?.at ?? item.acquiredAt;
}

/**
 * Local calendar day ("2026-09-23") for daily grouping. Local, not UTC: a
 * day is the player's evening of trading, not Greenwich's.
 */
export function dayKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** ISO week key ("2026-W38") for over-time grouping, from the sale date or acquisition date. */
export function weekKey(iso: string): string {
  const d = new Date(iso);
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  const thursday = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day + 3),
  );
  const firstThursday = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 4));
  const week =
    1 +
    Math.round(
      ((thursday.getTime() - firstThursday.getTime()) / 86400000 -
        3 +
        ((firstThursday.getUTCDay() + 6) % 7)) /
        7,
    );
  return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
