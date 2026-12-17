/**
 * A price that looks typed in the wrong currency. The craft's best items
 * ask (or sold for) several divines; one graded like them priced at a small
 * number of chaos or exalts, where the same number in divines would sit
 * among theirs, was likely meant in divines: "5 c" beside peers at 3–20 div
 * reads as "5 div". A big number of chaos is let be: 50 c beside the same
 * peers would be past them as divines, so it was likely meant. Peers are
 * the same craft's items in the same league graded within `SCORE_BAND` of
 * it, priced; it takes `MIN_PEERS` of them. Pure.
 */
import type { Item } from "@/domain/entities";
import { DIVINE, type FrozenMoney } from "@/domain/money";
import { currentExpected } from "./expected";

/** Peers are graded within this share of the item's score, either way. */
const SCORE_BAND = 0.15;
/** Fewer peers than this say nothing. */
const MIN_PEERS = 3;
/** "Several divines": the peers' median asks at least this many. */
const SEVERAL_DIVINES = 2;
/** The price is a slip only this far under the peers' median, or further. */
const FAR_BELOW = 0.25;
/** The number read as divines must land within the peers' range, this loose at each end. */
const FIT_LOW = 1 / 3;
const FIT_HIGH = 1.5;

/** One item's price as the check reads it: the sale if sold, else the asking price. */
export interface PricePoint {
  id: string;
  craftId: string;
  score: number;
  money: FrozenMoney;
  /** When the price was set, or the sale made. */
  at: string;
  sold: boolean;
}

export interface PriceSlip {
  point: PricePoint;
  /** The peers' prices in divines. */
  peers: { count: number; low: number; high: number; median: number };
  /** Their scores' range. */
  scores: { low: number; high: number };
}

/** The price the check reads, for a graded item not scrapped that has one. */
export function pricePoint(item: Item): PricePoint | undefined {
  if (item.scrapped || !item.grade || item.grade.score <= 0) return undefined;
  const base = { id: item.id, craftId: item.craftId, score: item.grade.score };
  if (item.sale) return { ...base, money: item.sale.price, at: item.sale.soldAt, sold: true };
  const asking = currentExpected(item);
  return asking && { ...base, money: asking.price, at: asking.at, sold: false };
}

/** The slip, when `point` is one against `peers` (others of any craft are skipped). */
export function priceSlip(point: PricePoint, peers: Iterable<PricePoint>): PriceSlip | undefined {
  if (point.money.currency === DIVINE) return undefined;
  const band = point.score * SCORE_BAND;
  const near = [...peers].filter(
    (p) =>
      p.id !== point.id && p.craftId === point.craftId && Math.abs(p.score - point.score) <= band,
  );
  if (near.length < MIN_PEERS) return undefined;
  const prices = near.map((p) => p.money.divine).sort((a, b) => a - b);
  const low = prices[0] ?? 0;
  const high = prices.at(-1) ?? 0;
  const mid = prices.length >> 1;
  const median =
    prices.length % 2 ? (prices[mid] ?? 0) : ((prices[mid - 1] ?? 0) + (prices[mid] ?? 0)) / 2;
  if (median < SEVERAL_DIVINES || point.money.divine > median * FAR_BELOW) return undefined;
  const asDivines = point.money.amount;
  if (asDivines < low * FIT_LOW || asDivines > high * FIT_HIGH) return undefined;
  const scores = near.map((p) => p.score);
  return {
    point,
    peers: { count: near.length, low, high, median },
    scores: { low: Math.min(...scores), high: Math.max(...scores) },
  };
}

/** Every slip among `items`, by id. `leagueOf` keeps each league's peers its own. */
export function priceSlips(
  items: Iterable<Item>,
  leagueOf: (item: Item) => string | undefined,
): Map<string, PriceSlip> {
  const groups = new Map<string, PricePoint[]>();
  for (const it of items) {
    const p = pricePoint(it);
    const league = leagueOf(it);
    if (!p || league === undefined) continue;
    const key = `${league}\u0000${it.craftId}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const out = new Map<string, PriceSlip>();
  for (const points of groups.values()) {
    for (const p of points) {
      const slip = priceSlip(p, points);
      if (slip) out.set(p.id, slip);
    }
  }
  return out;
}
