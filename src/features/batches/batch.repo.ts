import { useLiveQuery } from "dexie-react-hooks";
import { newId, now } from "@/db/ids";
import { sharedLiveQuery, useSharedQuery } from "@/db/live";
import { db } from "@/db/schema";
import type { Batch, BatchStage } from "@/domain/entities";

/**
 * Starts a batch in `league` — always the selected league; the caller never
 * asks which. Numbering is per league, so each league's batches start at #1.
 */
export async function createBatch(
  craftId: string,
  variantId: string,
  league: string,
): Promise<Batch> {
  if (!league) throw new Error("No league selected.");
  const inLeague = await db.batches.where("league").equals(league).toArray();
  const last = inLeague.reduce((max, b) => Math.max(max, b.number), 0);
  const batch: Batch = {
    id: newId(),
    craftId,
    variantId,
    league,
    number: last + 1,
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

const allBatches = sharedLiveQuery(() => db.batches.orderBy("number").reverse().toArray());

export function useAllBatches(): Batch[] | undefined {
  return useSharedQuery(allBatches);
}
