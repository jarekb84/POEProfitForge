/**
 * What the captured listings say an item could ask: the third-cheapest that
 * is as good by our score. Trusted only up to the price the pages reach, and
 * only for as long as asks hold still; every item near a page's score is
 * served by it, so one check prices several. Pure.
 */
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences, MarketPage } from "@/domain/market";
import { speaksFor } from "./defences";
import { competing, isWhole, type Offer } from "./offers";

const HOUR = 3_600_000;
/** A page is good for this long; asks on dear items move faster. */
const FRESH_MS = 12 * HOUR;
const FRESH_DEAR_MS = 2 * HOUR;
const DEAR_DIVINE = 20;
/** The two cheapest are often mistakes, or gone already. */
const NTH = 3;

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
}

export interface ViewQuery {
  /** By our score. */
  score: number;
  /** By the site's sum, which is what a page asked for. */
  site: number;
  weightsId: string;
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
  const rivals = competing(offers, q)
    .filter((o) => o.score >= checkScore(q.score))
    .sort((a, b) => a.divine - b.divine);
  const speaking = pages.filter(
    (p) =>
      p.weightsId === q.weightsId &&
      (p.cheapest || isWhole(p)) &&
      leastAsked(p) <= q.site + 1 &&
      speaksFor(p.defences, q.defences),
  );
  const read = (within: number): { read?: MarketRead; reach: number; found: number } => {
    const near = speaking.filter((p) => age(p) <= within);
    // Past the dearest listing a page shows there may be others it doesn't.
    const reach = Math.max(0, ...near.map((p) => (isWhole(p) ? Infinity : dearestOn(p, offers))));
    const good = rivals.filter((o) => age(o.page) <= within && o.divine <= reach);
    const nth = good[reach === Infinity ? Math.min(NTH, good.length) - 1 : NTH - 1];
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
  return {
    stale: fresh.read ?? read(Infinity).read,
    over:
      !fresh.read && fresh.reach > 0 && fresh.reach < Infinity
        ? { divine: fresh.reach, found: fresh.found }
        : undefined,
  };
}

const dearestOn = (page: MarketPage, offers: readonly Offer[]): number =>
  offers.reduce((most, o) => (o.page === page ? Math.max(most, o.divine) : most), 0);

/** Older pages didn't keep what they asked for: their least sum is close to it. */
const leastAsked = (p: MarketPage): number =>
  p.asked ?? Math.min(...p.listings.map((l) => l.sum ?? Infinity));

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
