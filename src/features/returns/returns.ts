/**
 * What a craft gives back: per item, per hour of work, and how soon. A sum
 * over whole batches, each with all its cost and work, so a rate never
 * takes the good half of one. Stock still for sale counts at the low end
 * (Settings → Projections) of what it would go for now (`useLowEnd`): with
 * only its cost counted a young batch reads as a loss, and left out, the
 * slow half of a batch flatters the rest. Checked on the 12 priced batches of
 * December 2026 that had sold out: a day after the last listing it came
 * within 0.21 div an item of the end result and leaned neither way; half the
 * price first asked, used before, sat 0.27 too high. Pure.
 */
import type { Batch, Item } from "@/domain/batch";
import { itemActive, itemProfit, itemTotalCost } from "@/domain/item";
import { median, quantile } from "@/domain/stats";
import { currentExpected } from "@/features/items/expected";
import type { PriceNow } from "@/features/repricing/slide";
import { daysToSell, itemAgeDays } from "@/features/summary/profit";
import type { Span } from "@/features/timing/phases";

/** Sales it takes before a craft's figures say more than luck. */
export const ENOUGH_SALES = 5;
/** How long after listing the money in hand is read, in days: 12 hours to a week. */
const IN_HAND_DAYS = [0.5, 1, 3, 7] as const;
/** Items that must have been up that long before the reading says anything. */
const ENOUGH_LISTED = 5;

/** What an item makes: its sale, or the low end of its price now, less its cost. No price yet: the cost alone. */
export function itemMakes(item: Item, lowEnd: PriceNow): number {
  return itemProfit(item) ?? (lowEnd(item) ?? 0) - itemTotalCost(item);
}

/** One batch: what went in, what it makes, how long it took. */
export interface BatchReturn {
  batch: Batch;
  items: Item[];
  cost: number;
  makes: number;
  /** Worked time (`timing/phases.ts`), in all and as it was spent. */
  ms: number;
  spans: readonly Span[];
  /** An item is priced or sold: it counts. Before that it has only cost, and says nothing. */
  counts: boolean;
}

export function batchReturn(
  batch: Batch,
  items: Item[],
  spans: readonly Span[],
  lowEnd: PriceNow,
): BatchReturn {
  return {
    batch,
    items,
    ms: spans.reduce((n, s) => n + s.ms, 0),
    spans,
    cost: items.reduce((n, i) => n + itemTotalCost(i), 0),
    makes: items.reduce((n, i) => n + itemMakes(i, lowEnd), 0),
    counts: items.some((i) => i.sale || currentExpected(i)),
  };
}

/** What sold items made, read several ways: a few hits move the average, not the usual. */
export interface SalesStats {
  sales: number;
  average: number;
  /** The median: half made more. */
  usual: number;
  /** One sale in ten made more. */
  topTenth: number;
  /** Share of sales above their cost, and what those made on average. */
  pays: number;
  whenPays: number | undefined;
  best: number;
}

/** Undefined before the first sale. */
export function salesStats(items: Iterable<Item>): SalesStats | undefined {
  const made: number[] = [];
  for (const i of items) if (i.sale) made.push(itemProfit(i) ?? 0);
  if (made.length === 0) return undefined;
  const mean = (xs: number[]) => xs.reduce((n, x) => n + x, 0) / xs.length;
  const paid = made.filter((x) => x > 0);
  return {
    sales: made.length,
    average: mean(made),
    usual: median(made) ?? 0,
    topTenth: quantile(made, 0.9) ?? 0,
    pays: paid.length / made.length,
    whenPays: paid.length > 0 ? mean(paid) : undefined,
    best: Math.max(...made),
  };
}

/**
 * Profit in hand per item, so many days after listing: every item's cost is
 * out from the start, each sale brings its revenue in at the age it sold.
 * An item listed yesterday says nothing about the third day, so each sale
 * is shared among the items listed at least as long as it took. That keeps
 * a young batch from dragging the later days down, and the reading can only
 * rise from one day to the next. Undefined where too few have waited so long.
 */
