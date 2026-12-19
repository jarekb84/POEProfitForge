/**
 * Second-order analytics over frozen figures: how grade scores map to
 * realized prices, and how cost splits between bases and materials.
 */
import type { Item } from "@/domain/entities";
import { itemBaseCost, itemCraftCost, itemTotalCost } from "@/domain/item";
import type { ProfitLine } from "./profit";

/** Width of a score bucket: 800–899 is one bucket. */
export const SCORE_BUCKET = 100;

/** The floor of the bucket a score falls in: 850 → 800, -20 → -100. */
export const scoreFloor = (score: number, width = SCORE_BUCKET): number =>
  Math.floor(score / width) * width;

export interface ScoreBucket {
  /** "800–899", or "ungraded". */
  label: string;
  /** Bucket floor (800); undefined for ungraded. */
  floor: number | undefined;
  items: number;
  /** Share of all the group's results that landed here, 0–1. */
  share: number;
  sold: number;
  avgSaleDivine: number | undefined;
  avgProfitDivine: number | undefined;
}

/**
 * Results grouped by grade score in `width`-wide buckets — the "is my sense
 * of good correct?" loop. Grade labels (P2 G3 F1…) have too many
 * permutations to group by; the score is one number. Best first.
 */
export function scoreBuckets(items: Item[], width = SCORE_BUCKET): ScoreBucket[] {
  const groups = new Map<number | undefined, Item[]>();
  for (const it of items) {
    if (!it.result) continue;
    const floor = it.grade ? scoreFloor(it.grade.score, width) : undefined;
    const arr = groups.get(floor);
    if (arr) arr.push(it);
    else groups.set(floor, [it]);
  }
  const total = [...groups.values()].reduce((n, arr) => n + arr.length, 0);
  const out: ScoreBucket[] = [];
  for (const [floor, arr] of groups) {
    const sold = arr.filter((i) => i.sale);
    out.push({
      label: floor === undefined ? "ungraded" : `${floor}–${floor + width - 1}`,
      floor,
      items: arr.length,
      share: arr.length / total,
      sold: sold.length,
      avgSaleDivine: avg(sold.map((i) => i.sale?.price.divine ?? 0)),
      avgProfitDivine: avg(sold.map((i) => (i.sale?.price.divine ?? 0) - itemTotalCost(i))),
    });
  }
  return out.sort((a, b) => (b.floor ?? -Infinity) - (a.floor ?? -Infinity));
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
