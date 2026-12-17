/**
 * Sales worth a second look: items that sold far quicker or slower than
 * their craft usually does, and stock that has waited too long. A quick
 * sale may have been underpriced — a slip (chaos typed for divines) or a
 * combination worth more to some build than it was priced for. A slow one
 * says the asking price was above where the market is; stale stock says it
 * still is, and the daily small cuts aren't reaching it. Each craft is its
 * own yardstick, in its own league: some items move slower and are priced
 * right. Every flag carries when it became worth a look, so the review can
 * put what just happened first. Pure.
 */
import type { Item } from "@/domain/entities";
import { itemActive } from "@/domain/item";
import { daysToSell, itemAgeDays, listedAt } from "./profit";

const DAY_MS = 86_400_000;

/** Sales a craft needs before its median means anything. */
export const MIN_SALES = 5;
/** Quick: sold in at most this share of the craft's usual time. (The hover and the review say "a quarter".) */
const QUICK_SHARE = 0.25;
/** Slow: sold after this many times the craft's usual time; stale: still waiting after it. */
const SLOW_MULTIPLE = 3;
/**
 * Stale stock's bounds, in days. Never under a day: repricing once or twice
 * a day is the normal loop, not a sign. Never over three: three days unsold
 * wants a bigger cut whatever the craft's pace, and it is all a craft
 * without a usual time has to go on.
 */
const STALE_MIN_DAYS = 1;
const STALE_MAX_DAYS = 3;
/** Quick, for a craft without enough sales to have a usual time: within the hour. */
const QUICK_DAYS_ALONE = 1 / 24;

export type SpeedKind = "quick" | "slow" | "stale";

export interface SpeedFlag {
  /** Quick and slow are sales; stale is stock still waiting. */
  kind: SpeedKind;
  /** Days from listing to sale; while unsold, days waited so far. */
  days: number;
  /** When it became worth a look: the sale, or the moment the waiting crossed `staleAfterDays`. */
  at: string;
  /** The craft's median days to sell, when it has `MIN_SALES` sales or more. */
  usual?: number;
  /** Sales behind `usual`. */
  sales: number;
}

/** The middle value; the mean of the two middle ones for an even count. */
export function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}

/**
 * Every item worth a second look, by id. `leagueOf` names an item's league
 * (through its batch); an item without one is left out. Scrapped items and
 * bases not yet crafted are never flagged.
 */
export function saleSpeedFlags(
  items: Iterable<Item>,
  leagueOf: (item: Item) => string | undefined,
  now = Date.now(),
): Map<string, SpeedFlag> {
  const groups = new Map<string, Item[]>();
  for (const it of items) {
    const league = leagueOf(it);
    if (league === undefined) continue;
    const key = `${league}\u0000${it.craftId}`;
    const g = groups.get(key);
    if (g) g.push(it);
    else groups.set(key, [it]);
  }
  const out = new Map<string, SpeedFlag>();
  for (const group of groups.values()) {
    const sold = group.flatMap((it) => {
      const d = daysToSell(it);
      return d === undefined ? [] : [d];
    });
    const usual = sold.length >= MIN_SALES ? median(sold) : undefined;
    for (const it of group) {
      const flag = flagOf(it, usual, sold.length, now);
      if (flag) out.set(it.id, flag);
    }
  }
  return out;
}

/** How long stock waits before it is stale: three times the usual time, within a day and three. */
export function staleAfterDays(usual: number | undefined): number {
  if (usual === undefined) return STALE_MAX_DAYS;
  return Math.min(STALE_MAX_DAYS, Math.max(STALE_MIN_DAYS, usual * SLOW_MULTIPLE));
}

function flagOf(
  it: Item,
  usual: number | undefined,
  sales: number,
  now: number,
): SpeedFlag | undefined {
  const sold = daysToSell(it);
  if (it.sale && sold !== undefined) {
    const at = it.sale.soldAt;
    const quick = usual !== undefined ? sold <= usual * QUICK_SHARE : sold <= QUICK_DAYS_ALONE;
    if (quick) return { kind: "quick", days: sold, at, usual, sales };
    if (usual !== undefined && sold >= usual * SLOW_MULTIPLE)
      return { kind: "slow", days: sold, at, usual, sales };
    return undefined;
  }
  // Still for sale.
  if (!it.result || !itemActive(it)) return undefined;
  const waited = itemAgeDays(it, now);
  const after = staleAfterDays(usual);
  if (waited < after) return undefined;
  const at = new Date(new Date(listedAt(it)).getTime() + after * DAY_MS).toISOString();
  return { kind: "stale", days: waited, at, usual, sales };
}

/** The review's recency marks, in hours: what happened while away for a moment, an evening, a day. */
export const RECENT_HOURS = [1, 12, 24] as const;
export type Recency = (typeof RECENT_HOURS)[number];

/** The smallest recency mark `at` falls within, or undefined when it is older than a day. */
export function recencyOf(at: string, now = Date.now()): Recency | undefined {
  const hours = (now - new Date(at).getTime()) / 3_600_000;
  return RECENT_HOURS.find((h) => hours <= h);
}
