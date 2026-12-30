// Crafts: reading, creating, changing, and removing one with everything under it.
import { newId, now } from "@/db/ids";
import { sharedLiveQuery, useSharedQuery } from "@/db/live";
import { db } from "@/db/schema";
import type { Craft, LinkKind, RefLink } from "@/domain/craft";

export async function createCraft(name: string): Promise<Craft> {
  const ts = now();
  const craft: Craft = {
    id: newId(),
    name,
    links: [],
    desiredMods: [],
    outcomeTiers: [],
    createdAt: ts,
    updatedAt: ts,
    archived: false,
  };
  await db.crafts.add(craft);
  return craft;
}

export async function updateCraft(id: string, patch: Partial<Omit<Craft, "id">>): Promise<void> {
  await db.crafts.update(id, { ...patch, updatedAt: now() });
}

/** Removes the craft and everything under it. */
export async function deleteCraft(id: string): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    await db.items.where("craftId").equals(id).delete();
    await db.batches.where("craftId").equals(id).delete();
    await db.variants.where("craftId").equals(id).delete();
    await db.marketPages.where("craftId").equals(id).delete();
    await db.crafts.delete(id);
  });
}

export function makeLink(kind: LinkKind, label: string, url: string): RefLink {
  return {
    id: newId(),
    kind,
    label: label || url.replace(/^https?:\/\//, "").slice(0, 40),
    url,
  };
}

/** The same link, relabelled or re-pointed; a blank label falls back to the URL as on create. */
export function editLink(link: RefLink, label: string, url: string): RefLink {
  return { ...makeLink(link.kind, label, url), id: link.id };
}

const allCrafts = sharedLiveQuery(() => db.crafts.orderBy("updatedAt").reverse().toArray());

export function useCrafts(): Craft[] | undefined {
  return useSharedQuery(allCrafts);
}

/** The one in the shared list, so every reader has the same object and what is worked out from it is kept. */
export function useCraft(id: string | undefined): Craft | undefined {
  return useCrafts()?.find((c) => c.id === id);
}
