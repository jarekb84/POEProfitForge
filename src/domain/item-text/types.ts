/**
 * Everything a pasted item can tell us. Captured maximally — no screen shows
 * most of this yet, but re-collecting it later is impossible.
 */

export type Rarity = "Normal" | "Magic" | "Rare" | "Unique" | "Currency" | "Gem" | "Unknown";

export type AffixKind = "prefix" | "suffix";

/** Where a modifier line came from. Mirrors the game's own trailing markers. */
export type ModifierKind =
  | "implicit"
  | "explicit"
  | "rune"
  | "enchant"
  | "desecrated"
  | "fractured"
  | "crafted"
  | "corrupted"
  | "unknown";

export interface ModifierLine {
  /** Text as pasted, minus the trailing "(implicit)"-style marker. */
  raw: string;
  /** Text with "(min-max)" roll ranges removed: "+25% to Lightning Resistance". */
  text: string;
  /** `text` with every number replaced by "#": "#% to Lightning Resistance". */
  template: string;
  /** Numbers found in `text`, in order. */
  values: number[];
  /** Roll ranges found in `raw`, in order, when Advanced Mods shows them. */
  ranges: Array<{ min: number; max: number }>;
}

export interface ParsedModifier {
  kind: ModifierKind;
  /** prefix / suffix. Only known when the paste had Advanced Mod Descriptions. */
  affix?: AffixKind;
  /** The modifier's group name, e.g. "Blazing" or "of the Yeti". */
  name?: string;
  tier?: number;
  /** Mod tags from the info line: ["Damage", "Elemental", "Fire"]. */
  tags: string[];
  /** One entry per stat line; hybrid mods have several. */
  lines: ModifierLine[];
  /** The full "{ ... }" info line, when present. */
  infoLine?: string;
}

export interface ItemProperty {
  name: string;
  value: string;
  augmented: boolean;
}

export interface ParsedItem {
  /** Always retained, verbatim. */
  raw: string;
  itemClass?: string;
  rarity: Rarity;
  /** The item's given name for rare/unique items; undefined for normal/magic. */
  name?: string;
  /** Base type as best we can tell. For magic items this is a best-effort strip of affix names. */
  baseType?: string;
  /** The full first name line ("Blazing Topaz Ring of the Yeti" for magic items). */
  fullName: string;
  itemLevel?: number;
  quality?: number;
  requirements?: string;
  sockets?: string;
  properties: ItemProperty[];
  implicits: ParsedModifier[];
  modifiers: ParsedModifier[];
  corrupted: boolean;
  mirrored: boolean;
  unidentified: boolean;
  note?: string;
  /**
   * The asking price in the note ("~b/o 15 divine", "~price 60 exalted"),
   * with the currency as the trade tag the note used. The knowledge seam
   * turns the tag into a currency name.
   */
  listedPrice?: { amount: number; tag: string };
  /** True when the paste carried "{ Prefix Modifier ... (Tier: N) }" info lines. */
  hasAdvancedInfo: boolean;
  /** Sections we could not classify. Kept so nothing is lost. */
  unparsedSections: string[][];
  /** Human-readable problems found while parsing. Never fatal. */
  warnings: string[];
}

export function prefixCount(item: ParsedItem): number {
  return item.modifiers.filter((m) => m.affix === "prefix").length;
}

export function suffixCount(item: ParsedItem): number {
  return item.modifiers.filter((m) => m.affix === "suffix").length;
}

/** Stable, human-friendly display name: the given name, or the base for normal/magic. */
export function displayName(item: ParsedItem): string {
  return item.name ?? item.fullName ?? item.baseType ?? "Unknown item";
}
