// The unsold stock's best case at its asking prices, and sales against the price first asked.
import { describe, expect, it } from "vitest";
import type { ExpectedPrice, Item } from "@/domain/entities";
import { DIVINE } from "@/domain/money";
import { askingRecord, projectionRange, projectUnsold } from "./expectations";

const money = (divine: number) => ({ amount: divine, currency: DIVINE, divine, snapshotId: "s" });
const ask = (...divines: number[]): ExpectedPrice[] =>
  divines.map((d, i) => ({ price: money(d), at: `2026-12-1${i}T00:00:00Z` }));
/** An item that cost `cost` div (all of it the base). */
const item = (cost: number, o: Partial<Item> = {}): Item =>
  ({ basePrice: money(cost), applications: [], ...o }) as Item;
const sold = (divine: number) => ({ price: money(divine), soldAt: "2026-12-14T00:00:00Z" });

describe("projectUnsold", () => {
  it("prices the unsold stock at its current asking prices; sold and scrapped stay out", () => {
    const p = projectUnsold([
      item(5, { expected: ask(15, 12) }),
      item(5, { expected: ask(18) }),
      item(4),
      item(3, { expected: ask(20), sale: sold(9) }),
      item(2, { expected: ask(9), scrapped: { at: "" } }),
    ]);
    expect(p).toEqual({
      priced: 2,
      asking: 30,
      pricedCost: 10,
      profit: 20,
      unpriced: 1,
      unpricedCost: 4,
    });
    // Half the asking prices (15) less the 10 sunk, up to all of them.
    if (!p) throw new Error("no projection");
    expect(projectionRange(p, 0.5)).toEqual({ low: 5, high: 20 });
  });

  it("has nothing to say while no unsold item has an asking price", () => {
    expect(projectUnsold([item(5), item(3, { expected: ask(9), sale: sold(9) })])).toBeUndefined();
  });
});

describe("askingRecord", () => {
  it("averages each sale's share of its first asking price", () => {
    const r = askingRecord([
      item(5, { expected: ask(15, 9), sale: sold(8) }),
      item(5, { expected: ask(10), sale: sold(10) }),
      item(5, { sale: sold(10) }),
      item(5, { expected: ask(12) }),
    ]);
    expect(r?.count).toBe(2);
    expect(r?.avgShare).toBeCloseTo((8 / 15 + 1) / 2);
    expect(r?.near).toBe(1);
    expect(askingRecord([item(5)])).toBeUndefined();
  });
});
