/**
 * The persisted shape of every domain record. These are what IndexedDB stores
 * and what the backup file contains, so changes here go with a migration in
 * `src/db/schema.ts`.
 */
import type { ParsedItem } from "./item-text/types";
import type { CurrencyName, FrozenMoney, Money, Rates } from "./money";

export type Id = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;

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
  /** Last price seen on the market for this tier, frozen at observation time. */
  observed?: { price: FrozenMoney; at: Timestamp };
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
  /** Variant-specific base searches. When empty, the build's (then the craft's) apply. */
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
  /**
   * Estimated share of attempts that land the target, 0–1 (0.21 from a Craft
   * of Exile run). Absent = every attempt is a hit.
   */
  hitChance?: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  archived: boolean;
}

export type BatchStage = "acquisition" | "crafting" | "done";

export interface Batch {
  id: Id;
  craftId: Id;
  variantId: Id;
  /**
   * The economy this batch was run in. Set from the selected league at
   * creation and never changed; items inherit it through `batchId`. Every
   * frozen figure on an item is in this league's divines.
   */
  league: string;
  /** Sequential per league, matching how batches were numbered in the spreadsheet. */
  number: number;
  label?: string;
  /** Free text: what this run taught, why it went the way it did. */
  notes?: string;
  stage: BatchStage;
  /** Rates currently used to price material applications. Refreshed deliberately. */
  craftSnapshotId?: Id;
  createdAt: Timestamp;
  craftingStartedAt?: Timestamp;
  closedAt?: Timestamp;
}

/** A quantity of a currency applied to one item, priced at the moment of use. */
export interface MaterialApplication {
  id: Id;
  currency: CurrencyName;
  qty: number;
  /** Opportunity cost of one unit, in divines, frozen. */
  divineEach: number;
  snapshotId: Id;
  appliedAt: Timestamp;
}

export interface GradeMatch {
  desiredId: Id;
  template: string;
  /** Affix the wish list files it under — a categorization, not a requirement. */
  affix: AffixKind;
  /** Where the stat actually landed: prefix, suffix or the implicit. */
  landedAffix?: ModifierSlot;
  /** The game's tier. Implicits have none. */
  tier?: number;
  /**
   * Where the roll sits inside its range, 0 (worst) to 1 (best), when
   * Advanced Mod Descriptions gave the range. Hybrids average their lines.
   */
  roll?: number;
  /**
   * Tier adjusted by roll: a bottom-of-range T2 is a "T2.5". Equals `tier`
   * when the roll is unknown. An implicit's roll is read across T1–T3 unless
   * `impliedTier` placed it on the base's real ladder.
   */
  effectiveTier?: number;
  /**
   * For an implicit: where its roll sits on the base's *affix* ladder, since
   * the game prints no tier on one. "+30% to Lightning Resistance" on a
   * Topaz Ring is the T4 of 8 suffix band.
   */
  impliedTier?: { tier: number; of: number; text: string };
  /** As configured on the wish list. */
  class: ModifierClass;
  /** What it is at the tier it landed: the class walked down the ladder by tier band. */
  effectiveClass: EffectiveClass;
  buildPct?: number;
  /** classPoints[class] + buildPct — what the tier factor scales. */
  basePoints: number;
  /** Multiplier for the effective tier (T1 = 1). */
  tierFactor: number;
  /** Points before synergy: round(basePoints × tierFactor). */
  credit: number;
  /**
   * Index into `result.modifiers`, or into `result.implicits` when
   * `landedAffix` is "implicit". One wish can produce several matches — the
   * same stat landing twice — each with its own index.
   */
  modifierIndex: number;
}

/** Landed modifiers by effective class; trash counts flagged-trash and unlisted mods alike. */
export type ClassCounts = Record<EffectiveClass, number>;

/**
 * Grades written before modifier classes (schema < 4) lack `counts`; they
 * read as stale and show as such until re-graded.
 */
