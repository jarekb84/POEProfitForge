/** What a trade page showed at one moment, kept whole: every listing with its sum, price and age. */
import type { Id, Timestamp } from "./common";
import type { TradeListing } from "./item-text/trade-results";
import type { TradeQuery } from "./trade-query";

/** By the site's own names: armour, evasion, energy shield, as if every item had 20% quality. */
export interface Defences {
  ar?: number;
  ev?: number;
  es?: number;
}

/** A modifier a listing must have to compete with an item. */
export interface MustHave {
  /** The trade site's: "explicit.stat_1050105434". */
  id: string;
  /** The least of it; 0 for any at all. Absent: near the item's own. */
  min?: number;
}

export interface MarketListing extends TradeListing {
  /** Its price in divines when the page was read, frozen. Absent on pages from before 1.17. */
  divine?: number;
}

export interface MarketPage {
  id: Id;
  at: Timestamp;
  craftId: Id;
  buildId: Id;
  /** The item it was copied for. Absent before 1.25. */
  itemId?: Id;
  /**
   * The search it answers, weights and all, so it says which items it prices
   * whatever happens to the build's weights since. Absent before 1.18, and
   * when the page's sums aren't what the app asked for: scored, but no price
   * is read off it alone.
   */
  query?: TradeQuery;
  /** Before 1.18: the `BuildWeights.id` its sums belong to. */
  weightsId?: Id;
  league: string;
  /** How many the search matched; the page has only the first of them. */
  total?: number;
  /** The site only said there are at least that many. Absent before 1.22. */
  atLeast?: boolean;
  /** The least sum the search asked for, by the build's link. Absent on older pages. */
  asked?: number;
  /** The least armour, evasion or energy shield it asked for. */
  defences?: Defences;
  /** These are the cheapest its search matched: sorted by price, or all of them. */
  cheapest?: boolean;
  /** The search had a price cap: nothing here speaks for what costs more. */
  capped?: boolean;
  /** Before 1.18: what else the search asked for, as one string. */
  search?: string;
  listings: MarketListing[];
}
