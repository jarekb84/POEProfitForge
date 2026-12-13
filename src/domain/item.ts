/**
 * What one item has cost and earned, read off its frozen figures (the
 * two-snapshot rule: costs frozen at craft time, revenue at sale time), and
 * where it stands. Pure; the item's shape is in entities.ts.
 */
import type { Item, ItemStatus } from "./entities";
import type { Money } from "./money";

export function itemBaseCost(item: Item): number {
  return item.basePrice?.divine ?? 0;
}

export function itemCraftCost(item: Item): number {
  let t = 0;
  for (const a of item.applications) t += a.qty * a.divineEach;
  return t;
}

export function itemTotalCost(item: Item): number {
  return itemBaseCost(item) + itemCraftCost(item);
}

/**
 * The snapshot whose rates state the item's cost: its newest material's,
 * else its purchase's. Display only (which denomination a divine figure is
 * read in); the divines themselves are already frozen.
 */
export function itemCostSnapshotId(item: Item): string | undefined {
  return item.applications.at(-1)?.snapshotId ?? item.basePrice?.snapshotId;
}

/**
 * What the bases cost as paid, when every priced one was paid in the same
 * currency: "12 c" for three 4 c bases, exact, where a divine total stated
 * in chaos at today's rate would not be. Undefined for mixed currencies or
 * no prices.
 */
export function basesPaid(items: Iterable<Item>): Money | undefined {
  let paid: Money | undefined;
  for (const it of items) {
    const p = it.basePrice;
    if (!p) continue;
    if (paid && paid.currency !== p.currency) return undefined;
    paid = { amount: (paid?.amount ?? 0) + p.amount, currency: p.currency };
  }
  return paid;
}

export function itemRevenue(item: Item): number | undefined {
  return item.sale?.price.divine;
}

/** Realized profit: sale − cost when sold, −cost when scrapped; undefined while still for sale. */
export function itemProfit(item: Item): number | undefined {
  const cost = itemTotalCost(item);
  return item.sale ? item.sale.price.divine - cost : item.scrapped ? -cost : undefined;
}

export function itemStatus(item: Pick<Item, "result" | "sale" | "scrapped">): ItemStatus {
  if (item.sale) return "sold";
  if (item.scrapped) return "scrapped";
  if (item.result) return "crafted";
  return "base";
}

/** Still in play: neither sold nor scrapped. What crafting and selling lists show. */
export function itemActive(item: Pick<Item, "sale" | "scrapped">): boolean {
  return !item.sale && !item.scrapped;
}
