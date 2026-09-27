// The variant's base price as the variant screens see it: current league only.
import { useMemo } from "react";
import type { Craft, Variant } from "@/domain/entities";
import { useLatestSnapshot, useSnapshotLeagues } from "@/features/prices/snapshot.repo";
import { type BuildBase, baseSearchesOf, baseSearchOf, variantBasePrice } from "./bound";

export function useVariantBase(
  craft: Craft,
  variant: Pick<Variant, "buildId" | "baseSearchId">,
): BuildBase | undefined {
  const snapshot = useLatestSnapshot();
  const { buildId, baseSearchId } = variant;
  const ids = useMemo(() => {
    const own = baseSearchOf(craft, { baseSearchId });
    return (own ? [own] : baseSearchesOf(craft, buildId)).flatMap((t) =>
      t.observed ? [t.observed.price.snapshotId] : [],
    );
  }, [craft, buildId, baseSearchId]);
  const leagueOf = useSnapshotLeagues(ids);
  return useMemo(
    () =>
      variantBasePrice(craft, { baseSearchId }, buildId, (id) => {
        const l = leagueOf.get(id);
        return l === undefined || !snapshot || l === snapshot.league;
      }),
    [craft, buildId, baseSearchId, leagueOf, snapshot],
  );
}
