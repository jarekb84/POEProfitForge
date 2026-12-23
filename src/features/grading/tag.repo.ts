// Tag a modifier seen on an item: add it to the wish list it grades with, re-grade that item.
import type { Item } from "@/domain/batch";
import type { Craft, DesiredModifier, ModifierClass, Variant } from "@/domain/craft";
import type { ParsedModifier } from "@/domain/item-text/types";
import { setGrade } from "@/features/items/item.repo";
import { knowledge } from "@/knowledge";
import { guessAffix } from "./DesiredModsTable";
import { gradeItem } from "./grade";
import { rulesFor, wishListFor } from "./rules";
import type { GradingWeights } from "./weights";
import { saveWishList } from "./wishlist.repo";

/** The wish a pasted modifier would be filed as: its lines' templates, a hybrid joined with " / ". */
export function wishFor(mod: ParsedModifier, cls: ModifierClass, id: string): DesiredModifier {
  const template = mod.lines.map((l) => l.template).join(" / ");
  const statRef =
    mod.lines.length === 1 && knowledge.isLoaded
      ? knowledge.statByTemplateText(template)?.ref
      : undefined;
  return { id, template, statRef, affix: mod.affix ?? guessAffix(template), class: cls };
}

/**
 * Adds the modifier to the wish list the item grades with (or re-classes it
 * if its template is already listed) and re-grades the item in front of the
 * user. Every other item graded by that list goes stale as usual.
 */
export async function tagModifier(
  craft: Craft,
  variant: Variant | undefined,
  item: Item,
  mod: ParsedModifier,
  cls: ModifierClass,
  weights: GradingWeights,
  newId: () => string,
): Promise<void> {
  const wish = wishFor(mod, cls, newId());
  const list = wishListFor(craft, variant);
  const existing = list.desiredMods.find(
    (m) => m.template.toLowerCase() === wish.template.toLowerCase(),
  );
  const desiredMods = existing
    ? list.desiredMods.map((m) => (m === existing ? { ...m, class: cls } : m))
    : [...list.desiredMods, wish];
  await saveWishList(craft.id, list.buildId, desiredMods);
  if (item.result) {
    const rules = { ...rulesFor(craft, variant), desiredMods };
    await setGrade(item.id, gradeItem(rules, item.result, weights));
  }
}
