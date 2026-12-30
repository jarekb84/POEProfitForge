/**
 * A trade search as its link carries it: which modifiers it asks for, and
 * the filters around them. The site's own shape, kept as is so a link can be
 * written back; only the parts the app reads are typed.
 */

export interface TradeStatFilter {
  /** "explicit.stat_1202301673" */
  id: string;
  value?: { min?: number; max?: number; weight?: number; option?: unknown };
  /** Switched off on the site: still in the link, no part of the search. */
  disabled?: boolean;
}

export interface TradeStatGroup {
  /** "and", "count" (at least `value.min` of them), "not", "weight" (their weighted sum), … */
  type: string;
  value?: { min?: number; max?: number };
  filters: TradeStatFilter[];
  disabled?: boolean;
}

export interface TradeFilterGroup {
  filters: Record<string, unknown>;
  disabled?: boolean;
}

export interface TradeQuery {
  status?: unknown;
  /** Unique's name and base type, when the search names one. */
  name?: unknown;
  type?: unknown;
  stats: TradeStatGroup[];
  /** By group: `type_filters`, `equipment_filters`, `req_filters`, … */
  filters?: Record<string, TradeFilterGroup>;
}

const inForce = new WeakMap<TradeQuery, readonly TradeStatGroup[]>();

/** The parts of a query in force: groups and filters not switched off. Every listing is held against it, so read once. */
export function activeGroups(query: TradeQuery): readonly TradeStatGroup[] {
  const known = inForce.get(query);
  if (known) return known;
  const groups = query.stats
    .filter((g) => !g.disabled)
    .map((g) => ({ ...g, filters: g.filters.filter((f) => !f.disabled) }))
    .filter((g) => g.filters.length > 0);
  inForce.set(query, groups);
  return groups;
}

/** One property filter in force ("equipment_filters", "ev", { min: 150 }). */
export interface ActiveFilter {
  /** "equipment_filters.ev" */
  key: string;
  value: { min?: number; max?: number; option?: unknown };
}

/** One left on "Any" is written with an empty option: it asks for nothing, so it isn't here. */
export function activeFilters(query: TradeQuery): ActiveFilter[] {
  return Object.entries(query.filters ?? {}).flatMap(([group, g]) =>
    g.disabled
      ? []
      : Object.entries(g.filters).flatMap(([name, value]) => {
          if (!value || typeof value !== "object") return [];
          const said = Object.entries(value).filter(([, v]) => v !== null && v !== undefined);
          return said.length > 0
            ? [{ key: `${group}.${name}`, value: Object.fromEntries(said) }]
            : [];
        }),
  );
}
