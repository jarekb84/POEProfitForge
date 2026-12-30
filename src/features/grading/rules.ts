/**
 * Which wish list grades an item — the one seam every grader, re-grader and
 * tagger asks. An item grades with its variant's wish list: the list of the
 * build the variant is bound to, when that build has its own, else the
 * craft's.
 */
import type { Item } from "@/domain/batch";
import type { Craft, DesiredModifier, Variant } from "@/domain/craft";
import { buildOf } from "@/features/builds/bound";
import { type GradeRules, gradeIsStale, isClassGrade } from "./grade";
import type { GradingWeights } from "./weights";

/**
 * Whether a re-grade changes this item: its rules did, and it isn't sold. A
 * sold item keeps the grade it sold with, unless that is from before classes
 * and says nothing any more.
 */
export function toRegrade(
  craft: Craft,
  variant: Variant | undefined,
  { result, sale, grade }: Pick<Item, "result" | "sale" | "grade">,
  weights?: GradingWeights,
): boolean {
  if (!result || (sale && grade && isClassGrade(grade))) return false;
  return gradeIsStale(rulesFor(craft, variant), grade, weights);
}

/** A wish list and where it lives: `buildId` absent = the craft's own. */
export interface WishList {
  buildId?: string;
  /** "Every build" for the craft's; the build's name otherwise. */
  name: string;
  desiredMods: DesiredModifier[];
}

const CRAFT_LIST_NAME = "Every build";

/** The craft's list, then each build's own, in build order. */
export function wishLists(craft: Craft): WishList[] {
  return [
    { name: CRAFT_LIST_NAME, desiredMods: craft.desiredMods },
    ...(craft.builds ?? []).flatMap((b) =>
      b.desiredMods ? [{ buildId: b.id, name: b.name, desiredMods: b.desiredMods }] : [],
    ),
  ];
}

export function wishListFor(craft: Craft, variant: Variant | undefined): WishList {
  const build = buildOf(craft, variant?.buildId);
  if (build?.desiredMods) {
    return { buildId: build.id, name: build.name, desiredMods: build.desiredMods };
  }
  return { name: CRAFT_LIST_NAME, desiredMods: craft.desiredMods };
}

/**
 * The rules an item of `variant` is graded by: its wish list, and the
 * searches it may suggest — its build's, when bound.
 */
export function rulesFor(craft: Craft, variant: Variant | undefined): GradeRules {
  const build = buildOf(craft, variant?.buildId);
  return {
    desiredMods: wishListFor(craft, variant).desiredMods,
    outcomeTiers: build
      ? craft.outcomeTiers.filter((t) => t.buildId === build.id)
      : craft.outcomeTiers,
  };
}
