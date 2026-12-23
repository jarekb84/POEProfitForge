/**
 * What a build's weighted link asks for besides its weights, and the search
 * the app opens from it. A link made from a character carries that
 * character's needs (armour, a level, missing resistances). Buyers don't
 * share them, so they start switched off: left on, they'd price "gloves that
 * fix my character". Pure.
 */
import type { BuildWeights } from "@/domain/craft";
import { activeFilters, type TradeQuery, type TradeStatGroup } from "@/domain/trade-query";
import { filterName, shortStat, statName } from "@/knowledge/trade-describe";
import { weightGroup } from "./score";

export interface Condition {
  /** "equipment_filters.ev", or "stat:1:explicit.stat_…" (the group's place in the link). */
  key: string;
  label: string;
  on: boolean;
}

/** Property filters that say what is for sale rather than who is buying. */
const ABOUT_THE_ITEM = /^(?:type_filters|misc_filters)\./;

const statKey = (group: number, id: string) => `stat:${group}:${id}`;

export function conditionsOf(weights: BuildWeights): Condition[] {
  const { query, gate, conditions = {} } = weights;
  const out: Condition[] = activeFilters(query).map((f) => ({
    key: f.key,
    label: filterName(f),
    on: conditions[f.key] ?? ABOUT_THE_ITEM.test(f.key),
  }));
  query.stats.forEach((g, i) => {
    if (g.disabled || g.type.startsWith("weight")) return;
    for (const f of g.filters) {
      if (f.disabled || f.id === gate?.statId) continue;
      const key = statKey(i, f.id);
      const { min, max } = f.value ?? {};
      const range = min !== undefined ? ` ${min}+` : max !== undefined ? ` up to ${max}` : "";
      out.push({
        key,
        label: `${shortStat(statName(f.id))}${range}`,
        // "Has it at all" was asked for by hand; a minimum is what the character was missing.
        on: conditions[key] ?? (min === undefined && max === undefined),
      });
    }
  });
  return out;
}

/**
 * The build's search for items scoring `score` or better at gate step
 * `step`: its weights, the conditions left on. Never a maximum, so a better
 * item that costs less is on the page too.
 */
export function checkSearch(weights: BuildWeights, score: number, step: number): TradeQuery {
  const { query, gate } = weights;
  const on = new Set(conditionsOf(weights).flatMap((c) => (c.on ? [c.key] : [])));
  const weighted = weightGroup(query);
  const stats: TradeStatGroup[] = weighted ? [{ ...weighted, value: { min: score } }] : [];
  query.stats.forEach((g, i) => {
    if (g.disabled || g.type.startsWith("weight")) return;
    const filters = g.filters.filter((f) => !f.disabled && on.has(statKey(i, f.id)));
    if (filters.length > 0) stats.push({ ...g, filters });
  });
  if (gate && step > 0)
    stats.push({ type: "and", filters: [{ id: gate.statId, value: { min: step } }] });
  const filters = Object.fromEntries(
    Object.entries(query.filters ?? {}).flatMap(([name, g]) => {
      const kept = Object.entries(g.filters).filter(([f]) => on.has(`${name}.${f}`));
      return !g.disabled && kept.length > 0
        ? [[name, { ...g, filters: Object.fromEntries(kept) }]]
        : [];
    }),
  );
  return { ...query, stats, filters };
}