export function inHand(items: readonly Item[], now = Date.now()): Array<number | undefined> {
  if (items.length === 0) return IN_HAND_DAYS.map(() => undefined);
  const cost = items.reduce((n, i) => n + itemTotalCost(i), 0) / items.length;
  const listed = items.map((i) => itemAgeDays(i, now)).sort((a, b) => a - b);
  const sales = items
    .flatMap((i) => (i.sale ? [{ days: daysToSell(i) ?? 0, divine: i.sale.price.divine }] : []))
    .sort((a, b) => a.days - b.days);
  let younger = 0;
  let next = 0;
  let got = 0;
  /** Items listed `days` ago or longer; asked with ever longer days. */
  const listedFor = (days: number) => {
    while (younger < listed.length && (listed[younger] ?? 0) < days) younger++;
    return listed.length - younger;
  };
  return IN_HAND_DAYS.map((days) => {
    for (let s = sales[next]; s && s.days <= days; s = sales[++next])
      got += s.divine / Math.max(1, listedFor(s.days));
    return listedFor(days) >= ENOUGH_LISTED ? got - cost : undefined;
  });
}

/** One row: a variant, a craft, or a single batch. */
export interface ReturnsRow {
  key: string;
  /** Newest first. */
  batches: BatchReturn[];
  items: number;
  sold: number;
  forSale: number;
  /** Of those, without a price yet: they count as cost alone. */
  unpriced: number;
  cost: number;
  makes: number;
  perItem: number;
  /** Undefined without worked time to divide by. */
  perHour: number | undefined;
  stats: SalesStats | undefined;
  inHand: Array<number | undefined>;
  /** Too few sales yet to go by. */
  early: boolean;
  /** The median batch: what goes in, what it makes, how long it takes. */
  typical: { cost: number; makes: number; ms: number };
}

const HOUR_MS = 3_600_000;

/** `batches` that count, as one row; undefined when none does. */
export function returnsRow(
  key: string,
  batches: readonly BatchReturn[],
  now = Date.now(),
): ReturnsRow | undefined {
  const counted = batches
    .filter((b) => b.counts)
    .sort((a, b) => b.batch.createdAt.localeCompare(a.batch.createdAt));
  if (counted.length === 0) return undefined;
  const items = counted.flatMap((b) => b.items);
  const total = (of: (b: BatchReturn) => number) => counted.reduce((n, b) => n + of(b), 0);
  const typical = (of: (b: BatchReturn) => number) => median(counted.map(of)) ?? 0;
  const makes = total((b) => b.makes);
  const ms = total((b) => b.ms);
  const stats = salesStats(items);
  const waiting = items.filter(itemActive);
  return {
    key,
    batches: counted,
    items: items.length,
    sold: stats?.sales ?? 0,
    forSale: waiting.length,
    unpriced: waiting.filter((i) => !currentExpected(i)).length,
    cost: total((b) => b.cost),
    makes,
    perItem: makes / items.length,
    perHour: ms > 0 ? makes / (ms / HOUR_MS) : undefined,
    stats,
    inHand: inHand(items, now),
    early: (stats?.sales ?? 0) < ENOUGH_SALES,
    typical: {
      cost: typical((b) => b.cost),
      makes: typical((b) => b.makes),
      ms: typical((b) => b.ms),
    },
  };
}

/** Batches split by `keyOf`, one row each, those with nothing to count left out. */
export function returnsRows(
  batches: readonly BatchReturn[],
  keyOf: (b: Batch) => string,
  now = Date.now(),
): ReturnsRow[] {
  const groups = new Map<string, BatchReturn[]>();
  for (const b of batches) {
    const key = keyOf(b.batch);
    const group = groups.get(key);
    if (group) group.push(b);
    else groups.set(key, [b]);
  }
  return [...groups].flatMap(([key, group]) => returnsRow(key, group, now) ?? []);
}
