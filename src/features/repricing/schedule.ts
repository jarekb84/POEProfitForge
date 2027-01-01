/**
 * How a price slides while an item waits: the share of its asking price it
 * still goes for after so many hours, at one of three paces. The figures are
 * the middle of 320 sales of December 2026 (docs/prds/2027-01-01/repricing.md):
 * full price for the first hours, then about half a day or two later. Dear
 * items slide slower, cheap ones faster. One settings row, every figure the
 * user's to change. Pure.
 */

import { fields, list, num } from "@/domain/json-fields";

export const PACES = ["quick", "usual", "slow"] as const;
export type Pace = (typeof PACES)[number];

/** Hours on the market the schedule states a share for; straight lines between them. */
export const AGES = [4, 8, 12, 24, 36, 48, 72, 120, 168] as const;

export interface PriceSchedule {
  /** First asked under this many divines: quick, unless it grades among the best of its kind. */
  quickUnder: number;
  /** First asked this many divines or more: slow. */
  slowFrom: number;
  /** Percent of the first asking price at each of `AGES`. */
  shares: Record<Pace, number[]>;
}

export const DEFAULT_SCHEDULE: PriceSchedule = {
  quickUnder: 2,
  slowFrom: 20,
  shares: {
    quick: [100, 95, 80, 45, 30, 25, 20, 10, 5],
    usual: [100, 95, 80, 60, 40, 30, 25, 15, 10],
    slow: [100, 95, 90, 80, 50, 45, 30, 20, 10],
  },
};

const atLeastZero = (v: unknown, fallback: number): number => Math.max(0, num(v) ?? fallback);

/**
 * A stored value (a backup can carry anything) as a schedule. A share is 1 to
 * 100 and never above the one before it: waiting doesn't raise a price.
 */
export function toSchedule(value: unknown): PriceSchedule {
  const v = fields(value);
  const stored = fields(v.shares);
  const shares = (pace: Pace) => {
    const given = list(stored[pace]);
    let most = 100;
    return DEFAULT_SCHEDULE.shares[pace].map((fallback, i) => {
      most = Math.min(most, Math.max(1, Math.round(num(given[i]) ?? fallback)));
      return most;
    });
  };
  return {
    quickUnder: atLeastZero(v.quickUnder, DEFAULT_SCHEDULE.quickUnder),
    slowFrom: atLeastZero(v.slowFrom, DEFAULT_SCHEDULE.slowFrom),
    shares: { quick: shares("quick"), usual: shares("usual"), slow: shares("slow") },
  };
}

/** The share (0–1) of its first price left after `hours`. */
export function shareAt(shares: readonly number[], hours: number): number {
  let from = { at: 0, pct: 100 };
  for (const [i, at] of AGES.entries()) {
    const pct = shares[i] ?? from.pct;
    if (hours < at) {
      const along = Math.max(0, hours - from.at) / (at - from.at);
      return (from.pct + (pct - from.pct) * along) / 100;
    }
    from = { at, pct };
  }
  return from.pct / 100;
}
