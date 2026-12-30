/**
 * What a modifier no weight covers may be worth to a build, going by its
 * grade: a trade link carries some 25 modifiers, the wish list all of them.
 * A point of grade is worth what it is on the modifiers that have both, and
 * half of that is claimed. Shown as an estimate, never part of the score.
 *
 * Why not the weight times the grade: on 185 ring sales and 1,550 captured
 * listings (2026-12-30) that ranked items worse than the weights alone,
 * raw or damped. Filling the gaps ranked listings a little better, and sales
 * about the same (docs/prds/2026-12-30/one-item-several-builds.md). Pure;
 * needs the modifier and the mod-pool data.
 */
import type { DesiredModifier } from "@/domain/craft";
import type { GradeMatch } from "@/domain/grade";
import type { ParsedModifier } from "@/domain/item-text/types";
import { basePointsOf, type GradingWeights } from "@/features/grading/weights";
import { modifierLines, statValue } from "@/features/pricing/itemStats";
import { roundPoints, type Scale, scoreParts, weightsOf } from "@/features/pricing/score";
import { knowledge } from "@/knowledge";
import { topRolls } from "./worthRows";

/** A missing weight more often means "worth little" than "not known". */
const CLAIMED = 0.5;
/** Fewer modifiers with both say too little about the scale. */
const LEAST = 4;

const NO_PAIRS: ReadonlyMap<string, number> = new Map();

/** Points for a point of grade: the middle one of the modifiers with a weight and a wish. */
export function pointsPerGrade(
  scale: Scale,
  desired: readonly DesiredModifier[],
  base: string | undefined,
  grading: GradingWeights,
): number | undefined {
  const tops = topRolls(base);
  const ratios = desired
    .flatMap((d) => {
      const ref = d.statRef ?? knowledge.statByTemplateText(d.template)?.ref ?? d.template;
      const graded = basePointsOf(d.class, d.buildPct, grading);
      const top = tops.get(ref);
      if (!top || !graded) return [];
      // As the item's own line would score: by its weight, or by a site total that counts it.
      const best = [{ ref, text: "", kind: "explicit" as const, value: top }];
      const points = scoreParts(best, scale, NO_PAIRS).reduce((n, p) => n + p.points, 0);
      return points > 0 ? [points / graded] : [];
    })
    .sort((a, b) => a - b);
  if (ratios.length < LEAST) return undefined;
  const mid = ratios.length / 2;
  const [a = 0, b = 0] = [ratios[Math.ceil(mid) - 1], ratios[Math.floor(mid)]];
  return (a + b) / 2;
}

/** Undefined for one that is weighed, at nothing included, and for what the grade gives nothing. */
export function estimateFor(
  mod: ParsedModifier,
  match: GradeMatch | undefined,
  scale: Scale,
  perGrade: number | undefined,
): number | undefined {
  if (!perGrade || !match?.credit || match.landedAffix === "implicit") return undefined;
  const lines = modifierLines(mod);
  const own = new Set(scale.worth?.mods.map((m) => m.ref));
  const weighed =
    lines.some((l) => own.has(l.ref)) || weightsOf(scale).some((f) => statValue(lines, f.id));
  return weighed ? undefined : roundPoints(match.credit * perGrade * CLAIMED);
}
