/**
 * Which wish list grades an item — the one seam every grader, re-grader and
 * tagger asks. An item grades with its variant's wish list; today that is
 * always the craft's.
 */
import type { Craft, DesiredModifier, Variant } from "@/domain/entities";
import type { GradeRules } from "./grade";

/** A wish list and where it lives: `buildId` absent = the craft's own. */
export interface WishList {
  buildId?: string;
  desiredMods: DesiredModifier[];
}

export function wishListFor(craft: Craft, _variant: Variant | undefined): WishList {
  return { desiredMods: craft.desiredMods };
}

/** The rules an item of `variant` is graded by: its wish list, and the searches it may suggest. */
export function rulesFor(craft: Craft, variant: Variant | undefined): GradeRules {
  return { desiredMods: wishListFor(craft, variant).desiredMods, outcomeTiers: craft.outcomeTiers };
}
