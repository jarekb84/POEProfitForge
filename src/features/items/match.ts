/**
 * Matching pasted text to tracked items. Two situations:
 *
 * 1. A crafted result pasted in the crafting stage: the name changed, but the
 *    base type, item level and implicit roll did not. Those identify the base.
 * 2. A sold item pasted from the game's sales history: it is the result
 *    verbatim, so name + base + modifier text identify it.
 */
import type { Item } from "@/domain/entities";
import type { ParsedItem, ParsedModifier } from "@/domain/item-text/types";

function implicitKey(p: ParsedItem): string {
  return p.implicits
    .map((m) => m.lines.map((l) => `${l.template}|${l.values.join(",")}`).join(";"))
    .join("||");
}

/** Fingerprint of what survives crafting: base type, item level, implicit roll. */
export function baseFingerprint(p: ParsedItem): string {
  return [p.baseType ?? "", p.itemLevel ?? "", implicitKey(p)].join("#");
}

function modKey(m: ParsedModifier): string {
  return m.lines.map((l) => `${l.template}|${l.values.join(",")}`).join(";");
}

/** Fingerprint of a finished item: everything visible, in order. */
export function resultFingerprint(p: ParsedItem): string {
  return [p.name ?? p.fullName, baseFingerprint(p), p.modifiers.map(modKey).sort().join("&")].join(
    "#",
  );
}

/** Items in `pool` whose base could have become `result`. */
export function matchResultToBases(result: ParsedItem, pool: Item[]): Item[] {
  const key = baseFingerprint(result);
  return pool.filter((it) => baseFingerprint(it.base) === key);
}

/** Items whose captured result (or base, if not yet crafted) is exactly this item. */
export function matchExactItem(pasted: ParsedItem, pool: Item[]): Item[] {
  const key = resultFingerprint(pasted);
  const exact = pool.filter((it) => resultFingerprint(it.result ?? it.base) === key);
  if (exact.length > 0) return exact;
  // Fall back to name + base — mod order or a stray line may differ.
  const name = pasted.name ?? pasted.fullName;
  return pool.filter((it) => {
    const p = it.result ?? it.base;
    return (p.name ?? p.fullName) === name && p.baseType === pasted.baseType;
  });
}

/** Loose text search across names, bases and modifier text. Every word must hit. */
export function textMatches(query: string, item: Item): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const p = item.result ?? item.base;
  const hay = [
    p.name,
    p.fullName,
    p.baseType,
    p.itemClass,
    ...p.modifiers.flatMap((m) => m.lines.map((l) => l.text)),
    ...p.implicits.flatMap((m) => m.lines.map((l) => l.text)),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return words.every((w) => hay.includes(w));
}
