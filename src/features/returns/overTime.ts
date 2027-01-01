/**
 * How the whole of one's crafting pays, day by day or week by week. Two
 * clocks, each the one its question needs. An hour: what the batches worked
 * on that day make, each shared over its days by the time spent, so a day
 * says whether its hours went into good crafts, not what happened to sell.
 * The rest: the items listed that day, as in hand so long after listing is
 * counted from there. A young day's stock counts at its low end, so its
 * figures still move; `sold` says how settled they are. Pure.
 */
import type { Item } from "@/domain/batch";
import type { PriceNow } from "@/features/repricing/slide";
import { dayKey, listedAt, weekKey } from "@/features/summary/profit";
import { type BatchReturn, inHand, itemMakes, salesStats } from "./returns";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** What can be plotted, in the order of the returns table. */
export const MEASURES = [
  "perHour",
  "perItem",
  "usual",
  "topTenth",
  "h12",
  "d1",
  "d3",
  "d7",
] as const;
export type Measure = (typeof MEASURES)[number];
export type Figures = Record<Measure, number | undefined>;

export interface Period {
  /** "2026-12-29", or "2026-W53". */
  key: string;
  /** Time worked in it, and what that work makes. */
  ms: number;
  made: number;
  /** Listed in it. */
  items: Item[];
  /** The batches worked on in it. */
  batches: BatchReturn[];
}

/** Every day or week from the first to the last, the empty ones too: a gap is a gap. */
export function periodsOf(returns: readonly BatchReturn[], by: "day" | "week"): Period[] {
  const keyOf = by === "day" ? dayKey : weekKey;
  const periods = new Map<string, Period>();
  let first = Infinity;
  let last = -Infinity;
  const at = (iso: string): Period => {
    const t = Date.parse(iso);
    first = Math.min(first, t);
    last = Math.max(last, t);
    const key = keyOf(iso);
    const known = periods.get(key) ?? { key, ms: 0, made: 0, items: [], batches: [] };
    periods.set(key, known);
    return known;
  };
  for (const b of returns) {
    if (!b.counts) continue;
    for (const s of b.spans) {
      const p = at(s.at);
      p.ms += s.ms;
      p.made += b.makes * (s.ms / b.ms);
      if (!p.batches.includes(b)) p.batches.push(b);
    }
    for (const i of b.items) at(listedAt(i)).items.push(i);
  }
  for (let t = first; t < last; t += DAY_MS) at(new Date(t).toISOString());
  return [...periods.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/** Several periods as one: the week up to a day, or all of them. */
export function together(periods: readonly Period[]): Period {
  return {
    key: periods.at(-1)?.key ?? "",
    ms: periods.reduce((n, p) => n + p.ms, 0),
    made: periods.reduce((n, p) => n + p.made, 0),
    items: periods.flatMap((p) => p.items),
    batches: [...new Set(periods.flatMap((p) => p.batches))],
  };
}

/** Under this much work an hourly rate is a few clicks multiplied. */
const ENOUGH_WORK_MS = 10 * 60_000;

export function figuresOf(p: Period, lowEnd: PriceNow, now = Date.now()): Figures {
  const { items } = p;
  const stats = salesStats(items);
  const [h12, d1, d3, d7] = inHand(items, now);
  return {
    perHour: p.ms >= ENOUGH_WORK_MS ? p.made / (p.ms / HOUR_MS) : undefined,
    perItem:
      items.length > 0
        ? items.reduce((n, i) => n + itemMakes(i, lowEnd), 0) / items.length
        : undefined,
    usual: stats?.usual,
    topTenth: stats?.topTenth,
    h12,
    d1,
    d3,
    d7,
  };
}

/** Sold, of the items a figure rests on: its batches' for an hour, those listed then for the rest. */
export function soldOf(p: Period, measure: Measure): { sold: number; of: number } {
  const items = measure === "perHour" ? p.batches.flatMap((b) => b.items) : p.items;
  return { sold: items.filter((i) => i.sale || i.scrapped).length, of: items.length };
}
