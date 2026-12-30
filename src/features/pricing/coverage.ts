/**
 * What a captured page can be asked. It shows the cheapest of what its own
 * search matched, so it prices an item only when it leaves out nothing that
 * competes with it: it started no higher, and asked for no more than the
 * comparison does. Judged by the page's search, not the build's weights: a
 * weight changed since takes nothing away from it. Pure; needs the modifier data.
 */
import type { BuildWeights } from "@/domain/craft";
import type { MarketPage } from "@/domain/market";
import {
  type ActiveFilter,
  activeFilters,
  activeGroups,
  type TradeQuery,
  type TradeStatFilter,
  type TradeStatGroup,
} from "@/domain/trade-query";
import { filterName, statName, weightName } from "@/knowledge/trade-describe";
import type { StatLine } from "./itemStats";
import { matchesOf } from "./marketSize";
import { hasAsked } from "./match";
import type { Need } from "./mustHaves";
import { siteScore, weightGroup } from "./score";

/** Why a page doesn't price an item. */
export type Gap =
  /** Its sums aren't this build's: nothing says what it left out. */
  | { why: "other search" }
  /** Not the cheapest ones: not sorted by price, with more to load. */
  | { why: "unsorted" }
  /** It started at a higher sum than the item's. */
  | { why: "above"; asked: number; sum: number }
  /** It asked for these as well, and the comparison doesn't. */
  | { why: "narrower"; asks: Array<{ ref: string; min: number }> };

export interface Asker {
  lines: StatLine[];
  needs: readonly Need[];
  /** What the item's own check asks for. */
  search: TradeQuery;
}

/** The page shows everything like it that is for sale. */
export function isWhole(p: MarketPage): boolean {
  const { count, orMore } = matchesOf(p);
  return !p.capped && !orMore && p.total !== undefined && count <= p.listings.length;
}

const plain = (query: TradeQuery): TradeStatGroup[] =>
  activeGroups(query).filter((g) => !g.type.startsWith("weight"));

const cached = new WeakMap<MarketPage, { weightsId: string; query: TradeQuery | undefined }>();
/** The page's search; for one from before 1.18, put together from what was kept of it. */
export function searchOf(page: MarketPage, weights: BuildWeights): TradeQuery | undefined {
  if (page.query) return page.query;
  const known = cached.get(page);
  if (known?.weightsId === weights.id) return known.query;
  const query = page.weightsId === weights.id ? rebuilt(page, weights) : undefined;
  cached.set(page, { weightsId: weights.id, query });
  return query;
}

function rebuilt(page: MarketPage, weights: BuildWeights): TradeQuery {
  const group = weightGroup(weights.query);
  // The oldest pages didn't keep what they asked for: their least sum is close to it.
  const min = page.asked ?? Math.min(...page.listings.map((l) => l.sum ?? Infinity));
  const stats: TradeStatGroup[] = group ? [{ ...group, value: { min } }] : [];
  return { stats: [...stats, ...askedThen(page)] };
}

/** What a page from before 1.18 asked for besides its weights: a line of JSON for each group. */
function askedThen({ search }: MarketPage): TradeStatGroup[] {
  return (search?.split("\n") ?? []).flatMap((line) => {
    const [type, value, filters] = JSON.parse(line) as [string, unknown, unknown];
    if (!Array.isArray(filters)) return [];
    return [
      {
        type,
        value: (value as TradeStatGroup["value"]) ?? undefined,
        filters: filters.map(([id, v]) => ({ id, value: v ?? undefined })),
      },
    ];
  });
}

/** Undefined when the page prices the item. */
export function gapOf(page: MarketPage, weights: BuildWeights, asker: Asker): Gap | undefined {
  const query = searchOf(page, weights);
  if (!query) return { why: "other search" };
  if (!page.cheapest && !isWhole(page)) return { why: "unsorted" };
  const asks = [
    ...plain(query).flatMap((g) => asksMore(g, asker)),
    ...filtersBeyond(query, asker.search).map((f) => ({ ref: filterName(f), min: 0 })),
  ];
  if (asks.length > 0) return { why: "narrower", asks };
  const asked = page.asked ?? weightGroup(query)?.value?.min ?? 0;
  const sum = siteScore(asker.lines, query);
  // Sums are rounded, and lines read off a page aren't exact.
  return asked > sum + 1 ? { why: "above", asked, sum } : undefined;
}

