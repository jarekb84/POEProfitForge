/**
 * What was expected against what happened: the unsold stock's projection
 * at its asking prices, and how sold items fared against the price first
 * asked. Pure, over frozen figures.
 */
import type { Item } from "@/domain/entities";
import { itemRevenue, itemTotalCost } from "@/domain/item";
import { currentExpected, saleVsExpected } from "@/features/items/expected";
import { type ProjectedRange, projectRange } from "./profit";

export interface Projection {
  /** Unsold items with an asking price, and their asking prices' sum. */
  priced: number;
  asking: number;
  /** What those items cost: the money waiting on them. */
  pricedCost: number;
  /** asking − pricedCost: the best case, every priced item selling at its price. */
  profit: number;
  /** Unsold items without an asking price, and what they cost. */
  unpriced: number;
  unpricedCost: number;
}

/**
 * The unsold stock if everything priced sells at its current asking price.
 * Optimistic by construction. Undefined while no unsold item has a price.
 */
export function projectUnsold(items: Iterable<Item>): Projection | undefined {
  const p: Projection = {
    priced: 0,
    asking: 0,
    pricedCost: 0,
    profit: 0,
    unpriced: 0,
    unpricedCost: 0,
  };
  for (const it of items) {
    if (itemRevenue(it) !== undefined || it.scrapped) continue;
    const ask = currentExpected(it);
    if (ask) {
      p.priced++;
      p.asking += ask.price.divine;
      p.pricedCost += itemTotalCost(it);
    } else {
      p.unpriced++;
      p.unpricedCost += itemTotalCost(it);
    }
  }
  if (p.priced === 0) return undefined;
  p.profit = p.asking - p.pricedCost;
  return p;
}

/** The unsold stock's profit, between `floor` of the asking prices and all of them. */
export function projectionRange(p: Projection, floor: number): ProjectedRange {
  return projectRange(-p.pricedCost, p.asking, floor);
}

export interface AskingRecord {
  /** Sold items that had an asking price. */
  count: number;
  /** Average of sale ÷ first asking price: 0.7 sold at 70 % of it. */
  avgShare: number;
  /** Of those, how many sold within 10 % of it. */
  near: number;
}

/** How sales compared with the price first asked. Undefined with nothing to compare. */
export function askingRecord(items: Iterable<Item>): AskingRecord | undefined {
  let count = 0;
  let sum = 0;
  let near = 0;
  for (const it of items) {
    const share = saleVsExpected(it);
    if (share === undefined) continue;
    count++;
    sum += share;
    if (Math.abs(share - 1) <= 0.1) near++;
  }
  return count === 0 ? undefined : { count, avgShare: sum / count, near };
}
