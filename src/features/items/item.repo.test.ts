import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/schema";
import type { GradeResult } from "@/domain/grade";
import { itemCraftCost } from "@/domain/item";
import { parseItemText } from "@/domain/item-text/parse";
import type { PriceSnapshot } from "@/domain/snapshot";
import {
  addBaseItem,
  applyMaterial,
  captureResult,
  removeCapture,
  removeUnits,
  scrapItem,
  unscrapItem,
} from "./item.repo";

const ring = (mods: string) =>
  parseItemText(
    `Item Class: Rings\nRarity: Rare\nX\nGold Ring\n--------\nItem Level: 82\n--------\n${mods}\n`,
  );
const BASE = ring('{ Prefix Modifier "Zaffre" (Tier: 1) — Mana }\n+170(165-179) to maximum Mana');
const FULL = ring(
  '{ Prefix Modifier "Zaffre" (Tier: 1) — Mana }\n+170(165-179) to maximum Mana\n{ Prefix Modifier "Rotund" (Tier: 2) — Life }\n+92(85-99) to maximum Life',
);
const SWAPPED = ring(
  '{ Prefix Modifier "Zaffre" (Tier: 1) — Mana }\n+170(165-179) to maximum Mana\n{ Crafted Prefix Modifier "Essences" — Mana }\n6(4-6)% increased maximum Mana',
);
const grade = (score: number): GradeResult => ({
  score,
  label: "1 good",
  counts: { premium: 0, good: 1, okay: 0, filler: 0, trash: 0 },
  relevantCount: 1,
  premiumSynergy: 1,
  relevantMultiplier: 0.8,
  matches: [],
  missed: [],
  tierCounts: {},
  extraCount: 0,
  rulesVersion: "x",
  gradedAt: "2026-09-19T00:00:00Z",
});

describe("captureResult keeps every earlier capture", () => {
  beforeEach(async () => {
    await db.items.clear();
  });

  it("moves the replaced result, with the grade it had, into the history", async () => {
    const item = await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE });
    await captureResult(item.id, FULL, grade(1));
    await captureResult(item.id, SWAPPED, grade(2));
    const stored = await db.items.get(item.id);
    expect(stored?.result?.raw).toBe(SWAPPED.raw);
    expect(stored?.grade?.score).toBe(2);
    expect(stored?.resultHistory).toHaveLength(1);
    expect(stored?.resultHistory?.[0]).toMatchObject({
      parsed: { raw: FULL.raw },
      grade: { score: 1 },
    });
    expect(stored?.base.raw).toBe(BASE.raw); // the base is never touched
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("removing the newest capture puts the one before it back, grade and all", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const item = await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE });
    await captureResult(item.id, FULL, grade(1));
    const first = (await db.items.get(item.id))?.resultCapturedAt as string;
    vi.setSystemTime(Date.now() + 60_000); // the second capture a minute later
    await captureResult(item.id, SWAPPED, grade(2));
    const second = (await db.items.get(item.id))?.resultCapturedAt as string;

    await removeCapture(item.id, second);
    let stored = await db.items.get(item.id);
    expect(stored?.result?.raw).toBe(FULL.raw);
    expect(stored?.grade?.score).toBe(1);
    expect(stored?.resultCapturedAt).toBe(first);
    expect(stored?.resultHistory).toEqual([]);

    await removeCapture(item.id, first);
    stored = await db.items.get(item.id);
    expect(stored?.result).toBeUndefined();
    expect(stored?.grade).toBeUndefined();
    expect(stored?.status).toBe("base");
    expect(stored?.base.raw).toBe(BASE.raw);
  });

  it("removing an earlier capture leaves the result alone", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const item = await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE });
    await captureResult(item.id, FULL, grade(1));
    const first = (await db.items.get(item.id))?.resultCapturedAt as string;
    vi.setSystemTime(Date.now() + 60_000);
    await captureResult(item.id, SWAPPED, grade(2));
    await removeCapture(item.id, first);
    const stored = await db.items.get(item.id);
    expect(stored?.result?.raw).toBe(SWAPPED.raw);
    expect(stored?.resultHistory).toEqual([]);
    expect(stored?.status).toBe("crafted");
  });

  it("scrapping leaves the item's costs and captures in place and is reversible", async () => {
    const item = await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE });
    await captureResult(item.id, FULL, grade(1));
    await scrapItem(item.id);
    let stored = await db.items.get(item.id);
    expect(stored?.status).toBe("scrapped");
    expect(stored?.scrapped?.at).toBeTruthy();
    expect(stored?.result?.raw).toBe(FULL.raw);
    await unscrapItem(item.id);
    stored = await db.items.get(item.id);
    expect(stored?.status).toBe("crafted");
    expect(stored?.scrapped).toBeUndefined();
  });

  it("does not record the same text pasted twice as a new version", async () => {
    const item = await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE });
    await captureResult(item.id, FULL, undefined);
    await captureResult(item.id, parseItemText(`${FULL.raw}\n`), undefined);
    expect((await db.items.get(item.id))?.resultHistory).toEqual([]);
  });
});

