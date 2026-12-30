/**
 * A copied results page made ready to keep: the search it answers, every
 * price frozen in divines. Refused with a reason
 * only when nothing on it can be used. Pure; needs the modifier data.
 */
import type { TradeListing, TradeResults } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences, MarketPage } from "@/domain/market";
import { type Rates, rateOf, toDivine } from "@/domain/money";
import { activeFilters, type TradeQuery } from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import { isListingOf, kindsKnown, listingLines } from "./offers";
import { siteScore, weightGroup } from "./score";

/** The site orders currencies by its own rates: this far out of order by ours is still in order. */
const ORDER_SLACK = 0.8;

export interface PageQuery {
  rates: Rates;
  league: string;
  /** The item being priced: a page of another kind of item isn't its market. */
  item: ParsedItem;
  /** The app's own check, for a page that doesn't carry its search. */
  check: TradeQuery;
  own: readonly ParsedItem[];
  /** The page's own search, when its address could be read. */
  query?: TradeQuery;
}

export type PageContent = Pick<
  MarketPage,
  | "query"
  | "league"
  | "total"
  | "atLeast"
  | "asked"
  | "defences"
  | "cheapest"
  | "capped"
  | "listings"
>;

export function readPage(
  results: TradeResults,
  { rates, league, item, check, own, query }: PageQuery,
): { page: PageContent; own: TradeListing[] } | { problem: string } {
  if (results.league && results.league !== league)
    return { problem: `That page is for ${results.league}; this item is in ${league}.` };
  const listings = results.listings.map((l) => ({
    ...l,
    divine:
      l.price && rateOf(rates, l.price.currency) !== undefined
        ? toDivine(l.price, rates)
        : undefined,
  }));
  const priced = listings.flatMap((l) => (l.divine === undefined ? [] : [l.divine]));
  if (priced.length === 0) return { problem: "No prices in what was copied." };
  const known = listings.some(kindsKnown);
  if (!known && listings.every((l) => l.sum === undefined))
    return {
      problem:
        "That text has no sums to score by. Open the page with Check, or copy it with the Profit Forge button (Settings, Scripts).",
    };
  const kind = categoryOf(item.baseType);
  const other = listings.map((l) => categoryOf(l.base)).find((c) => c !== undefined);
  if (kind && other && kind !== other)
    return { problem: `That page lists ${other} items; this one is ${kind}.` };

  const search = query ?? check;
  const asked = weightGroup(search)?.value?.min ?? 0;
  const least = Math.min(...listings.map((l) => l.sum ?? Infinity));
  const total = results.total ?? listings.length;
  const budget = activeFilters(search).find((f) => f.key === "trade_filters.price")?.value;
  const inOrder = priced.every((p, i) => i === 0 || p >= (priced[i - 1] ?? 0) * ORDER_SLACK);
  return {
    page: {
      query: sumsAgree(listings, search) ? search : undefined,
      league,
      total,
      atLeast: results.atLeast,
      // Without its search: the check's own score, unless what it shows starts well above that.
      asked: !query && least > asked * 1.1 ? least : asked,
      defences: defencesIn(search),
      cheapest:
        budget?.min === undefined &&
        (results.byPrice === true || inOrder || (!results.atLeast && total <= listings.length)),
      capped: budget?.max !== undefined || undefined,
      listings,
    },
    own: listings.filter((l) => own.some((i) => isListingOf(l, i))),
  };
}

/** Weights agree to what a link rounds them to. */
const CLOSE = 0.01;

/**
 * The build whose check a page answers, told by the weights its search
 * carries: with several builds open side by side, the page knows better than
 * the button that was pressed. Undefined when none fits, or two as well.
 */
export function buildOfPage<T extends { search: TradeQuery }>(
  query: TradeQuery,
  guides: readonly T[],
): T | undefined {
  const weightsIn = (q: TradeQuery) =>
    new Map((weightGroup(q)?.filters ?? []).map((f) => [f.id, f.value?.weight ?? 0]));
  const asked = weightsIn(query);
  const alike = (own: Map<string, number>) => {
    const ids = [...new Set([...asked.keys(), ...own.keys()])];
    const same = ids.filter((id) => {
      const [a, b] = [asked.get(id), own.get(id)];
      return a !== undefined && b !== undefined && Math.abs(a - b) <= Math.abs(b) * CLOSE;
    });
    return ids.length > 0 ? same.length / ids.length : 0;
  };
  const [first, second] = guides
    .map((g) => ({ g, share: alike(weightsIn(g.search)) }))
    .sort((a, b) => b.share - a.share);
  return first && first.share > 0.5 && first.share > (second?.share ?? 0) ? first.g : undefined;
}

const categoryOf = (base: string | undefined): string | undefined =>
  base === undefined ? undefined : knowledge.baseNamed(base)?.category;

function defencesIn(query: TradeQuery): Defences {
  const out: Defences = {};
  for (const f of activeFilters(query)) {
    const kind = /^equipment_filters\.(ar|ev|es)$/.exec(f.key)?.[1];
    if (kind && f.value.min) out[kind as keyof Defences] = f.value.min;
  }
  return out;
}

/**
 * False when the page's sums aren't what this search gives its modifiers: it
 * was changed on the site, and the page doesn't say how. Only the script says
 * which lines are explicit, so copied text is taken at its word.
 */
function sumsAgree(listings: TradeListing[], search: TradeQuery): boolean {
  const checked = listings.filter((l) => l.sum !== undefined && kindsKnown(l));
  const off = checked.filter((l) => {
    const sum = l.sum ?? 0;
    return Math.abs(siteScore(listingLines(l), search) - sum) > Math.max(2, Math.abs(sum) * 0.02);
  });
  return off.length * 2 <= checked.length;
}
