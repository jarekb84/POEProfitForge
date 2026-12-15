/**
 * Sales worth a second look: items that sold far quicker or slower than
 * their craft usually does, and stock that has waited far longer. A quick
 * sale may have been underpriced — a slip (chaos typed for divines) or a
 * combination worth more to some build than it was priced for. A slow one,
 * or stock still waiting, says the asking price is above where the market
 * is. Each craft is its own yardstick, in its own league: some items move
 * slower and are priced right. Pure.
 */
import type { Item } from "@/domain/entities";
import { itemActive } from "@/domain/item";
import { daysToSell, itemAgeDays } from "./profit";

/** Sales a craft needs before its median means anything. */
export const MIN_SALES = 5;
/** Quick: sold in at most this share of the craft's usual time. (The hover and the review say "a quarter".) */
const QUICK_SHARE = 0.25;
/** Slow: sold, or still waiting, after this many times the craft's usual time. */
const SLOW_MULTIPLE = 3;
/** Quick, for a craft without enough sales to have a usual time: within the hour. */
const QUICK_DAYS_ALONE = 1 / 24;

export interface SpeedFlag {
  kind: "quick" | "slow";
  /** Days from listing to sale; while unsold, days waited so far. */
  days: number;
  /** Still unsold. */
  waiting: boolean;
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

function flagOf(
  it: Item,
  usual: number | undefined,
  sales: number,
  now: number,
): SpeedFlag | undefined {
  const sold = daysToSell(it);
  if (sold !== undefined) {
    const quick = usual !== undefined ? sold <= usual * QUICK_SHARE : sold <= QUICK_DAYS_ALONE;
    if (quick) return { kind: "quick", days: sold, waiting: false, usual, sales };
    if (usual !== undefined && sold >= usual * SLOW_MULTIPLE)
      return { kind: "slow", days: sold, waiting: false, usual, sales };
    return undefined;
  }
  // Still for sale: only a usual time can say it has waited too long.
  if (usual === undefined || !it.result || !itemActive(it)) return undefined;
  const waited = itemAgeDays(it, now);
  return waited >= usual * SLOW_MULTIPLE
    ? { kind: "slow", days: waited, waiting: true, usual, sales }
    : undefined;
}
