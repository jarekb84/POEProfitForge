// Each listed material's daily price in divines (poe.ninja's pair), fetched while the restock list is open.
import { useEffect, useState } from "react";
import { type CurrencyName, DIVINE } from "@/domain/money";
import { priceSource } from "@/features/prices/market";

const NONE = new Map<CurrencyName, DailyPoint[]>();

export interface DailyPoint {
  at: string;
  rate: number;
}

/**
 * By currency: its days oldest first, empty when the source has none.
 * Absent while loading. Each arrives on its own; the source caches each
 * for five minutes, so reopening the list costs nothing. Divine Orb has no
 * divine price to read.
 */
export function usePriceHistories(
  league: string,
  currencies: CurrencyName[],
  enabled: boolean,
): Map<CurrencyName, DailyPoint[]> {
  const [got, setGot] = useState<{ league: string; byCurrency: Map<CurrencyName, DailyPoint[]> }>(
    () => ({ league, byCurrency: new Map() }),
  );
  const key = currencies.join("\u0000");
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    for (const currency of key.split("\u0000")) {
      if (!currency || currency === DIVINE) continue;
      priceSource
        .pairHistory(league, currency)
        .then((pairs) => pairs.find((p) => p.currency === DIVINE)?.history ?? [])
        .catch(() => [])
        .then((history) => {
          if (!live) return;
          setGot((prev) => {
            const byCurrency = new Map(prev.league === league ? prev.byCurrency : undefined);
            byCurrency.set(currency, history);
            return { league, byCurrency };
          });
        });
    }
    return () => {
      live = false;
    };
  }, [league, key, enabled]);
  return got.league === league ? got.byCurrency : NONE;
}
