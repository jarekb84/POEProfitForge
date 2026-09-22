// The one settings row that holds the grading weights; every read fills in defaults.
import { useMemo } from "react";
import { getSetting, setSetting, useSetting } from "@/features/settings/settings.repo";
import { DEFAULT_WEIGHTS, type GradingWeights, withDefaults } from "./weights";

export const GRADING_WEIGHTS_KEY = "gradingWeights";

export async function getGradingWeights(): Promise<GradingWeights> {
  return withDefaults(
    await getSetting<Partial<GradingWeights> | undefined>(GRADING_WEIGHTS_KEY, undefined),
  );
}

export async function setGradingWeights(weights: GradingWeights): Promise<void> {
  await setSetting(GRADING_WEIGHTS_KEY, weights);
}

export async function resetGradingWeights(): Promise<void> {
  await setSetting(GRADING_WEIGHTS_KEY, DEFAULT_WEIGHTS);
}

/** Live weights; the defaults until the row exists. */
export function useGradingWeights(): GradingWeights {
  const stored = useSetting<Partial<GradingWeights> | undefined>(GRADING_WEIGHTS_KEY, undefined);
  return useMemo(() => withDefaults(stored), [stored]);
}
