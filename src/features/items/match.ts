/**
 * Matching pasted text to tracked items. Two situations:
 *
 * 1. A crafted result pasted in the crafting stage: the name changed, but the
 *    base type, item level, implicit roll and any surviving modifier lines
 *    (with their rolls) did not. The best-scoring base wins; ties are reported.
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

/**
 * How plausibly `base` became `result`, or -1 when it cannot have. Base type,
 * item level and the implicit roll never change through crafting, so a known
 * mismatch disqualifies. Every base modifier line still present — template
 * *and* values, so two bases with "#% increased Cast Speed" at 23 and 24 are
 * told apart by the roll — adds a point on top of the invariants that matched.
 */
export function baseMatchScore(base: ParsedItem, result: ParsedItem): number {
  if ((base.baseType ?? "") !== (result.baseType ?? "")) return -1;
  let score = 0;
  if (base.itemLevel !== undefined && result.itemLevel !== undefined) {
    if (base.itemLevel !== result.itemLevel) return -1;
    score++;
  }
  if (base.implicits.length > 0 && result.implicits.length > 0) {
    if (implicitKey(base) !== implicitKey(result)) return -1;
    score++;
  }
  const resultMods = new Set(result.modifiers.map(modKey));
  for (const m of base.modifiers) if (resultMods.has(modKey(m))) score++;
  return score;
}

/**
 * Items in `pool` whose base could have become `result`: the best-scoring
 * candidates. One item → a confident match; several → they tie and the caller
 * asks; none → nothing shares the base type or the score is too low.
 */
export function matchResultToBases(result: ParsedItem, pool: Item[]): Item[] {
  let best = 0;
  let out: Item[] = [];
  for (const it of pool) {
    const s = baseMatchScore(it.base, result);
    if (s > best) {
      best = s;
      out = [it];
    } else if (s === best && s > 0) out.push(it);
  }
  return out;
}

/**
 * True when every item's base is the same item as far as the game shows it:
 * name, base, item level, implicit roll, every modifier roll, quality and
 * sockets. Eighteen white quarterstaffs bought for the same craft are exactly
 * this, and a result pasted for one of them cannot be told from the others —
 * so any of them may take it.
 */
export function indistinguishableBases(items: Item[]): boolean {
  const first = items[0];
  if (!first) return false;
  const key = (p: ParsedItem) =>
    [resultFingerprint(p), p.quality ?? "", p.sockets ?? "", p.corrupted].join("#");
  const k = key(first.base);
  return items.every((it) => key(it.base) === k);
}

const RARITY_RANK: Partial<Record<ParsedItem["rarity"], number>> = { Normal: 0, Magic: 1, Rare: 2 };

/**
 * Bases in `pool` that `pasted` looks like a *crafted* version of: it fits
 * as a result (same base, ilvl, implicit, surviving mods) and its rarity is
 * higher than theirs. A white base pasted again after a transmute is this,
 * not a second purchase.
 */
export function craftedFromBases(pasted: ParsedItem, pool: Item[]): Item[] {
  const rank = RARITY_RANK[pasted.rarity];
  if (rank === undefined) return [];
  return matchResultToBases(pasted, pool).filter((it) => {
    const r = RARITY_RANK[it.base.rarity];
    return r !== undefined && r < rank;
  });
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
