// Sales against the price first asked.
import { describe, expect, it } from "vitest";
import type { ExpectedPrice, Item } from "@/domain/entities";
import { DIVINE } from "@/domain/money";
import { askingRecord } from "./expectations";

const money = (divine: number) => ({ amount: divine, currency: DIVINE, divine, snapshotId: "s" });
const ask = (...divines: number[]): ExpectedPrice[] =>
  divines.map((d, i) => ({ price: money(d), at: `2026-12-1${i}T00:00:00Z` }));
/** An item that cost `cost` div (all of it the base). */
const item = (cost: number, o: Partial<Item> = {}): Item =>
  ({ basePrice: money(cost), applications: [], ...o }) as Item;
const sold = (divine: number) => ({ price: money(divine), soldAt: "2026-12-14T00:00:00Z" });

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
