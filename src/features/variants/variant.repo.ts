// Variant mutations and reads: create, copy, order, update, hit estimates, plan additions.
import { useLiveQuery } from "dexie-react-hooks";
import { newId, now } from "@/db/ids";
import { sharedLiveQuery, useSharedQuery } from "@/db/live";
import { db } from "@/db/schema";
import type { Build, Craft, HitEstimate, OutcomeTier, Variant } from "@/domain/entities";
import type { CurrencyName } from "@/domain/money";
import { baseSearchesOf, buildOf } from "@/features/builds/bound";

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

/**
 * Variants are usually small deltas on each other, so copying is the cheap
 * way to add one. The copy lands right under its source, not at the bottom.
 */
export async function duplicateVariant(id: string): Promise<Variant | undefined> {
  return db.transaction("rw", db.variants, async () => {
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
    const ids = (await craftVariants(src.craftId)).map((v) => v.id);
    ids.splice(ids.indexOf(src.id) + 1, 0, copy.id);
    await db.variants.add(copy);
    await reorderVariants(ids);
    return copy;
  });
}

/** Display order: reordered variants by position, then the rest by creation. */
export function byVariantOrder(a: Variant, b: Variant): number {
  return (
    (a.order ?? Number.POSITIVE_INFINITY) - (b.order ?? Number.POSITIVE_INFINITY) ||
    a.createdAt.localeCompare(b.createdAt)
  );
}

/** Every variant of the craft, in display order. */
async function craftVariants(craftId: string): Promise<Variant[]> {
  return (await db.variants.where("craftId").equals(craftId).toArray()).sort(byVariantOrder);
}

/** Puts the craft's variants in the order of `ids` (every one of them, as displayed). */
export async function reorderVariants(ids: string[]): Promise<void> {
  await db.transaction("rw", db.variants, async () => {
    await Promise.all(ids.map((id, order) => db.variants.update(id, { order })));
  });
}

/**
 * A variant of a build's own, or one starting from a base search (bound to
 * that search's build), copied from `source` or empty. What the searches
 * supply is left to them, read live: a base search with a link replaces the
 * copied base links, and a priced one the copied estimate.
 */
export async function createVariantFor(
  craft: Craft,
  target: { build: Build; base?: undefined } | { build?: undefined; base: OutcomeTier },
  source: Variant | undefined,
): Promise<Variant> {
  const { base } = target;
  const build = target.build ?? buildOf(craft, base?.buildId);
  const searches = base ? [base] : baseSearchesOf(craft, build?.id);
  const ts = now();
  const v: Variant = {
    ...(source
      ? structuredClone(source)
      : { baseLinks: [], standard: [], situational: [], archived: false }),
    id: newId(),
    craftId: craft.id,
    name: base ? base.name : source ? `${source.name} — ${build?.name}` : (build?.name ?? ""),
    createdAt: ts,
    updatedAt: ts,
  };
  delete v.order;
  if (build) v.buildId = build.id;
  else delete v.buildId;
  if (base) v.baseSearchId = base.id;
  else delete v.baseSearchId;
  if (searches.some((t) => t.tradeUrl)) v.baseLinks = [];
  else v.baseLinks = v.baseLinks.map((l) => ({ ...l, id: newId() }));
  if (searches.some((t) => t.observed)) delete v.baseEstimate;
  await db.variants.add(v);
  return v;
}

export async function updateVariant(
  id: string,
  patch: Partial<Omit<Variant, "id" | "craftId">>,
): Promise<void> {
  await db.variants.update(id, { ...patch, updatedAt: now() });
}

/**
 * A one-off a batch keeps using joins the variant's situational list, one
 * per click, so every row of its batches has a slot for it. Read fresh so a
 * plan edited elsewhere is not overwritten; nothing happens when it is
 * already in either list.
 */
export async function addSituational(variantId: string, currency: CurrencyName): Promise<void> {
  await db.transaction("rw", db.variants, async () => {
    const v = await db.variants.get(variantId);
    if (!v) return;
    if ([...v.standard, ...v.situational].some((e) => e.currency === currency)) return;
    await db.variants.update(variantId, {
      situational: [...v.situational, { currency, qty: 1 }],
      updatedAt: now(),
    });
  });
}

/**
 * Merges `patch` into the variant's hit estimate, read fresh so two quick
 * edits (chance, then target) never undo each other. Emptied fields go; an
 * estimate with nothing left goes too.
 */
export async function updateHit(id: string, patch: Partial<HitEstimate>): Promise<void> {
  await db.transaction("rw", db.variants, async () => {
    const v = await db.variants.get(id);
    if (!v) return;
    const next: HitEstimate = { ...v.hit, ...patch };
    for (const k of Object.keys(next) as Array<keyof HitEstimate>) {
      if (next[k] === undefined || next[k] === "") delete next[k];
    }
    await updateVariant(id, { hit: Object.keys(next).length > 0 ? next : undefined });
  });
}

export async function deleteVariant(id: string): Promise<void> {
  await db.transaction("rw", [db.variants, db.batches, db.items], async () => {
    await db.items.where("variantId").equals(id).delete();
    await db.batches.where("variantId").equals(id).delete();
    await db.variants.delete(id);
  });
}

export function useVariants(craftId: string | undefined): Variant[] | undefined {
  return useLiveQuery(() => (craftId ? craftVariants(craftId) : []), [craftId]);
}

export function useVariant(id: string | undefined): Variant | undefined {
  return useLiveQuery(() => (id ? db.variants.get(id) : undefined), [id]);
}

const allVariants = sharedLiveQuery(() => db.variants.toArray());

export function useAllVariants(): Variant[] | undefined {
  return useSharedQuery(allVariants);
}
