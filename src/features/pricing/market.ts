/**
 * A copied results page as one reading of the market: the third-cheapest
 * listing, the user's own left out. Says why when the page can't answer:
 * part of a list in another order would give a wrong price. Pure.
 */
import type { LadderRung } from "@/domain/craft";
import type { TradeListing, TradeResults } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import { type Money, type Rates, rateOf, toDivine } from "@/domain/money";

/** The two cheapest are often mistakes, or gone already. */
const NTH = 3;
/** The site orders currencies by its own rates: this far out of order by ours is still in order. */
const ORDER_SLACK = 0.8;
/** How many of the cheapest a reading keeps. */
const KEEP = 5;

export type MarketReading =
  | { price: Money; listings: number; seen: NonNullable<LadderRung["seen"]>; own: TradeListing[] }
  | { problem: string };

/** The same rare by name and base: rares' names are made of two random words. */
function isListingOf(listing: TradeListing, item: ParsedItem): boolean {
  return (
    listing.name === item.name &&
    (!item.baseType ||
      !listing.base ||
      item.baseType.includes(listing.base) ||
      listing.base.includes(item.baseType))
  );
}

export function readMarket(
  results: TradeResults,
  { rates, minScore, own }: { rates: Rates; minScore: number; own: ParsedItem[] },
): MarketReading {
  const priced = results.listings.flatMap((l) =>
    l.price && rateOf(rates, l.price.currency) !== undefined
      ? [{ listing: l, price: l.price, divine: toDivine(l.price, rates) }]
      : [],
  );
  if (priced.length === 0) return { problem: "No prices in what was copied." };
  const sums = priced.flatMap((p) => (p.listing.sum === undefined ? [] : [p.listing.sum]));
  // The site rounds what it shows.
  if (sums.some((s) => s < minScore - 1))
    return {
      problem: `Those results go down to ${Math.min(...sums)}; this check is for ${minScore} and up. Open it with Check, or type the price.`,
    };
  const total = results.total ?? priced.length;
  const ascending = priced.every(
    (p, i) => i === 0 || p.divine >= (priced[i - 1]?.divine ?? 0) * ORDER_SLACK,
  );
  if (total > results.listings.length && !ascending)
    return {
      problem: `Copied ${results.listings.length} of ${total} results, and not in price order. Sort by price, or scroll to load them all.`,
    };
  const mine = priced.filter((p) => own.some((i) => isListingOf(p.listing, i)));
  const others = priced.filter((p) => !mine.includes(p)).sort((a, b) => a.divine - b.divine);
  const nth = others[Math.min(NTH, others.length) - 1];
  if (!nth) return { problem: "Only your own listings there: nothing to price against." };
  return {
    price: nth.price,
    listings: total - mine.length,
    seen: others
      .slice(0, KEEP)
      .map((p) => ({ price: p.price, sum: p.listing.sum, listed: p.listing.listed })),
    own: mine.map((p) => p.listing),
  };
}
