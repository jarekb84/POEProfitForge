/**
 * What "Worth a second look" lists, per kind: prices that look like the
 * wrong currency, sales far quicker or slower than the craft's usual, and
 * stale stock. Each list is every flagged item, and the recent ones the
 * review opens on: what happened in the last day, plus whatever is still
 * true now (stale stock, an asking price that still looks wrong). Pure.
 */
import type { Item } from "@/domain/entities";
import type { PriceSlip } from "@/features/items/priceCheck";
import { recencyOf, type SpeedFlag, type SpeedKind } from "./saleSpeed";

export type ReviewKind = "priced" | SpeedKind;
export const REVIEW_KINDS: readonly ReviewKind[] = ["priced", "quick", "slow", "stale"];

export interface KindList {
  /** Every flagged item: stale stock longest waiting first, the rest newest first. */
  all: Item[];
  /** What the review opens on: the last day's, and everything still true now. */
  recent: Item[];
  /** When each became worth a look: the sale, the price set, the wait crossing the line. */
  at: Map<string, string>;
  /** The newest of those. */
  latest?: string;
}

interface Entry {
  item: Item;
  at: string;
  /** Stale stock's wait, to put the longest first. */
  days?: number;
  /** Still true now, however long ago it began: always among the recent. */
  ongoing: boolean;
}

export function reviewLists(
  items: Iterable<Item>,
  speed: Map<string, SpeedFlag>,
  slips: Map<string, PriceSlip>,
  now = Date.now(),
): Record<ReviewKind, KindList> {
  const by: Record<ReviewKind, Entry[]> = { priced: [], quick: [], slow: [], stale: [] };
  for (const item of items) {
    const f = speed.get(item.id);
    if (f) by[f.kind].push({ item, at: f.at, days: f.days, ongoing: f.kind === "stale" });
    const s = slips.get(item.id);
    if (s) by.priced.push({ item, at: s.point.at, ongoing: !s.point.sold });
  }
  const out = {} as Record<ReviewKind, KindList>;
  for (const k of REVIEW_KINDS) {
    const entries = by[k];
    if (k === "stale") entries.sort((a, b) => (b.days ?? 0) - (a.days ?? 0));
    else entries.sort((a, b) => b.at.localeCompare(a.at));
    const latest = entries.reduce<string | undefined>(
      (m, e) => (!m || e.at > m ? e.at : m),
      undefined,
    );
    out[k] = {
      all: entries.map((e) => e.item),
      recent: entries.filter((e) => e.ongoing || recencyOf(e.at, now)).map((e) => e.item),
      at: new Map(entries.map((e) => [e.item.id, e.at])),
      latest,
    };
  }
  return out;
}
