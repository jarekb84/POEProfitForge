/**
 * Price snapshots: frozen currency→divine ratios as of a moment. Every frozen
 * money figure in the app points at one of these by id.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { newId, now } from "@/db/ids";
import { db } from "@/db/schema";
import type { PriceSnapshot, SnapshotSource } from "@/domain/entities";
import type { Rates } from "@/domain/money";

export async function latestSnapshot(): Promise<PriceSnapshot | undefined> {
  return db.snapshots.orderBy("takenAt").last();
}

export async function getSnapshot(id: string): Promise<PriceSnapshot | undefined> {
  return db.snapshots.get(id);
}

export interface CommitSnapshotInput {
  rates: Rates;
  market?: Rates;
  overrides?: Rates;
  source: SnapshotSource;
  league?: string;
  marketFetchedAt?: string;
}

/**
 * Persists a snapshot. If the latest snapshot already has exactly these
 * effective rates and overrides, it is reused instead of creating a duplicate.
 */
export async function commitSnapshot(input: CommitSnapshotInput): Promise<PriceSnapshot> {
  const latest = await latestSnapshot();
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

export function sameRates(a: Rates, b: Rates): boolean {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
}

export function useLatestSnapshot(): PriceSnapshot | undefined {
  return useLiveQuery(() => latestSnapshot(), []);
}

/** Current display rates: the latest snapshot's, or undefined before any exist. */
export function useRates(): Rates | undefined {
  return useLatestSnapshot()?.rates;
}

export function useSnapshot(id: string | undefined): PriceSnapshot | undefined {
  return useLiveQuery(() => (id ? db.snapshots.get(id) : undefined), [id]);
}
