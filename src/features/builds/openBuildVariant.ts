// "Its own variant" from a build or a base search: make one bound to it, then open it on the Variants tab.
import { navigate } from "@/app/router";
import type { Build, Craft, OutcomeTier, Variant } from "@/domain/entities";
import { createVariantFor } from "@/features/variants/variant.repo";
import { buildOf } from "./bound";

/** The variant to copy when none is named: the first one crafting for every build. */
export function generalVariant(craft: Craft, variants: Variant[]): Variant | undefined {
  return variants.find((v) => !buildOf(craft, v.buildId));
}

export async function newBuildVariant(
  craft: Craft,
  build: Build,
  source: Variant | undefined,
): Promise<void> {
  const v = await createVariantFor(craft, { build }, source);
  openVariant(craft, v);
}

/**
 * A variant starting from `base`: the plan copied from the first variant
 * crafting for its build (else the general one), since a different base is
 * usually the same approach with different odds and cost.
 */
export async function newBaseVariant(
  craft: Craft,
  base: OutcomeTier,
  variants: Variant[],
): Promise<void> {
  const build = buildOf(craft, base.buildId);
  const source =
    (build && variants.find((v) => v.buildId === build.id)) ?? generalVariant(craft, variants);
  const v = await createVariantFor(craft, { base }, source);
  openVariant(craft, v);
}

export function openVariant(craft: Craft, v: Variant): void {
  navigate({ view: "craft", craftId: craft.id, tab: "variants", focus: v.id });
}
