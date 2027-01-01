// A league's batches as returns: their items, worked time and the low end put together; and the verdict on each variant.
import { useMemo } from "react";
import type { Batch, Item } from "@/domain/batch";
import { useLowEnd } from "@/features/repricing/useSlide";
import { bucketBy } from "@/features/summary/profit";
import { batchTime } from "@/features/timing/phases";
import { type BatchReturn, batchReturn } from "./returns";
import { type Verdict, verdictOf } from "./verdict";

/** `items` are one league's, `batches` every batch by id. */
export function useBatchReturns(items: Item[], batches: Map<string, Batch>): BatchReturn[] {
  const lowEnd = useLowEnd();
  return useMemo(
    () =>
      [...bucketBy(items, (i) => i.batchId)].flatMap(([id, list]) => {
        const batch = batches.get(id);
        if (!batch) return [];
        const ms = batchTime(batch, list).spans.reduce((n, s) => n + s.ms, 0);
        return [batchReturn(batch, list, ms, lowEnd)];
      }),
    [items, batches, lowEnd],
  );
}

/** By variant, over all its batches in the league. */
export function useVerdicts(returns: BatchReturn[]): Map<string, Verdict> {
  const lowEnd = useLowEnd();
  return useMemo(() => {
    const byVariant = new Map<string, BatchReturn[]>();
    for (const r of returns) {
      const list = byVariant.get(r.batch.variantId);
      if (list) list.push(r);
      else byVariant.set(r.batch.variantId, [r]);
    }
    return new Map([...byVariant].map(([id, list]) => [id, verdictOf(list, lowEnd)]));
  }, [returns, lowEnd]);
}
