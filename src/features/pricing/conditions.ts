/**
 * What a build's weighted link asks for besides its weights, and the search
 * the app opens from it. A link made from a character carries that
 * character's needs (armour, a level, missing resistances). Buyers don't
 * share them, so they start switched off: left on, they'd price "gloves that
 * fix my character". Pure.
 */
import type { BuildWeights } from "@/domain/craft";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences } from "@/domain/market";
import {
  activeFilters,
  type TradeFilterGroup,
  type TradeQuery,
  type TradeStatGroup,
} from "@/domain/trade-query";
import { filterName, statName } from "@/knowledge/trade-describe";
import { leastDefences } from "./defences";
import { weightGroup } from "./score";

export interface Condition {
  /** "equipment_filters.ev", or "stat:1:explicit.stat_…" (the group's place in the link). */
  key: string;
  label: string;
  on: boolean;
}

/** Not from the link: the item's own armour, evasion and energy shield, or near it. */
const OWN_DEFENCES = "own.defences";

/** Property filters that say what is for sale rather than who is buying. */
const ABOUT_THE_ITEM = /^(?:type_filters|misc_filters)\./;

const statKey = (group: number, id: string) => `stat:${group}:${id}`;

/** In the game's own words: "2+ to Level of all Projectile Skills", "Adds # to # Fire damage to Attacks". */
function conditionName(ref: string, min: number | undefined, max: number | undefined): string {
  const range = min !== undefined ? `${min}+` : max !== undefined ? `up to ${max}` : undefined;
  if (range === undefined) return ref;
  return /^#(?!.*#)/.test(ref) ? ref.replace("#", range) : `${ref} (${range})`;
}

export function conditionsOf(weights: BuildWeights): Condition[] {
  const { query, conditions = {} } = weights;
  const out: Condition[] = activeFilters(query).map((f) => ({
    key: f.key,
    label: filterName(f),
    on: conditions[f.key] ?? ABOUT_THE_ITEM.test(f.key),
  }));
  const category = activeFilters(query).find((f) => f.key === "type_filters.category");
  if (String(category?.value.option).startsWith("armour"))
    out.push({
      key: OWN_DEFENCES,
      label: "armour, evasion, shield near the item's",
      on: conditions[OWN_DEFENCES] ?? true,
    });
  query.stats.forEach((g, i) => {
    if (g.disabled || g.type.startsWith("weight")) return;
    for (const f of g.filters) {
      if (f.disabled) continue;
      const key = statKey(i, f.id);
      const { min, max } = f.value ?? {};
      out.push({
        key,
        label: conditionName(statName(f.id), min, max),
        // "Has it at all" was asked for by hand; a minimum is what the character was missing.
        on: conditions[key] ?? (min === undefined && max === undefined),
      });
    }
  });
  return out;
}

/** What a listing must have to compete with the item: near its defences, unless the build says they don't matter. */
export function defencesAsked(weights: BuildWeights, item: ParsedItem): Defences {
  const on = conditionsOf(weights).some((c) => c.key === OWN_DEFENCES && c.on);
  return on ? leastDefences(item) : {};
}

/**
 * The build's search for items scoring `score` or better: its weights, the
 * conditions left on. Never a maximum, so a better
 * item that costs less is on the page too.
 */
export function checkSearch(
  weights: BuildWeights,
  score: number,
  defences: Defences = {},
): TradeQuery {
  const { query } = weights;
  const on = new Set(conditionsOf(weights).flatMap((c) => (c.on ? [c.key] : [])));
  const weighted = weightGroup(query);
  const stats: TradeStatGroup[] = weighted ? [{ ...weighted, value: { min: score } }] : [];
  query.stats.forEach((g, i) => {
    if (g.disabled || g.type.startsWith("weight")) return;
    const filters = g.filters.filter((f) => !f.disabled && on.has(statKey(i, f.id)));
    if (filters.length > 0) stats.push({ ...g, filters });
  });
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
  return { ...query, stats, filters };
}
