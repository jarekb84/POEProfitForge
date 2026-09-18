import { useCallback, useState } from "react";
import type { PriceSnapshot } from "@/domain/entities";
import type { Rates } from "@/domain/money";
import { poeNinjaSource } from "./poeNinja";
import { commitSnapshot, latestSnapshot } from "./snapshot.repo";
import type { PriceSource } from "./source";

/** The active source. Swap here to change where market prices come from. */
export const priceSource: PriceSource = poeNinjaSource;

/**
 * Pulls current market rates and stores them as a new snapshot. Manual
 * overrides in the previous snapshot are *not* carried forward — a refresh
 * means "start again from the market".
 */
export async function refreshMarketSnapshot(league: string): Promise<PriceSnapshot> {
  const market = await priceSource.fetchRates(league);
  return commitSnapshot({
    rates: market.rates,
    source: "market",
    league,
    marketFetchedAt: market.fetchedAt,
  });
}

/**
 * Refreshes from the market when the latest snapshot is older than `maxAgeMs`.
 * Used before high-frequency price-sensitive work (sales) so the pre-filled
 * sale-time snapshot is current without the user thinking about it.
 */
export async function refreshIfStale(league: string, maxAgeMs = 30 * 60 * 1000): Promise<void> {
  const latest = await latestSnapshot();
  const age = latest ? Date.now() - new Date(latest.takenAt).getTime() : Number.POSITIVE_INFINITY;
  if (age < maxAgeMs) return;
  try {
    await refreshMarketSnapshot(league);
  } catch {
    /* the price strip shows staleness; a failed background refresh is not an error */
  }
}

/** Stores user-edited rates on top of `base` (default: the latest snapshot). */
export async function commitManualRates(
  overrides: Rates,
  league: string,
  base?: PriceSnapshot,
): Promise<PriceSnapshot> {
  const from = base ?? (await latestSnapshot());
  const rates: Rates = { ...(from?.rates ?? {}), ...overrides };
  const source = from?.source === "market" || from?.source === "mixed" ? "mixed" : "manual";
  return commitSnapshot({ rates, source, league, marketFetchedAt: from?.marketFetchedAt });
}

export function useMarketRefresh(league: string): {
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
