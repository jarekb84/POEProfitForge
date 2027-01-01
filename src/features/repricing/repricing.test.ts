// How prices slide with time, and what the app says to type next: pace, share, tidy steps, and when to leave a price alone.
import { describe, expect, it } from "vitest";
import type { Batch, Item } from "@/domain/batch";
import { CHAOS, DIVINE, EXALTED, type Money } from "@/domain/money";
import { nextPrice, tidyPrice } from "./nextPrice";
import { soldByAge } from "./record";
import { DEFAULT_SCHEDULE, shareAt, toSchedule } from "./schedule";
import { atAsking, priceNowOf, slideOf } from "./slide";

const NOW = Date.UTC(2027, 0, 1);
const HOUR = 3_600_000;
const ago = (hours: number) => new Date(NOW - hours * HOUR).toISOString();
const RATES = { [CHAOS]: 1 / 20, [EXALTED]: 1 / 400 };
const price = (amount: number, currency = DIVINE) => ({
  amount,
  currency,
  divine: amount * (currency === DIVINE ? 1 : (RATES[currency] ?? 0)),
  snapshotId: "s",
});

let n = 0;
/** An unsold item: its asking prices, each so many hours ago. */
function item(asked: Array<[Money, number]>, o: Partial<Item> & { score?: number } = {}): Item {
  const { score, ...rest } = o;
  return {
    id: `i${n++}`,
    batchId: "b",
    variantId: "v",
    craftId: "c",
    status: "crafted",
    base: {} as Item["base"],
    result: {} as Item["result"],
    grade: score === undefined ? undefined : ({ score } as Item["grade"]),
    acquiredAt: ago(200),
    applications: [],
    expected: asked.map(([m, hours]) => ({ price: price(m.amount, m.currency), at: ago(hours) })),
    createdAt: ago(200),
    updatedAt: ago(200),
    ...rest,
  };
}
const div = (amount: number): Money => ({ amount, currency: DIVINE });
const chaos = (amount: number): Money => ({ amount, currency: CHAOS });
const batches = [{ id: "b", league: "L" }] as Batch[];
const slide = (items: Item[] = []) => slideOf(items, batches, DEFAULT_SCHEDULE);
const next = (i: Item) => nextPrice(i, slide([i]), RATES, NOW);

describe("the schedule", () => {
  it("asks full price for the first hours, then runs straight between its figures and stays at the last", () => {
    const { usual } = DEFAULT_SCHEDULE.shares;
    expect([0, 4, 10, 18, 24, 500].map((h) => shareAt(usual, h))).toEqual([
      1, 1, 0.875, 0.7, 0.6, 0.1,
    ]);
  });

  it("reads a stored one whatever it holds: never under 1%, never rising with the wait", () => {
    const s = toSchedule({ slowFrom: "x", shares: { usual: [90, 95, 0, null], slow: 3 } });
    expect(s.shares.usual).toEqual([90, 90, 1, 1, 1, 1, 1, 1, 1]);
    expect(s.shares.slow).toEqual(DEFAULT_SCHEDULE.shares.slow);
    expect(s.slowFrom).toBe(20);
  });
});

describe("what an item would go for now", () => {
  const now = (i: Item, all = [i]) => priceNowOf(slide(all), NOW)(i);

  it("slides by what was first asked: dear slowly, cheap quickly", () => {
    expect(now(item([[div(100), 24]]))).toBeCloseTo(80);
    expect(now(item([[div(10), 24]]))).toBeCloseTo(6);
    expect(now(item([[div(1), 24]]))).toBeCloseTo(0.45);
    expect(now(item([]))).toBeUndefined();
  });

  it("keeps a cheap item at the usual pace when it grades in the top third of its kind", () => {
    const others = Array.from({ length: 11 }, (_, i) => item([], { score: 100 * i }));
    const good = item([[div(1), 24]], { score: 900 });
    const poor = item([[div(1), 24]], { score: 200 });
    expect(now(good, [...others, good, poor])).toBeCloseTo(0.6);
    expect(now(poor, [...others, good, poor])).toBeCloseTo(0.45);
  });

  it("carries on from a cut: one as the schedule says changes nothing, one held higher stays higher", () => {
    // Asked 10 a day and a half ago; at a day the schedule says 6.
    expect(now(item([[div(10), 36]]))).toBeCloseTo(4);
    expect(
      now(
        item([
          [div(10), 36],
          [div(6), 12],
        ]),
      ),
    ).toBeCloseTo(4);
    expect(
      now(
        item([
          [div(10), 36],
          [div(9), 12],
        ]),
      ),
    ).toBeCloseTo(6);
  });

  it("starts again from a price put up", () => {
    expect(
      now(
        item([
          [div(5), 72],
          [div(10), 2],
        ]),
      ),
    ).toBeCloseTo(10);
  });

  it("is what the projection of fresh stock always was: the asking price", () => {
    const fresh = item([[div(50), 3]]);
    expect(now(fresh)).toBe(atAsking(fresh));
  });
});

