// A currency's market pairs (in div, ex and c, by day) for the exchange page, fetched when it is shown.
import { useEffect, useState } from "react";
import type { CurrencyName } from "@/domain/money";
import { priceSource } from "@/features/prices/market";
import type { PairHistory } from "@/features/prices/source";

/** `undefined` while loading; empty when the source has none or can't be reached. */
export function usePairHistory(
  league: string,
  currency: CurrencyName | undefined,
): PairHistory[] | undefined {
  const [got, setGot] = useState<{ key: string; pairs: PairHistory[] }>();
  const key = `${league}\u0000${currency ?? ""}`;
  useEffect(() => {
    if (!currency) return;
    let live = true;
    priceSource
      .pairHistory(league, currency)
      .catch(() => [])
      .then((pairs) => {
        if (live) setGot({ key, pairs });
      });
    return () => {
      live = false;
    };
  }, [key, league, currency]);
  if (!currency) return [];
  return got?.key === key ? got.pairs : undefined;
}
