// Which sales are worth a second look: quick or slow against their own craft's usual time; stock gone stale.
import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/entities";
import { DIVINE } from "@/domain/money";
import { daysToSell, itemAgeDays } from "./profit";
import { median, recencyOf, saleSpeedFlags, staleAfterDays } from "./saleSpeed";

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
    expect(flags.get(quick.id)).toMatchObject({ kind: "quick", at: at(2), sales: 8 });
    expect(flags.get(quick.id)?.usual).toBeCloseTo(9 / 24); // its own sale counts too
    expect(flags.has(fine.id)).toBe(false);
  });

  it("flags a sale at three times the usual time as slow", () => {
    const slow = item(31);
    const flags = saleSpeedFlags([...usual(), slow], league);
    expect(flags.get(slow.id)).toMatchObject({ kind: "slow", at: at(31) });
    expect(flags.size).toBe(1);
  });

  it("calls stock stale at three times the usual time, but never before a day has passed", () => {
    // Usual 10h: three times is 30h, past the one-day floor.
    const waiting = item(undefined);
    const fresh = item(undefined, { resultCapturedAt: at(25) });
    const flags = saleSpeedFlags([...usual(), waiting, fresh], league, T0 + 32 * 3_600_000);
    expect(flags.get(waiting.id)).toMatchObject({ kind: "stale", at: at(30) });
    expect(flags.get(waiting.id)?.days).toBeCloseTo(32 / 24);
    expect(flags.has(fresh.id)).toBe(false);
    // A craft that sells in an hour: stock is not stale after three hours, only after a day.
    const quickCraft = [1, 1, 1, 1, 1].map((h) => item(h, { craftId: "q" }));
    const sitting = item(undefined, { craftId: "q" });
    const early = saleSpeedFlags([...quickCraft, sitting], league, T0 + 20 * 3_600_000);
    expect(early.has(sitting.id)).toBe(false);
    const late = saleSpeedFlags([...quickCraft, sitting], league, T0 + 25 * 3_600_000);
    expect(late.get(sitting.id)).toMatchObject({ kind: "stale", at: at(24) });
  });

  it("calls stock stale after three days at most, with or without a usual time", () => {
    expect(staleAfterDays(undefined)).toBe(3);
    expect(staleAfterDays(2)).toBe(3); // not six
    expect(staleAfterDays(0.5)).toBe(1.5);
    const alone = item(undefined, { craftId: "new" });
    const flags = saleSpeedFlags([alone], league, T0 + 73 * 3_600_000);
    expect(flags.get(alone.id)).toMatchObject({ kind: "stale", at: at(72) });
  });

  it("without enough sales for a usual time, only flags a sale within the hour", () => {
    const quick = item(0.5);
    const flags = saleSpeedFlags([quick, item(3), item(40)], league, T0 + 1e9);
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

describe("recencyOf", () => {
  it("places a moment in the smallest of the last hour, twelve hours and day", () => {
    const now = T0 + 48 * 3_600_000;
    expect(recencyOf(at(47.5), now)).toBe(1);
    expect(recencyOf(at(40), now)).toBe(12);
    expect(recencyOf(at(25), now)).toBe(24);
    expect(recencyOf(at(23), now)).toBeUndefined();
  });
});

describe("median", () => {
  it("takes the middle, or the mean of the two middles", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeUndefined();
  });
});
