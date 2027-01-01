// Crafting as a whole over time: an hour shared over the days worked, items by the day they were listed, gaps kept.
import { describe, expect, it } from "vitest";
import type { Batch, Item } from "@/domain/batch";
import { DIVINE } from "@/domain/money";
import { atAsking } from "@/features/repricing/slide";
import type { Span } from "@/features/timing/phases";
import { figuresOf, periodsOf, soldOf, together } from "./overTime";
import { batchReturn } from "./returns";

const MINUTE = 60_000;
// Noon, so a local day is the same day wherever this runs.
const day = (d: number) => new Date(2026, 11, d, 12).toISOString();
const NOW = new Date(2026, 11, 31, 12).getTime();
const money = (divine: number) => ({ amount: divine, currency: DIVINE, divine, snapshotId: "s" });

let n = 0;
/** Cost 1, listed on `listed` at 10; sold the same day for `sold`. */
const item = (listed: number, sold?: number): Item => ({
  id: `i${n++}`,
  batchId: "b",
  variantId: "v",
  craftId: "c",
  status: sold === undefined ? "crafted" : "sold",
  base: {} as Item["base"],
  basePrice: money(1),
  acquiredAt: day(listed),
  applications: [],
  expected: [{ price: money(10), at: day(listed) }],
  sale: sold === undefined ? undefined : { price: money(sold), soldAt: day(listed) },
  createdAt: day(listed),
  updatedAt: day(listed),
});
const worked = (d: number, minutes: number): Span => ({
  at: day(d),
  phase: "craft",
  ms: minutes * MINUTE,
});
const batch = (items: Item[], spans: Span[]) =>
  batchReturn({ id: `b${n++}`, createdAt: day(1) } as Batch, items, spans, atAsking);

describe("crafting as a whole, over time", () => {
  // 20 made over three hours on the 1st and one on the 2nd; then 30 in one hour on the 5th.
  const two = batch([item(2, 11), item(2, 11)], [worked(1, 180), worked(2, 60)]);
  const last = batch([item(5, 31)], [worked(5, 60)]);
  const periods = periodsOf([last, two], "day");
  const hour = (i: number) => periods[i] && figuresOf(periods[i], atAsking, NOW).perHour;

  it("shares what a batch makes over the days it was worked on, and keeps the days nothing was", () => {
    expect(periods.map((p) => p.key.slice(-2))).toEqual(["01", "02", "03", "04", "05"]);
    expect([0, 1, 2, 3, 4].map(hour)).toEqual([5, 5, undefined, undefined, 30]);
  });

  it("adds up to the whole: all that was made over all the hours, not an average of days", () => {
    const all = figuresOf(together(periods), atAsking, NOW);
    expect(all.perHour).toBeCloseTo(50 / 5);
    expect(all.perItem).toBeCloseTo(50 / 3);
  });

  it("counts items on the day they were listed, and stock for sale as not settled", () => {
    const open = batch([item(6, 11), item(7)], [worked(6, 30)]);
    const [first, second] = periodsOf([open], "day");
    if (!first || !second) throw new Error("two days expected");
    expect(soldOf(first, "perItem")).toEqual({ sold: 1, of: 1 });
    expect(soldOf(second, "perItem")).toEqual({ sold: 0, of: 1 });
    // The hour's figure rests on the whole batch, whatever day its items went up.
    expect(soldOf(first, "perHour")).toEqual({ sold: 1, of: 2 });
  });

  it("says nothing of an hour on a few minutes' work", () => {
    const [p] = periodsOf([batch([item(9, 50)], [worked(9, 3)])], "day");
    expect(p && figuresOf(p, atAsking, NOW).perHour).toBeUndefined();
  });
});