describe("the price to type", () => {
  it("goes in steps that grow with the price, and turns to chaos under three divines", () => {
    const tidy = (d: number, currency = DIVINE) => tidyPrice(d, RATES, currency);
    expect([212, 146, 47.4, 28.5, 3.2].map((d) => tidy(d))).toEqual([200, 150, 45, 29, 3].map(div));
    expect(tidy(2.6)).toEqual(chaos(50));
    expect(tidy(0.43)).toEqual(chaos(9));
    expect(tidy(0.03)).toEqual({ amount: 12, currency: EXALTED });
    // Put up in chaos on purpose: it stays there, even over three divines.
    expect(tidy(4.1, CHAOS)).toEqual(chaos(80));
  });

  it("leaves a fresh price alone and says when it is due", () => {
    const hold = next(item([[div(50), 1]]));
    expect(hold).toMatchObject({ kind: "hold" });
    // 47.5 is the first that rounds down to 45: at 8 hours, 7 from now.
    const until = hold?.kind === "hold" ? (hold.until ?? 0) : 0;
    expect((until - NOW) / HOUR).toBeCloseTo(7, 1);
  });

  it("cuts to where the schedule has it, and not again within four hours", () => {
    expect(next(item([[div(50), 12.1]]))).toEqual({ kind: "cut", to: div(45) });
    expect(next(item([[div(10), 24]]))).toEqual({ kind: "cut", to: div(6) });
    expect(next(item([[chaos(20), 24]]))).toEqual({ kind: "cut", to: chaos(9) });
    expect(
      next(
        item([
          [div(10), 27],
          [div(6), 3],
        ]),
      ),
    ).toMatchObject({ kind: "hold" });
    expect(
      next(
        item([
          [div(10), 29],
          [div(6), 5],
        ]),
      ),
    ).toEqual({ kind: "cut", to: div(5) });
  });

  it("asks again four hours after a price was looked at and kept", () => {
    const keptAt = (hours: number) => next(item([[div(10), 24]], { priceKeptAt: ago(hours) }));
    const hold = keptAt(1);
    expect(hold?.kind === "hold" && ((hold.until ?? 0) - NOW) / HOUR).toBeCloseTo(3);
    expect(keptAt(5)).toMatchObject({ kind: "cut" });
  });

  it("has nothing lower to say than one exalt", () => {
    expect(next(item([[{ amount: 1, currency: EXALTED }, 200]]))).toEqual({ kind: "hold" });
  });
});

describe("what sales fetched, beside the schedule", () => {
  it("puts each sale at the age nearest it, as a share of the price its clock ran from", () => {
    const sold = (asked: number, hours: number, got: number) =>
      item([[div(asked), 100]], { sale: { price: price(got), soldAt: ago(100 - hours) } });
    const items = [sold(10, 1, 10), sold(10, 23, 7), sold(10, 26, 5), sold(50, 60, 20)];
    const read = soldByAge(items, slide(items).paceOf);
    expect(read.usual[0]).toEqual({ sales: 1, share: 1 });
    expect(read.usual[3]).toEqual({ sales: 2, share: 0.6 });
    expect(read.slow[6]).toEqual({ sales: 1, share: 0.4 });
    expect(read.quick.every((s) => s.sales === 0)).toBe(true);
  });
});
