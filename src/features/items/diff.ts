/**
 * What changed between two captures of the same item. Crafting after the
 * additive stage can remove a modifier (essence, desecration, annulment) or
 * change a roll; the user wants to see the swap, not re-read two lists.
 *
 * A modifier's identity is its group, tier, affix and stat templates — not
 * its values — so a re-rolled value is a change while a different mod of
 * the same stat (a T2 replacing a T1) is a removal plus an addition.
 */
import type { ParsedItem, ParsedModifier } from "@/domain/item-text/types";

export interface ModifierDiff {
  /** On `before`, gone from `after`. */
  removed: ParsedModifier[];
  /** On `after`, not on `before`. */
  added: ParsedModifier[];
  /** Same modifier, different roll. */
  changed: Array<{ before: ParsedModifier; after: ParsedModifier }>;
}

function identity(m: ParsedModifier): string {
  return [
    m.kind,
    m.affix ?? "",
    m.name ?? "",
    m.tier ?? "",
    m.lines.map((l) => l.template).join(";"),
  ].join("|");
}

function values(m: ParsedModifier): string {
  return m.lines.map((l) => l.values.join(",")).join(";");
}

export function diffModifiers(before: ParsedItem, after: ParsedItem): ModifierDiff {
  const pool = new Map<string, ParsedModifier[]>();
  for (const m of before.modifiers) {
    const k = identity(m);
    pool.set(k, [...(pool.get(k) ?? []), m]);
  }
  const out: ModifierDiff = { removed: [], added: [], changed: [] };
  for (const m of after.modifiers) {
    const prev = pool.get(identity(m))?.shift();
    if (!prev) out.added.push(m);
    else if (values(prev) !== values(m)) out.changed.push({ before: prev, after: m });
  }
  for (const rest of pool.values()) out.removed.push(...rest);
  return out;
}
