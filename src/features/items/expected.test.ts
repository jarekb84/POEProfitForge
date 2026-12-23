// An asking price's history: corrections replace, reprices add, the sale compares with the first.
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import type { ExpectedPrice, Item } from "@/domain/batch";
import { parseItemText } from "@/domain/item-text/parse";
import { CHAOS, DIVINE, EXALTED } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { CORRECTION_MS, saleVsExpected, withExpected } from "./expected";
import { addBaseItem, setExpectedPrice } from "./item.repo";
import { recordSale } from "./sale.repo";

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 14) + minutes * 60_000).toISOString();
const asking = (amount: number, minutes: number, currency = DIVINE): ExpectedPrice => ({
  price: { amount, currency, divine: amount, snapshotId: "s" },
  at: at(minutes),
});

describe("withExpected", () => {
  it("adds a reprice, but lets a quick second entry correct the last", () => {
    const first = withExpected(undefined, asking(15, 0));
    expect(first).toEqual([asking(15, 0)]);
    // Typed 51 by mistake, fixed a minute later: still one entry.
    expect(withExpected(first, asking(51, 1))).toEqual([asking(51, 1)]);
    // Cut six hours later: a second entry, the first kept.
    const cut = withExpected(first, asking(12, 360));
    expect(cut).toEqual([asking(15, 0), asking(12, 360)]);
    expect(CORRECTION_MS).toBeLessThan(360 * 60_000);
  });

  it("ignores the same price again, and clearing takes back only the latest", () => {
    const list = [asking(15, 0), asking(12, 360)];
    expect(withExpected(list, asking(12, 900))).toBe(list);
    expect(withExpected(list, undefined)).toEqual([asking(15, 0)]);
    expect(withExpected([asking(15, 0)], undefined)).toBeUndefined();
  });
});

describe("saleVsExpected", () => {
  const sold = (divine: number, expected?: ExpectedPrice[]) =>
    ({
      expected,
      sale: { price: { amount: divine, currency: DIVINE, divine, snapshotId: "s" }, soldAt: at(0) },
    }) as Item;

  it("compares the sale with the first asking price, not the last", () => {
    expect(saleVsExpected(sold(8, [asking(15, 0), asking(9, 600)]))).toBeCloseTo(8 / 15);
    expect(saleVsExpected(sold(8))).toBeUndefined();
    expect(saleVsExpected({ expected: [asking(15, 0)] } as Item)).toBeUndefined();
  });
});

describe("setExpectedPrice", () => {
  const BASE = parseItemText("Item Class: Rings\nRarity: Normal\nGold Ring\n--------\n");
  const snap = (id: string, exPerDiv: number): PriceSnapshot => ({
    id,
    takenAt: at(0),
    rates: { [EXALTED]: 1 / exPerDiv, [CHAOS]: 1 / 20 },
    source: "market",
    league: "L",
  });

  beforeEach(async () => {
    await db.items.clear();
  });

  it("freezes the asking price as typed, at its own moment, outside the sale", async () => {
    const item = await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE });
    await setExpectedPrice(item.id, { amount: 200, currency: EXALTED }, snap("s1", 400));
    await recordSale(item.id, { amount: 0.25, currency: DIVINE }, snap("s2", 300));
    const stored = await db.items.get(item.id);
    expect(stored?.expected).toEqual([
      {
        price: { amount: 200, currency: EXALTED, divine: 0.5, snapshotId: "s1" },
        at: expect.any(String),
      },
    ]);
    // 0.25 div against 200 ex at 400 ex/div = 0.5 div: half the asking price.
    expect(stored && saleVsExpected(stored)).toBeCloseTo(0.5);
  });
});
