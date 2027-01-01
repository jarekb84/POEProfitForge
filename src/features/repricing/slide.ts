/**
 * Where an unsold item's price stands by now. Its pace comes from what was
 * first asked and how it graded among its kind, its share from the schedule
 * (schedule.ts). A price set since carries on from there: cut it as
 * suggested and nothing changes, hold it higher and it keeps sliding
 * from higher. A price put up again starts the clock again. Nothing here is
 * stored: the asking price stays as it was typed. Pure.
 */
import type { Batch, ExpectedPrice, Item } from "@/domain/batch";
import { currentExpected } from "@/features/items/expected";
import { type Pace, type PriceSchedule, shareAt } from "./schedule";

const HOUR_MS = 3_600_000;
/** A new price this much over the last is a raise; less is a currency's rate moving between two cuts. */
const RAISED = 1.05;
/** Graded items a variant (else its craft) needs before a grade can be called good for it. */
const ENOUGH_GRADED = 10;
/** Among the best of its kind: the top third. */
const TOP = 2 / 3;

/** What an unsold item would go for now, in divines; undefined while it has no price. */
export type PriceNow = (item: Item) => number | undefined;

/** Taken at its word: for sums that show no projection. */
export const atAsking: PriceNow = (item) => currentExpected(item)?.price.divine;

/** The price its clock runs from: the first, or the last one that was a raise. */
export function slideStart(item: Item): ExpectedPrice | undefined {
  const asked = item.expected ?? [];
  const raised = asked.findLastIndex((e, i) => {
    const before = asked[i - 1];
    return before !== undefined && e.price.divine > before.price.divine * RAISED;
  });
  return asked[Math.max(0, raised)];
}

const hoursSince = (at: string, now: number) => Math.max(0, now - Date.parse(at)) / HOUR_MS;

/** One reading of the schedule over all items: each item's pace, and its price along the way. */
export interface Slide {
  paceOf: (item: Item) => Pace | undefined;
  /**
   * Its price at any moment, in divines, to the fraction. Right after a cut
   * made ahead of its time it is above what is asked. Undefined without a price.
   */
  track: (item: Item) => ((at: number) => number) | undefined;
}

export function slideOf(items: Item[], batches: Batch[], schedule: PriceSchedule): Slide {
  const good = amongTheBest(items, batches);
  const paceOf = (item: Item): Pace | undefined => {
    const asked = slideStart(item)?.price.divine;
    if (asked === undefined) return undefined;
    if (asked >= schedule.slowFrom) return "slow";
    return asked < schedule.quickUnder && !good(item) ? "quick" : "usual";
  };
  return {
    paceOf,
    track: (item) => {
      const start = slideStart(item);
      const last = currentExpected(item);
      const pace = paceOf(item);
      if (!start || !last || !pace) return undefined;
      const share = (at: number) => shareAt(schedule.shares[pace], hoursSince(start.at, at));
      const from = last.slid ?? { divine: last.price.divine, at: last.at };
      const whole = from.divine / share(Date.parse(from.at));
      return (at) => whole * share(at);
    },
  };
}

/** Never above what is asked. */
export const priceNowOf =
  (slide: Slide, now: number): PriceNow =>
  (item) => {
    const ask = currentExpected(item);
    const track = slide.track(item);
    return ask && track && Math.min(ask.price.divine, track(now));
  };

/** Whether an item grades in the top third of its variant in its league; of its craft while the variant is new. */
function amongTheBest(items: Item[], batches: Batch[]): (item: Item) => boolean {
  const league = new Map(batches.map((b) => [b.id, b.league]));
  const keys = (i: Item) => [i.variantId, i.craftId].map((id) => `${league.get(i.batchId)} ${id}`);
  const scores = new Map<string, number[]>();
  for (const i of items) {
    if (!i.grade || !i.result) continue;
    for (const k of keys(i)) {
      const list = scores.get(k);
      if (list) list.push(i.grade.score);
      else scores.set(k, [i.grade.score]);
    }
  }
  return (item) => {
    const score = item.grade?.score;
    if (score === undefined) return false;
    const kind = keys(item)
      .map((k) => scores.get(k) ?? [])
      .find((list) => list.length >= ENOUGH_GRADED);
    return kind !== undefined && kind.filter((s) => s < score).length / kind.length >= TOP;
  };
}
