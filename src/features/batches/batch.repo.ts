// Batches: starting one, its variant and stage, removing it with its items.
import { useLiveQuery } from "dexie-react-hooks";
import { newId, now } from "@/db/ids";
import { sharedLiveQuery, useSharedQuery } from "@/db/live";
import { db } from "@/db/schema";
import type { Batch, BatchStage, Item } from "@/domain/batch";
import type { GradeResult } from "@/domain/grade";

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

/**
 * Moves a batch, and every item in it, to another variant of its craft: for
 * a batch started under the wrong one. What was recorded stays as it was
 * (costs are frozen, materials applied are applied); the row slots and the
 * toolbox follow the new variant. `regrade` gives an item its grade under
 * the new variant's wish list, when that list differs; undefined keeps the
 * grade it has. Returns how many items were re-graded.
 */
export async function setBatchVariant(
  batchId: string,
  variantId: string,
  regrade?: (item: Item) => GradeResult | undefined,
): Promise<number> {
  return db.transaction("rw", [db.batches, db.items, db.variants], async () => {
    const batch = await db.batches.get(batchId);
    const variant = await db.variants.get(variantId);
    if (!batch || !variant) throw new Error("No such batch or variant.");
    if (variant.craftId !== batch.craftId) throw new Error("That variant is another craft's.");
    await db.batches.update(batchId, { variantId });
    const items = await db.items.where("batchId").equals(batchId).toArray();
    let regraded = 0;
    for (const item of items) {
      const grade = regrade?.(item);
      if (grade) regraded++;
      await db.items.update(item.id, grade ? { variantId, grade } : { variantId });
    }
    return regraded;
  });
}

export async function setBatchStage(id: string, stage: BatchStage): Promise<void> {
  const patch: Partial<Batch> = { stage };
  if (stage === "crafting") patch.craftingStartedAt = now();
  if (stage === "pricing") patch.pricingStartedAt = now();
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
