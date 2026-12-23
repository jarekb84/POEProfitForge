/** What a trade page showed at one moment, kept whole: every listing with its sum, price and age. */
import type { Id, Timestamp } from "./common";
import type { TradeListing } from "./item-text/trade-results";

/** By the site's own names: armour, evasion, energy shield, as if every item had 20% quality. */
export interface Defences {
  ar?: number;
  ev?: number;
  es?: number;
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
  /** The `BuildWeights.id` its sums belong to. Absent: another search, scored at home all the same. */
  weightsId?: Id;
  league: string;
  /** How many the search matched; the page has only the first of them. */
  total?: number;
  /** The least sum the search asked for, by the build's link. Absent on older pages. */
  asked?: number;
  /** The least armour, evasion or energy shield it asked for. */
  defences?: Defences;
  /** These are the cheapest its search matched: sorted by price, or all of them. */
  cheapest?: boolean;
  /** The search had a price cap: nothing here speaks for what costs more. */
  capped?: boolean;
  /** What else the search asked for, as one string: two pages with the same one can be compared. */
  search?: string;
  listings: MarketListing[];
}
