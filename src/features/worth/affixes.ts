/**
 * Which half of an item a modifier takes up: read off what the base can roll,
 * and for what only an essence or a desecration adds, off the user's own
 * items. Pure; needs the modifier data.
 */
import type { Item } from "@/domain/batch";
import type { AffixKind } from "@/domain/item-text/types";
import { knowledge } from "@/knowledge";
import { modPool } from "@/knowledge/modpool";

/** By wording. Both for one that rolls as either. */
export function affixesOf(
  base: string | undefined,
  items: readonly Pick<Item, "base" | "result">[],
): Map<string, AffixKind[]> {
  const out = new Map<string, AffixKind[]>();
  const add = (template: string, affix: AffixKind | undefined) => {
    const ref = knowledge.statByTemplateText(template)?.ref;
    if (!ref || !affix) return;
    const known = out.get(ref) ?? [];
    if (!known.includes(affix)) out.set(ref, [...known, affix].sort());
  };
  for (const family of (base && modPool.familiesFor(base)) || [])
    for (const template of family.template.split(" / ")) add(template, family.affix);
  for (const { base: bought, result } of items)
    for (const m of (result ?? bought).modifiers) for (const l of m.lines) add(l.template, m.affix);
  return out;
}