export interface GradeResult {
  /**
   * round((Σ non-premium credit + Σ premium credit × premiumSynergy) × relevantMultiplier).
   * Integer points.
   */
  score: number;
  /** The displayed grade: "P2 G1 O1 F1" — counts by effective class, zeros omitted. */
  label: string;
  counts: ClassCounts;
  /**
   * Landed desired modifiers whose effective class is not trash, counting
   * prefix/suffix landings only: the implicit and a corruption enhancement
   * are not affixes and never pad the count.
   */
  relevantCount: number;
  /** Applied to every effective-premium credit, by how many landed. */
  premiumSynergy: number;
  /** Applied to the whole sum, by relevantCount. */
  relevantMultiplier: number;
  matches: GradeMatch[];
  /** Desired modifiers that did not land. */
  missed: Array<{ desiredId: Id; template: string; affix: AffixKind }>;
  /** Tier → how many matched desirable mods landed there ("?" unknown, "implicit" for implicits). */
  tierCounts: Record<string, number>;
  /** Mods on the item that are not in the desired list. */
  extraCount: number;
  suggestedTierId?: Id;
  /** Fingerprint of the rules used, so re-grading can be offered when they change. */
  rulesVersion: string;
  gradedAt: Timestamp;
}

export interface Sale {
  price: FrozenMoney;
  soldAt: Timestamp;
}

/**
 * "scrapped": vendored for gold — not worth crafting further or never sold.
 * Its costs stay in the batch as a loss; it leaves the crafting and selling
 * lists. Reversible.
 */
export type ItemStatus = "base" | "crafted" | "sold" | "scrapped";

/** A result as it stood before a later re-paste replaced it, with the grade it had then. */
export interface ResultCapture {
  parsed: ParsedItem;
  capturedAt: Timestamp;
  grade?: GradeResult;
}

export interface Item {
  id: Id;
  batchId: Id;
  variantId: Id;
  craftId: Id;
  /** Status is derived from result/sale but stored so it can be indexed. */
  status: ItemStatus;
  /** The base as purchased. Never overwritten by the result. */
  base: ParsedItem;
  basePrice?: FrozenMoney;
  acquiredAt: Timestamp;
  applications: MaterialApplication[];
  /** The item as crafted — the latest capture. */
  result?: ParsedItem;
  resultCapturedAt?: Timestamp;
  grade?: GradeResult;
  /**
   * Every earlier capture, oldest first, kept when a re-paste replaces
   * `result`: a rare pasted after the additive crafting, then again after an
   * essence or desecration that may have removed something. Optional and
   * additive — items from before it simply have none.
   */
  resultHistory?: ResultCapture[];
  sale?: Sale;
  /** Set when the item was scrapped; cleared by un-scrapping. Never coexists with a sale. */
  scrapped?: { at: Timestamp };
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type SnapshotSource = "market" | "manual" | "mixed";

export interface PriceSnapshot {
  id: Id;
  takenAt: Timestamp;
  /** Effective rates: `market` with `overrides` on top. What everything freezes against. */
  rates: Rates;
  /** Rates as fetched, before any manual override. Absent for purely manual snapshots. */
  market?: Rates;
  /** Manually entered rates by currency. Carried forward across market refreshes. */
  overrides?: Rates;
  source: SnapshotSource;
  /** Divine ratios differ per league; a snapshot only ever prices its own. */
  league: string;
  /** When the market figures underlying this snapshot were fetched. */
  marketFetchedAt?: Timestamp;
}

export interface Setting<T = unknown> {
  key: string;
  value: T;
}

/* ------------------------------------------------------------------------ */

export function itemBaseCost(item: Item): number {
  return item.basePrice?.divine ?? 0;
}

export function itemCraftCost(item: Item): number {
  let t = 0;
  for (const a of item.applications) t += a.qty * a.divineEach;
  return t;
}

export function itemTotalCost(item: Item): number {
  return itemBaseCost(item) + itemCraftCost(item);
}

export function itemRevenue(item: Item): number | undefined {
  return item.sale?.price.divine;
}

/** Realized profit: sale − cost when sold, −cost when scrapped; undefined while still for sale. */
export function itemProfit(item: Item): number | undefined {
  const cost = itemTotalCost(item);
  return item.sale ? item.sale.price.divine - cost : item.scrapped ? -cost : undefined;
}

export function itemStatus(item: Pick<Item, "result" | "sale" | "scrapped">): ItemStatus {
  if (item.sale) return "sold";
  if (item.scrapped) return "scrapped";
  if (item.result) return "crafted";
  return "base";
}

/** Still in play: neither sold nor scrapped. What crafting and selling lists show. */
export function itemActive(item: Pick<Item, "sale" | "scrapped">): boolean {
  return !item.sale && !item.scrapped;
}
