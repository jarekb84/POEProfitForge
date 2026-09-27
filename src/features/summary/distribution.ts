/**
 * How a group's results spread over grade score: how many land at each
 * score, whether those sold at a profit, and what each one made. The data
 * behind the score chart; the score table is its table view.
 */
import type { Item } from "@/domain/entities";
import { itemProfit } from "@/domain/entities";
import { displayName } from "@/domain/item-text/types";
import { SCORE_BUCKET } from "./analytics";

/** What became of a result: sold above cost, sold at or under it (or scrapped), still for sale. */
export type Outcome = "profit" | "loss" | "unsold";
export const OUTCOMES: readonly Outcome[] = ["profit", "unsold", "loss"];

export function itemOutcome(it: Item): Outcome {
  const p = itemProfit(it);
  if (p === undefined) return "unsold";
  return p > 0 ? "profit" : "loss";
}

export interface ScoreBin {
  /** 800 for 800–899. */
  floor: number;
  items: number;
  byOutcome: Record<Outcome, number>;
}

/**
 * Graded results counted per `width`-wide score bucket, lowest first, every
 * bucket between the lowest and highest present — an empty bucket is part
 * of the shape, not a gap to close.
 */
export function scoreHistogram(items: Item[], width = SCORE_BUCKET): ScoreBin[] {
  const bins = new Map<number, ScoreBin>();
  for (const it of items) {
    if (!it.result || !it.grade) continue;
    const floor = Math.floor(it.grade.score / width) * width;
    let bin = bins.get(floor);
    if (!bin) {
      bin = { floor, items: 0, byOutcome: { profit: 0, loss: 0, unsold: 0 } };
      bins.set(floor, bin);
    }
    bin.items++;
    bin.byOutcome[itemOutcome(it)]++;
  }
  if (bins.size === 0) return [];
  const floors = [...bins.keys()];
  const out: ScoreBin[] = [];
  for (let f = Math.min(...floors); f <= Math.max(...floors); f += width) {
    out.push(bins.get(f) ?? { floor: f, items: 0, byOutcome: { profit: 0, loss: 0, unsold: 0 } });
  }
  return out;
}

export interface ProfitPoint {
  id: string;
  name: string;
  score: number;
  profitDivine: number;
}

/** Each graded result with a realized profit (sold or scrapped): score against what it made. */
export function profitByScore(items: Item[]): ProfitPoint[] {
  return items.flatMap((it) => {
    const profit = itemProfit(it);
    if (!it.result || !it.grade || profit === undefined) return [];
    return [
      { id: it.id, name: displayName(it.result), score: it.grade.score, profitDivine: profit },
    ];
  });
}
