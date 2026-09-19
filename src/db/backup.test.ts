import { describe, expect, it } from "vitest";
import {
  backupFileName,
  exportBackup,
  importBackup,
  migrateBackup,
  resetAllData,
  validateBackup,
} from "./backup";
import { ForgeDB, LEGACY_LEAGUE } from "./schema";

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
    expect(migrated.schemaVersion).toBe(3);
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
