import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import {
  backupFileName,
  exportBackup,
  importBackup,
  migrateBackup,
  resetAllData,
  validateBackup,
} from "./backup";
import { CURRENT_SCHEMA_VERSION, ForgeDB, LEGACY_LEAGUE } from "./schema";

function freshDb() {
  return new ForgeDB(`test-${crypto.randomUUID()}`);
}

describe("backup round trip", () => {
  it("exports every table and restores it into an empty database", async () => {
    const a = freshDb();
    const ts = "2026-09-17T00:00:00.000Z";
    await a.crafts.add({
      id: "c1",
      name: "Cold rings",
      links: [],
      desiredMods: [],
      outcomeTiers: [],
      createdAt: ts,
      updatedAt: ts,
      archived: false,
    });
    await a.settings.put({ key: "league", value: "Standard" });
    await a.snapshots.add({
      id: "s1",
      takenAt: ts,
      rates: { "Exalted Orb": 0.0025 },
      source: "manual",
      league: "Standard",
    });

    const file = await exportBackup(a);
    expect(file.app).toBe("poe-profit-forge");
    expect(file.tables.crafts).toHaveLength(1);
    expect(file.tables.snapshots).toHaveLength(1);

    const b = freshDb();
    const json = JSON.parse(JSON.stringify(file));
    const result = await importBackup(b, json, "replace");
    expect(result.counts.crafts).toBe(1);
    expect(await b.crafts.get("c1")).toMatchObject({ name: "Cold rings" });
    expect(await b.settings.get("league")).toEqual({ key: "league", value: "Standard" });
    expect((await b.snapshots.get("s1"))?.rates).toEqual({ "Exalted Orb": 0.0025 });
  });

  it("replace wipes local rows; merge keeps them", async () => {
    const file = await exportBackup(freshDb());
    for (const mode of ["replace", "merge"] as const) {
      const local = freshDb();
      await local.settings.put({ key: "local-only", value: 1 });
      await importBackup(local, file, mode);
      const kept = await local.settings.get("local-only");
      expect(kept === undefined).toBe(mode === "replace");
    }
  });

  it("gives schema-2 batches and snapshots the file's league on import", async () => {
    const legacy = {
      app: "poe-profit-forge",
      schemaVersion: 2,
      exportedAt: "2026-09-18T00:00:00Z",
      tables: {
        crafts: [],
        variants: [],
        items: [],
        settings: [{ key: "league", value: "Runes of Aldur" }],
        batches: [
          { id: "b1", craftId: "c", variantId: "v", number: 1, stage: "done", createdAt: "" },
          // Already stamped rows are left alone.
          {
            id: "b2",
            craftId: "c",
            variantId: "v",
            number: 1,
            stage: "done",
            createdAt: "",
            league: "Standard",
          },
        ],
        snapshots: [{ id: "s1", takenAt: "", rates: {}, source: "manual" }],
      },
    };
    const migrated = migrateBackup(validateBackup(legacy));
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.tables.batches).toEqual([
      expect.objectContaining({ id: "b1", league: "Runes of Aldur" }),
      expect.objectContaining({ id: "b2", league: "Standard" }),
    ]);
    expect(migrated.tables.snapshots[0]).toMatchObject({ league: "Runes of Aldur" });

    const d = freshDb();
    await importBackup(d, legacy, "replace");
    expect((await d.batches.get("b1"))?.league).toBe("Runes of Aldur");
    // A file with no league setting falls back to the legacy league.
    const noSetting = { ...legacy, tables: { ...legacy.tables, settings: [] } };
    expect(migrateBackup(validateBackup(noSetting)).tables.batches[0]).toMatchObject({
      league: LEGACY_LEAGUE,
    });
  });

  it("turns a schema-3 craft's key flags into classes and drops its key multiplier", async () => {
    const legacy = {
      app: "poe-profit-forge",
      schemaVersion: 3,
      exportedAt: "2026-09-20T00:00:00Z",
      tables: {
        crafts: [
          {
            id: "c1",
            name: "Gloves",
            links: [],
            keyMultiplier: 3,
            desiredMods: [
              { id: "m1", template: "# to maximum Life", affix: "prefix", buildPct: 90 },
              { id: "m2", template: "# to Level of all Melee Skills", affix: "suffix", key: true },
            ],
            outcomeTiers: [],
            createdAt: "",
            updatedAt: "",
            archived: false,
          },
        ],
        variants: [],
        items: [],
        settings: [],
        batches: [],
        snapshots: [],
      },
    };
    const migrated = migrateBackup(validateBackup(legacy));
    const craft = migrated.tables.crafts[0] as { keyMultiplier?: number; desiredMods: unknown[] };
    expect(craft.keyMultiplier).toBeUndefined();
    expect(craft.desiredMods).toEqual([
      expect.objectContaining({ id: "m1", class: "good" }),
      expect.objectContaining({ id: "m2", class: "premium" }),
    ]);
    expect(craft.desiredMods[1]).not.toHaveProperty("key");
    // The file itself is untouched.
    expect(legacy.tables.crafts[0]?.keyMultiplier).toBe(3);

    const d = freshDb();
    await importBackup(d, legacy, "replace");
    expect((await d.crafts.get("c1"))?.desiredMods[1]?.class).toBe("premium");
  });

  it("gives a schema-4 variant's situational materials one per click", () => {
    const legacy = {
      app: "poe-profit-forge",
      schemaVersion: 4,
      exportedAt: "2026-09-22T00:00:00Z",
      tables: {
        crafts: [],
        variants: [{ id: "v1", standard: [], situational: ["Omen of Whittling"] }],
        items: [],
        settings: [],
        batches: [],
        snapshots: [],
      },
    };
    const migrated = migrateBackup(validateBackup(legacy));
    expect(migrated.tables.variants[0]).toMatchObject({
      situational: [{ currency: "Omen of Whittling", qty: 1 }],
    });
    expect(legacy.tables.variants[0]?.situational).toEqual(["Omen of Whittling"]);
  });

  it("moves a schema-6 variant's hit chance under its hit estimate", () => {
    const legacy = {
      app: "poe-profit-forge",
      schemaVersion: 6,
      exportedAt: "2026-09-27T00:00:00Z",
      tables: {
        crafts: [],
        variants: [{ id: "v1", standard: [], situational: [], hitChance: 0.21 }],
        items: [],
        settings: [],
        batches: [],
        snapshots: [],
      },
    };
    const migrated = migrateBackup(validateBackup(legacy));
    expect(migrated.tables.variants[0]).toEqual({
      id: "v1",
      standard: [],
      situational: [],
      hit: { chance: 0.21 },
    });
    expect(legacy.tables.variants[0]?.hitChance).toBe(0.21);
  });

  it("turns a schema-5 craft's tier groups into builds", async () => {
    const legacy = {
      app: "poe-profit-forge",
      schemaVersion: 5,
      exportedAt: "2026-09-26T00:00:00Z",
      tables: {
        crafts: [
          {
            id: "c1",
            name: "Gloves",
            links: [],
            desiredMods: [],
            tierGroups: [{ id: "g1", name: "Armour/Evasion" }],
            outcomeTiers: [
              { id: "t1", name: "2 good", groupId: "g1" },
              { id: "t2", name: "loose" },
            ],
            createdAt: "",
            updatedAt: "",
            archived: false,
          },
        ],
        variants: [],
        items: [],
        settings: [],
        batches: [],
        snapshots: [],
      },
    };
    const migrated = migrateBackup(validateBackup(legacy));
    const craft = migrated.tables.crafts[0] as Record<string, unknown>;
    expect(craft.builds).toEqual([{ id: "g1", name: "Armour/Evasion" }]);
    expect(craft).not.toHaveProperty("tierGroups");
    expect(craft.outcomeTiers).toEqual([
      { id: "t1", name: "2 good", buildId: "g1" },
      { id: "t2", name: "loose" },
    ]);
    // The file itself is untouched.
    expect(legacy.tables.crafts[0]?.outcomeTiers[0]).toHaveProperty("groupId", "g1");

    const d = freshDb();
    await importBackup(d, legacy, "replace");
    expect((await d.crafts.get("c1"))?.outcomeTiers[0]?.buildId).toBe("g1");
  });

  it("round-trips the league on batches and snapshots", async () => {
    const a = freshDb();
    await a.batches.add({
      id: "b1",
      craftId: "c",
      variantId: "v",
      league: "Forbidden Rites",
      number: 1,
      stage: "acquisition",
      createdAt: "2026-09-19T00:00:00Z",
    });
    const file = JSON.parse(JSON.stringify(await exportBackup(a)));
    const b = freshDb();
    await importBackup(b, file, "replace");
    expect((await b.batches.get("b1"))?.league).toBe("Forbidden Rites");
  });

  it("round-trips a build's weights and readings, and why an item was priced", async () => {
    const a = freshDb();
    const price = { amount: 18, currency: "Divine Orb", divine: 18, snapshotId: "s" };
    const at = "2026-12-22T00:00:00Z";
    const query = {
      stats: [{ type: "weight", filters: [{ id: "explicit.stat_1", value: { weight: 105 } }] }],
    };
    const build = {
      id: "b",
      name: "Ice Shot",
      weights: {
        id: "w",
        at,
        url: "https://x",
        query,
        gate: { statId: "explicit.stat_1", steps: [1, 2] },
      },
      ladder: [{ id: "r", at, weightsId: "w", league: "L", step: 2, score: 250, price }],
    };
    const basis = {
      suggested: 18,
      accepted: true,
      buildId: "b",
      build: "Ice Shot",
      weightsId: "w",
      score: 255,
      step: 2,
      rungs: ["r"],
    };
    await a.crafts.add({ id: "c", builds: [build] } as unknown as Craft);
    await a.items.add({ id: "i", expected: [{ price, at, basis }] } as unknown as Item);
    const page = { id: "r", at, craftId: "c", buildId: "b", weightsId: "w", league: "L" };
    await a.marketPages.add({ ...page, listings: [] });
    const file = JSON.parse(JSON.stringify(await exportBackup(a)));
    const b = freshDb();
    await importBackup(b, file, "replace");
    expect(await b.marketPages.get("r")).toEqual({ ...page, listings: [] });
    // A 1.14 backup has no such table: everything else still comes in.
    const { marketPages: _, ...older } = file.tables;
    await importBackup(freshDb(), { ...file, schemaVersion: 7, tables: older }, "replace");
    expect((await b.crafts.get("c"))?.builds).toEqual([build]);
    expect((await b.items.get("i"))?.expected?.[0]?.basis).toEqual(basis);
  });

  it("rejects files that are not backups or are from the future", () => {
    expect(() => validateBackup({})).toThrow();
    expect(() =>
      migrateBackup({
        app: "poe-profit-forge",
        schemaVersion: 1,
        exportedAt: "",
        tables: {} as never,
      }),
    ).toThrow(/schema 1/);
    expect(() =>
      validateBackup({ app: "poe-profit-forge", schemaVersion: 999, tables: {} }),
    ).toThrow(/newer/);
  });

  it("names backup files by timestamp", () => {
    expect(backupFileName(new Date("2026-09-17T21:05:00Z"))).toBe(
      "profit-forge-backup-2026-09-17-21-05.json",
    );
  });
});

describe("resetAllData", () => {
  it("empties every table", async () => {
    const d = freshDb();
    await d.settings.put({ key: "league", value: "Standard" });
    await d.snapshots.add({
      id: "s",
      takenAt: "2026-09-18T00:00:00Z",
      rates: {},
      source: "manual",
      league: "Standard",
    });
    await resetAllData(d);
    expect(await d.settings.count()).toBe(0);
    expect(await d.snapshots.count()).toBe(0);
  });
});
