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
  /**
   * Catalyst quality applying to this modifier, from the info line's
   * "— 20% Increased". The stat lines stay at their raw roll; the game shows
   * the scaled value (see `scaledValuesText`).
   */
  increasedPct?: number;
}

interface ItemProperty {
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
  /**
   * Catalyst quality: "Quality (Mana Modifiers): +20%". `scope` is the game's
   * wording ("Mana Modifiers"); `pct` also lands in `quality`.
   */
  catalyst?: { scope: string; pct: number };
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
  /** Text under the modifiers that isn't one: "Build the mind, so that it may serve." */
  flavour?: string;
  /** Sections we could not classify. Kept so nothing is lost. */
  unparsedSections: string[][];
  /** Human-readable problems found while parsing. Never fatal. */
  warnings: string[];
}

/** "Fractured Item": the game's closing line about a modifier marked already. Not a modifier. */
export const FRACTURED_LINE = "Fractured Item";

/**
 * The item's modifiers, without that closing line and the flavour text:
 * items pasted before 1.15 and 1.26.2 stored them as modifiers.
 */
export function realModifiers(item: ParsedItem): ParsedModifier[] {
  return item.modifiers.filter((m) => isModifier(m, item));
}

/**
 * With Advanced Mod Descriptions every modifier has its "{ … }" line, or a
 * marker like "(rune)"; a line with neither is flavour text. True of all
 * 2,183 pastes kept by 2026-12-31. A skill the base grants has neither too,
 * and is worth seeing. Without the descriptions nothing tells them apart.
 */
export function isModifier(
  m: ParsedModifier,
  { hasAdvancedInfo }: Pick<ParsedItem, "hasAdvancedInfo">,
): boolean {
  const text = m.lines[0]?.text ?? "";
  if (text === FRACTURED_LINE) return false;
  const marked = m.infoLine !== undefined || m.kind !== "explicit";
  return marked || !hasAdvancedInfo || text.startsWith("Grants Skill: ");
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

/**
 * A roll as the game shows it once catalyst quality applies. The game cuts
 * off, it doesn't round: 179 at 20% is 214.8 and shows 214, a leech of 5.38
 * shows 6.45. Of 261 copied trade pages' mana rings at 20%, 86 had 213 and
 * one 215 (2026-12-31). Whole rolls stay whole, others keep two decimals.
 */
export function scaleRoll(roll: number, pct: number): number {
  // Counted in whole steps, so a decimal never drags a tail of nines along.
  const steps = Number.isInteger(roll) ? 1 : 100;
  return Math.trunc((Math.round(roll * steps) * (100 + pct)) / 100) / steps;
}

/**
 * The numbers a stat line shows in-game once catalyst quality applies —
 * "+170" at 20% → "+204" — keeping each number's sign and unit so it can be
 * read next to the raw line. Several numbers ("Adds 12 to 22") join with " / ".
 */
export function scaledValuesText(line: ModifierLine, pct: number): string {
  const tokens: string[] = [];
  for (const m of line.text.matchAll(/([+-]?)(\d+(?:\.\d+)?)(%?)/g)) {
    const [, sign = "", num = "", unit = ""] = m;
    tokens.push(`${sign}${scaleRoll(Number(num), pct)}${unit}`);
  }
  return tokens.join(" / ");
}
