// Everything a build's modifier table is made of, gathered: the market captured, own sales, other sites' readings, and the weights they point to.
import { useMemo } from "react";
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { kept } from "@/domain/kept";
import type { PremiumReading } from "@/domain/worth";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { askedOn } from "@/features/pricing/coverage";
import { statLines } from "@/features/pricing/itemStats";
import { listingLines, type Offer } from "@/features/pricing/offers";
import { valuesOf, type WeightedBuild } from "@/features/pricing/score";
import { useBuildMarkets } from "@/features/pricing/useBuildMarkets";
import { type OwnSale, useEverySale } from "@/features/pricing/useOwnSales";
import { useLeague } from "@/features/settings/settings.repo";
import { useKnowledge, useModPool } from "@/knowledge/ready";
import { affixesOf } from "./affixes";
import { alikeOf, type Sample, type Weigh, weighAlike } from "./evidence";
import { type Fit, type FitQuery, fitWeights } from "./fit";
import { type WeightHint, weightHints } from "./suggestions";
import { useModifierUses } from "./uses";
import { type WorthRow, worthRows } from "./worthRows";

type SaleSample = Sample & Pick<OwnSale, "batchId" | "league">;

export function useWorthRows(
  craft: Craft,
  build: WeightedBuild,
  items: readonly Item[],
): {
  rows: WorthRow[];
  asks: Weigh;
  sales: Weigh;
  fit: Fit;
  hints: ReadonlyMap<string, WeightHint>;
} {
  const ready = useKnowledge();
  const pool = useModPool();
  const league = useLeague();
  const rates = useLatestSnapshot(league)?.rates;
  const offers = useBuildMarkets(craft, league, rates).get(build.id)?.offers;
  const sold = useEverySale(craft, build);
  const { usesOf } = useModifierUses();
  const base = useMemo(() => commonestBase(items), [items]);
  const affixes = useMemo(
    () => (ready ? affixesOf(pool ? base : undefined, items) : new Map()),
    [ready, pool, base, items],
  );
  const listings = listingsOf(offers, build);
  const everySale = samplesOf(sold, build);
  const sales = inLeague(everySale, league);
  const pairs = pairsOf(build);
  const asksSay = weighed(listings, pairs);
  const salesSay = weighed(sales, pairs);
  const premium = craft.premium ?? NO_PAGES;
  const rows = useMemo(
    () =>
      ready
        ? worthRows({
            build,
            premium,
            base: pool ? base : undefined,
            affixes,
            seen: [...listings, ...sales],
            usesOf,
            asks: asksSay,
            sales: salesSay,
          })
        : [],
    [ready, build, premium, pool, base, affixes, listings, sales, usesOf, asksSay, salesSay],
  );
  // The fit only follows the weights in the rows, not the rest of them.
  const query = fitQuery(
    everySale,
    build,
    league,
    JSON.stringify(rows.map((r) => [r.ref, r.weight])),
  );
  const fit = fitted(query);
  const hints = hinted(asksSay, fit, query);
  return {
    rows,
    asks: asksSay,
    sales: salesSay,
    fit,
    hints,
  };
}

// Each is a noticeable moment on a season's sales and listings, and every visit to the tab asks for all of them.
const NO_PAGES: readonly PremiumReading[] = [];
const NO_OFFERS: readonly Offer[] = [];
const listingsOf = kept((offers: readonly Offer[] = NO_OFFERS, build: WeightedBuild) =>
  offers.map(
    (o): Sample => ({
      ...o,
      has: valuesOf(listingLines(o.listing), build),
      askedFor: askedOn(o.pages),
    }),
  ),
);
const samplesOf = kept((sold: readonly OwnSale[], build: WeightedBuild) =>
  sold.map((s): SaleSample => ({ ...s, has: valuesOf(statLines(s.item), build) })),
);
const inLeague = kept((sales: readonly SaleSample[], league: string | undefined) =>
  sales.filter((s) => s.league === league),
);
const pairsOf = kept((build: WeightedBuild) => (build.worth?.together ?? []).map((t) => t.refs));
const weighed = kept(weighAlike);
const fitQuery = kept(
  (
    everySale: readonly SaleSample[],
    build: WeightedBuild,
    league: string | undefined,
    weights: string,
  ): FitQuery => {
    const alike = alikeOf(everySale, pairsOf(build));
    const times = new Map(
      (build.worth?.together ?? []).flatMap((t) => t.refs.map((r) => [r, t.times] as const)),
    );
    return {
      sales: alike.filter((s) => s.league === league),
      elsewhere: alike.filter((s) => s.league !== league),
      weights: new Map(JSON.parse(weights) as Array<[string, number]>),
      times,
    };
  },
);
const fitted = kept(fitWeights);
const hinted = kept(weightHints);

function commonestBase(items: readonly Item[]): string | undefined {
  const counts = new Map<string, number>();
  for (const { base, result } of items) {
    const name = (result ?? base).baseType;
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}
