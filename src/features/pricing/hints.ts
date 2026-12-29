/**
 * What to do with a result next, going by what the user's own sales of its
 * kind went for at each score: finish it with the plan's catalyst, reroll its
 * values with a divine, or stop spending on it. Nothing without enough sales,
 * and nothing when the answer isn't clear. Pure; needs the modifier data.
 */
import type { ParsedItem, ParsedModifier } from "@/domain/item-text/types";
import { modifierLines, type StatLine, statLines } from "./itemStats";
import { pairsOn, type Scale, scoreItem, scoreParts } from "./score";

export interface Hint {
  is: "weak" | "catalyst" | "divine";
  /** In divines: what such an item goes for now, and (not when weak) after the step. */
  now: number;
  then?: number;
  /** Points the step adds, on average for a divine. */
  points?: number;
  /** Sales it rests on. */
  sales: number;
}

export interface HintQuery {
  item: ParsedItem;
  scale: Scale;
  /** The user's own in this league, for this build. */
  sales: ReadonlyArray<{ item: ParsedItem; score: number; divine: number }>;
  /** Spent on it so far, in divines. */
  cost: number;
  /** The catalyst of the variant's plan: which modifiers it strengthens, and what the planned number costs. */
  catalyst?: { tag: string; divine: number };
}

/** Fewer sales of its kind say nothing. */
const SALES = 20;
/** How far 20% quality goes. */
const QUALITY = 20;
/** Of rings with the same score the catalysed ones sold for three quarters as much (66 sales, 2026-12-29): buyers can add one too. */
const BOUGHT = 0.75;
/** A step must look worth this many times its price: the line through the sales is a rough one. */
const MARGIN = 2;

/** By the modifiers' tags in the item text. */
const CATALYSTS: Record<string, string> = {
  "Neural Catalyst": "Mana",
  "Flesh Catalyst": "Life",
  "Uul-Netol's Catalyst": "Physical",
  "Xoph's Catalyst": "Fire",
  "Tul's Catalyst": "Cold",
  "Esh's Catalyst": "Lightning",
  "Chayula's Catalyst": "Chaos",
  "Reaver Catalyst": "Attack",
  "Sibilant Catalyst": "Caster",
  "Skittering Catalyst": "Speed",
  "Adaptive Catalyst": "Attribute",
};
export const catalystTag = (currency: string): string | undefined => CATALYSTS[currency];

export function hintFor({ item, scale, sales, cost, catalyst }: HintQuery): Hint | undefined {
  const paired = (lines: StatLine[]) => pairsOn(lines, scale).size > 0;
  const own = paired(statLines(item));
  // One with a pair and one without sell to different people: no one line runs through both.
  const alike = sales.filter((s) => s.divine > 0 && paired(statLines(s.item)) === own);
  const line = priceLine(alike);
  if (!line) return undefined;
  const { at, rise } = line;
  const { score } = scoreItem(item, scale);
  const now = at(score);
  const base = { now, sales: alike.length };

  if (catalyst && !item.catalyst && !item.corrupted) {
    const better = item.modifiers.map((m) =>
      m.tags.includes(catalyst.tag) ? { ...m, increasedPct: QUALITY } : m,
    );
    const points = scoreItem({ ...item, modifiers: better }, scale).score - score;
    const then = at(score + points) * BOUGHT;
    if (then - now >= MARGIN * catalyst.divine) return { ...base, is: "catalyst", then, points };
  }
  if (!item.corrupted) {
    const { mean, variance } = rerolled(item, scale);
    // A price that doubles every so many points gains more from a good roll than it loses from a bad one.
    const then = now * Math.exp(rise * mean + (rise * rise * variance) / 2);
    if (then - now >= MARGIN) return { ...base, is: "divine", then, points: mean };
  }
  return now < cost ? { ...base, is: "weak" } : undefined;
}

/** The line through score and price as a multiple. None when a higher score doesn't pay. */
function priceLine(
  sales: ReadonlyArray<{ score: number; divine: number }>,
): { at: (score: number) => number; rise: number } | undefined {
  if (sales.length < SALES) return undefined;
  const mean = (of: (s: { score: number; divine: number }) => number) =>
    sales.reduce((n, s) => n + of(s), 0) / sales.length;
  const mx = mean((s) => s.score);
  const my = mean((s) => Math.log(s.divine));
  const spread = mean((s) => (s.score - mx) ** 2);
  const rise = spread > 0 ? mean((s) => (s.score - mx) * (Math.log(s.divine) - my)) / spread : 0;
  // No further than the best one sold: past it the line is a guess.
  const most = Math.max(...sales.map((s) => s.score));
  return rise > 0
    ? { at: (score) => Math.exp(my + rise * (Math.min(score, most) - mx)), rise }
    : undefined;
}

/** What rolling every value anew would do to the score: the change on average, and how far it strays. */
function rerolled(item: ParsedItem, scale: Scale): { mean: number; variance: number } {
  const pairs = pairsOn(statLines(item), scale);
  const pointsWith = (m: ParsedModifier, end?: "min" | "max") =>
    scoreParts(
      modifierLines({
        ...m,
        lines: m.lines.map((l) => ({
          ...l,
          values: l.values.map((v, i) => (end && l.ranges?.[i]?.[end]) ?? v),
        })),
      }),
      scale,
      pairs,
    ).reduce((n, p) => n + p.points, 0);
  let mean = 0;
  let variance = 0;
  for (const m of item.modifiers) {
    if (m.kind === "rune" || m.kind === "enchant" || m.kind === "fractured") continue;
    const low = pointsWith(m, "min");
    const high = pointsWith(m, "max");
    mean += (low + high) / 2 - pointsWith(m);
    variance += (high - low) ** 2 / 12;
  }
  return { mean, variance };
}
