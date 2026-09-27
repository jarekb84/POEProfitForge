/**
 * Full-dataset export/import. The file is plain JSON of every table, stamped
 * with the schema version so an old backup can be migrated on import.
 */
import type Dexie from "dexie";
import {
  CURRENT_SCHEMA_VERSION,
  classifyDesiredMods,
  type ForgeDB,
  groupsToBuilds,
  hitToEstimate,
  leagueForLegacyRows,
  quantifySituational,
  SETTING_LEAGUE_KEY,
  TABLE_NAMES,
  type TableName,
} from "./schema";

export interface BackupFile {
  app: "poe-profit-forge";
  schemaVersion: number;
  exportedAt: string;
  tables: Record<TableName, unknown[]>;
}

export async function exportBackup(db: ForgeDB): Promise<BackupFile> {
  const tables = {} as Record<TableName, unknown[]>;
  await db.transaction("r", db.tables, async () => {
    for (const name of TABLE_NAMES) tables[name] = await db.table(name).toArray();
  });
  return {
    app: "poe-profit-forge",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    tables,
  };
}

export type ImportMode = "replace" | "merge";

export interface ImportResult {
  mode: ImportMode;
  counts: Record<TableName, number>;
}

/**
 * `replace` wipes every table first (restore-from-backup semantics).
 * `merge` upserts by primary key, keeping local records the file doesn't have.
 */
export async function importBackup(
  db: ForgeDB,
  file: unknown,
  mode: ImportMode,
): Promise<ImportResult> {
  const backup = validateBackup(file);
  const migrated = migrateBackup(backup);
  const counts = {} as Record<TableName, number>;

  await db.transaction("rw", db.tables, async () => {
    for (const name of TABLE_NAMES) {
      const table: Dexie.Table = db.table(name);
      const rows = migrated.tables[name] ?? [];
      if (mode === "replace") await table.clear();
      await table.bulkPut(rows);
      counts[name] = rows.length;
    }
  });
  return { mode, counts };
}

export function validateBackup(file: unknown): BackupFile {
  if (!file || typeof file !== "object") throw new Error("Not a backup file.");
  const f = file as Partial<BackupFile>;
  if (f.app !== "poe-profit-forge") throw new Error("Not a Profit Forge backup.");
  if (typeof f.schemaVersion !== "number") throw new Error("Backup is missing its schema version.");
  if (f.schemaVersion > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Backup is from a newer version (schema ${f.schemaVersion}, this app is ${CURRENT_SCHEMA_VERSION}).`,
    );
  }
  if (!f.tables || typeof f.tables !== "object") throw new Error("Backup has no tables.");
  return f as BackupFile;
}

/**
 * Brings an older backup up to the current schema. Mirrors the `upgrade`
 * callbacks in schema.ts; add a step here whenever a version is added there.
 * Schema 1 predates any data worth keeping and is refused rather than migrated.
 */
export function migrateBackup(backup: BackupFile): BackupFile {
  if (backup.schemaVersion < 2) {
    throw new Error("Backup is from schema 1 (pre-release test data) and cannot be imported.");
  }
  const out = { ...backup, tables: { ...backup.tables } };
  if (backup.schemaVersion < 3) {
    // v3: every batch and snapshot belongs to a league. The file's own league
    // setting is what its rows were recorded under.
    const setting = (out.tables.settings ?? []).find(
      (s) => (s as { key?: string }).key === SETTING_LEAGUE_KEY,
    ) as { value?: unknown } | undefined;
    const league = leagueForLegacyRows(setting?.value);
    const stamp = (row: unknown) => {
      const r = row as { league?: string };
      return r.league ? r : { ...r, league };
    };
    out.tables.batches = (out.tables.batches ?? []).map(stamp);
    out.tables.snapshots = (out.tables.snapshots ?? []).map(stamp);
  }
  if (backup.schemaVersion < 4) {
    out.tables.crafts = (out.tables.crafts ?? []).map((row) => {
      const craft = { ...(row as object) } as Parameters<typeof classifyDesiredMods>[0];
      craft.desiredMods = craft.desiredMods?.map((m) => ({ ...m }));
      classifyDesiredMods(craft);
      return craft;
    });
  }
  if (backup.schemaVersion < 5) {
    out.tables.variants = (out.tables.variants ?? []).map((row) => {
      const variant = { ...(row as object) } as Parameters<typeof quantifySituational>[0];
      quantifySituational(variant);
      return variant;
    });
  }
  if (backup.schemaVersion < 6) {
    out.tables.crafts = (out.tables.crafts ?? []).map((row) => {
      const craft = { ...(row as object) } as Parameters<typeof groupsToBuilds>[0];
      craft.outcomeTiers = craft.outcomeTiers?.map((t) => ({ ...t }));
      groupsToBuilds(craft);
      return craft;
    });
  }
  if (backup.schemaVersion < 7) {
    out.tables.variants = (out.tables.variants ?? []).map((row) => {
      const variant = { ...(row as object) } as Parameters<typeof hitToEstimate>[0];
      hitToEstimate(variant);
      return variant;
    });
  }
  out.schemaVersion = CURRENT_SCHEMA_VERSION;
  return out;
}

/** Wipes every table. Two-step confirmed in the UI; there is no undo but a prior export. */
export async function resetAllData(db: ForgeDB): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    for (const name of TABLE_NAMES) await db.table(name).clear();
  });
}

export function backupFileName(now = new Date()): string {
  const stamp = now.toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return `profit-forge-backup-${stamp}.json`;
}
