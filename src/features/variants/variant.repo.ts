import { useLiveQuery } from "dexie-react-hooks";
import { newId, now } from "@/db/ids";
import { sharedLiveQuery, useSharedQuery } from "@/db/live";
import { db } from "@/db/schema";
import type { Variant } from "@/domain/entities";

export async function createVariant(craftId: string, name: string): Promise<Variant> {
  const ts = now();
  const v: Variant = {
    id: newId(),
    craftId,
    name,
    baseLinks: [],
    standard: [],
    situational: [],
    createdAt: ts,
    updatedAt: ts,
    archived: false,
  };
  await db.variants.add(v);
  return v;
}

/** Variants are usually small deltas on each other, so copying is the cheap way to add one. */
export async function duplicateVariant(id: string): Promise<Variant | undefined> {
  const src = await db.variants.get(id);
  if (!src) return undefined;
  const ts = now();
  const copy: Variant = {
    ...structuredClone(src),
    id: newId(),
    name: `${src.name} (copy)`,
    baseLinks: src.baseLinks.map((l) => ({ ...l, id: newId() })),
    createdAt: ts,
    updatedAt: ts,
  };
  await db.variants.add(copy);
  return copy;
}

export async function updateVariant(
  id: string,
  patch: Partial<Omit<Variant, "id" | "craftId">>,
): Promise<void> {
  await db.variants.update(id, { ...patch, updatedAt: now() });
}

export async function deleteVariant(id: string): Promise<void> {
  await db.transaction("rw", [db.variants, db.batches, db.items], async () => {
    await db.items.where("variantId").equals(id).delete();
    await db.batches.where("variantId").equals(id).delete();
    await db.variants.delete(id);
  });
}

export function useVariants(craftId: string | undefined): Variant[] | undefined {
  return useLiveQuery(
    () => (craftId ? db.variants.where("craftId").equals(craftId).sortBy("createdAt") : []),
    [craftId],
  );
}

export function useVariant(id: string | undefined): Variant | undefined {
  return useLiveQuery(() => (id ? db.variants.get(id) : undefined), [id]);
}

const allVariants = sharedLiveQuery(() => db.variants.toArray());

export function useAllVariants(): Variant[] | undefined {
  return useSharedQuery(allVariants);
}
