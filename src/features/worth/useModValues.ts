// What else is known of a modifier's worth beside its weight, for the opened item: how it does on dear items, and an estimate where no weight covers it.
import { useMemo } from "react";
import type { Craft, DesiredModifier } from "@/domain/craft";
import type { GradeMatch } from "@/domain/grade";
import type { ParsedModifier } from "@/domain/item-text/types";
import type { GradingWeights } from "@/features/grading/weights";
import { modifierLines } from "@/features/pricing/itemStats";
import type { WeightedBuild } from "@/features/pricing/score";
import { useModPool } from "@/knowledge/ready";
import { estimateFor, pointsPerGrade } from "./estimate";
import { type Premium, premiumOf } from "./premium";

export interface ModValues {
  /** By meetthemarket.gg; absent while no page was pasted for the craft. */
  market?: (m: ParsedModifier) => Premium | undefined;
  /** Points its grade suggests, where no weight says. */
  estimate: (m: ParsedModifier, match: GradeMatch | undefined) => number | undefined;
}

export function useModValues({
  craft,
  build,
  desired,
  base,
  grading,
}: {
  craft: Craft | undefined;
  build: WeightedBuild | undefined;
  /** The wish list the item is graded by. */
  desired: readonly DesiredModifier[] | undefined;
  base: string | undefined;
  grading: GradingWeights;
}): ModValues {
  const pool = useModPool();
  const readings = craft?.premium;
  const dear = useMemo(
    () => (build && readings?.length ? premiumOf(readings) : undefined),
    [build, readings],
  );
  const perGrade = useMemo(
    () => (pool && build && desired ? pointsPerGrade(build, desired, base, grading) : undefined),
    [pool, build, desired, base, grading],
  );
  return {
    // Of a hybrid's lines, the one people pay for.
    market:
      dear &&
      ((m) =>
        modifierLines(m)
          .flatMap((l) => dear.get(l.ref) ?? [])
          .sort((a, b) => b.times - a.times)[0]),
    estimate: (m, match) => build && estimateFor(m, match, build, perGrade),
  };
}
