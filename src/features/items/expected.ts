/**
 * An item's asking price (shown as "Projected") and its history: what was asked first,
 * what is asked now, and how the sale compared. Pure; the field is
 * ExpectedPriceField.tsx, the write `setExpectedPrice` in item.repo.ts.
 */
import type { ExpectedPrice, Item } from "@/domain/entities";

/**
 * Within this long of the last entry, a new price corrects it (a typo, a
 * second thought) instead of counting as a reprice.
 */
export const CORRECTION_MS = 10 * 60_000;

/**
 * The history after setting `next`, or clearing (`undefined`), which takes
 * back the latest entry. The same amount and currency again changes nothing.
 */
export function withExpected(
  history: ExpectedPrice[] | undefined,
  next: ExpectedPrice | undefined,
): ExpectedPrice[] | undefined {
  const list = history ?? [];
  const last = list.at(-1);
  if (!next) return list.length > 1 ? list.slice(0, -1) : undefined;
  if (
    last &&
    last.price.amount === next.price.amount &&
    last.price.currency === next.price.currency
  ) {
    return history;
  }
  const correcting =
    last !== undefined && Date.parse(next.at) - Date.parse(last.at) < CORRECTION_MS;
  return correcting ? [...list.slice(0, -1), next] : [...list, next];
}

/** The first asking price: what the item was listed at before any cut. */
export const firstExpected = (item: Item): ExpectedPrice | undefined => item.expected?.[0];

/** The asking price now. */
export const currentExpected = (item: Item): ExpectedPrice | undefined => item.expected?.at(-1);

/**
 * The sale as a share of the first asking price (0.53: sold for 53 % of
 * it), each in divines at its own moment. Undefined unless both exist.
 */
export function saleVsExpected(item: Item): number | undefined {
  const first = firstExpected(item);
  if (!item.sale || !first || first.price.divine <= 0) return undefined;
  return item.sale.price.divine / first.price.divine;
}
