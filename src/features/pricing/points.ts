/**
 * What each modifier of an item is worth to a build, for the result and the
 * history: the score taken apart line by line. Always worked out from the
 * build's weights as they are now, never stored. Pure.
 */
import type { Build, BuildWeights, Craft, Variant } from "@/domain/craft";
import type { ParsedItem, ParsedModifier } from "@/domain/item-text/types";
import { modifierLines } from "./itemStats";
import { roundPoints, type ScorePart, scoreItem, scoreParts } from "./score";

export interface ModPoints {
  points: number;
  parts: ScorePart[];
}

export interface ItemPoints {
  score: number;
  of: Map<ParsedModifier, ModPoints>;
}

export type WeightedBuild = Build & { weights: BuildWeights };

export function pointsOf(item: ParsedItem, weights: BuildWeights): ItemPoints {
  const of = new Map<ParsedModifier, ModPoints>();
  for (const m of item.modifiers) {
    const parts = scoreParts(modifierLines(m), weights.query);
    of.set(m, { parts, points: roundPoints(parts.reduce((n, p) => n + p.points, 0)) });
  }
  return { score: scoreItem(item, weights).score, of };
}

/** Zero included for an affix; an implicit or a rune never counts, so it shows nothing. */
export function worthShowing(points: ItemPoints, m: ParsedModifier): ModPoints | undefined {
  const own = points.of.get(m);
  return m.affix || own?.points ? own : undefined;
}

/** The build an item is read for: the one its variant crafts for when that has weights, else the craft's first with any. */
export function weightedBuild(
  craft: Craft | undefined,
  variant: Variant | undefined,
): WeightedBuild | undefined {
  const weighted = (craft?.builds ?? []).filter((b): b is WeightedBuild => b.weights !== undefined);
  return weighted.find((b) => b.id === variant?.buildId) ?? weighted[0];
}
