/**
 * The persisted shape of a craft: its links, wish list, trade searches,
 * builds and variants. This is what IndexedDB stores and what the backup
 * file contains, so a change that isn't purely additive goes with a
 * migration in `src/db/schema.ts`.
 */
import type { Id, Timestamp } from "./common";
import type { Defences } from "./market";
import type { CurrencyName, FrozenMoney, Money } from "./money";
import type { TradeQuery } from "./trade-query";
import type { BuildWorth, PremiumReading, UsageReading, Use } from "./worth";

/**
 * What a saved link is for. "base": a trade search used to buy bases (shown
 * wherever bases are bought). "research": where the build-% numbers and the
 * build guide came from (shown next to the desired-modifier table).
 */
export type LinkKind = "base" | "research";

export interface RefLink {
  id: Id;
  kind: LinkKind;
  label: string;
  url: string;
}

export type AffixKind = "prefix" | "suffix";

/** Where a modifier actually sits on an item. A wished-for stat can land in any of them. */
export type ModifierSlot = AffixKind | "implicit";

/**
 * What a modifier is to this craft, as configured on the wish list. The
 * ladder the tier walks a landed modifier down (grading/weights.ts) adds
 * "okay" between good and filler; a modifier not on the list is trash.
 */
export type ModifierClass = "premium" | "good" | "filler" | "trash";

export type EffectiveClass = "premium" | "good" | "okay" | "filler" | "trash";

export const MODIFIER_CLASSES: readonly ModifierClass[] = ["premium", "good", "filler", "trash"];

export const EFFECTIVE_CLASSES: readonly EffectiveClass[] = [
  "premium",
  "good",
  "okay",
  "filler",
  "trash",
];

/**
 * One modifier the craft is trying to hit. Its worth is its class plus its
 * build usage share, scaled by the tier it lands at; the user never types a
 * weight.
 */
export interface DesiredModifier {
  id: Id;
  /** Display text with "#" placeholders, e.g. "#% to Cold Resistance". A hybrid joins its lines with " / ". */
  template: string;
  /** Knowledge-seam stat ref when the template was picked from autocomplete. */
  statRef?: string;
  affix: AffixKind;
  /** Share of researched builds that use it, 0–100. Added to the class points. */
  buildPct?: number;
  class: ModifierClass;
  /** Typed before 1.17; still shown on hover. */
  notes?: string;
}

/**
 * A saved trade search (shown as "search"; stored as a tier since it began
 * as a quality bracket): a result the craft sells, or — with `base` — the
 * base it buys.
 */
export interface OutcomeTier {
  id: Id;
  /** "2 prefixes + 2 suffixes + rarity" */
  name: string;
  tradeUrl?: string;
  /** True when `name` was written from the link; it follows the link until typed over. */
  autoName?: boolean;
  /**
   * Last price seen on the market for this tier, frozen at observation
   * time; `url` the link it was seen on, when recorded since links are read.
   */
  observed?: { price: FrozenMoney; at: Timestamp; url?: string };
  /** Grade score at or above which a result is suggested to be this tier. */
  minScore?: number;
  /** How many listings the trade search matched when last checked: market depth. */
  listings?: CountReading;
  /** The build this search belongs to; absent (or a removed build) = the craft's own. */
  buildId?: Id;
  /**
   * A search for the *base*, not a result: its count and price are tracked
   * with the tiers but it never enters the profitability spread.
   */
  base?: boolean;
}

/** A number read off a page (listings matched, characters on poe.ninja) and when. */
export interface CountReading {
  count: number;
  at: Timestamp;
}

/**
 * Who a craft's output is for: "Armour/Evasion gloves", "Arc Stormweaver".
 * Optional — a craft with none keeps everything at craft level. Its trade
 * searches sit under it, variants may be bound to it (`Variant.buildId`),
 * and it may keep a wish list of its own.
 */
export interface Build {
  id: Id;
  name: string;
  /** Where the build was researched — usually a filtered poe.ninja builds page. */
  links?: RefLink[];
  /** How many characters play it, as last read off one of `links`. */
  characters?: CountReading;
  /**
   * The build's own wish list. Absent = it grades with the craft's. Items
   * grade against it when their variant is bound to this build.
   */
  desiredMods?: DesiredModifier[];
  /** What each modifier is worth to this build, from a weighted trade link. Optional and additive. */
  weights?: BuildWeights;
  /** The user's own say over those weights: what items and listings are scored by. */
  worth?: BuildWorth;
  /** Who plays it: evidence about modifiers it has no use for is set aside. */
  focus?: Use;
  usage?: UsageReading;
  /** Readings from 1.14 to 1.16, kept for the record. Prices are read off the pages in `marketPages` now. */
  ladder?: LadderRung[];
}

