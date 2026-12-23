/**
 * An item's score for a build: the sum the trade site would show for it on
 * the build's weighted search, and what each modifier brought. Pure.
 */
import type { BuildWeights, Gate } from "@/domain/craft";
import type { ParsedItem } from "@/domain/item-text/types";
import { activeGroups, type TradeQuery, type TradeStatGroup } from "@/domain/trade-query";
import { statName } from "@/knowledge/trade-describe";
import { type StatLine, statLines, statValue } from "./itemStats";

interface ScorePart {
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
  /** The gate step it reaches; 0 below the first, or without a gate. */
  step: number;
}

/** The group whose sum the site shows: the search's first weighted one. */
export function weightGroup(query: TradeQuery): TradeStatGroup | undefined {
  return activeGroups(query).find((g) => g.type.startsWith("weight"));
}

export function scoreItem(
  item: ParsedItem,
  weights: Pick<BuildWeights, "query" | "gate">,
): ItemScore {
  const lines = statLines(item);
  const parts = (weightGroup(weights.query)?.filters ?? []).flatMap((f): ScorePart[] => {
    const value = statValue(lines, f.id) ?? 0;
    const weight = f.value?.weight ?? 0;
    return value === 0 || weight === 0
      ? []
      : [{ ref: statName(f.id), value, weight, points: value * weight }];
  });
  parts.sort((a, b) => b.points - a.points);
  return {
    score: Math.round(parts.reduce((n, p) => n + p.points, 0) * 10) / 10,
    parts,
    step: gateStep(lines, weights.gate),
  };
}

function gateStep(lines: StatLine[], gate: Gate | undefined): number {
  if (!gate) return 0;
  const value = statValue(lines, gate.statId) ?? 0;
  return gate.steps.filter((s) => s <= value).at(-1) ?? 0;
}
