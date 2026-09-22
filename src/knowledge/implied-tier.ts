/**
 * What an untiered roll would be worth if it were an affix. The game prints
 * no tier on an implicit — only a range — but the same stat usually exists
 * as a prefix or suffix on the base with a full tier ladder, and that ladder
 * is the only honest yardstick for "is this a good implicit?". A Topaz
 * Ring's +30% Lightning Resistance implicit sits in the T4 suffix band
 * (26–30); its +21 maximum Mana implicit sits in the T11 prefix band
 * (15–24) — piddly, though both are max-ish rolls of their own range.
 *
 * Reads the first numeric band of a tier's text, so a hybrid ("Adds # to #")
 * is placed by its first value.
 */
import type { PoolFamily } from "./modpool";

export interface ImpliedTier {
  /** 1-based rank in the family, T1 the top band. */
  tier: number;
  /** How many tiers the family has, so "T11 of 12" reads honestly. */
  of: number;
  /** Where the value sits inside that band, 0 (bottom) to 1 (top). */
  roll: number | undefined;
  /** The band's game text, for the hover. */
  text: string;
}

/** "+(41-45)% to Lightning Resistance" → 41–45; a fixed value is its own band. */
function bandOf(text: string): { min: number; max: number } | undefined {
  const range = /\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/.exec(text);
  if (range?.[1] && range[2]) return { min: Number(range[1]), max: Number(range[2]) };
  const one = /-?\d+(?:\.\d+)?/.exec(text);
  return one ? { min: Number(one[0]), max: Number(one[0]) } : undefined;
}

/**
 * The lowest tier of `family` that could have produced `value` — walked from
 * the worst band up, so a value in a gap between bands takes the lower one,
 * and a value under the whole ladder takes its bottom rung. Undefined when
 * no band carries a number at all.
 */
export function impliedTier(family: PoolFamily, value: number): ImpliedTier | undefined {
  const bands = family.tiers.map((t) => ({ text: t.text, band: bandOf(t.text) }));
  if (!bands.some((b) => b.band)) return undefined;
  for (let i = bands.length - 1; i >= 0; i--) {
    const entry = bands[i];
    if (!entry?.band) continue;
    if (value > entry.band.max && i > 0) continue;
    const { min, max } = entry.band;
    const roll = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : undefined;
    return { tier: i + 1, of: bands.length, roll, text: entry.text };
  }
  return undefined;
}
