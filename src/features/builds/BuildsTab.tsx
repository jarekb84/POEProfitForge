// A craft's Builds tab: its trade searches, then whether it still makes money at today's prices.
import { useMemo } from "react";
import type { Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { MaterialPrices } from "@/features/prices/PriceStrip";
import { useLatestSnapshot, useSnapshotLeagues } from "@/features/prices/snapshot.repo";
import { CapturedMarket } from "@/features/pricing/panels/CapturedMarket";
import { BucketCount } from "@/features/pricing/panels/ScoreBuckets";
import { isWeighted } from "@/features/pricing/points";
import { Empty, Panel } from "@/ui/primitives";
import { SearchesPanel } from "./SearchesPanel";
import { SpreadCard } from "./SpreadCard";
import { resultTiers, variantSpread } from "./spread";

/**
 * Builds and their trade searches (top), then "given current prices, does
 * this craft still make money?": cost now (left) against what each search
 * last fetched and what its scores ask (right), as a multiple, with both sides' observation dates so
 * either rotting is visible.
 */
export function BuildsTab({
  craft,
  variants,
  items,
}: {
  craft: Craft;
  variants: Variant[];
  items: Item[];
}) {
  const snapshot = useLatestSnapshot();
  // Which league each observation was frozen in, so an old league's price is
  // named rather than silently compared with today's cost.
  const observedIds = useMemo(
    () => craft.outcomeTiers.flatMap((t) => (t.observed ? [t.observed.price.snapshotId] : [])),
    [craft.outcomeTiers],
  );
  const leagueOf = useSnapshotLeagues(observedIds);
  const spreads = useMemo(
    () =>
      variants.map((v) =>
        variantSpread(
          craft,
          v,
          items.filter((i) => i.variantId === v.id),
          snapshot,
          (id) => leagueOf.get(id),
          variants,
        ),
      ),
    [craft, variants, items, snapshot, leagueOf],
  );
  const materialCurrencies = useMemo(
    () => [...new Set(variants.flatMap((v) => v.standard.map((s) => s.currency)))],
    [variants],
  );

  const weighted = (craft.builds ?? []).some(isWeighted);

  return (
    <>
      <SearchesPanel craft={craft} variants={variants} />
      <CapturedMarket craft={craft} />
      <Panel
        flourish
        title="Still profitable?"
        right={
          <div className="row row--wrap" style={{ gap: 8 }}>
            {weighted && <BucketCount />}
            <MaterialPrices currencies={materialCurrencies} />
          </div>
        }
      >
        {variants.length === 0 && <Empty title="No variants to price" />}
        {resultTiers(craft).length === 0 && !weighted && variants.length > 0 && (
          <div className="warn mb" style={{ fontSize: 12.5 }}>
            Add trade searches with observed prices above to see the spread.
          </div>
        )}
        <div className="stack gap-lg">
          {spreads.map((s) => (
            <SpreadCard key={s.variant.id} craft={craft} spread={s} />
          ))}
        </div>
      </Panel>
    </>
  );
}
