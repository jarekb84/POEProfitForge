/**
 * A build's market by score: round-numbered bands, what items in each ask
 * and what the user's own sold for. The bands follow the data, so rings
 * scoring to 100 and gloves scoring to 500 both split into about as many.
 * Pure.
 */
import type { Offer } from "./offers";

export interface Bucket {
  from: number;
  to: number;
  /** Listings in the band. */
  count: number;
  /** The third-cheapest scoring `from` or more, once the band has three: what an item here competes with. */
  asks?: number;
  /** When the page behind `asks` was read. */
  at?: string;
  sold: number;
  /** The middle one of the user's own sales in the band. */
  soldFor?: number;
}

const NTH = 3;

/** The round step (1, 2, 5, 10, 20, 25, 50 …) that covers `span` in about `count` bands. */
export function roundStep(span: number, count: number): number {
  const rough = span / count;
  if (rough <= 1) return 1;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const steps = unit >= 10 ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10];
  return (steps.find((n) => n * unit >= rough - 1e-9) ?? 10) * unit;
}

export function bucketsOf(
  offers: readonly Offer[],
  sales: ReadonlyArray<{ score: number; divine: number }>,
  bands: number,
): Bucket[] {
  const scores = [...offers, ...sales].map((x) => x.score).filter((s) => s > 0);
  if (scores.length === 0) return [];
  const low = Math.min(...scores);
  const high = Math.max(...scores);
  const step = roundStep(high - low, bands);
  const cheapest = [...offers].sort((a, b) => a.divine - b.divine);
  const out: Bucket[] = [];
  for (let from = Math.floor(low / step) * step; from <= high; from += step) {
    const to = from + step;
    const within = (x: { score: number }) => x.score >= from && x.score < to;
    const count = offers.filter(within).length;
    // Too few in the band: what better items ask is a ceiling, not a price.
    const nth = count >= NTH ? cheapest.filter((o) => o.score >= from)[NTH - 1] : undefined;
    const mine = sales.filter(within).sort((a, b) => a.divine - b.divine);
    const bucket: Bucket = {
      from,
      to,
      count,
      asks: nth?.divine,
      at: nth?.page.at,
      sold: mine.length,
      soldFor: mine[Math.floor((mine.length - 1) / 2)]?.divine,
    };
    if (bucket.count > 0 || bucket.sold > 0) out.push(bucket);
  }
  // Best first, like the searches people read top down.
  return out.reverse();
}
