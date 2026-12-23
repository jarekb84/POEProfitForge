/**
 * A copied results page made ready to keep: whose sums it carries, what its
 * search asked for, every price frozen in divines. Refused with a reason
 * only when nothing on it can be used. Pure; needs the modifier data.
 */
import type { TradeListing, TradeResults } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences, MarketPage } from "@/domain/market";
import { type Rates, rateOf, toDivine } from "@/domain/money";
import { activeFilters, activeGroups, type TradeQuery } from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import { isListingOf, kindsKnown, listingLines } from "./offers";
import { type Scale, siteScore, weightGroup } from "./score";

/** The site orders currencies by its own rates: this far out of order by ours is still in order. */
const ORDER_SLACK = 0.8;

export interface PageQuery {
  rates: Rates;
  scale: Scale;
  league: string;
  /** The item being priced: a page of another kind of item isn't its market. */
  item: ParsedItem;
  /** What the app's own check asked for, for a page that doesn't carry its search. */
  asked: number;
  defences?: Defences;
  own: readonly ParsedItem[];
  /** The page's own search, when its address could be read. */
  query?: TradeQuery;
}

export type PageContent = Pick<
  MarketPage,
  | "weightsId"
  | "league"
  | "total"
  | "asked"
  | "defences"
  | "cheapest"
  | "capped"
  | "search"
  | "listings"
>;

export function readPage(
  results: TradeResults,
  { rates, scale, league, item, asked, defences, own, query }: PageQuery,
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

  const ours = listings.some((l) => l.sum !== undefined) && !otherWeights(listings, scale);
  const least = Math.min(...listings.map((l) => l.sum ?? Infinity));
  const total = results.total ?? listings.length;
  const budget = query && activeFilters(query).find((f) => f.key === "trade_filters.price")?.value;
  const inOrder = priced.every((p, i) => i === 0 || p >= (priced[i - 1] ?? 0) * ORDER_SLACK);
  return {
    page: {
      weightsId: ours ? scale.weights.id : undefined,
      league,
      total,
      // Without its search: the check's own score, unless what it shows starts well above that.
      asked: query ? (weightGroup(query)?.value?.min ?? 0) : least > asked * 1.1 ? least : asked,
      defences: query ? defencesIn(query) : defences,
      cheapest:
        budget?.min === undefined &&
        (results.byPrice === true || inOrder || total <= listings.length),
      capped: budget?.max !== undefined || undefined,
      search: query && searchKey(query),
      listings,
    },
    own: listings.filter((l) => own.some((i) => isListingOf(l, i))),
  };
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

/** Everything a search asks for but its weighted sum. */
function searchKey(query: TradeQuery): string {
  const groups = activeGroups(query)
    .filter((g) => !g.type.startsWith("weight"))
    .map((g) => JSON.stringify([g.type, g.value, g.filters.map((f) => [f.id, f.value])]));
  const filters = activeFilters(query).map((f) => JSON.stringify([f.key, f.value]));
  return [...groups, ...filters].sort().join("\n");
}

/**
 * True when the page's sums aren't what these weights give its modifiers: a
 * search changed on the site, or another build's. Only the script says which
 * lines are explicit, so copied text is taken at its word.
 */
function otherWeights(listings: TradeListing[], { weights }: Scale): boolean {
  const checked = listings.filter((l) => l.sum !== undefined && kindsKnown(l));
  const off = checked.filter((l) => {
    const sum = l.sum ?? 0;
    return (
      Math.abs(siteScore(listingLines(l), weights.query) - sum) > Math.max(2, Math.abs(sum) * 0.02)
    );
  });
  return off.length * 2 > checked.length;
}
