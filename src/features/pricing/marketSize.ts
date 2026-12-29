/**
 * How many a search matched, and whether that is a market to price by. Too
 * few and the asks are those of items nobody took; too many and the cheapest
 * aren't its rivals. Pure.
 */
import { PAGE_SIZES } from "@/domain/item-text/trade-results";
import type { MarketPage } from "@/domain/market";

/**
 * From 27 rings priced off a page (2026-12-23, batch 16). Under 50 matches,
 * asked near the suggestion: five sold for 0.54 to 0.91 of it, two not at
 * all. Around 2,000: three sold for 2 to 4 times it. In between, about right.
 * Few rings: starting points, to be moved as sales come in.
 */
const NARROW = 50;
const LOOSE = 1000;

export type MarketSize = "narrow" | "fair" | "loose";

export interface Matches {
  count: number;
  /** The site didn't say how many more there are. */
  orMore: boolean;
}

export function matchesOf(page: Pick<MarketPage, "total" | "atLeast" | "listings">): Matches {
  const count = page.total ?? page.listings.length;
  // Pages from before 1.22 don't say: a full page's worth and no more is most likely cut off there.
  return { count, orMore: page.atLeast ?? PAGE_SIZES.includes(count) };
}

/** Undefined when it could be either: "50 or more". */
export function sizeOf({ count, orMore }: Matches): MarketSize | undefined {
  if (count > LOOSE) return "loose";
  if (orMore) return undefined;
  return count < NARROW ? "narrow" : "fair";
}
