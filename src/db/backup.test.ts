import { describe, expect, it } from "vitest";
import {
  backupFileName,
  exportBackup,
  importBackup,
  migrateBackup,
  resetAllData,
  validateBackup,
} from "./backup";
import { ForgeDB } from "./schema";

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
      thresholds: [],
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
    });
    await resetAllData(d);
    expect(await d.settings.count()).toBe(0);
    expect(await d.snapshots.count()).toBe(0);
  });
});
