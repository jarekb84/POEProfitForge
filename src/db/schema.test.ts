import Dexie from "dexie";
import { describe, expect, it } from "vitest";
import { ForgeDB, LEGACY_LEAGUE } from "./schema";

/** A database as schema 2 left it: batches and snapshots with no league. */
async function seedSchema2(name: string, leagueSetting?: string): Promise<void> {
  const old = new Dexie(name);
  old.version(2).stores({
    crafts: "id, name, archived, updatedAt",
    variants: "id, craftId, archived, updatedAt",
    batches: "id, craftId, variantId, stage, number, createdAt",
    items: "id, batchId, variantId, craftId, status, updatedAt",
    snapshots: "id, takenAt",
    settings: "key",
  });
  await old.open();
  await old.table("batches").add({
    id: "b1",
    craftId: "c",
    variantId: "v",
    number: 1,
    stage: "done",
    createdAt: "2026-09-01T00:00:00Z",
  });
  await old.table("snapshots").add({
    id: "s1",
    takenAt: "2026-09-01T00:00:00Z",
    rates: { "Exalted Orb": 0.005 },
    source: "market",
  });
  if (leagueSetting) await old.table("settings").put({ key: "league", value: leagueSetting });
  old.close();
}

describe("schema 3 upgrade: every batch and snapshot gets a league", () => {
  it("uses the selected league when one is set", async () => {
    const name = `test-${crypto.randomUUID()}`;
    await seedSchema2(name, "Runes of Aldur");
    const db = new ForgeDB(name);
    expect((await db.batches.get("b1"))?.league).toBe("Runes of Aldur");
    expect((await db.snapshots.get("s1"))?.league).toBe("Runes of Aldur");
    // And the new index works.
    expect(await db.batches.where("league").equals("Runes of Aldur").count()).toBe(1);
    db.close();
  });

  it("falls back to the legacy league when none is set", async () => {
    const name = `test-${crypto.randomUUID()}`;
    await seedSchema2(name);
    const db = new ForgeDB(name);
    expect((await db.batches.get("b1"))?.league).toBe(LEGACY_LEAGUE);
    expect((await db.snapshots.get("s1"))?.league).toBe(LEGACY_LEAGUE);
    db.close();
  });
});
