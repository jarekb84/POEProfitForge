// A craft's trade searches written from a variant: a base search added there, one edited in place.
import { newId, now } from "@/db/ids";
import { db } from "@/db/schema";
import type { OutcomeTier } from "@/domain/entities";

/**
 * A base search added on a variant: it joins the variant's build on the
 * Builds tab (or the craft's own searches, for a variant crafting for every
 * build), where its listings and price are tracked, and becomes the base
 * the variant starts from.
 */
export async function addVariantBaseSearch(
  variantId: string,
  search: { name: string; tradeUrl: string },
): Promise<string | undefined> {
  return db.transaction("rw", [db.crafts, db.variants], async () => {
    const variant = await db.variants.get(variantId);
    const craft = variant && (await db.crafts.get(variant.craftId));
    if (!variant || !craft) return undefined;
    const buildId = craft.builds?.some((b) => b.id === variant.buildId)
      ? variant.buildId
      : undefined;
    const id = newId();
    await db.crafts.update(craft.id, {
      outcomeTiers: [...craft.outcomeTiers, { id, ...search, base: true, buildId }],
      updatedAt: now(),
    });
    await db.variants.update(variantId, { baseSearchId: id, updatedAt: now() });
    return id;
  });
}

/** Patches one search, reading the craft fresh so edits made elsewhere survive. */
export async function patchSearch(
  craftId: string,
  searchId: string,
  patch: Partial<Pick<OutcomeTier, "name" | "tradeUrl">>,
): Promise<void> {
  await db.transaction("rw", db.crafts, async () => {
    const craft = await db.crafts.get(craftId);
    if (!craft) return;
    await db.crafts.update(craftId, {
      outcomeTiers: craft.outcomeTiers.map((t) => (t.id === searchId ? { ...t, ...patch } : t)),
      updatedAt: now(),
    });
  });
}
