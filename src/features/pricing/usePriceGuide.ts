/**
 * Everything the app knows about an item's price: its score for each of the
 * craft's builds, what the captured listings say about that score, and the
 * saved searches it would turn up in. Undefined when there is nothing to
 * say: no weights and no readable search, sold, or another league's item
 * (its prices would be read in the selected one).
 */
import { useMemo } from "react";
import type { Item, PriceBasis } from "@/domain/batch";
import type { Craft, OutcomeTier } from "@/domain/craft";
import { itemActive } from "@/domain/item";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences, MarketPage, MustHave } from "@/domain/market";
import type { Rates } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import type { TradeQuery } from "@/domain/trade-query";
import { useAllBatches } from "@/features/batches/batch.repo";
import { resultTiers } from "@/features/builds/spread";
import { useTradeQueries } from "@/features/builds/tradeQueries";
import { useLatestSnapshot, useSnapshotLeagues } from "@/features/prices/snapshot.repo";
import { useLeague } from "@/features/settings/settings.repo";
import { useKnowledge } from "@/knowledge/ready";
import { searchFor } from "./check";
import { defencesAsked } from "./conditions";
import { statLines } from "./itemStats";
import { type MarketView, viewMarket } from "./marketView";
import { matchSearch } from "./match";
import { chosenFor, type Need, needsOf, pairNeeds } from "./mustHaves";
import type { Offer } from "./offers";
import { isWeighted } from "./points";
import { type ItemScore, scoreItem, type WeightedBuild } from "./score";
import { type Suggestion, suggestPrice } from "./suggest";
import { type BuildMarket, useBuildMarkets } from "./useBuildMarkets";

export interface BuildGuide extends ItemScore {
  build: WeightedBuild;
  /** What a listing must have to compete with it. */
  needs: Need[];
  /** The search its check opens, the least sum that asks for, and the least armour, evasion or shield. */
  search: TradeQuery;
  check: number;
  defences: Defences;
  pages: readonly MarketPage[];
  offers: readonly Offer[];
  view: MarketView;
  /** What the same listings say with only the pairs required, when more is. */
  plain?: MarketView;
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
  markets: ReadonlyMap<string, BuildMarket>,
  own: readonly ParsedItem[],
  rates: Rates,
  now: number,
  mustHaves: Item["mustHaves"] = {},
): BuildGuide[] {
  const guides = (craft.builds ?? []).filter(isWeighted).map((build): BuildGuide => {
    const { weights } = build;
    const scored = scoreItem(item, build);
    const needs = needsOf(item, build, chosenFor(mustHaves, build.id));
    const defences = defencesAsked(weights, item);
    const { query: search, least: check } = searchFor(item, build, needs, defences);
    const { pages = [], offers = [] } = markets.get(build.id) ?? {};
    const asked = { score: scored.score, lines: statLines(item), weights, defences, own, now };
    const view = viewMarket(pages, offers, { ...asked, needs, search });
    const usual = pairNeeds(item, build);
    const added = needs.some((n) => !usual.some((u) => u.id === n.id));
    const plain = added
      ? viewMarket(pages, offers, {
          ...asked,
          needs: usual,
          search: searchFor(item, build, usual, defences).query,
        })
      : undefined;
    return {
      ...scored,
      build,
      needs,
      search,
      check,
      defences,
      pages,
      offers,
      view,
      plain,
      suggestion: suggestPrice(view, rates),
    };
  });
  return guides.sort((a, b) => (b.suggestion?.divine ?? -1) - (a.suggestion?.divine ?? -1));
}

/** The build whose rivals are shown: the one whose suggestion leads, else the one to check first. */
export const comparedBy = ({ builds }: PriceGuide): BuildGuide | undefined =>
  builds[0]?.suggestion ? builds[0] : toCheck(builds);
export const toCheck = (builds: readonly BuildGuide[]): BuildGuide | undefined =>
  builds.find((b) => !b.suggestion && b.score > 0) ?? builds[0];

/** Why `divine` was asked: the leading suggestion, and whether it was taken. */
export function basisOf(guide: PriceGuide | undefined, divine: number): PriceBasis | undefined {
  const lead = guide?.builds[0];
  if (!lead?.suggestion) return undefined;
  const { suggestion, build, score, needs } = lead;
  return {
    suggested: suggestion.divine,
    accepted: Math.abs(divine - suggestion.divine) <= suggestion.divine * 0.005,
    buildId: build.id,
    build: build.name,
    weightsId: build.weights.id,
    score,
    rungs: suggestion.rungs,
    ...(needs.length > 0 && { mustHaves: needs.map(({ id, min }): MustHave => ({ id, min })) }),
  };
}

export function usePriceGuide(
  item: Item,
  craft: Craft | undefined,
  own: readonly ParsedItem[],
): PriceGuide | undefined {
  const ready = useKnowledge();
  const selected = useLeague();
  const league = useAllBatches()?.find((b) => b.id === item.batchId)?.league;
  const snapshot = useLatestSnapshot(league);
  const markets = useBuildMarkets(craft, league, snapshot?.rates);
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
    const builds = buildGuides(
      craft,
      parsed,
      markets,
      own,
      snapshot.rates,
      Date.now(),
      item.mustHaves,
    );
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
  }, [ready, craft, item, markets, own, snapshot, league, selected, tiers, queries, leagues]);
}

const priceOf = (t: OutcomeTier) => t.observed?.price.divine ?? 0;
