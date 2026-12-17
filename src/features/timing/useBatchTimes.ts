// The worked time of each batch given, from every item (bucketed once), for the timing tables.
import { useMemo } from "react";
import type { Batch, Item } from "@/domain/entities";
import { useAllItems } from "@/features/items/item.repo";
import { type BatchTime, batchTime } from "./phases";

export function useBatchTimes(batches: readonly Batch[]): BatchTime[] {
  const items = useAllItems();
  return useMemo(() => {
    const wanted = new Set(batches.map((b) => b.id));
    const byBatch = new Map<string, Item[]>();
    for (const it of items ?? []) {
      if (!wanted.has(it.batchId)) continue;
      byBatch.set(it.batchId, [...(byBatch.get(it.batchId) ?? []), it]);
    }
    return batches.map((b) => batchTime(b, byBatch.get(b.id) ?? []));
  }, [items, batches]);
}
