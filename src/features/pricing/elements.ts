/**
 * The three elemental resistances as one. Most builds need any of them, so
 * their link weighs each the same: then the search asks for the site's total,
 * two modifiers shorter, and buyers' "32% elemental in all" is one thing to
 * ask for. A build that weighs one apart (lightning kept low on purpose)
 * keeps all three. Pure.
 */
import type { TradeStatFilter } from "@/domain/trade-query";
import { type Scale, weightsOf } from "./score";

export const ELEMENTAL = "pseudo.pseudo_total_elemental_resistance";

/** As modifiers, and as the site's total of each. */
const THREES = [
  ["explicit.stat_3372524247", "explicit.stat_4220027924", "explicit.stat_1671376347"],
  [
    "pseudo.pseudo_total_fire_resistance",
    "pseudo.pseudo_total_cold_resistance",
    "pseudo.pseudo_total_lightning_resistance",
  ],
];

/** Links round their weights: this close is the same. */
const SAME = 1.02;

type Weighed = Pick<TradeStatFilter, "id" | "value">;

function alikeIn(
  filters: readonly Weighed[],
): { ids: readonly string[]; weight: number } | undefined {
  for (const ids of THREES) {
    const weights = ids.map((id) => filters.find((f) => f.id === id)?.value?.weight ?? 0);
    const least = Math.min(...weights);
    if (least > 0 && Math.max(...weights) <= least * SAME)
      return { ids, weight: weights.reduce((a, b) => a + b, 0) / weights.length };
  }
  return undefined;
}

/** A build that pays the same for each element: by its link, the user's own weights over it. */
export const elementsAlike = (scale: Scale): boolean => alikeIn(weightsOf(scale)) !== undefined;

/** Three alike as the one total, in the first one's place; added to a total that is there already. */
export function joinElements(filters: TradeStatFilter[]): TradeStatFilter[] {
  const alike = alikeIn(filters);
  if (!alike) return filters;
  const total = filters.find((f) => f.id === ELEMENTAL)?.value?.weight ?? 0;
  const weight = Number((alike.weight + total).toFixed(4));
  const [first] = alike.ids;
  return filters
    .filter((f) => f.id !== ELEMENTAL)
    .flatMap((f) =>
      f.id === first ? [{ id: ELEMENTAL, value: { weight } }] : alike.ids.includes(f.id) ? [] : [f],
    );
}