/** What a rival is told apart by elsewhere: its kind, its price, how well it is protected (defences.ts). */
const COMPARED_APART =
  /^(?:type_filters\.(?:category|rarity)|trade_filters\..*|equipment_filters\.(?:ar|ev|es))$/;

/** Properties `query` asks for (sockets, corrupted, a level) that `search` doesn't: it leaves out rivals without them. */
export function filtersBeyond(query: TradeQuery, search: TradeQuery): ActiveFilter[] {
  const said = (f: ActiveFilter) => JSON.stringify([f.key, f.value]);
  const own = new Set(activeFilters(search).map(said));
  return activeFilters(query).filter((f) => !COMPARED_APART.test(f.key) && !own.has(said(f)));
}

/** What `group` asks for that the comparison doesn't: a rival without it isn't on the page. */
function asksMore(
  group: TradeStatGroup,
  { needs, search }: Asker,
): Array<{ ref: string; min: number }> {
  const said = (f: TradeStatFilter) => ({ ref: statName(f.id), min: f.value?.min ?? 0 });
  const own = plain(search);
  if (group.type !== "and") {
    const same = JSON.stringify([group.type, group.value, group.filters]);
    return own.some((g) => JSON.stringify([g.type, g.value, g.filters]) === same)
      ? []
      : group.filters.map(said);
  }
  const asked = new Map(own.flatMap((g) => g.filters).map((f) => [f.id, f.value?.min ?? 0]));
  const covered = ({ id, value }: TradeStatFilter) => {
    const least = asked.get(id);
    if (least === undefined || value?.max !== undefined) return false;
    // A little more than our own check would ask is fine, as long as the item has it.
    return (value?.min ?? 0) <= Math.max(least, needs.find((n) => n.id === id)?.value ?? 0);
  };
  return group.filters.filter((f) => !covered(f)).map(said);
}

/** The modifiers all of `pages` asked a listing to have. */
export function askedOn(pages: readonly MarketPage[]): Set<string> {
  const [first = new Set<string>(), ...rest] = pages.map((p) => {
    const groups = p.query ? plain(p.query) : askedThen(p);
    const all = groups.filter((g) => g.type === "and");
    return new Set(all.flatMap((g) => g.filters.map((f) => weightName(f.id))));
  });
  return new Set([...first].filter((ref) => rest.every((asked) => asked.has(ref))));
}

/** Whether a listing with these lines is on `page` as long as it is for sale: its absence means it sold or left. */
export function wouldShow(
  { page, dearest }: { page: MarketPage; dearest: number },
  lines: StatLine[],
  older: MarketPage,
  divine: number,
  weights: BuildWeights,
): boolean {
  if (!isWhole(page) && !(page.cheapest && divine < dearest)) return false;
  const query = searchOf(page, weights);
  if (!query || page.asked === undefined || !sameShelf(page, older)) return false;
  const sum = siteScore(lines, query);
  const most = weightGroup(query)?.value?.max ?? Infinity;
  return sum >= page.asked + 1 && sum <= most && hasAsked(lines, query);
}

/** Both looked among the same kind of items: a listing says nothing of the level or evasion a search asked for. */
function sameShelf(a: MarketPage, b: MarketPage): boolean {
  const own = shelfOf(a);
  return own !== undefined && own === shelfOf(b);
}

const shelves = new WeakMap<MarketPage, { shelf: string | undefined }>();
/** Asked once for every listing against every newer page, so each page's is put together once. */
function shelfOf(p: MarketPage): string | undefined {
  const known = shelves.get(p);
  if (known) return known.shelf;
  const shelf = p.query
    ? activeFilters(p.query)
        .map((f) => JSON.stringify([f.key, f.value]))
        .sort()
        .join("\n")
    : p.search
        ?.split("\n")
        .filter((l) => l.includes("_filters."))
        .join("\n");
  shelves.set(p, { shelf });
  return shelf;
}