describe("materials clicked onto an item", () => {
  const snap = (id: string, scrap: number): PriceSnapshot => ({
    id,
    takenAt: "",
    rates: { "Armourer's Scrap": scrap, "Regal Orb": 0.01 },
    source: "manual",
    league: "L",
  });

  afterEach(() => void vi.useRealTimers());

  it("are one application when clicked in a burst at the same prices, else one each", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: 0 });
    const item = await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE });
    const click = (at: number, qty: number, s = snap("s1", 0.001)) => {
      vi.setSystemTime(at);
      return applyMaterial(item.id, "Armourer's Scrap", qty, s);
    };
    await click(0, 1);
    await click(700, 1);
    await click(1500, 10); // within a second of the last click, not of the first
    await click(3000, 5);
    await click(3100, 5, snap("s2", 0.002));
    const stored = await db.items.get(item.id);
    expect(stored?.applications.map((a) => [a.qty, a.divineEach])).toEqual([
      [12, 0.001],
      [5, 0.001],
      [5, 0.002],
    ]);
  });

  it("come off by the handful, newest first, never past none", async () => {
    const item = await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE });
    await applyMaterial(item.id, "Armourer's Scrap", 8, snap("s1", 0.001));
    await applyMaterial(item.id, "Armourer's Scrap", 3, snap("s2", 0.002));
    await removeUnits(item.id, "Armourer's Scrap", 5);
    expect((await db.items.get(item.id))?.applications.map((a) => a.qty)).toEqual([6]);
    await removeUnits(item.id, "Armourer's Scrap", 10);
    expect((await db.items.get(item.id))?.applications).toEqual([]);
  });

  it("takes back one unit from the newest application, at the price it was frozen at", async () => {
    const item = await addBaseItem({ batchId: "b", variantId: "v", craftId: "c", base: BASE });
    await applyMaterial(item.id, "Armourer's Scrap", 5, snap("s1", 0.001));
    await applyMaterial(item.id, "Regal Orb", 1, snap("s1", 0.001));
    await applyMaterial(item.id, "Armourer's Scrap", 2, snap("s2", 0.002));

    await removeUnits(item.id, "Armourer's Scrap", 1);
    let stored = await db.items.get(item.id);
    expect(stored?.applications.map((a) => [a.currency, a.qty])).toEqual([
      ["Armourer's Scrap", 5],
      ["Regal Orb", 1],
      ["Armourer's Scrap", 1],
    ]);
    // 5 × 0.001 + 0.01 + 1 × 0.002
    expect(itemCraftCost(stored ?? item)).toBeCloseTo(0.017);

    // Reaching zero drops that application; the next × reaches into the older one.
    await removeUnits(item.id, "Armourer's Scrap", 1);
    await removeUnits(item.id, "Armourer's Scrap", 1);
    stored = await db.items.get(item.id);
    expect(stored?.applications.map((a) => [a.currency, a.qty, a.snapshotId])).toEqual([
      ["Armourer's Scrap", 4, "s1"],
      ["Regal Orb", 1, "s1"],
    ]);
  });
});
