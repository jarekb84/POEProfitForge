/**
 * The material controls on a craft row: one fixed slot per material, in the
 * variant's order, whether or not any has been applied yet. Applying fills
 * the slot in place (a count appears on it); it never inserts a new control
 * that pushes the others along, so repeated clicks land on the same spot.
 */
import type { Item, MaterialApplication } from "@/domain/batch";
import type { Variant } from "@/domain/craft";
import type { CurrencyName } from "@/domain/money";

export interface MaterialSlot {
  currency: CurrencyName;
  /** How many one click applies: the plan's qty (situational wins when listed in both). */
  step: number;
  /** Applied so far on this item. */
  qty: number;
  /** Frozen cost of what was applied, in divines. */
  divine: number;
  kind: "standard" | "situational" | "other";
}

export function materialSlots(
  variant: Pick<Variant, "standard" | "situational">,
  applications: MaterialApplication[],
): MaterialSlot[] {
  const slots = new Map<CurrencyName, MaterialSlot>();
  const add = (currency: CurrencyName, step: number, kind: MaterialSlot["kind"]) => {
    if (!slots.has(currency)) slots.set(currency, { currency, step, qty: 0, divine: 0, kind });
  };
  // One click on a row applies what the plan gives every item: 20 scraps, not 1.
  for (const s of variant.standard) add(s.currency, Math.max(1, s.qty), "standard");
  for (const s of variant.situational) {
    const step = Math.max(1, s.qty);
    const standard = slots.get(s.currency);
    // Listed in both: keeps its standard place, clicks by the configured step.
    if (standard) standard.step = step;
    else add(s.currency, step, "situational");
  }
  // Applied but not (or no longer) in the plan: after the plan's own, oldest first.
  for (const a of applications) add(a.currency, 1, "other");
  for (const a of applications) {
    const slot = slots.get(a.currency);
    if (!slot) continue;
    slot.qty += a.qty;
    slot.divine += a.qty * a.divineEach;
  }
  return [...slots.values()];
}

/**
 * What the batch's items took outside the plan (`planned`), newest first:
 * the one-offs a "+" offers before anything is typed, and the ones the
 * craft-time panel can promote onto the variant.
 */
export function batchOneOffs(items: Item[], planned: CurrencyName[]): CurrencyName[] {
  const last = new Map<CurrencyName, string>();
  for (const it of items)
    for (const a of it.applications) {
      if (planned.includes(a.currency)) continue;
      const seen = last.get(a.currency);
      if (!seen || a.appliedAt > seen) last.set(a.currency, a.appliedAt);
    }
  return [...last].sort((a, b) => b[1].localeCompare(a[1])).map(([c]) => c);
}
