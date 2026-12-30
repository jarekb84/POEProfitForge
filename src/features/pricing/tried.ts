/**
 * The searches an item was checked with: what each asked for, how many it
 * matched and the price it leads to, so three must-haves can be weighed
 * against four. The same search again takes the older one's place. Pure;
 * needs the modifier data.
 */
import type { Item } from "@/domain/batch";
import type { ParsedItem } from "@/domain/item-text/types";
import type { MarketPage } from "@/domain/market";
import type { Rates } from "@/domain/money";
import { statLines } from "./itemStats";
import { type MarketView, viewMarket } from "./marketView";
import { type Need, needsOf, needsOn } from "./mustHaves";
import { offersOf } from "./offers";
import { type Suggestion, suggestPrice } from "./suggest";
import type { BuildGuide } from "./usePriceGuide";

export interface Tried {
  page: MarketPage;
  guide: BuildGuide;
  needs: Need[];
  /** What this page alone says. */
  view: MarketView;
  suggestion?: Suggestion;
  /** What the item is compared by now. */
  on: boolean;
}

export interface TriedQuery {
  item: Pick<Item, "id" | "checked">;
  parsed: ParsedItem;
  builds: readonly BuildGuide[];
  /** The build in view: only one of its searches can be the one in force. */
  shownId: string;
  /** Pages the price rests on though copied for another item, or long ago. */
  also: readonly MarketPage[];
  own: readonly ParsedItem[];
  league: string;
  rates: Rates;
  now: number;
}

/** Newest first. */
export function triedFor(q: TriedQuery): Tried[] {
  const { item, parsed, builds, own, league, rates, now } = q;
  const lines = statLines(parsed);
  const out = new Map<string, Tried>();
  const pagesOf = ({ build, pages }: BuildGuide) => {
    const its = pages.filter((p) => p.itemId === item.id || p.id === item.checked?.[build.id]);
    const more = q.also.filter((p) => p.buildId === build.id && !its.some((x) => x.id === p.id));
    return [...its, ...more];
  };
  const all = builds
    .flatMap((guide) => pagesOf(guide).map((page) => ({ guide, page })))
    .sort((a, b) => b.page.at.localeCompare(a.page.at));
  for (const { guide, page } of all) {
    const { build, score, defences, search } = guide;
    const asked = page.query && needsOn(parsed, guide, page.query);
    const needs = asked ? needsOf(parsed, build, asked) : guide.needs;
    const key = `${build.id} ${keyOf(needs)}`;
    if (out.has(key)) continue;
    const view = viewMarket([page], offersOf([page], build, { league, rates, now }), {
      score,
      lines,
      needs,
      search: page.query ?? search,
      weights: build.weights,
      defences,
      own,
      now,
    });
    out.set(key, {
      page,
      guide,
      needs,
      view,
      suggestion: suggestPrice(view, rates),
      on: build.id === q.shownId && keyOf(needs) === keyOf(guide.needs),
    });
  }
  return [...out.values()];
}

const keyOf = (needs: readonly Need[]): string =>
  needs
    .map((n) => `${n.id}:${n.min}`)
    .sort()
    .join(" ");
