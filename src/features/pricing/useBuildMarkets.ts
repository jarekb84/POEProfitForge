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
import type { WeightedBuild } from "./score";

export interface BuildMarket {
  pages: MarketPage[];
  offers: Offer[];
}

const NONE: ReadonlyMap<string, BuildMarket> = new Map();

/** How long a listing's age may lag behind the clock. */
const AGE_MS = 10 * 60_000;

interface Worked {
  build: WeightedBuild;
  league: string;
  rates: Rates;
  at: number;
  market: BuildMarket;
}
/** By the pages as read: a new page, or one taken back, is a new array. */
const worked = new WeakMap<readonly MarketPage[], Map<string, Worked>>();

/**
 * Scoring everything captured takes a noticeable moment, and every row that
 * opens asks for it: worked out once, and again only when the pages, the
 * build, the league or the rates are others.
 */
function marketOf(
  all: readonly MarketPage[],
  build: WeightedBuild,
  league: string,
  rates: Rates,
): BuildMarket {
  let byBuild = worked.get(all);
  if (!byBuild) {
    byBuild = new Map();
    worked.set(all, byBuild);
  }
  const now = Date.now();
  const last = byBuild.get(build.id);
  if (
    last?.build === build &&
    last.league === league &&
    last.rates === rates &&
    now - last.at < AGE_MS
  )
    return last.market;
  const pages = all.filter((p) => p.buildId === build.id && p.league === league);
  const market = { pages, offers: offersOf(pages, build, { league, rates, now }) };
  byBuild.set(build.id, { build, league, rates, at: now, market });
  return market;
}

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
    return new Map(builds.map((b) => [b.id, marketOf(all, b, league, rates)]));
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
