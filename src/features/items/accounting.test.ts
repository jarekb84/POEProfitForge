// The two-snapshot rule end to end through the repos: what is stored when a base is
// bought, crafted on and sold across moving rates, and that nothing moves afterwards.

import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import type { Item } from "@/domain/batch";
import { basesPaid, itemBaseCost, itemCraftCost, itemProfit } from "@/domain/item";
import { parseItemText } from "@/domain/item-text/parse";
import { CHAOS, DIVINE, EXALTED } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { atAsking } from "@/features/repricing/slide";
import { summarize } from "@/features/summary/profit";
import { addBaseItem, applyMaterial, setBasePrice } from "./item.repo";
import { recordSale } from "./sale.repo";

const BASE = parseItemText(
  "Item Class: Rings\nRarity: Normal\nGold Ring\n--------\nItem Level: 82\n",
);

/** One divine buys `chaos` chaos and `ex` exalts; a rune is `rune` divines. */
const snap = (id: string, chaos: number, ex: number, rune = 0.02): PriceSnapshot => ({
  id,
  takenAt: "2026-12-10T00:00:00Z",
  rates: { [CHAOS]: 1 / chaos, [EXALTED]: 1 / ex, "Greater Rune of Leadership": rune },
  source: "market",
  league: "L",
});

beforeEach(async () => {
  await db.items.clear();
  await db.snapshots.clear();
});

describe("an item's money across moving rates", () => {
  // Bought on day 1, crafted on day 2, sold on day 3, looked at on day 4.
  const bought = snap("day1", 40, 100);
  const crafted = snap("day2", 50, 120, 0.03);
  const sold = snap("day3", 60, 150);
  const later = snap("day4", 80, 200, 0.5);

  it("keeps what was paid as paid, and each divine figure at its own moment", async () => {
    const item = await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE });
    await setBasePrice(item.id, { amount: 4, currency: CHAOS }, bought);
    await applyMaterial(item.id, "Greater Rune of Leadership", 2, crafted);
    await recordSale(item.id, { amount: 1, currency: DIVINE }, sold);
    // Rates move again (a newer snapshot exists): nothing stored may follow them.
    await db.snapshots.bulkPut([bought, crafted, sold, later]);

    const stored = await db.items.get(item.id);
    if (!stored) throw new Error("item missing");
    // The purchase reads back exactly as typed: 4 chaos, not 4.5.
    expect(stored.basePrice).toMatchObject({ amount: 4, currency: CHAOS, snapshotId: "day1" });
    expect(itemBaseCost(stored)).toBeCloseTo(4 / 40);
    // The rune is costed at day 2's price, the day it was used.
    const rune = stored.applications.find((a) => a.qty === 2);
    expect(rune).toMatchObject({ divineEach: 0.03, snapshotId: "day2" });
    expect(stored.sale?.price).toMatchObject({ amount: 1, currency: DIVINE, divine: 1 });

    // Profit = sale at sale time − (base at purchase time + materials at use time).
    expect(itemCraftCost(stored)).toBeCloseTo(2 * 0.03);
    const expected = 1 - (4 / 40 + 2 * 0.03);
    expect(itemProfit(stored)).toBeCloseTo(expected);
    expect(summarize([stored], atAsking).profit).toBeCloseTo(expected);
  });

  it("re-entering a price re-freezes it at the snapshot it was entered against", async () => {
    const item = await addBaseItem({
      batchId: "b",
      variantId: "v",
      craftId: "c",
      base: BASE,
      price: { amount: 30, currency: EXALTED },
      snapshot: bought,
    });
    expect(item.basePrice).toMatchObject({ divine: 30 / 100, snapshotId: "day1" });
    await setBasePrice(item.id, { amount: 25, currency: EXALTED }, crafted);
    const stored = await db.items.get(item.id);
    expect(stored?.basePrice).toMatchObject({
      amount: 25,
      currency: EXALTED,
      divine: 25 / 120,
      snapshotId: "day2",
    });
  });
});

describe("basesPaid", () => {
  const priced = (amount: number, currency: string) =>
    ({ basePrice: { amount, currency, divine: 0, snapshotId: "s" } }) as Item;
  const unpriced = {} as Item;

  it("sums what was paid when every priced base was paid in one currency", () => {
    expect(basesPaid([priced(4, CHAOS), priced(5, CHAOS), unpriced])).toEqual({
      amount: 9,
      currency: CHAOS,
    });
  });

  it("has no single figure for mixed currencies", () => {
    expect(basesPaid([priced(4, CHAOS), priced(30, EXALTED)])).toBeUndefined();
  });
});
