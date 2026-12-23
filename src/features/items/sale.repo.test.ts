// Sales off the trade site's history: which figures they freeze, which they leave, and that an import can be taken back.
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import { parseItemText } from "@/domain/item-text/parse";
import { CHAOS, DIVINE } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { addBaseItem, scrapItem } from "./item.repo";
import { importSales, recordSale, undoImport } from "./sale.repo";

const BASE = parseItemText("Item Class: Rings\nRarity: Rare\nX\nGold Ring\n--------\n");
const at = (h: number) => new Date(Date.UTC(2026, 11, 1, h)).toISOString();
const snap = (id: string, h: number, chaos: number, league = "L"): PriceSnapshot => ({
  id,
  takenAt: at(h),
  rates: { [CHAOS]: 1 / chaos },
  source: "market",
  league,
});
const add = async () =>
  (await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE })).id;

beforeEach(async () => {
  await db.items.clear();
  await db.snapshots.clear();
  await db.snapshots.bulkAdd([
    snap("night", 2, 40),
    snap("morning", 9, 50),
    snap("elsewhere", 3, 10, "Other"),
  ]);
});

describe("importSales", () => {
  it("freezes a new sale at its league's prices nearest the moment it sold", async () => {
    const id = await add();
    await importSales([{ itemId: id, price: { amount: 20, currency: CHAOS }, soldAt: at(3) }], "L");
    expect(await db.items.get(id)).toMatchObject({
      status: "sold",
      sale: { price: { amount: 20, divine: 0.5, snapshotId: "night" }, soldAt: at(3), exact: true },
    });
  });

  it("moves only the time of a sale already recorded at that price", async () => {
    const id = await add();
    await recordSale(id, { amount: 20, currency: CHAOS }, snap("morning", 9, 50));
    const before = (await db.items.get(id))?.sale;
    await importSales([{ itemId: id, price: { amount: 20, currency: CHAOS }, soldAt: at(3) }], "L");
    expect((await db.items.get(id))?.sale).toEqual({
      price: before?.price,
      soldAt: at(3),
      exact: true,
    });
  });

  it("leaves out a sale in a currency without a rate", async () => {
    const id = await add();
    const price = { amount: 3, currency: "Vaal Orb" };
    expect(await importSales([{ itemId: id, price, soldAt: at(3) }], "L")).toEqual([]);
    expect((await db.items.get(id))?.sale).toBeUndefined();
  });

  it("undo puts back what was there, but not over a later change", async () => {
    const [scrapped, typed, changed] = [await add(), await add(), await add()];
    await scrapItem(scrapped);
    await recordSale(typed, { amount: 1, currency: DIVINE }, snap("morning", 9, 50));
    const before = await db.items.bulkGet([scrapped, typed]);
    const price = { amount: 2, currency: DIVINE };
    const done = await importSales(
      [scrapped, typed, changed].map((itemId) => ({ itemId, price, soldAt: at(3) })),
      "L",
    );
    await recordSale(changed, { amount: 9, currency: DIVINE }, snap("morning", 9, 50));
    await undoImport(done);
    const after = await db.items.bulkGet([scrapped, typed]);
    expect(after.map((i) => [i?.status, i?.sale, i?.scrapped])).toEqual(
      before.map((i) => [i?.status, i?.sale, i?.scrapped]),
    );
    expect((await db.items.get(changed))?.sale?.price.amount).toBe(9);
  });
});
