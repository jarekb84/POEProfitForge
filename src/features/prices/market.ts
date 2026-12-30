// Pulling current prices into a snapshot, when asked or when the last one is old.
import { useCallback, useState } from "react";
import type { CurrencyName, Rates } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { withMarket, withOverrides, withoutOverride } from "./overrides";
import { poeNinjaSource } from "./poeNinja";
import { commitSnapshot, latestSnapshot } from "./snapshot.repo";
import type { PriceSource } from "./source";

/** The active source. Swap here to change where market prices come from. */
export const priceSource: PriceSource = poeNinjaSource;

/**
 * Pulls current market rates and stores them as a new snapshot. Manual
 * overrides in the latest snapshot are carried forward — a refresh updates
 * the market, it does not undo what the user said a currency is worth.
 */
export async function refreshMarketSnapshot(league: string | undefined): Promise<PriceSnapshot> {
  if (!league) throw new Error("No league selected.");
  const market = await priceSource.fetchRates(league);
  const latest = await latestSnapshot(league);
  return commitSnapshot({
    ...withMarket(latest, market.rates),
    league,
    marketFetchedAt: market.fetchedAt,
  });
}

/**
 * Refreshes from the market when the latest snapshot is older than `maxAgeMs`.
 * Used before high-frequency price-sensitive work (sales) so the pre-filled
 * sale-time snapshot is current without the user thinking about it.
 */
export async function refreshIfStale(
  league: string | undefined,
  maxAgeMs = 30 * 60 * 1000,
): Promise<void> {
  if (!league) return;
  const latest = await latestSnapshot(league);
  const age = latest ? Date.now() - new Date(latest.takenAt).getTime() : Number.POSITIVE_INFINITY;
  if (age < maxAgeMs) return;
  try {
    await refreshMarketSnapshot(league);
  } catch {
    /* the price strip shows staleness; a failed background refresh is not an error */
  }
}

/** Stores user-edited rates on top of `base` (default: the league's latest snapshot). */
export async function commitManualRates(
  typed: Rates,
  league: string | undefined,
  base?: PriceSnapshot,
): Promise<PriceSnapshot> {
  if (!league) throw new Error("No league selected.");
  const from = base ?? (await latestSnapshot(league));
  return commitSnapshot({
    ...withOverrides(from, typed),
    league,
    marketFetchedAt: from?.marketFetchedAt,
  });
}

/** Drops a manual override; the currency goes back to its market rate. */
export async function revertManualRate(
  currency: CurrencyName,
  league: string | undefined,
  base?: PriceSnapshot,
): Promise<PriceSnapshot> {
  if (!league) throw new Error("No league selected.");
  const from = base ?? (await latestSnapshot(league));
  return commitSnapshot({
    ...withoutOverride(from, currency),
    league,
    marketFetchedAt: from?.marketFetchedAt,
  });
}

export function useMarketRefresh(league: string | undefined): {
  refresh: () => Promise<PriceSnapshot | undefined>;
  busy: boolean;
  error: string | undefined;
} {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const refresh = useCallback(async () => {
    setBusy(true);
    setError(undefined);
    try {
      return await refreshMarketSnapshot(league);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }, [league]);
  return { refresh, busy, error };
}
