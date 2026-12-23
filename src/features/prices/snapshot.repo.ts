/**
 * Price snapshots: frozen currency→divine ratios as of a moment. Every frozen
 * money figure in the app points at one of these by id. Snapshots belong to
 * the league they were fetched for; "latest" is always asked per league so
 * one league's prices never stand in for another's.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { newId, now } from "@/db/ids";
import { NO_QUERY, sharedLiveQueryFamily, useSharedQuery } from "@/db/live";
import { db } from "@/db/schema";
import { type CurrencyName, type Rates, rateOf } from "@/domain/money";
import type { PriceSnapshot, SnapshotSource } from "@/domain/snapshot";
import { useLeague } from "@/features/settings/settings.repo";

/** Newest snapshot for `league`; nothing until a league is known. */
export async function latestSnapshot(
  league: string | undefined,
): Promise<PriceSnapshot | undefined> {
  if (!league) return undefined;
  const ofLeague = await db.snapshots.where("league").equals(league).sortBy("takenAt");
  return ofLeague.at(-1);
}

/** Every snapshot of `league`, for figures that belong to past moments. */
export const snapshotsIn = (league: string): Promise<PriceSnapshot[]> =>
  db.snapshots.where("league").equals(league).toArray();

/** The one taken nearest to `at` that knows `currency`: what it was worth around then. */
export function nearestSnapshot(
  snapshots: readonly PriceSnapshot[],
  at: string,
  currency: CurrencyName,
): PriceSnapshot | undefined {
  const away = (s: PriceSnapshot) => Math.abs(Date.parse(s.takenAt) - Date.parse(at));
  let best: PriceSnapshot | undefined;
  for (const s of snapshots)
    if (rateOf(s.rates, currency) !== undefined && (!best || away(s) < away(best))) best = s;
  return best;
}

export interface CommitSnapshotInput {
  rates: Rates;
  market?: Rates;
  overrides?: Rates;
  source: SnapshotSource;
  league: string;
  marketFetchedAt?: string;
}

/**
 * Persists a snapshot. If the league's latest snapshot already has exactly
 * these effective rates and overrides, it is reused instead of creating a
 * duplicate.
 */
export async function commitSnapshot(input: CommitSnapshotInput): Promise<PriceSnapshot> {
  if (!input.league) throw new Error("No league selected.");
  const latest = await latestSnapshot(input.league);
  if (
    latest &&
    sameRates(latest.rates, input.rates) &&
    sameRates(latest.overrides ?? {}, input.overrides ?? {})
  )
    return latest;
  const snap: PriceSnapshot = {
    id: newId(),
    takenAt: now(),
    rates: { ...input.rates },
    market: input.market,
    overrides: input.overrides,
    source: input.source,
    league: input.league,
    marketFetchedAt: input.marketFetchedAt,
  };
  await db.snapshots.add(snap);
  return snap;
}

function sameRates(a: Rates, b: Rates): boolean {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
}

/**
 * Latest snapshot for `league` (default: the selected league); undefined
 * until the league is known or before any exist. Pass a batch's league when
 * working inside that batch so its figures freeze in the right unit.
 */
const latestIn = sharedLiveQueryFamily((league) => latestSnapshot(league));

export function useLatestSnapshot(league?: string): PriceSnapshot | undefined {
  const selected = useLeague();
  const l = league ?? selected;
  return useSharedQuery(l ? latestIn(l) : NO_QUERY);
}

/** Current display rates: the selected league's latest snapshot's, or undefined before any exist. */
export function useRates(): Rates | undefined {
  return useLatestSnapshot()?.rates;
}

const snapshotById = sharedLiveQueryFamily((id) => db.snapshots.get(id));

export function useSnapshot(id: string | undefined): PriceSnapshot | undefined {
  return useSharedQuery(id ? snapshotById(id) : NO_QUERY);
}

const NO_LEAGUES = new Map<string, string>();

/** League of each snapshot id (frozen figures name their snapshot, not their league). */
export function useSnapshotLeagues(ids: string[]): Map<string, string> {
  const key = ids.join("|");
  return (
    useLiveQuery(async () => {
      if (ids.length === 0) return NO_LEAGUES;
      const snaps = await db.snapshots.bulkGet(ids);
      const m = new Map<string, string>();
      for (const s of snaps) if (s) m.set(s.id, s.league);
      return m;
    }, [key]) ?? NO_LEAGUES
  );
}
