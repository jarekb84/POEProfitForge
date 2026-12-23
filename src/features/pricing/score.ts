/**
 * An item's score for a build: the sum the trade site would show for it on
 * the build's weighted search, and what each modifier brought. Pure.
 */
import type { BuildWeights } from "@/domain/craft";
import type { ParsedItem } from "@/domain/item-text/types";
import { activeGroups, type TradeQuery, type TradeStatGroup } from "@/domain/trade-query";
import { statName } from "@/knowledge/trade-describe";
import { type StatLine, statLines, statValue } from "./itemStats";

export interface ScorePart {
  /** The modifier as the game words it. */
  ref: string;
  value: number;
  weight: number;
  points: number;
}

export interface ItemScore {
  score: number;
  /** Most points first. */
  parts: ScorePart[];
}

/** The group whose sum the site shows: the search's first weighted one. */
export function weightGroup(query: TradeQuery): TradeStatGroup | undefined {
  return activeGroups(query).find((g) => g.type.startsWith("weight"));
}

/** What `lines` bring to the search's sum. Linear: an item's parts are its modifiers' added up. */
export function scoreParts(lines: StatLine[], query: TradeQuery): ScorePart[] {
  const parts = (weightGroup(query)?.filters ?? []).flatMap((f): ScorePart[] => {
    const value = statValue(lines, f.id) ?? 0;
    const weight = f.value?.weight ?? 0;
    return value === 0 || weight === 0
      ? []
      : [{ ref: statName(f.id), value, weight, points: value * weight }];
  });
  return parts.sort((a, b) => b.points - a.points);
}

export function scoreItem(item: ParsedItem, weights: Pick<BuildWeights, "query">): ItemScore {
  const parts = scoreParts(statLines(item), weights.query);
  return { score: roundPoints(parts.reduce((n, p) => n + p.points, 0)), parts };
}

/** As the site shows a sum: to a tenth. */
export function roundPoints(n: number): number {
  return Math.round(n * 10) / 10;
}

/** "23.9 = 14 × 1.71  Adds # to # Physical Damage to Attacks", one per line, for a hover. */
export function partsText(parts: ScorePart[]): string {
  return parts
    .map((p) => `${roundPoints(p.points)} = ${p.value} × ${p.weight}  ${p.ref}`)
    .join("\n");
}
