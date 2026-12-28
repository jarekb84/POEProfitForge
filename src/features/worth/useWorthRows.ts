// Everything a build's modifier table is made of, gathered: the market captured, own sales, other sites' readings.
import { useMemo } from "react";
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { askedOn } from "@/features/pricing/coverage";
import { statLines } from "@/features/pricing/itemStats";
import { listingLines } from "@/features/pricing/offers";
import { valuesOf, type WeightedBuild } from "@/features/pricing/score";
import { useBuildMarkets } from "@/features/pricing/useBuildMarkets";
import { useOwnSales } from "@/features/pricing/useOwnSales";
import { useLeague } from "@/features/settings/settings.repo";
import { useKnowledge, useModPool } from "@/knowledge/ready";
import { type Sample, type Weigh, weighAlike } from "./evidence";
import { useModifierUses } from "./uses";
import { type WorthRow, worthRows } from "./worthRows";

export function useWorthRows(
  craft: Craft,
  build: WeightedBuild,
  items: readonly Item[],
): { rows: WorthRow[]; asks: Weigh; sales: Weigh } {
  const ready = useKnowledge();
  const pool = useModPool();
  const league = useLeague();
  const rates = useLatestSnapshot(league)?.rates;
  const offers = useBuildMarkets(craft, league, rates).get(build.id)?.offers;
  const sold = useOwnSales(craft, build);
  const { usesOf } = useModifierUses();
  const base = useMemo(() => commonestBase(items), [items]);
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
  const sales = useMemo(
    () => sold.map((s): Sample => ({ ...s, has: valuesOf(statLines(s.item), build) })),
    [sold, build],
  );
  const pairs = useMemo(() => (build.worth?.together ?? []).map((t) => t.refs), [build]);
  const asksSay = useMemo(() => weighAlike(listings, pairs), [listings, pairs]);
  const salesSay = useMemo(() => weighAlike(sales, pairs), [sales, pairs]);
  const rows = ready
    ? worthRows({
        build,
        premium: craft.premium ?? [],
        base: pool ? base : undefined,
        seen: [...listings, ...sales],
        usesOf,
        asks: asksSay,
        sales: salesSay,
      })
    : [];
  return { rows, asks: asksSay, sales: salesSay };
}

function commonestBase(items: readonly Item[]): string | undefined {
  const counts = new Map<string, number>();
  for (const { base, result } of items) {
    const name = (result ?? base).baseType;
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}
