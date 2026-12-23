/**
 * Everything the app knows about an item's price: its score for each of the
 * craft's builds, what the market readings say about that score, and the
 * saved searches it would turn up in. Undefined when there is nothing to
 * say: no weights and no readable search, sold, or another league's item
 * (its prices would be read in the selected one).
 */
import { useMemo } from "react";
import type { Item, PriceBasis } from "@/domain/batch";
import type { Build, BuildWeights, Craft, OutcomeTier } from "@/domain/craft";
import { itemActive } from "@/domain/item";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences } from "@/domain/market";
import type { Rates } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { useAllBatches } from "@/features/batches/batch.repo";
import { resultTiers } from "@/features/builds/spread";
import { useTradeQueries } from "@/features/builds/tradeQueries";
import { useLatestSnapshot, useSnapshotLeagues } from "@/features/prices/snapshot.repo";
import { useLeague } from "@/features/settings/settings.repo";
import { useKnowledge } from "@/knowledge/ready";
import { defencesAsked } from "./conditions";
import { checkScore, type LadderView, readLadder } from "./ladder";
import { matchSearch } from "./match";
import { type ItemScore, scoreItem } from "./score";
import { type Suggestion, suggestPrice } from "./suggest";

export interface BuildGuide extends ItemScore {
  build: Build;
  weights: BuildWeights;
  /** The least score its check asks for, and the least armour, evasion or shield. */
  check: number;
  defences: Defences;
  view: LadderView;
  suggestion?: Suggestion;
}

interface SearchGuide {
  tier: OutcomeTier;
  /** False when the search asks for something the app can't check. */
  sure: boolean;
}

export interface PriceGuide {
  league: string;
  snapshot: PriceSnapshot;
  /** Highest suggestion first, then the builds with none yet, in build order. */
  builds: BuildGuide[];
  /** Dearest first. Only prices seen in this league. */
  searches: SearchGuide[];
}

/** The builds an item could be sold to: all of the craft's with weights, whichever it was made for. */
export function buildGuides(
  craft: Craft,
  item: ParsedItem,
  league: string,
  rates: Rates,
  now: number,
): BuildGuide[] {
  const guides = (craft.builds ?? []).flatMap((build): BuildGuide[] => {
    const { weights } = build;
    if (!weights) return [];
    const scored = scoreItem(item, weights);
    const { score } = scored;
    const defences = defencesAsked(weights, item);
    const view = readLadder(build.ladder ?? [], {
      weightsId: weights.id,
      league,
      now,
      score,
      defences,
    });
    return [
      {
        ...scored,
        build,
        weights,
        check: checkScore(score),
        defences,
        view,
        suggestion: suggestPrice(view, rates),
      },
    ];
  });
  return guides.sort((a, b) => (b.suggestion?.divine ?? -1) - (a.suggestion?.divine ?? -1));
}

/** Why `divine` was asked: the leading suggestion, and whether it was taken. */
export function basisOf(guide: PriceGuide | undefined, divine: number): PriceBasis | undefined {
  const lead = guide?.builds[0];
  if (!lead?.suggestion) return undefined;
  const { suggestion, build, weights, score } = lead;
  return {
    suggested: suggestion.divine,
    accepted: Math.abs(divine - suggestion.divine) <= suggestion.divine * 0.005,
    buildId: build.id,
    build: build.name,
    weightsId: weights.id,
    score,
    rungs: suggestion.rungs,
  };
}

export function usePriceGuide(item: Item, craft: Craft | undefined): PriceGuide | undefined {
  const ready = useKnowledge();
  const selected = useLeague();
  const league = useAllBatches()?.find((b) => b.id === item.batchId)?.league;
  const snapshot = useLatestSnapshot(league);
  const tiers = useMemo(() => (craft ? resultTiers(craft) : []), [craft]);
  const queries = useTradeQueries(tiers.map((t) => t.tradeUrl));
  const leagues = useSnapshotLeagues(
    tiers.flatMap((t) => (t.observed ? [t.observed.price.snapshotId] : [])),
  );
  return useMemo(() => {
    const parsed = item.result;
    if (!ready || !craft || !parsed || !snapshot || !league || league !== selected)
      return undefined;
    if (!itemActive(item)) return undefined;
    const builds = buildGuides(craft, parsed, league, snapshot.rates, Date.now());
    const searches = tiers
      .flatMap((tier): SearchGuide[] => {
        const query = queries.get(tier.tradeUrl ?? "");
        if (!query || !tier.observed) return [];
        if (leagues.get(tier.observed.price.snapshotId) !== league) return [];
        const match = matchSearch(parsed, query);
        return match === "no" ? [] : [{ tier, sure: match === "yes" }];
      })
      .sort((a, b) => priceOf(b.tier) - priceOf(a.tier));
    return builds.length + searches.length > 0 ? { league, snapshot, builds, searches } : undefined;
  }, [ready, craft, item, snapshot, league, selected, tiers, queries, leagues]);
}

const priceOf = (t: OutcomeTier) => t.observed?.price.divine ?? 0;
