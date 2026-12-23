// What was captured for each of a craft's builds, scored by the build's weights as they are now.
import { useMemo } from "react";
import type { Craft } from "@/domain/craft";
import { itemActive } from "@/domain/item";
import type { ParsedItem } from "@/domain/item-text/types";
import type { MarketPage } from "@/domain/market";
import type { Rates } from "@/domain/money";
import { useAllItems } from "@/features/items/item.repo";
import { useKnowledge } from "@/knowledge/ready";
import { PRICING_DAYS, useMarketPages } from "./market.repo";
import { type Offer, offersOf } from "./offers";
import { isWeighted } from "./points";

export interface BuildMarket {
  pages: MarketPage[];
  offers: Offer[];
}

const NONE: ReadonlyMap<string, BuildMarket> = new Map();

export function useBuildMarkets(
  craft: Craft | undefined,
  league: string | undefined,
  rates: Rates | undefined,
  days = PRICING_DAYS,
): ReadonlyMap<string, BuildMarket> {
  const ready = useKnowledge();
  const builds = useMemo(() => (craft?.builds ?? []).filter(isWeighted), [craft?.builds]);
  const all = useMarketPages(
    builds.map((b) => b.id),
    days,
  );
  return useMemo(() => {
    if (!ready || !league || !rates || !all?.length) return NONE;
    const now = Date.now();
    return new Map(
      builds.map((b) => {
        const pages = all.filter((p) => p.buildId === b.id && p.league === league);
        return [b.id, { pages, offers: offersOf(pages, b, { league, rates, now }) }];
      }),
    );
  }, [ready, builds, league, rates, all]);
}

/** The user's own items for sale: never their own competition. */
export function useOwnForSale(): ParsedItem[] {
  const items = useAllItems();
  return useMemo(
    () => (items ?? []).flatMap((i) => (itemActive(i) && i.result ? [i.result] : [])),
    [items],
  );
}
