/**
 * A copied results page as one reading of the market: the third-cheapest
 * listing that competes with the item, the user's own left out. A page that
 * can't give a price still says what is for sale; one that belongs to
 * another search is refused with the reason. Pure.
 */
import type { BuildWeights, LadderRung } from "@/domain/craft";
import { parseModifierLine } from "@/domain/item-text/parse";
import type { TradeListing, TradeResults } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences } from "@/domain/market";
import { type Money, type Rates, rateOf, toDivine } from "@/domain/money";
import { reaches } from "./defences";
import { modifierLines } from "./itemStats";
import { scoreParts } from "./score";

/** The two cheapest are often mistakes, or gone already. */
const NTH = 3;
/** The site orders currencies by its own rates: this far out of order by ours is still in order. */
const ORDER_SLACK = 0.8;
/** How many of the cheapest a reading keeps. */
const KEEP = 5;

export interface MarketReading {
  /** Absent when the page can't say: `note` has why. */
  price?: Money;
  note?: string;
  /** How many the search matched, as far as the page tells. */
  listings: number;
  seen: NonNullable<LadderRung["seen"]>;
  own: TradeListing[];
}

export interface MarketQuery {
  rates: Rates;
  weights: BuildWeights;
  league: string;
  minScore: number;
  defences?: Defences;
  own: ParsedItem[];
}

/** The same rare by name and base: rares' names are made of two random words. */
export function isListingOf(listing: TradeListing, item: ParsedItem): boolean {
  return (
    listing.name === item.name &&
    (!item.baseType ||
      !listing.base ||
      item.baseType.includes(listing.base) ||
      listing.base.includes(item.baseType))
  );
}

/** The site rounds what it shows. */
const scores = (l: TradeListing, least: number): boolean =>
  l.sum !== undefined && l.sum >= least - 1;

export function readMarket(
  results: TradeResults,
  { rates, weights, league, minScore, defences, own }: MarketQuery,
): MarketReading | { problem: string } {
  if (results.league && results.league !== league)
    return { problem: `That page is for ${results.league}; this item is in ${league}.` };
  const priced = results.listings.flatMap((l) =>
    l.price && rateOf(rates, l.price.currency) !== undefined
      ? [{ listing: l, price: l.price, divine: toDivine(l.price, rates) }]
      : [],
  );
  if (priced.length === 0) return { problem: "No prices in what was copied." };
  if (priced.every((p) => p.listing.sum === undefined))
    return { problem: "No sums on that page: it isn't a weighted search. Open it with Check." };
  if (otherWeights(results.listings, weights))
    return { problem: "Those sums come from other weights than this build's. Open it with Check." };

  const mine = priced.filter((p) => own.some((i) => isListingOf(p.listing, i)));
  const rivals = priced
    .filter((p) => !mine.includes(p))
    .filter((p) => scores(p.listing, minScore) && reaches(p.listing.defences, defences))
    .sort((a, b) => a.divine - b.divine);
  const total = results.total ?? results.listings.length;
  const whole = total <= results.listings.length;
  const byPrice =
    results.byPrice ||
    priced.every((p, i) => i === 0 || p.divine >= (priced[i - 1]?.divine ?? 0) * ORDER_SLACK);
  const read = {
    listings: whole ? rivals.length : total - mine.length,
    seen: rivals
      .slice(0, KEEP)
      .map((p) => ({ price: p.price, sum: p.listing.sum, listed: p.listing.listed })),
    own: mine.map((p) => p.listing),
  };
  if (!whole && !byPrice)
    return {
      ...read,
      note: `Kept ${results.listings.length} of ${total} listings, but they aren't the cheapest: sort by price for a suggestion.`,
    };
  const nth = rivals[Math.min(NTH, rivals.length) - 1];
  if (!nth || (!whole && rivals.length < NTH))
    return {
      ...read,
      note: `Only ${rivals.length} there compete${rivals.length === 1 ? "s" : ""} with this item (${minScore}+)${whole ? "" : ": scroll to load more"}.`,
    };
  return { ...read, price: nth.price };
}

/**
 * True when the page's sums aren't what these weights give its modifiers: a
 * search changed on the site, or another build's. Only the script says which
 * lines are explicit, so copied text is taken at its word.
 */
function otherWeights(listings: TradeListing[], weights: BuildWeights): boolean {
  const checked = listings.filter(
    (l) => l.sum !== undefined && l.modifiers.some((m) => m.kind && m.kind !== "unknown"),
  );
  const off = checked.filter((l) => {
    const sum = l.sum ?? 0;
    return Math.abs(listingScore(l, weights) - sum) > Math.max(2, sum * 0.02);
  });
  return off.length * 2 > checked.length;
}

function listingScore(l: TradeListing, weights: BuildWeights): number {
  const lines = l.modifiers.flatMap((m) =>
    modifierLines({ kind: m.kind ?? "unknown", tags: [], lines: [parseModifierLine(m.text)] }),
  );
  return scoreParts(lines, weights.query).reduce((n, p) => n + p.points, 0);
}
