/**
 * Profit math over frozen figures. Costs use craft-time divines, revenue uses
 * sale-time divines; nothing here converts anything — that already happened
 * when the figures were frozen.
 */
import { type Item, itemBaseCost, itemCraftCost, itemRevenue } from "@/domain/entities";
import { ratio } from "@/domain/money";

export interface ProfitLine {
  items: number;
  sold: number;
  /** Vendored for gold: cost sunk for good, no revenue. Not "unsold" — nothing is waiting. */
  scrapped: number;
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
  /** Average days from result capture (or acquisition) to sale, over sold items. */
  avgDaysToSell: number | undefined;
}

export function summarize(items: Iterable<Item>): ProfitLine {
  const line: ProfitLine = {
    items: 0,
    sold: 0,
    scrapped: 0,
    unsold: 0,
    baseCost: 0,
    craftCost: 0,
    cost: 0,
    revenue: 0,
    profit: 0,
    multiple: undefined,
    avgDaysToSell: undefined,
  };
  let sellDays = 0;
  for (const it of items) {
    line.items++;
    line.baseCost += itemBaseCost(it);
    line.craftCost += itemCraftCost(it);
    const rev = itemRevenue(it);
    if (rev !== undefined) {
      line.sold++;
      line.revenue += rev;
      const d = daysToSell(it);
      if (d !== undefined) sellDays += d;
    } else if (it.scrapped) line.scrapped++;
    else line.unsold++;
  }
  line.cost = line.baseCost + line.craftCost;
  line.profit = line.revenue - line.cost;
  line.multiple = ratio(line.revenue, line.cost);
  line.avgDaysToSell = line.sold > 0 ? sellDays / line.sold : undefined;
  return line;
}

export function daysToSell(item: Item): number | undefined {
  if (!item.sale) return undefined;
  const from = item.resultCapturedAt ?? item.acquiredAt;
  return (new Date(item.sale.soldAt).getTime() - new Date(from).getTime()) / 86400000;
}

export function groupBy<K>(items: Iterable<Item>, key: (i: Item) => K): Map<K, ProfitLine> {
  const buckets = new Map<K, Item[]>();
  for (const it of items) {
    const k = key(it);
    const arr = buckets.get(k);
    if (arr) arr.push(it);
    else buckets.set(k, [it]);
  }
  const out = new Map<K, ProfitLine>();
  for (const [k, arr] of buckets) out.set(k, summarize(arr));
  return out;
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
