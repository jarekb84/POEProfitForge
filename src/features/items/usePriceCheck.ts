// The price check as a price is typed (asking or sale): a toast when it looks like the wrong currency.
import { useCallback } from "react";
import type { Item } from "@/domain/entities";
import { displayName } from "@/domain/item-text/types";
import { currencyAbbrev, DIVINE, freeze, type Money, type Rates } from "@/domain/money";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useToast } from "@/ui/toast";
import { useAllItems } from "./item.repo";
import { type PriceSlip, pricePoint, priceSlip } from "./priceCheck";

const one = (n: number) => String(Math.round(n * 10) / 10);

/** What the slip looks like, in a line: the price, what its peers go for, the likely meaning. */
function slipText(slip: PriceSlip): string {
  const { money, sold } = slip.point;
  const { peers, scores } = slip;
  return `${sold ? "Sold for" : "Asking"} ${money.amount} ${currencyAbbrev(money.currency)}, but ${peers.count} items graded like it (${scores.low}–${scores.high}) go for ${one(peers.low)}–${one(peers.high)} ${currencyAbbrev(DIVINE)}. Meant ${money.amount} ${currencyAbbrev(DIVINE)}?`;
}

/**
 * Checks a price about to be kept against the same craft's items in the
 * same league, and says so for five seconds when it looks like chaos typed
 * for divines. Never blocks: the price is kept either way.
 */
export function usePriceCheck(): (item: Item, money: Money, rates: Rates, sold?: boolean) => void {
  const items = useAllItems();
  const batches = useAllBatches();
  const toast = useToast();
  return useCallback(
    (item, money, rates, sold = false) => {
      if (!items || !batches || !item.grade || item.scrapped) return;
      const league = batches.find((b) => b.id === item.batchId)?.league;
      const inLeague = new Set(batches.filter((b) => b.league === league).map((b) => b.id));
      const peers = items.flatMap((i) =>
        i.craftId === item.craftId && inLeague.has(i.batchId) ? (pricePoint(i) ?? []) : [],
      );
      const point = {
        id: item.id,
        craftId: item.craftId,
        score: item.grade.score,
        money: freeze(money, rates, ""),
        at: new Date().toISOString(),
        sold,
      };
      const slip = priceSlip(point, peers);
      if (slip) toast.warn(`${displayName(item.result ?? item.base)}: ${slipText(slip)}`);
    },
    [items, batches, toast],
  );
}
