/**
 * The persistence seam. Every read and write goes through `db`; nothing else in
 * the app touches IndexedDB.
 *
 * Schema changes: append a new `version(n)` block below — never edit an old
 * one. Dexie runs the `upgrade` callbacks in order for whatever version a
 * user's browser is on. `CURRENT_SCHEMA_VERSION` is written into backups so
 * imports can be migrated the same way.
 */
import Dexie, { type EntityTable } from "dexie";
import type { Batch, Craft, Item, PriceSnapshot, Setting, Variant } from "@/domain/entities";

export const DB_NAME = "poe-profit-forge";
export const CURRENT_SCHEMA_VERSION = 1;

export class ForgeDB extends Dexie {
  crafts!: EntityTable<Craft, "id">;
  variants!: EntityTable<Variant, "id">;
  batches!: EntityTable<Batch, "id">;
  items!: EntityTable<Item, "id">;
  snapshots!: EntityTable<PriceSnapshot, "id">;
  settings!: EntityTable<Setting, "key">;

  constructor(name: string = DB_NAME) {
    super(name);
    applySchema(this);
  }
}

/**
 * Schema history. Only indexed fields are listed — Dexie stores whole objects.
 * Keep this the single list of versions; `applySchema` is also used to
 * validate backups on import.
 */
export function applySchema(db: Dexie): void {
  db.version(1).stores({
    crafts: "id, name, archived, updatedAt",
    variants: "id, craftId, archived, updatedAt",
    batches: "id, craftId, variantId, stage, number, createdAt",
    items: "id, batchId, variantId, craftId, status, updatedAt",
    snapshots: "id, takenAt",
    settings: "key",
  });
  // v2+: db.version(2).stores({...}).upgrade(async (tx) => { ... });
}

export const TABLE_NAMES = [
  "crafts",
  "variants",
  "batches",
  "items",
  "snapshots",
  "settings",
] as const;
export type TableName = (typeof TABLE_NAMES)[number];

export const db = new ForgeDB();
