/**
 * Second-order analytics over frozen figures: how grades map to realized
 * prices, how sales compare with what the outcome tier predicted, and how
 * cost splits between bases and materials.
 */
import type { Craft, Item } from "@/domain/entities";
import { itemBaseCost, itemCraftCost, itemTotalCost } from "@/domain/entities";
import type { ProfitLine } from "./profit";

export interface GradeBucket {
  label: string;
  items: number;
  sold: number;
  avgSaleDivine: number | undefined;
  avgProfitDivine: number | undefined;
  avgScore: number | undefined;
}

/** Sold items grouped by the grade threshold they cleared — the "is my sense of good correct?" loop. */
export function gradeBuckets(items: Item[]): GradeBucket[] {
  const groups = new Map<string, Item[]>();
  for (const it of items) {
    if (!it.result) continue;
    const label = it.grade ? (it.grade.threshold ?? "below thresholds") : "ungraded";
    const arr = groups.get(label);
    if (arr) arr.push(it);
    else groups.set(label, [it]);
  }
  const out: GradeBucket[] = [];
  for (const [label, arr] of groups) {
    const sold = arr.filter((i) => i.sale);
    const scores = arr.filter((i) => i.grade).map((i) => i.grade?.score ?? 0);
    out.push({
      label,
      items: arr.length,
      sold: sold.length,
      avgSaleDivine: avg(sold.map((i) => i.sale?.price.divine ?? 0)),
      avgProfitDivine: avg(sold.map((i) => (i.sale?.price.divine ?? 0) - itemTotalCost(i))),
      avgScore: avg(scores),
    });
  }
  // Best grades first: by average score, then label.
  return out.sort(
    (a, b) => (b.avgScore ?? -1) - (a.avgScore ?? -1) || a.label.localeCompare(b.label),
  );
}

/** Sale price relative to the suggested outcome tier's last observed price, as a ratio. */
export function saleVsTier(item: Item, craft: Craft | undefined): number | undefined {
  const tierId = item.grade?.suggestedTierId;
  const expected = tierId
    ? craft?.outcomeTiers.find((t) => t.id === tierId)?.observed?.price.divine
    : undefined;
  if (!item.sale || expected === undefined || expected <= 0) return undefined;
  return item.sale.price.divine / expected;
}

export function sellThrough(line: ProfitLine): number | undefined {
  return line.items > 0 ? line.sold / line.items : undefined;
}

export function costComposition(items: Item[]): {
  base: number;
  materials: number;
  baseShare: number | undefined;
} {
  let base = 0;
  let materials = 0;
  for (const it of items) {
    base += itemBaseCost(it);
    materials += itemCraftCost(it);
  }
  const total = base + materials;
  return { base, materials, baseShare: total > 0 ? base / total : undefined };
}

function avg(xs: number[]): number | undefined {
  return xs.length === 0 ? undefined : xs.reduce((a, b) => a + b, 0) / xs.length;
}
