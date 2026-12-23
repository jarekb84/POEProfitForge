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
import type { Batch, Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import type { MarketPage } from "@/domain/market";
import type { PriceSnapshot, Setting } from "@/domain/snapshot";

const DB_NAME = "poe-profit-forge";
export const CURRENT_SCHEMA_VERSION = 8;

/**
 * League stamped onto batches and snapshots that predate the league field
 * when no league setting exists to read it from. Everything recorded before
 * schema 3 was recorded in this league.
 */
export const LEGACY_LEAGUE = "Forbidden Rites";

export class ForgeDB extends Dexie {
  crafts!: EntityTable<Craft, "id">;
  variants!: EntityTable<Variant, "id">;
  batches!: EntityTable<Batch, "id">;
  items!: EntityTable<Item, "id">;
  snapshots!: EntityTable<PriceSnapshot, "id">;
  settings!: EntityTable<Setting, "key">;
  marketPages!: EntityTable<MarketPage, "id">;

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
function applySchema(db: Dexie): void {
  db.version(1).stores({
    crafts: "id, name, archived, updatedAt",
    variants: "id, craftId, archived, updatedAt",
    batches: "id, craftId, variantId, stage, number, createdAt",
    items: "id, batchId, variantId, craftId, status, updatedAt",
    snapshots: "id, takenAt",
    settings: "key",
  });
  // v2 (feedback round 1): record shapes changed — links carry a kind,
  // variants have baseLinks, desired modifiers lost weight/minTier and gained
  // `key`, crafts lost thresholds. Indexes are unchanged. No upgrade: v1 data
  // was throwaway and is reset from Settings rather than migrated.
  db.version(2).stores({
    crafts: "id, name, archived, updatedAt",
    variants: "id, craftId, archived, updatedAt",
    batches: "id, craftId, variantId, stage, number, createdAt",
    items: "id, batchId, variantId, craftId, status, updatedAt",
    snapshots: "id, takenAt",
    settings: "key",
  });
  // v3 (league support): batches and snapshots belong to a league. Records
  // from before get the selected league, or LEGACY_LEAGUE when none is set.
  // Mirrored for backups in `migrateBackup`.
  db.version(3)
    .stores({
      crafts: "id, name, archived, updatedAt",
      variants: "id, craftId, archived, updatedAt",
      batches: "id, craftId, variantId, stage, number, league, createdAt",
      items: "id, batchId, variantId, craftId, status, updatedAt",
      snapshots: "id, takenAt, league",
      settings: "key",
    })
    .upgrade(async (tx) => {
      const setting = await tx.table("settings").get(SETTING_LEAGUE_KEY);
      const league = leagueForLegacyRows(setting?.value);
      const stamp = (row: { league?: string }) => {
        if (!row.league) row.league = league;
      };
      await tx.table("batches").toCollection().modify(stamp);
      await tx.table("snapshots").toCollection().modify(stamp);
    });
  // v4 (modifier classes): a desired modifier's `key` flag becomes its
  // class — premium when it was key, good otherwise — and the craft's key
  // multiplier goes; the weights are global now. Grades from before read
  // as stale. Mirrored for backups in `migrateBackup`.
  db.version(4)
    .stores({
      crafts: "id, name, archived, updatedAt",
      variants: "id, craftId, archived, updatedAt",
      batches: "id, craftId, variantId, stage, number, league, createdAt",
      items: "id, batchId, variantId, craftId, status, updatedAt",
      snapshots: "id, takenAt, league",
      settings: "key",
    })
    .upgrade(async (tx) => {
      await tx.table("crafts").toCollection().modify(classifyDesiredMods);
    });
  // v5 (situational quantities): a variant's situational materials carry a
  // per-click quantity, like its standard plan. Bare currency names become
  // one per click. Mirrored for backups in `migrateBackup`.
  db.version(5)
    .stores({
      crafts: "id, name, archived, updatedAt",
      variants: "id, craftId, archived, updatedAt",
      batches: "id, craftId, variantId, stage, number, league, createdAt",
      items: "id, batchId, variantId, craftId, status, updatedAt",
      snapshots: "id, takenAt, league",
      settings: "key",
    })
    .upgrade(async (tx) => {
      await tx.table("variants").toCollection().modify(quantifySituational);
    });
  // v6 (builds): outcome tier groups become builds — `tierGroups` is
  // `builds`, a tier's `groupId` its `buildId`. Mirrored for backups in
  // `migrateBackup`.
  db.version(6)
    .stores({
      crafts: "id, name, archived, updatedAt",
      variants: "id, craftId, archived, updatedAt",
      batches: "id, craftId, variantId, stage, number, league, createdAt",
      items: "id, batchId, variantId, craftId, status, updatedAt",
      snapshots: "id, takenAt, league",
      settings: "key",
    })
    .upgrade(async (tx) => {
      await tx.table("crafts").toCollection().modify(groupsToBuilds);
    });
  // v7 (hit estimates): a variant's hit chance gains what it is a chance of
  // and the simulation behind it — `hitChance` becomes `hit.chance`.
  // Mirrored for backups in `migrateBackup`.
  db.version(7)
    .stores({
      crafts: "id, name, archived, updatedAt",
      variants: "id, craftId, archived, updatedAt",
      batches: "id, craftId, variantId, stage, number, league, createdAt",
      items: "id, batchId, variantId, craftId, status, updatedAt",
      snapshots: "id, takenAt, league",
      settings: "key",
    })
    .upgrade(async (tx) => {
      await tx.table("variants").toCollection().modify(hitToEstimate);
    });
  // v8 (market pages): a table of its own for the trade pages read while
  // pricing. Nothing that was there changes; an older backup simply has none.
  db.version(8).stores({
    crafts: "id, name, archived, updatedAt",
    variants: "id, craftId, archived, updatedAt",
    batches: "id, craftId, variantId, stage, number, league, createdAt",
    items: "id, batchId, variantId, craftId, status, updatedAt",
    snapshots: "id, takenAt, league",
    settings: "key",
    marketPages: "id, craftId, [buildId+at]",
  });
}

/** v6 → v7 for one variant row: `hitChance` → `hit.chance`. In place, idempotent. */
export function hitToEstimate(variant: { hitChance?: number; hit?: { chance?: number } }): void {
  if (variant.hitChance !== undefined) {
    variant.hit = { ...variant.hit, chance: variant.hit?.chance ?? variant.hitChance };
  }
  delete variant.hitChance;
}

/** v5 → v6 for one craft row: `tierGroups` → `builds`, each tier's `groupId` → `buildId`. In place, idempotent. */
export function groupsToBuilds(craft: {
  tierGroups?: unknown[];
  builds?: unknown[];
  outcomeTiers?: Array<{ groupId?: string; buildId?: string }>;
}): void {
  if (craft.tierGroups) {
    craft.builds = [...(craft.builds ?? []), ...craft.tierGroups];
    delete craft.tierGroups;
  }
  for (const t of craft.outcomeTiers ?? []) {
    if (t.groupId !== undefined) {
      t.buildId ??= t.groupId;
      delete t.groupId;
    }
  }
}

/** v4 → v5 for one variant row: situational names become `{ currency, qty: 1 }`. In place, idempotent. */
export function quantifySituational(variant: { situational?: unknown[] }): void {
  variant.situational = (variant.situational ?? []).map((s) =>
    typeof s === "string" ? { currency: s, qty: 1 } : s,
  );
}

/** v3 → v4 for one craft row: `key` → `class`, `keyMultiplier` dropped. In place. */
export function classifyDesiredMods(craft: {
  desiredMods?: Array<{ key?: boolean; class?: string }>;
  keyMultiplier?: number;
}): void {
  for (const m of craft.desiredMods ?? []) {
    if (!m.class) m.class = m.key ? "premium" : "good";
    delete m.key;
  }
  delete craft.keyMultiplier;
}

/** The settings row that names the selected league (`SETTING_KEYS.league`). */
export const SETTING_LEAGUE_KEY = "league";

/** Which league legacy (pre-v3) rows belong to, given the stored setting value. */
export function leagueForLegacyRows(setting: unknown): string {
  return typeof setting === "string" && setting ? setting : LEGACY_LEAGUE;
}

export const TABLE_NAMES = [
  "crafts",
  "variants",
  "batches",
  "items",
  "snapshots",
  "settings",
  "marketPages",
] as const;
export type TableName = (typeof TABLE_NAMES)[number];

export const db = new ForgeDB();
