import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import type { GradeResult } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { addBaseItem, captureResult, scrapItem, unscrapItem } from "./item.repo";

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
