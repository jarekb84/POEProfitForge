/**
 * What changed between two captures of the same item. Crafting after the
 * additive stage can remove a modifier (essence, desecration, annulment) or
 * change a roll; the user wants to see the swap, not re-read two lists.
 *
 * A modifier's identity is its group, tier, affix and stat templates — not
 * its values — so a re-rolled value is a change while a different mod of
 * the same stat (a T2 replacing a T1) is a removal plus an addition.
 * Catalyst quality landing on a modifier is a change too: the raw roll is
 * the same but the game shows a bigger number.
 */
import { type ParsedItem, type ParsedModifier, realModifiers } from "@/domain/item-text/types";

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
  return `${m.lines.map((l) => l.values.join(",")).join(";")}@${m.increasedPct ?? ""}`;
}

/** True when only the catalyst quality differs between two captures of a modifier. */
export function onlyQualityChanged(before: ParsedModifier, after: ParsedModifier): boolean {
  const raw = (m: ParsedModifier) => m.lines.map((l) => l.values.join(",")).join(";");
  return raw(before) === raw(after) && before.increasedPct !== after.increasedPct;
}

/**
 * Which way a re-roll went: 1 when every number that moved went up, −1
 * when every one went down, 0 when none moved or they went both ways
 * ("Adds 10 to 14" re-rolled to "Adds 12 to 13").
 */
export function rollDirection(before: ParsedModifier, after: ParsedModifier): -1 | 0 | 1 {
  let up = false;
  let down = false;
  before.lines.forEach((line, i) => {
    line.values.forEach((v, j) => {
      const w = after.lines[i]?.values[j];
      if (w === undefined || w === v) return;
      if (w > v) up = true;
      else down = true;
    });
  });
  return up === down ? 0 : up ? 1 : -1;
}

export type CatalystChange =
  | { kind: "added"; after: NonNullable<ParsedItem["catalyst"]> }
  | { kind: "removed"; before: NonNullable<ParsedItem["catalyst"]> }
  | {
      kind: "changed";
      before: NonNullable<ParsedItem["catalyst"]>;
      after: NonNullable<ParsedItem["catalyst"]>;
    };

/** What happened to the item's catalyst quality between two captures, if anything. */
export function diffCatalyst(before: ParsedItem, after: ParsedItem): CatalystChange | undefined {
  const b = before.catalyst;
  const a = after.catalyst;
  if (!b && !a) return undefined;
  if (!b && a) return { kind: "added", after: a };
  if (b && !a) return { kind: "removed", before: b };
  if (b && a && (b.pct !== a.pct || b.scope !== a.scope))
    return { kind: "changed", before: b, after: a };
  return undefined;
}

export function diffModifiers(before: ParsedItem, after: ParsedItem): ModifierDiff {
  const pool = new Map<string, ParsedModifier[]>();
  for (const m of realModifiers(before)) {
    const k = identity(m);
    pool.set(k, [...(pool.get(k) ?? []), m]);
  }
  const out: ModifierDiff = { removed: [], added: [], changed: [] };
  for (const m of realModifiers(after)) {
    const prev = pool.get(identity(m))?.shift();
    if (!prev) out.added.push(m);
    else if (values(prev) !== values(m)) out.changed.push({ before: prev, after: m });
  }
  for (const rest of pool.values()) out.removed.push(...rest);
  return out;
}
