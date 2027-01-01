// What a craft gives back: stock still for sale at its low end, whole batches only, and how soon the money is in.
import { describe, expect, it } from "vitest";
import type { Batch, Item } from "@/domain/batch";
import { DIVINE } from "@/domain/money";
import { atAsking, type PriceNow } from "@/features/repricing/slide";
import { batchReturn, inHand, returnsRow, returnsRows, salesStats } from "./returns";
import { verdictOf } from "./verdict";

const NOW = Date.UTC(2026, 11, 31);
const HOUR = 3_600_000;
const ago = (days: number) => new Date(NOW - days * 24 * HOUR).toISOString();
const money = (divine: number) => ({ amount: divine, currency: DIVINE, divine, snapshotId: "s" });

let n = 0;
/** Cost 1, listed `listed` days ago at `ask`; sold for `sold` after `after` days. */
function item(o: { listed?: number; ask?: number; sold?: number; after?: number } = {}): Item {
  const { listed = 10, ask = 4, sold, after = 1 } = o;
  return {
    id: `i${n++}`,
    batchId: "b",
    variantId: "v",
    craftId: "c",
    status: sold === undefined ? "crafted" : "sold",
    base: {} as Item["base"],
    result: {} as Item["result"],
    basePrice: money(1),
    acquiredAt: ago(listed),
    resultCapturedAt: ago(listed),
    applications: [],
    expected: ask > 0 ? [{ price: money(ask), at: ago(listed) }] : undefined,
    sale: sold === undefined ? undefined : { price: money(sold), soldAt: ago(listed - after) },
    createdAt: ago(listed),
    updatedAt: ago(listed),
  };
}
/** Half the asking price, whatever its age: how prices slide is the repricing feature's to test. */
const HALF: PriceNow = (i) => (atAsking(i) ?? 0) / 2;
const many = (count: number, o: Parameters<typeof item>[0]) =>
  Array.from({ length: count }, () => item(o));
const batch = (days: number, o: Partial<Batch> = {}): Batch => ({
  id: `b${n++}`,
  craftId: "c",
  variantId: "v",
  league: "L",
  number: n,
  stage: "done",
  createdAt: ago(days),
  ...o,
});
const ret = (items: Item[], days = 1, o: Partial<Batch> = {}, hours = 1) =>
  batchReturn(batch(days, o), items, [{ at: ago(days), phase: "craft", ms: hours * HOUR }], HALF);

describe("what a batch makes", () => {
  it("counts a sale in full, stock at its low end, an unpriced item as cost", () => {
    // 5 − 1, 4 × 0.5 − 1, −1.
    const b = ret([item({ sold: 5 }), item(), item({ ask: 0 })]);
    expect(b.makes).toBeCloseTo(4);
    const row = returnsRow("v", [b], NOW);
    expect(row).toMatchObject({ items: 3, sold: 1, forSale: 2, unpriced: 1, early: true });
    expect(row?.perItem).toBeCloseTo(4 / 3);
    expect(row?.perHour).toBeCloseTo(4);
  });

  it("leaves a batch with no price or sale out whole, its cost and its hours", () => {
    const sold = ret(many(5, { sold: 3 }), 5, {}, 2);
    const onTheBench = ret(many(20, { ask: 0 }), 0, {}, 6);
    const [row] = returnsRows([sold, onTheBench], (b) => b.variantId, NOW);
    expect(row).toMatchObject({ items: 5, makes: 10, perHour: 5 });
    expect(returnsRows([onTheBench], (b) => b.variantId, NOW)).toEqual([]);
  });

  it("tells a craft one hit carries from one that pays every time", () => {
    const stats = salesStats([...many(9, { sold: 1 }), item({ sold: 101 })]);
    expect(stats).toMatchObject({ average: 10, usual: 0, best: 100, pays: 0.1, whenPays: 100 });
  });
});

describe("in hand after so many days", () => {
  it("starts at the cost and takes each sale in at the age it sold", () => {
    const items = [
      ...many(5, { sold: 4, after: 0.25 }),
      ...many(5, { sold: 8, after: 2 }),
      ...many(10, {}),
    ];
    // −1, + 5×4/20 by 12 hours; + 5×8/20 by the third day.
    const read = inHand(items, NOW);
    [0, 0, 2, 2].forEach((v, i) => {
      expect(read[i]).toBeCloseTo(v);
    });
  });

  it("does not read a young batch's third day, nor let it drag an older one's down", () => {
    const old = many(5, { sold: 5, after: 2 });
    const young = many(5, { listed: 1.5 });
    expect(inHand(young, NOW)).toEqual([-1, -1, undefined, undefined]);
    expect(inHand([...old, ...young], NOW)[2]).toBeCloseTo(4);
  });
});

describe("verdictOf", () => {
  const verdict = (batches: ReturnType<typeof ret>[]) => verdictOf(batches, HALF, NOW);

  it("waits while the stock would still make half a batch, and is ready once it wouldn't", () => {
    const sold = (k: number) => many(k, { sold: 5 });
    // Asks of 10 make 4 each at the low end: 10 left is 40 of an 80 batch's makings, 3 left 12.
    const full = [ret(sold(20), 6), ret(sold(20), 4)];
    expect(
      verdict([...full, ret([...sold(9), ...many(11, { ask: 10, listed: 2 })])]),
    ).toMatchObject({
      state: "selling",
      toCome: 44,
    });
    expect(verdict([...full, ret([...sold(17), ...many(3, { ask: 10, listed: 2 })])]).state).toBe(
      "ready",
    );
  });

  it("goes by the average batch, which a craft that pays can't have below zero", () => {
    const poor = () => ret(many(5, { sold: 0.5 }));
    const v = verdict([poor(), poor(), ret(many(5, { sold: 20 }))]);
    expect(v).toMatchObject({ state: "ready", aBatch: 30 });
  });

  it("doesn't wait for what a week didn't sell: that wants a cut", () => {
    const left = (listed: number) =>
      ret([...many(9, { sold: 5 }), ...many(11, { ask: 10, listed })]);
    expect(verdict([left(8)])).toMatchObject({ state: "ready", old: 11, toCome: 0 });
    expect(verdict([left(3)])).toMatchObject({ state: "selling", old: 0, toCome: 44 });
  });

  it("isn't paying when only the best sale carries it, by its last three batches", () => {
    const poor = (hit = 0.5) => ret([...many(9, { sold: 0.5 }), item({ sold: hit })], 2);
    expect(verdict([poor(9)]).state).toBe("losing");
    // One lucky sale among three poor batches, and an old good one that no longer speaks for it.
    expect(verdict([ret(many(10, { sold: 50 }), 20), poor(), poor(15), poor()]).state).toBe(
      "losing",
    );
    // A hit in every batch is a craft that pays.
    expect(verdict([poor(15), poor(15), poor(15)]).state).toBe("ready");
  });

  it("says nothing on a few sales, unless they were the whole batch", () => {
    const four = many(4, { sold: 20 });
    expect(verdict([ret([...four, item()])]).state).toBe("early");
    expect(verdict([ret(four)]).state).toBe("ready");
  });

  it("puts a batch on the bench first, and says when prices may have moved", () => {
    const old = ret(many(10, { sold: 5 }), 12);
    expect(verdict([old]).idleDays).toBeCloseTo(12);
    const bench = ret(many(5, { ask: 0 }), 0, { stage: "crafting", number: 7 });
    expect(verdict([old, bench])).toMatchObject({ state: "bench", bench: 7 });
  });
});
