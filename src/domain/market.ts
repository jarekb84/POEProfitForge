/** What a trade page showed at one moment, kept whole: every listing with its sum, price and age. */
import type { Id, Timestamp } from "./common";
import type { TradeListing } from "./item-text/trade-results";

/** By the site's own names: armour, evasion, energy shield, as if every item had 20% quality. */
export interface Defences {
  ar?: number;
  ev?: number;
  es?: number;
}

export interface MarketPage {
  /** The `LadderRung.id` it was read into, when it gave a price. */
  id: Id;
  at: Timestamp;
  craftId: Id;
  buildId: Id;
  /** The `BuildWeights.id` its sums belong to. */
  weightsId: Id;
  league: string;
  /** How many the search matched; the page has only the first of them. */
  total?: number;
  listings: TradeListing[];
}
