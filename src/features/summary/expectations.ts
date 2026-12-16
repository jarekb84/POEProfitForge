/**
 * What was expected against what happened: how sold items fared against
 * the price first asked. Pure, over frozen figures. (The unsold stock's
 * projection is on `ProfitLine`, in profit.ts.)
 */
import type { Item } from "@/domain/entities";
import { saleVsExpected } from "@/features/items/expected";

export interface AskingRecord {
  /** Sold items that had an asking price. */
  count: number;
  /** Average of sale ÷ first asking price: 0.7 sold at 70 % of it. */
  avgShare: number;
  /** Of those, how many sold within 10 % of it. */
  near: number;
}

/** How sales compared with the price first asked. Undefined with nothing to compare. */
export function askingRecord(items: Iterable<Item>): AskingRecord | undefined {
  let count = 0;
  let sum = 0;
  let near = 0;
  for (const it of items) {
    const share = saleVsExpected(it);
    if (share === undefined) continue;
    count++;
    sum += share;
    if (Math.abs(share - 1) <= 0.1) near++;
  }
  return count === 0 ? undefined : { count, avgShare: sum / count, near };
}
