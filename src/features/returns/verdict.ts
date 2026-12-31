/**
 * Whether a variant is worth another batch now, by a rule that can be said
 * in a sentence. Its last few batches speak for it: markets and routines
 * move. In order: a batch still on the bench comes first; too few sales say
 * nothing; a craft that only its single best sale carries isn't paying; and
 * while the stock for sale would still make a good part of a batch, another
 * would compete with it. What is left is ready, most profit per hour first.
 * No score: every verdict carries the figures it rests on. Pure.
 */
import { itemActive, itemTotalCost } from "@/domain/item";
import { currentExpected } from "@/features/items/expected";
import { itemAgeDays } from "@/features/summary/profit";
import { type BatchReturn, ENOUGH_SALES, type ReturnsRow, returnsRow } from "./returns";

/** The batches that speak for a variant. */
export const RECENT_BATCHES = 3;
/** Stock worth waiting for: it would still make this share of an average batch. */
const STOCK_SHARE = 0.5;
/**
 * Stock waiting longer than this no longer holds the next batch back: by
 * then nearly all that sells has sold, and the rest wants a cut. (Not the
 * review's "stale", which starts at a day: most of a batch is still out then.)
 */
const OLD_STOCK_DAYS = 7;
/** One sale carrying more of the profit than this is worth saying. */
const ONE_SALE_SHARE = 0.5;
/** A craft not made for longer than this: its prices may have moved. */
const PRICES_MOVE_DAYS = 7;
const DAY_MS = 86_400_000;

export type NextState = "ready" | "selling" | "bench" | "early" | "losing";

export interface Verdict {
  state: NextState;
  /** Its last few batches as one row; undefined while none has a price. */
  recent: ReturnsRow | undefined;
  /** The newest batch, when none of its items has a price yet. */
  bench: number | undefined;
  /** What the stock for sale would still make at the low end, old stock aside. */
  toCome: number;
  /** Items for sale over a week: a cut would do more for them than waiting. */
  old: number;
  /** What one of those batches makes on average: over zero whenever the craft pays, as a middle one needn't be. */
  aBatch: number;
  /** The best sale's share of what those batches make, when it carries most of it. */
  oneSale: number | undefined;
  /** Days since its last batch, once prices may have moved. */
  idleDays: number | undefined;
}

/** `batches`: every one of the variant's, in one league. */
export function verdictOf(
  batches: readonly BatchReturn[],
  floor: number,
  now = Date.now(),
): Verdict {
  const newest = [...batches]
    .filter((b) => b.items.length > 0)
    .sort((a, b) => b.batch.createdAt.localeCompare(a.batch.createdAt));
  const counted = newest.filter((b) => b.counts);
  const recent = returnsRow("recent", counted.slice(0, RECENT_BATCHES), now);
  const last = newest[0];
  const bench = last && !last.counts && last.batch.stage !== "done" ? last.batch.number : undefined;

  const waiting = counted.flatMap((b) => b.items).filter(itemActive);
  const fresh = waiting.filter((i) => itemAgeDays(i, now) <= OLD_STOCK_DAYS);
  const toCome = fresh.reduce((n, i) => {
    const ask = currentExpected(i);
    return ask ? n + ask.price.divine * floor - itemTotalCost(i) : n;
  }, 0);

  const best = Math.max(0, recent?.stats?.best ?? 0);
  const makes = recent?.makes ?? 0;
  const aBatch = recent ? makes / recent.batches.length : 0;
  const idle = last ? (now - Date.parse(last.batch.createdAt)) / DAY_MS : 0;
  const sales = counted.reduce((n, b) => n + b.items.filter((i) => i.sale).length, 0);
  const soldOut = counted.some((b) => !b.items.some(itemActive));

  const state: NextState =
    bench !== undefined
      ? "bench"
      : !recent || (sales < ENOUGH_SALES && !soldOut)
        ? "early"
        : makes - best <= 0
          ? "losing"
          : toCome > aBatch * STOCK_SHARE
            ? "selling"
            : "ready";
  return {
    state,
    recent,
    bench,
    toCome,
    aBatch,
    old: waiting.length - fresh.length,
    oneSale: makes > 0 && best / makes > ONE_SALE_SHARE ? best / makes : undefined,
    idleDays: idle > PRICES_MOVE_DAYS ? idle : undefined,
  };
}
