/**
 * The searches an item was checked with, as rows: which build's weights, what
 * it had to have, the market that was, and the price it leads to. The one in
 * force (the build in view, the must-haves lit) is always among them, checked
 * or not. A search done again keeps its place. Pure; needs the modifier data.
 */
import type { Item, PriceBasis } from "@/domain/batch";
import type { ParsedItem } from "@/domain/item-text/types";
import type { MarketPage } from "@/domain/market";
import { filterName, shortStat } from "@/knowledge/trade-describe";
import { filtersBeyond, type Gap, gapOf } from "./coverage";
import { statLines } from "./itemStats";
import { leastText, type Need, needsOf, needsOn } from "./mustHaves";
import type { BuildGuide } from "./usePriceGuide";

export interface SearchRow {
  key: string;
  guide: BuildGuide;
  /** The newest page read for it. Absent: not checked yet. */
  page?: MarketPage;
  /** Its price is read off a page that was another search, or another item's. */
  borrowed: boolean;
  /** Why that page gives no price. */
  gap?: Gap;
  /** Properties added to the search on the site, which the must-haves can't say: "sockets 3+". */
  extras: string[];
  /** What the item is compared by now. */
  on: boolean;
}

export interface SearchQuery {
  item: Pick<Item, "id" | "checked">;
  parsed: ParsedItem;
  builds: readonly BuildGuide[];
  /** The build in view. */
  shown: BuildGuide;
  /** The page its price was read off however long ago, when it is no longer among the build's. */
  kept?: MarketPage;
  /** The row last chosen, or the page last read: of two that differ by a property alone, this one. */
  picked?: string;
  /** A build with other must-haves: what the pages read so far say then, or one page alone. */
  withNeeds: (guide: BuildGuide, needs: Need[], only?: MarketPage) => BuildGuide;
}

export const searchKey = (
  buildId: string,
  needs: ReadonlyArray<{ id: string; min?: number }>,
): string => [buildId, ...needs.map((n) => `${n.id}:${n.min ?? 0}`).sort()].join(" ");

const keyOf = (g: BuildGuide): string => searchKey(g.build.id, g.needs);

/** Was this price taken from that search? */
export const askedFrom = (
  basis: PriceBasis | undefined,
  { guide, page, extras }: SearchRow,
): boolean =>
  basis !== undefined &&
  searchKey(basis.buildId, basis.mustHaves ?? []) === keyOf(guide) &&
  (extras.length === 0 || basis.rungs.includes(page?.id ?? ""));

/** The last one started on top. */
export function searchRows(q: SearchQuery): SearchRow[] {
  const { item, parsed, builds, shown, kept } = q;
  const lines = statLines(parsed);
  const found = new Map<string, SearchRow>();
  const pages = builds
    .flatMap((guide) => {
      const { id } = guide.build;
      const its = guide.pages.filter((p) => p.itemId === item.id || p.id === item.checked?.[id]);
      const old = kept?.buildId === id && !guide.pages.some((p) => p.id === kept.id) ? [kept] : [];
      return [...its, ...old].map((page) => ({ guide, page }));
    })
    .sort((a, b) => a.page.at.localeCompare(b.page.at));
  for (const { guide, page } of pages) {
    const asked = page.query && needsOn(parsed, guide, page.query);
    const needs = asked ? needsOf(parsed, guide.build, asked) : guide.needs;
    const extras = page.query ? filtersBeyond(page.query, guide.search).map(filterName) : [];
    const plain = searchKey(guide.build.id, needs);
    const key = [plain, ...extras].join(" + ");
    const known = found.get(key);
    // One with a property of its own is another market: only its page speaks for it.
    const own =
      extras.length > 0
        ? q.withNeeds(guide, needs, page)
        : (known?.guide ?? (plain === keyOf(guide) ? guide : q.withNeeds(guide, needs)));
    found.set(key, {
      key,
      guide: own,
      page,
      borrowed: false,
      gap: gapOf(page, guide.build.weights, { lines, needs, search: own.search }),
      extras,
      on: false,
    });
  }
  const rows = [...found.values()].reverse();
  const inForce = rows.filter((r) => keyOf(r.guide) === keyOf(shown));
  const on =
    inForce.find((r) => q.picked !== undefined && [r.key, r.page?.id].includes(q.picked)) ??
    inForce.find((r) => r.extras.length === 0) ??
    inForce[0];
  if (on) return rows.map((r) => (r === on ? { ...r, on: true } : r));
  const { at, stale, atMost } = shown.view;
  const page = (at ?? stale)?.page;
  // Never checked, and nothing to say about it: the buttons above are enough.
  if (rows.length === 0 && !page && !atMost) return rows;
  return [
    { key: keyOf(shown), guide: shown, page, borrowed: page !== undefined, extras: [], on: true },
    ...rows,
  ];
}

/**
 * What each asked for, in as few words as tell them apart: what all of them
 * share is counted, the rest named. A least shows only where it differs.
 */
export function searchLabels(rows: readonly SearchRow[]): Map<string, string> {
  const all = rows.map((r) => r.guide.needs);
  const everywhere = (n: Need) =>
    all.every((needs) => needs.some((m) => m.id === n.id && m.min === n.min));
  const shared = rows.length > 1 ? (all[0]?.filter(everywhere) ?? []) : [];
  const counted = shared.length > 1;
  const name = (n: Need) => {
    const others = all.flat().filter((m) => m.id === n.id && m.min !== n.min);
    if (others.length > 0) return leastText(n);
    return `${shortStat(n.ref)}${n.ref.startsWith("#%") && twin(n, all.flat()) ? " %" : ""}`;
  };
  return new Map(
    rows.map((r) => {
      const own = [
        ...r.guide.needs.filter((n) => !counted || !everywhere(n)).map(name),
        ...r.extras,
      ];
      const label = counted
        ? [`${shared.length} must-haves`, ...(own.length > 0 ? [own.join(", ")] : [])].join(" + ")
        : own.join(", ");
      return [r.key, label || "the score alone"];
    }),
  );
}

/** "mana" and "mana": the percentage says so. */
const twin = (n: Need, all: readonly Need[]): boolean =>
  all.some((m) => m.id !== n.id && shortStat(m.ref) === shortStat(n.ref));
