/**
 * The inventory's filters: which items a tab holds, the craft, variant,
 * batch and score choices that tab's items offer (nothing a choice would
 * leave empty), and which items pass. Pure; the page renders it.
 */
import type { Item } from "@/domain/entities";
import { itemActive } from "@/domain/item";
import { SCORE_BUCKET, scoreFloor } from "@/features/summary/analytics";

export type InventoryTab = "unsold" | "sold" | "scrapped";

export function onTab(tab: InventoryTab, i: Item): boolean {
  return tab === "sold" ? !!i.sale : tab === "scrapped" ? !!i.scrapped : itemActive(i);
}

export interface InventoryFilters {
  craft: string;
  variant: string;
  batch: string;
  /** Score buckets (`scoreKey`) to show; empty shows every score. */
  scores: readonly string[];
}

export const NO_FILTERS: InventoryFilters = { craft: "", variant: "", batch: "", scores: [] };

const UNGRADED = "ungraded";

/** The score bucket an item is in: "800" for 800–899, or "ungraded". */
function scoreKey(i: Pick<Item, "grade">): string {
  return i.grade ? String(scoreFloor(i.grade.score)) : UNGRADED;
}

/** "800–899", or "ungraded". */
export function scoreLabel(key: string): string {
  const floor = Number(key);
  return key === UNGRADED || Number.isNaN(floor)
    ? UNGRADED
    : `${floor}–${floor + SCORE_BUCKET - 1}`;
}

interface ScoreChoice {
  key: string;
  label: string;
  count: number;
}

export interface FilterChoices {
  /** Craft id → its items on the tab. */
  crafts: Map<string, number>;
  /** Within the chosen craft. */
  variants: Map<string, number>;
  /** Within the chosen craft and variant. */
  batches: Map<string, number>;
  /** Within the chosen craft, variant and batch; best first, ungraded last. */
  scores: ScoreChoice[];
}

function count(map: Map<string, number>, key: string): void {
  map.set(key, (map.get(key) ?? 0) + 1);
}

/** What each filter can offer, given the tab's items and the filters above it. */
export function filterChoices(tabItems: Item[], f: InventoryFilters): FilterChoices {
  const crafts = new Map<string, number>();
  const variants = new Map<string, number>();
  const batches = new Map<string, number>();
  const scores = new Map<string, number>();
  for (const i of tabItems) {
    count(crafts, i.craftId);
    if (f.craft && i.craftId !== f.craft) continue;
    count(variants, i.variantId);
    if (f.variant && i.variantId !== f.variant) continue;
    count(batches, i.batchId);
    if (f.batch && i.batchId !== f.batch) continue;
    count(scores, scoreKey(i));
  }
  const rank = (k: string) => (k === UNGRADED ? -Infinity : Number(k));
  return {
    crafts,
    variants,
    batches,
    scores: [...scores]
      .map(([key, n]) => ({ key, label: scoreLabel(key), count: n }))
      .sort((a, b) => rank(b.key) - rank(a.key)),
  };
}

/** Whether an item passes the craft, variant, batch and score filters. */
export function passes(i: Item, f: InventoryFilters): boolean {
  return (
    (!f.craft || i.craftId === f.craft) &&
    (!f.variant || i.variantId === f.variant) &&
    (!f.batch || i.batchId === f.batch) &&
    (f.scores.length === 0 || f.scores.includes(scoreKey(i)))
  );
}