/**
 * A weighted trade search (Solved Exile writes one from a character) kept as
 * what a build pays for. An item's score is the site's own weighted sum, so
 * the two can be compared.
 */
export interface BuildWeights {
  /** New whenever the weights change: a score only compares with others from the same ones. */
  id: Id;
  at: Timestamp;
  /** The link as pasted. */
  url: string;
  /** The search it carries: the weights, and every condition it came with. */
  query: TradeQuery;
  /**
   * Conditions switched on or off by hand, by key (pricing/conditions.ts).
   * One not named here follows the default: a character's own needs are off.
   */
  conditions?: Record<string, boolean>;
}

/** What the market asked, once, for this score or better. No longer written. */
interface LadderRung {
  id: Id;
  at: Timestamp;
  /** The `BuildWeights.id` its score was worked out with. */
  weightsId: Id;
  league: string;
  /** 1.14 only: the search also asked for this many skill levels, a narrower market. Not used. */
  step?: number;
  /** The least score the search asked for. */
  score: number;
  /** The least armour, evasion or energy shield it asked for. */
  defences?: Defences;
  /** The third-cheapest listing: the first two are often mistakes or gone. */
  price: FrozenMoney;
  /** How many listings matched. */
  listings?: number;
  /** The cheapest listings when the results were pasted, cheapest first. */
  seen?: Array<{ price: Money; sum?: number; listed: string }>;
}

export interface Craft {
  id: Id;
  name: string;
  notes?: string;
  links: RefLink[];
  /** The craft's wish list: grades every item whose build has none of its own. */
  desiredMods: DesiredModifier[];
  outcomeTiers: OutcomeTier[];
  /** Optional builds the searches sit under, in display order. */
  builds?: Build[];
  /** What sits on dear items of this kind, one per page copied. */
  premium?: PremiumReading[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
  archived: boolean;
}

export interface MaterialPlanEntry {
  currency: CurrencyName;
  qty: number;
}

export interface Variant {
  id: Id;
  craftId: Id;
  name: string;
  notes?: string;
  /**
   * The build this variant crafts for: only that build's searches price it,
   * its base search stands in for missing base links and estimate, and its
   * wish list (when it has one) grades the items. Absent = crafts for every
   * build without a variant of its own.
   */
  buildId?: Id;
  /**
   * The base this variant starts from: one of the craft's trade searches
   * marked *base* ("magic boots with 30% MS"). Its link is where bases are
   * bought and its price is the base cost, read live. The same plan on a
   * cheaper base is another variant. Absent = the build's base searches.
   */
  baseSearchId?: Id;
  /** Variant-specific base searches. When empty, the base search's (then the build's, then the craft's) apply. */
  baseLinks: RefLink[];
  /** What every item normally gets: "apply plan" gives each item `qty`, and so does one click on its row. */
  standard: MaterialPlanEntry[];
  /**
   * Things sometimes used on good rolls. One click away, never searched for.
   * `qty` is how many one click applies (quality currency goes in fives);
   * removing always takes back one.
   */
  situational: MaterialPlanEntry[];
  /** Typical cost of a base, for projections. Live-converted, never frozen. */
  baseEstimate?: Money;
  /** How often an attempt lands the target, and what the target is. Absent = every attempt is a hit. */
  hit?: HitEstimate;
  /**
   * Position among the craft's variants, set when the user reorders them
   * (or a copy lands under its source). Absent = after every ordered one,
   * by creation: variants from before ordering keep their old order.
   */
  order?: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  archived: boolean;
}

/**
 * A variant's odds: the share of attempts that land a hit, what a hit is,
 * and the Craft of Exile simulation the number came from. A chance without
 * its target is unreadable a week later ("32 % of what — 3 affixes or 4?").
 */
export interface HitEstimate {
  /** Share of attempts that land the target, 0–1 exclusive (0.32). Absent = not estimated. */
  chance?: number;
  /** What counts as a hit: "30% MS + 4 good affixes". Shown wherever the chance is. */
  target?: string;
  /**
   * The Craft of Exile simulation export, verbatim, so copying it out
   * imports into the simulator exactly as it left it. Never parsed for
   * anything but a description.
   */
  simulation?: string;
  /** When `simulation` was last pasted. */
  simulationAt?: Timestamp;
}
