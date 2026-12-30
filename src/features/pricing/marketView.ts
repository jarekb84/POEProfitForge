/**
 * What the captured listings say an item could ask: the third-cheapest (of
 * a few, a cheaper one) that is as good, by our score and by having what it must (mustHaves.ts). Trusted
 * only from pages that leave no rival out (coverage.ts), up to the price they
 * reach, and only for as long as asks hold still; every item near a page's
 * score is served by it, so one check prices several. Pure.
 */
import type { BuildWeights } from "@/domain/craft";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences, MarketPage } from "@/domain/market";
import type { TradeQuery } from "@/domain/trade-query";
import { checkScore } from "./check";
import { type Gap, gapOf, isWhole } from "./coverage";
import { speaksFor } from "./defences";
import type { StatLine } from "./itemStats";
import type { Need } from "./mustHaves";
import { asGood, competing, type Offer } from "./offers";

const HOUR = 3_600_000;
/** A page is good for this long; asks on dear items move faster. */
export const FRESH_MS = 12 * HOUR;
const FRESH_DEAR_MS = 2 * HOUR;
const DEAR_DIVINE = 20;
/** The two cheapest are often mistakes, or gone already. */
const NTH = 3;
/**
 * Of a few that are all there is, the third-cheapest is a dear one: of 8, 15,
 * 22 and 36 a buyer takes the 8. Then the first quarter of them sets the price.
 */
const nthOf = (all: number): number => Math.min(NTH, Math.ceil(all / 4));

interface MarketRead {
  divine: number;
  /** The listing that sets it, and those under it. */
  offers: Offer[];
  page: MarketPage;
}

export interface MarketView {
  at?: MarketRead;
  /** Nothing fresh, but this was the last word. Shown as old, never used. */
  stale?: MarketRead;
  /** Fresh pages hold too few as good to price it, up to the dearest they reach. */
  over?: { divine: number; found: number };
  /** No fresh page prices it: why the newest doesn't. */
  gap?: Gap;
  /** Then the third-cheapest as good on any of them: a check can only find cheaper. */
  atMost?: { divine: number; found: number };
}

export interface ViewQuery {
  /** By our score. */
  score: number;
  lines: StatLine[];
  needs: readonly Need[];
  /** What its own check asks for. */
  search: TradeQuery;
  weights: BuildWeights;
  /** The defences its own check would ask for. */
  defences?: Defences;
  own: readonly ParsedItem[];
  now: number;
}

export function viewMarket(
  pages: readonly MarketPage[],
  offers: readonly Offer[],
  q: ViewQuery,
): MarketView {
  const age = (p: MarketPage) => q.now - Date.parse(p.at);
  const standard = { score: checkScore(q.score), needs: q.needs };
  const rivals = competing(offers, q)
    .filter((o) => asGood(o, standard))
    .sort((a, b) => a.divine - b.divine);
  const gaps = new Map(pages.map((p) => [p, gapOf(p, q.weights, q)]));
  const speaking = pages.filter((p) => !gaps.get(p) && speaksFor(p.defences, q.defences));
  const read = (within: number): { read?: MarketRead; reach: number; found: number } => {
    const near = speaking.filter((p) => age(p) <= within);
    // Past the dearest listing a page shows there may be others it doesn't.
    const reach = Math.max(0, ...near.map((p) => (isWhole(p) ? Infinity : dearestOn(p, offers))));
    const good = rivals.filter((o) => age(o.page) <= within && o.divine <= reach);
    const nth = good[(reach === Infinity ? nthOf(good.length) : NTH) - 1];
    return {
      reach,
      found: good.length,
      read: nth && {
        divine: nth.divine,
        offers: good.slice(0, good.indexOf(nth) + 1),
        page: nth.page,
      },
    };
  };
  const fresh = read(FRESH_MS);
  const limit = (fresh.read?.divine ?? 0) > DEAR_DIVINE ? FRESH_DEAR_MS : FRESH_MS;
  if (fresh.read && age(fresh.read.page) <= limit) return { at: fresh.read };

  const recent = pages.filter((p) => age(p) <= FRESH_MS);
  const newest = [...recent].sort((a, b) => b.at.localeCompare(a.at))[0];
  const seen = rivals.filter((o) => age(o.page) <= FRESH_MS);
  const third = seen[NTH - 1];
  return {
    stale: fresh.read ?? read(Infinity).read,
    over:
      !fresh.read && fresh.reach > 0 && fresh.reach < Infinity
        ? { divine: fresh.reach, found: fresh.found }
        : undefined,
    gap: newest && gaps.get(newest),
    atMost: !fresh.read && third ? { divine: third.divine, found: seen.length } : undefined,
  };
}

const dearestOn = (page: MarketPage, offers: readonly Offer[]): number =>
  offers.reduce((most, o) => (o.pages.includes(page) ? Math.max(most, o.divine) : most), 0);
