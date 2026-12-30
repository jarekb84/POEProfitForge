/**
 * An item's score for a build, and what each modifier brought. Two sums over
 * the same lines: the site's own (`siteScore`), to recognise a page and to
 * search by, and ours (`judge`), with the build's own weights and pairs over
 * the link's, to compare items by. Without any of those they are equal. Pure.
 */
import type { Build, BuildWeights } from "@/domain/craft";
import type { ParsedItem } from "@/domain/item-text/types";
import {
  activeGroups,
  type TradeQuery,
  type TradeStatFilter,
  type TradeStatGroup,
} from "@/domain/trade-query";
import { weightName } from "@/knowledge/trade-describe";
import { refValue, type StatLine, statLines, statValue } from "./itemStats";

export type WeightedBuild = Build & { weights: BuildWeights };
/** What scoring needs of a build. */
export type Scale = Pick<WeightedBuild, "weights" | "worth">;

export interface ScorePart {
  /** The modifier as the game words it, "(implicit)" after one the link weighs apart. */
  ref: string;
  value: number;
  weight: number;
  /** More than 1 when another modifier it goes with is there too. */
  times: number;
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

/** The link's weights with the user's own over them, by the link's ids. */
export function weightsOf({ weights, worth }: Scale): TradeStatFilter[] {
  const own = new Map(worth?.mods.map((m) => [m.ref, m.weight]));
  return (weightGroup(weights.query)?.filters ?? []).map((f) => ({
    ...f,
    value: { ...f.value, weight: own.get(weightName(f.id)) ?? f.value?.weight ?? 0 },
  }));
}

/** What the site's sum would be. */
export function siteScore(lines: StatLine[], query: TradeQuery): number {
  const weights = weightsKey(query);
  let known = sums.get(lines);
  if (!known) {
    known = new Map();
    sums.set(lines, known);
  }
  let sum = known.get(weights);
  if (sum === undefined) {
    const filters = weightGroup(query)?.filters ?? [];
    sum = roundPoints(
      filters.reduce((n, f) => n + (statValue(lines, f.id) ?? 0) * (f.value?.weight ?? 0), 0),
    );
    known.set(weights, sum);
  }
  return sum;
}

/** Every listing is held against every newer page's search, and those mostly share their weights: added up once for each set. */
const sums = new WeakMap<StatLine[], Map<string, number>>();
const keys = new WeakMap<TradeQuery, string>();
function weightsKey(query: TradeQuery): string {
  let key = keys.get(query);
  if (key === undefined) {
    key = (weightGroup(query)?.filters ?? []).map((f) => `${f.id}=${f.value?.weight}`).join();
    keys.set(query, key);
  }
  return key;
}

/** What `lines` have of each modifier: by its wording, and the link's site totals by theirs. */
export function valuesOf(lines: StatLine[], { weights }: Scale): Map<string, number> {
  const out = new Map<string, number>();
  for (const { ref } of lines) if (!out.has(ref)) out.set(ref, refValue(lines, ref));
  for (const f of weightGroup(weights.query)?.filters ?? [])
    out.set(weightName(f.id), statValue(lines, f.id) ?? 0);
  return out;
}

/** By modifier, how many times over its points count on an item with `lines`. The best pair counts, not all. */
export function pairsOn(lines: StatLine[], scale: Scale): Map<string, number> {
  const out = new Map<string, number>();
  const together = scale.worth?.together ?? [];
  if (together.length === 0) return out;
  const has = valuesOf(lines, scale);
  for (const { refs, times } of together) {
    if (refs.length < 2 || !refs.every((r) => has.get(r))) continue;
    for (const r of refs) out.set(r, Math.max(out.get(r) ?? 1, times));
  }
  return out;
}

/** What `lines` bring to our score. Linear once `pairs` is known: an item's parts are its modifiers' added up. */
export function scoreParts(
  lines: StatLine[],
  scale: Scale,
  pairs: ReadonlyMap<string, number> = pairsOn(lines, scale),
): ScorePart[] {
  const { weights, worth } = scale;
  const own = new Map(worth?.mods.map((m) => [m.ref, m.weight]));
  const linked = new Set<string>();
  const parts: ScorePart[] = [];
  const add = (ref: string, value: number, weight: number) => {
    const times = pairs.get(ref) ?? 1;
    if (value !== 0 && weight !== 0)
      parts.push({ ref, value, weight, times, points: value * weight * times });
  };
  for (const f of weightGroup(weights.query)?.filters ?? []) {
    const ref = weightName(f.id);
    // Valued by its id, own weight or not: a site total ("#% total to Fire Resistance") is no line on the item.
    add(ref, statValue(lines, f.id) ?? 0, own.get(ref) ?? f.value?.weight ?? 0);
    linked.add(ref);
  }
  for (const [ref, weight] of own) if (!linked.has(ref)) add(ref, refValue(lines, ref), weight);
  return parts.sort((a, b) => b.points - a.points);
}

export function judge(lines: StatLine[], scale: Scale): ItemScore {
  const parts = scoreParts(lines, scale);
  return { score: roundPoints(parts.reduce((n, p) => n + p.points, 0)), parts };
}

export function scoreItem(item: ParsedItem, scale: Scale): ItemScore {
  return judge(statLines(item), scale);
}

/** As the site shows a sum: to a tenth. */
export function roundPoints(n: number): number {
  return Math.round(n * 10) / 10;
}

/** "23.9 = 14 × 1.71  Adds # to # Physical Damage to Attacks", one per line, for a hover. */
export function partsText(parts: ScorePart[]): string {
  return parts
    .map(
      (p) =>
        `${roundPoints(p.points)} = ${p.value} × ${p.weight}${p.times === 1 ? "" : ` × ${p.times} together`}  ${p.ref}`,
    )
    .join("\n");
}
