/**
 * An item's armour, evasion and energy shield, as the trade site compares
 * them, and how close another listing's must be to compete with it. The
 * weighted sum leaves the base out, so this is where the base counts. Pure.
 */
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences } from "@/domain/market";

const KEYS = ["ar", "ev", "es"] as const;
const NAMES = { ar: "Armour", ev: "Evasion Rating", es: "Energy Shield" };

/** A buyer choosing between two pairs hardly minds this much less. */
const SHARE = 0.75;

/** The site compares items as if at 20% quality, unless they are corrupted and can't get there. */
export function defencesOf(item: ParsedItem): Defences {
  const { quality = 0, corrupted } = item;
  const factor = corrupted || quality >= 20 ? 1 : 1.2 / (1 + quality / 100);
  const out: Defences = {};
  for (const k of KEYS) {
    const shown = Number.parseFloat(item.properties.find((p) => p.name === NAMES[k])?.value ?? "");
    if (shown > 0) out[k] = Math.round(shown * factor);
  }
  return out;
}

/** The least a listing needs to compete: three quarters of the item's own, in round numbers. Empty for a ring. */
export function leastDefences(item: ParsedItem): Defences {
  const own = defencesOf(item);
  const out: Defences = {};
  for (const k of KEYS) {
    const least = (own[k] ?? 0) * SHARE;
    if (least >= 1) out[k] = least < 50 ? Math.floor(least) : Math.floor(least / 10) * 10;
  }
  return out;
}

/** True unless the listing is known to have less. */
export function reaches(has: Defences | undefined, least: Defences | undefined): boolean {
  if (!has || KEYS.every((k) => has[k] === undefined)) return true;
  return KEYS.every((k) => (has[k] ?? 0) >= (least?.[k] ?? 0));
}

/**
 * Whether a reading that asked for `asked` speaks for an item needing
 * `need`: the same kinds of defence, down to half as much (more competition,
 * so a price on the safe side) and up to a quarter more.
 */
export function speaksFor(asked: Defences = {}, need: Defences = {}): boolean {
  return KEYS.every((k) => {
    const a = asked[k] ?? 0;
    const n = need[k] ?? 0;
    return a === n || (a > 0 && n > 0 && a >= n / 2 && a <= n * 1.25);
  });
}
