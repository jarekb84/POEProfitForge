/**
 * The league as a dimension of the data. Crafts and variants are knowledge
 * and carry no league; batches do, and items inherit it through their batch.
 * Everything here is pure: given batches and items, slice or group them by
 * league without ever adding money across leagues (a Forbidden Rites divine
 * and a Standard divine are different units).
 */

import type { Batch, Item } from "@/domain/batch";
import { atAsking } from "@/features/repricing/slide";
import { groupBy, type ProfitLine, summarize } from "@/features/summary/profit";

/** Lens value meaning "every league, grouped". Never a real league name. */
export const ALL_LEAGUES = "*";

/** Leagues that have batches, newest first (by their most recent batch). */
export function leaguesByRecency(batches: Iterable<Batch>): string[] {
  const newest = new Map<string, string>();
  for (const b of batches) {
    const seen = newest.get(b.league);
    if (seen === undefined || b.createdAt > seen) newest.set(b.league, b.createdAt);
  }
  return [...newest.entries()].sort((a, b) => b[1].localeCompare(a[1])).map(([l]) => l);
}

/** Batches per league, in `leaguesByRecency` order. */
export function batchesByLeague(batches: Iterable<Batch>): Map<string, Batch[]> {
  const list = [...batches];
  const out = new Map<string, Batch[]>();
  for (const l of leaguesByRecency(list)) out.set(l, []);
  for (const b of list) out.get(b.league)?.push(b);
  return out;
}

/** Batches in one league, or all of them for `ALL_LEAGUES`. */
export function batchesInLeague(batches: Iterable<Batch>, league: string): Batch[] {
  const list = [...batches];
  return league === ALL_LEAGUES ? list : list.filter((b) => b.league === league);
}

/** Items whose batch is among `batches` (the item side of a league slice). */
export function itemsInBatches(items: Iterable<Item>, batches: Iterable<Batch>): Item[] {
  const ids = new Set<string>();
  for (const b of batches) ids.add(b.id);
  return [...items].filter((i) => ids.has(i.batchId));
}

/** Items per league (via their batch), in `leaguesByRecency` order. Items without a batch are dropped. */
export function itemsByLeague(
  items: Iterable<Item>,
  batches: Iterable<Batch>,
): Map<string, Item[]> {
  const list = [...batches];
  const leagueOfBatch = new Map(list.map((b) => [b.id, b.league]));
  const out = new Map<string, Item[]>();
  for (const l of leaguesByRecency(list)) out.set(l, []);
  for (const it of items) {
    const l = leagueOfBatch.get(it.batchId);
    if (l !== undefined) out.get(l)?.push(it);
  }
  return out;
}

/**
 * Per-league, per-craft profit lines. A craft appears under a league only
 * when it has a batch there — a craft untried this league has no entry, not
 * a zero line — so the crafts list can read "untried" from absence.
 */
export function craftStatsByLeague(
  batches: Iterable<Batch>,
  items: Iterable<Item>,
): Map<string, Map<string, ProfitLine>> {
  const byLeague = batchesByLeague(batches);
  const all = [...items];
  const out = new Map<string, Map<string, ProfitLine>>();
  for (const [league, bs] of byLeague) {
    const lines = groupBy(itemsInBatches(all, bs), (i) => i.craftId, atAsking);
    for (const b of bs) {
      if (!lines.has(b.craftId)) lines.set(b.craftId, summarize([], atAsking));
    }
    out.set(league, lines);
  }
  return out;
}

/**
 * The compact form for tight spaces (the icon rail): initials for multi-word
 * names ("Forbidden Rites" → "FR", "Hardcore Runes of Aldur" → "HRA"),
 * the first three letters otherwise ("Standard" → "Sta").
 */
export function shortLeagueName(league: string): string {
  const words = league.split(/\s+/).filter((w) => w.length > 0 && w.toLowerCase() !== "of");
  if (words.length >= 2) return words.map((w) => w[0]?.toUpperCase() ?? "").join("");
  return league.slice(0, 3);
}
