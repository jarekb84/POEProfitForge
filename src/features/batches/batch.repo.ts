import { useLiveQuery } from "dexie-react-hooks";
import { newId, now } from "@/db/ids";
import { db } from "@/db/schema";
import type { Batch, BatchStage } from "@/domain/entities";

export async function createBatch(craftId: string, variantId: string): Promise<Batch> {
  const last = await db.batches.orderBy("number").last();
  const batch: Batch = {
    id: newId(),
    craftId,
    variantId,
    number: (last?.number ?? 0) + 1,
    stage: "acquisition",
    createdAt: now(),
  };
  await db.batches.add(batch);
  return batch;
}

export async function updateBatch(id: string, patch: Partial<Omit<Batch, "id">>): Promise<void> {
  await db.batches.update(id, patch);
}

export async function setBatchStage(id: string, stage: BatchStage): Promise<void> {
  const patch: Partial<Batch> = { stage };
  if (stage === "crafting") patch.craftingStartedAt = now();
  if (stage === "done") patch.closedAt = now();
  await db.batches.update(id, patch);
}

export async function deleteBatch(id: string): Promise<void> {
  await db.transaction("rw", [db.batches, db.items], async () => {
    await db.items.where("batchId").equals(id).delete();
    await db.batches.delete(id);
  });
}

export function useBatch(id: string | undefined): Batch | undefined {
  return useLiveQuery(() => (id ? db.batches.get(id) : undefined), [id]);
}

export function useBatchesForCraft(craftId: string | undefined): Batch[] | undefined {
  return useLiveQuery(
    () => (craftId ? db.batches.where("craftId").equals(craftId).reverse().sortBy("number") : []),
    [craftId],
  );
}

export function useAllBatches(): Batch[] | undefined {
  return useLiveQuery(() => db.batches.orderBy("number").reverse().toArray(), []);
}
