/**
 * The search a check opens for an item: the build's weights as we count them,
 * what a rival must have, the link's conditions left on. With a pair asked
 * for, every result has both, so its extra worth can ride on the weights and
 * the site's sum is our score. Pure; needs the modifier data.
 */
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences } from "@/domain/market";
import type {
  TradeFilterGroup,
  TradeQuery,
  TradeStatFilter,
  TradeStatGroup,
} from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import { weightName } from "@/knowledge/trade-describe";
import { conditionsOf, statKey } from "./conditions";
import { joinElements } from "./elements";
import { statLines } from "./itemStats";
import { type Need, siteId } from "./mustHaves";
import { type Scale, siteScore, weightGroup, weightsOf } from "./score";

/** Modifiers in one search: the most known to load. Our own weights are left out past it, never the link's. */
const MOST = 30;

const CATEGORY = "type_filters.category";
/** The site's name for a kind of item, by EE2's. Kinds not here keep the link's. */
const CATEGORIES: Record<string, string> = {
  Ring: "accessory.ring",
  Amulet: "accessory.amulet",
  Belt: "accessory.belt",
  Gloves: "armour.gloves",
  Boots: "armour.boots",
  Helmet: "armour.helmet",
  "Body Armour": "armour.chest",
  Shield: "armour.shield",
  Quiver: "armour.quiver",
  Focus: "armour.focus",
};

export interface Check {
  query: TradeQuery;
  /** The least sum it asks for, on the same scale as the item's score unless a weight didn't fit. */
  least: number;
}

export function searchFor(
  item: ParsedItem,
  scale: Scale,
  needs: readonly Need[] = [],
  defences: Defences = {},
): Check {
  const { query } = scale.weights;
  const group = weightGroup(query);
  const counted = countedWeights(scale, needs);
  const weighted = group && { ...group, filters: joinElements(counted) };
  // The total takes an implicit's resistance in, its parts don't: the lower sum leaves no rival out.
  const least = group
    ? checkScore(
        Math.min(
          ...[counted, weighted?.filters ?? []].map((filters) =>
            siteScore(statLines(item), { stats: [{ ...group, filters }] }),
          ),
        ),
      )
    : 0;
  const on = new Set(conditionsOf(scale.weights).flatMap((c) => (c.on ? [c.key] : [])));
  const stats: TradeStatGroup[] = weighted ? [{ ...weighted, value: { min: least } }] : [];
  const asked = new Map(needs.map((n) => [n.id, n.min]));
  query.stats.forEach((g, i) => {
    if (g.disabled || g.type.startsWith("weight")) return;
    const filters = g.filters.filter((f) => !f.disabled && on.has(statKey(i, f.id)));
    for (const { id, value } of filters)
      if (asked.has(id)) asked.set(id, Math.max(asked.get(id) ?? 0, value?.min ?? 0));
    const rest = filters.filter((f) => !asked.has(f.id));
    if (rest.length > 0) stats.push({ ...g, filters: rest });
  });
  if (asked.size > 0)
    stats.push({
      type: "and",
      filters: [...asked].map(([id, min]) => (min > 0 ? { id, value: { min } } : { id })),
    });
  return { query: { ...query, stats, filters: filtersOf(item, scale, on, defences) }, least };
}

function filtersOf(
  item: ParsedItem,
  { weights: { query } }: Scale,
  on: ReadonlySet<string>,
  defences: Defences,
): Record<string, TradeFilterGroup> {
  const filters: Record<string, TradeFilterGroup> = Object.fromEntries(
    Object.entries(query.filters ?? {}).flatMap(([name, g]) => {
      const kept = Object.entries(g.filters).filter(([f]) => on.has(`${name}.${f}`));
      return !g.disabled && kept.length > 0
        ? [[name, { ...g, filters: Object.fromEntries(kept) }]]
        : [];
    }),
  );
  const own = Object.entries(defences).map(([k, min]) => [k, { min }]);
  if (own.length > 0)
    filters.equipment_filters = {
      // One asked for by hand is kept as it was asked.
      filters: { ...Object.fromEntries(own), ...filters.equipment_filters?.filters },
    };
  // A link made with another kind of item selected would find helmets for a ring.
  const category = CATEGORIES[knowledge.baseNamed(item.baseType ?? "")?.category ?? ""];
  if (category && on.has(CATEGORY))
    filters.type_filters = {
      ...filters.type_filters,
      filters: { ...filters.type_filters?.filters, category: { option: category } },
    };
  return filters;
}

/** The weights as `judge` counts them on an item that has all of `needs`. */
function countedWeights(scale: Scale, needs: readonly Need[]): TradeStatFilter[] {
  const { worth } = scale;
  const required = new Set(needs.map((n) => n.ref));
  const times = new Map<string, number>();
  for (const { refs, times: t } of worth?.together ?? [])
    if (refs.length > 1 && refs.every((r) => required.has(r)))
      for (const r of refs) times.set(r, Math.max(times.get(r) ?? 1, t));
  const own = new Map(worth?.mods.map((m) => [m.ref, m.weight]));
  const counted = (ref: string, weight: number) =>
    Number((weight * (times.get(ref) ?? 1)).toFixed(4));

  const linked = weightsOf(scale).map((f) => ({
    ...f,
    ref: weightName(f.id),
    weight: f.value?.weight ?? 0,
  }));
  const inLink = new Set(linked.map((f) => f.ref));
  const ours = [...own].flatMap(([ref, weight]) => {
    const id = inLink.has(ref) ? undefined : siteId(ref, scale);
    // A site total the link doesn't weigh counts nothing at home either: its parts have their own weights.
    return id?.startsWith("explicit.") ? [{ id, ref, weight }] : [];
  });
  const all = [
    ...linked.map(({ ref, weight, ...f }) => ({
      ...f,
      value: { ...f.value, weight: counted(ref, weight) },
    })),
    ...ours.map(({ id, ref, weight }) => ({ id, value: { weight: counted(ref, weight) } })),
  ].filter((f) => f.value.weight !== 0);
  return all.slice(0, Math.max(linked.length, MOST - needs.length));
}

/**
 * The score a check asks for: the item's, rounded down about a twentieth to
 * a round number, so the next item like it reuses the page.
 */
export function checkScore(score: number): number {
  if (score <= 0) return 0;
  const rough = score / 20;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = ([5, 2].find((n) => n * unit <= rough) ?? 1) * unit;
  return Number((Math.floor(score / step) * step).toFixed(6));
}
