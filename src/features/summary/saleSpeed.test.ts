// Which sales are worth a second look: quick or slow against their own craft's usual time.
import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/entities";
import { DIVINE } from "@/domain/money";
import { daysToSell, itemAgeDays } from "./profit";
import { median, saleSpeedFlags } from "./saleSpeed";

const T0 = Date.UTC(2026, 11, 1);
const at = (hours: number) => new Date(T0 + hours * 3_600_000).toISOString();
const money = (divine: number) => ({ amount: divine, currency: DIVINE, divine, snapshotId: "s" });

let n = 0;
/** Captured at hour 0; sold `soldAfter` hours later, or still for sale. */
function item(soldAfter: number | undefined, o: Partial<Item> = {}): Item {
  n++;
  return {
    id: `i${n}`,
    batchId: "b",
    variantId: "v",
    craftId: "c",
    status: soldAfter === undefined ? "crafted" : "sold",
    base: {} as Item["base"],
    result: {} as Item["result"],
    acquiredAt: at(-5),
    resultCapturedAt: at(0),
    applications: [],
    sale: soldAfter === undefined ? undefined : { price: money(1), soldAt: at(soldAfter) },
    createdAt: at(-5),
    updatedAt: at(0),
    ...o,
  };
}
const league = () => "L";

describe("listedAt: the clock time-to-sell runs on", () => {
  it("starts when the first asking price was set, not when the item was crafted", () => {
    const it = item(10, { expected: [{ price: money(2), at: at(4) }] });
    expect(daysToSell(it)).toBeCloseTo(6 / 24);
    expect(itemAgeDays(item(undefined), T0 + 12 * 3_600_000)).toBeCloseTo(0.5);
  });

  it("ignores an asking price typed after the sale", () => {
    const it = item(10, { expected: [{ price: money(2), at: at(11) }] });
    expect(daysToSell(it)).toBeCloseTo(10 / 24);
  });
});

describe("saleSpeedFlags", () => {
  // Usual time to sell: 10 hours (the median of these six).
  const usual = () => [6, 8, 10, 10, 12, 14].map((h) => item(h));

  it("flags a sale in a quarter of the craft's usual time or less as quick", () => {
    const quick = item(2);
    const fine = item(4);
    const flags = saleSpeedFlags([...usual(), quick, fine], league);
    expect(flags.get(quick.id)).toMatchObject({ kind: "quick", waiting: false, sales: 8 });
    expect(flags.get(quick.id)?.usual).toBeCloseTo(9 / 24); // its own sale counts too
    expect(flags.has(fine.id)).toBe(false);
  });

  it("flags sales, and stock still waiting, at three times the usual time as slow", () => {
    const slow = item(31);
    const waiting = item(undefined);
    const fresh = item(undefined, { resultCapturedAt: at(25) });
    const flags = saleSpeedFlags([...usual(), slow, waiting, fresh], league, T0 + 32 * 3_600_000);
    expect(flags.get(slow.id)).toMatchObject({ kind: "slow", waiting: false });
    expect(flags.get(waiting.id)).toMatchObject({ kind: "slow", waiting: true });
    expect(flags.get(waiting.id)?.days).toBeCloseTo(32 / 24);
    expect(flags.has(fresh.id)).toBe(false);
  });

  it("without enough sales for a usual time, only flags a sale within the hour", () => {
    const quick = item(0.5);
    const flags = saleSpeedFlags([quick, item(3), item(40), item(undefined)], league, T0 + 1e9);
    expect([...flags.keys()]).toEqual([quick.id]);
    expect(flags.get(quick.id)?.usual).toBeUndefined();
  });

  it("measures each craft, in each league, against itself", () => {
    // Another craft that always sells in 30 minutes: its sales are its normal.
    const fast = [0.5, 0.5, 0.5, 0.5, 0.5].map((h) => item(h, { craftId: "fast" }));
    // The same craft in another league doesn't lend its usual time.
    const elsewhere = item(2, { batchId: "old" });
    const flags = saleSpeedFlags([...usual(), ...fast, elsewhere], (i) =>
      i.batchId === "old" ? "Old" : "L",
    );
    expect(fast.some((i) => flags.has(i.id))).toBe(false);
    expect(flags.has(elsewhere.id)).toBe(false); // 2h, alone in its league: not within the hour
  });

  it("never flags scrapped items or uncrafted bases", () => {
    const scrapped = item(undefined, { scrapped: { at: at(1) } });
    const base = item(undefined, { result: undefined });
    const flags = saleSpeedFlags([...usual(), scrapped, base], league, T0 + 1e9);
    expect(flags.has(scrapped.id) || flags.has(base.id)).toBe(false);
  });
});

describe("median", () => {
  it("takes the middle, or the mean of the two middles", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeUndefined();
  });
});
