// Everything a build's modifier table is made of, gathered: the market captured, own sales, other sites' readings, and the weights they point to.
import { useMemo } from "react";
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { askedOn } from "@/features/pricing/coverage";
import { statLines } from "@/features/pricing/itemStats";
import { listingLines } from "@/features/pricing/offers";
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
  const listings = useMemo(
    () =>
      (offers ?? []).map(
        (o): Sample => ({
          ...o,
          has: valuesOf(listingLines(o.listing), build),
          askedFor: askedOn(o.pages),
        }),
      ),
    [offers, build],
  );
  const everySale = useMemo(
    () => sold.map((s): SaleSample => ({ ...s, has: valuesOf(statLines(s.item), build) })),
    [sold, build],
  );
  const sales = useMemo(() => everySale.filter((s) => s.league === league), [everySale, league]);
  const pairs = useMemo(() => (build.worth?.together ?? []).map((t) => t.refs), [build]);
  const asksSay = useMemo(() => weighAlike(listings, pairs), [listings, pairs]);
  const salesSay = useMemo(() => weighAlike(sales, pairs), [sales, pairs]);
  const rows = ready
    ? worthRows({
        build,
        premium: craft.premium ?? [],
        base: pool ? base : undefined,
        affixes,
        seen: [...listings, ...sales],
        usesOf,
        asks: asksSay,
        sales: salesSay,
      })
    : [];
  // The rows are new at every render; the fit only follows the weights in them.
  const weights = JSON.stringify(rows.map((r) => [r.ref, r.weight]));
  const query = useMemo((): FitQuery => {
    const alike = alikeOf(everySale, pairs);
    const times = new Map(
      (build.worth?.together ?? []).flatMap((t) => t.refs.map((r) => [r, t.times] as const)),
    );
    return {
      sales: alike.filter((s) => s.league === league),
      elsewhere: alike.filter((s) => s.league !== league),
      weights: new Map(JSON.parse(weights) as Array<[string, number]>),
      times,
    };
  }, [everySale, pairs, build, league, weights]);
  const fit = useMemo(() => fitWeights(query), [query]);
  const hints = useMemo(() => weightHints(asksSay, fit, query), [asksSay, fit, query]);
  return {
    rows,
    asks: asksSay,
    sales: salesSay,
    fit,
    hints,
  };
}

function commonestBase(items: readonly Item[]): string | undefined {
  const counts = new Map<string, number>();
  for (const { base, result } of items) {
    const name = (result ?? base).baseType;
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}
