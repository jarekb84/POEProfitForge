// "Its own variant" from a build: make one bound to it, then open it on the Variants tab.
import { navigate } from "@/app/router";
import type { Build, Craft, Variant } from "@/domain/entities";
import { createVariantForBuild } from "@/features/variants/variant.repo";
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
  const v = await createVariantForBuild(craft, build, source);
  openVariant(craft, v);
}

export function openVariant(craft: Craft, v: Variant): void {
  navigate({ view: "craft", craftId: craft.id, tab: "variants", focus: v.id });
}
