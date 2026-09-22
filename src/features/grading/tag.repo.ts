// Tag a modifier seen on an item: add it to the craft's wish list with a class, re-grade that item.
import type { Craft, DesiredModifier, Item, ModifierClass } from "@/domain/entities";
import type { ParsedModifier } from "@/domain/item-text/types";
import { updateCraft } from "@/features/crafts/craft.repo";
import { setGrade } from "@/features/items/item.repo";
import { knowledge } from "@/knowledge";
import { guessAffix } from "./DesiredModsTable";
import { gradeItem } from "./grade";
import type { GradingWeights } from "./weights";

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
 * Adds the modifier to the craft (or re-classes it if its template is already
 * listed) and re-grades the item in front of the user. Every other item of
 * the craft goes stale as usual.
 */
export async function tagModifier(
  craft: Craft,
  item: Item,
  mod: ParsedModifier,
  cls: ModifierClass,
  weights: GradingWeights,
  newId: () => string,
): Promise<void> {
  const wish = wishFor(mod, cls, newId());
  const existing = craft.desiredMods.find(
    (m) => m.template.toLowerCase() === wish.template.toLowerCase(),
  );
  const desiredMods = existing
    ? craft.desiredMods.map((m) => (m === existing ? { ...m, class: cls } : m))
    : [...craft.desiredMods, wish];
  await updateCraft(craft.id, { desiredMods });
  if (item.result) {
    await setGrade(item.id, gradeItem({ ...craft, desiredMods }, item.result, weights));
  }
}
