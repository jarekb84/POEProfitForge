/**
 * One line per modifier for a build: the link's weight and the user's own,
 * what a top roll of it comes to, and what each source says about it. Pure;
 * needs the modifier data.
 */
import type { AffixKind } from "@/domain/item-text/types";
import type { PremiumReading, UsageReading, Use } from "@/domain/worth";
import { statValue } from "@/features/pricing/itemStats";
import type { WeightedBuild } from "@/features/pricing/score";
import { weightGroup } from "@/features/pricing/score";
import { knowledge } from "@/knowledge";
import { modPool } from "@/knowledge/modpool";
import { weightName } from "@/knowledge/trade-describe";
import { type Evidence, isSure, type Sample, type Weigh } from "./evidence";
import { type Premium, premiumOf, premiumTogether } from "./premium";

export interface WorthRow {
  ref: string;
  /** The half it takes up; both when it rolls as either, absent for an implicit. */
  affixes?: readonly AffixKind[];
  /** From the trade link; absent when it doesn't ask for it. */
  link?: number;
  own?: number;
  /** The one that counts. */
  weight: number;
  /** The best roll on this kind of base, a flat range averaged; else the best seen. */
  top?: number;
  /** Share of the build's characters wearing it; 100 when the page was filtered by it. */
  usage?: number;
  premium?: Premium;
  asks?: Evidence;
  sales?: Evidence;
  uses: readonly Use[];
  /** False when the build has no use for it. */
  useful: boolean;
}

export function worthRows({
  build,
  premium,
  base,
  affixes,
  seen,
  usesOf,
  asks,
  sales,
}: {
  build: WeightedBuild;
  premium: readonly PremiumReading[];
  /** The kind of base the craft is made on, for its best rolls. */
  base: string | undefined;
  /** By wording (affixes.ts). */
  affixes: ReadonlyMap<string, readonly AffixKind[]>;
  /** What the base alone can't roll (an influence's, an essence's) is judged by the best seen. */
  seen: readonly Pick<Sample, "has">[];
  usesOf: (ref: string) => readonly Use[];
  asks: Weigh;
  sales: Weigh;
}): WorthRow[] {
  const linked = weightGroup(build.weights.query)?.filters ?? [];
  const link = new Map(linked.map((f) => [weightName(f.id), f.value?.weight ?? 0]));
  // A site total only counts through the link: a weight left from an older one does nothing.
  const own = new Map(
    build.worth?.mods.flatMap((m) =>
      link.has(m.ref) || !TOTAL.test(m.ref) ? [[m.ref, m.weight]] : [],
    ),
  );
  const usage = usageOf(build.usage);
  const dear = premiumOf(premium);
  const tops = topRolls(base);
  const best = new Map<string, number>();
  for (const { has } of seen)
    for (const [ref, value] of has)
      if (value > 0) best.set(ref, Math.max(best.get(ref) ?? 0, value));
  // A site total stands for every modifier it adds up: "#% total Elemental Resistance" for each element's.
  const totals = new Map(
    linked.flatMap((f) => (f.id.startsWith("pseudo.") ? [[weightName(f.id), f.id]] : [])),
  );
  const addsUp = (id: string, ref: string) =>
    (statValue([{ ref, text: "", kind: "explicit", value: 1 }], id) ?? 0) > 0;
  const stoodFor = (ref: string) => [...totals.values()].some((id) => addsUp(id, ref));
  const priced = [...best.keys()].filter((r) => isSure(asks?.([r])) || isSure(sales?.([r])));
  const refs = new Set([
    ...link.keys(),
    ...own.keys(),
    ...[...usage.keys(), ...dear.keys(), ...priced].filter((r) => !stoodFor(r)),
  ]);
  const rows = [...refs].map((ref): WorthRow => {
    const uses = usesOf(ref);
    const total = totals.get(ref);
    const known = plainOf(ref);
    return {
      ref,
      // "total Elemental" is no modifier of its own: its parts say.
      affixes: affixes.get(
        total && known === ref ? ([...affixes.keys()].find((r) => addsUp(total, r)) ?? ref) : known,
      ),
      link: link.get(ref),
      own: own.get(ref),
      weight: own.get(ref) ?? link.get(ref) ?? 0,
      top: tops.get(known) ?? best.get(ref),
      usage: usage.get(known),
      // Its plain modifier when there is one; only "total Elemental" has none, and is its parts.
      premium:
        dear.get(known) ??
        (total && known === ref
          ? premiumTogether([...dear].flatMap(([r, p]) => (addsUp(total, r) ? [p] : [])))
          : undefined),
      asks: asks?.([ref]),
      sales: sales?.([ref]),
      uses,
      useful: build.focus === undefined || uses.includes(build.focus),
    };
  });
  return rows.sort((a, b) => topPoints(b) - topPoints(a) || b.weight - a.weight);
}

const TOTAL = /^\+?(#%?) total /;
const plainOf = (ref: string): string =>
  TOTAL.test(ref) ? (knowledge.statByTemplateText(ref.replace(TOTAL, "$1 "))?.ref ?? ref) : ref;

/** What the best roll of it adds to a score. */
export const topPoints = (r: Pick<WorthRow, "weight" | "top">): number => r.weight * (r.top ?? 0);

/** In the link or given a weight: part of the score, or could be with one number. */
export const isListed = (r: WorthRow): boolean => r.link !== undefined || r.own !== undefined;

function usageOf(reading: UsageReading | undefined): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of reading?.mods ?? []) {
    const ref = knowledge.statByTemplateText(m.text)?.ref ?? m.text;
    out.set(ref, Math.max(out.get(ref) ?? 0, m.pct ?? 100));
  }
  return out;
}

/** "(150-174) to maximum Life" is 174; "Adds (12-19) to (22-32)" the average of its best two. */
export function topRolls(base: string | undefined): Map<string, number> {
  const out = new Map<string, number>();
  for (const family of (base && modPool.familiesFor(base)) || []) {
    const lines = family.tiers[0]?.text.split("\n") ?? [];
    family.template.split(" / ").forEach((template, i) => {
      const ref = knowledge.statByTemplateText(template)?.ref;
      const rolls = [
        ...(lines[i] ?? "").matchAll(/\((-?[\d.]+)-(-?[\d.]+)\)|-?\d+(?:\.\d+)?/g),
      ].map((m) => Math.max(...[m[1] ?? m[0], m[2] ?? m[0]].map((n) => Math.abs(Number(n)))));
      if (!ref || rolls.length === 0) return;
      const top = rolls.reduce((a, b) => a + b, 0) / rolls.length;
      out.set(ref, Math.max(out.get(ref) ?? 0, top));
    });
  }
  return out;
}
