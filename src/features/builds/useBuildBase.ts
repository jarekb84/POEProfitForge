// The bound build's base price as the variant screens see it: current league only.
import { useMemo } from "react";
import type { Craft } from "@/domain/entities";
import { useLatestSnapshot, useSnapshotLeagues } from "@/features/prices/snapshot.repo";
import { type BuildBase, baseSearchesOf, buildBasePrice } from "./bound";

export function useBuildBase(craft: Craft, buildId: string | undefined): BuildBase | undefined {
  const snapshot = useLatestSnapshot();
  const ids = useMemo(
    () =>
      baseSearchesOf(craft, buildId).flatMap((t) =>
        t.observed ? [t.observed.price.snapshotId] : [],
      ),
    [craft, buildId],
  );
  const leagueOf = useSnapshotLeagues(ids);
  return useMemo(
    () =>
      buildBasePrice(craft, buildId, (id) => {
        const l = leagueOf.get(id);
        return l === undefined || !snapshot || l === snapshot.league;
      }),
    [craft, buildId, leagueOf, snapshot],
  );
}
