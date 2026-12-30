// The trade pages read while pricing, kept whole in their own table: too big to ride on the craft's record.
import { newId, now } from "@/db/ids";
import { NO_QUERY, sharedLiveQueryFamily, useSharedQuery } from "@/db/live";
import { db } from "@/db/schema";
import type { MarketPage, MustHave } from "@/domain/market";
import { forBuilds } from "@/features/items/item.repo";

/** Days of pages a price is read off (fresh or as the last word). */
export const PRICING_DAYS = 7;

/**
 * Keeps a page copied for an item, and on the item that this is its market:
 * `mustHaves` when the page's search asked for something else than it was
 * compared by, for all of `buildIds`. One write, so the row never shows one
 * without the other.
 */
export async function keepCheckedPage(
  page: Omit<MarketPage, "id" | "at">,
  itemId: string,
  mustHaves: MustHave[] | undefined,
  buildIds: readonly string[],
): Promise<string> {
  const id = newId();
  const { buildId } = page;
  await db.transaction("rw", db.marketPages, db.items, async () => {
    await db.marketPages.add({ ...page, id, at: now() });
    const item = await db.items.get(itemId);
    if (!item) return;
    await db.items.update(itemId, {
      checked: { ...item.checked, [buildId]: id },
      ...(mustHaves && { mustHaves: forBuilds(buildIds, mustHaves) }),
      updatedAt: now(),
    });
  });
  return id;
}

/** Takes back a page: the wrong search, or another item's. */
export async function removeMarketPage(id: string): Promise<void> {
  await db.marketPages.delete(id);
}

const pagesSince = sharedLiveQueryFamily(async (key): Promise<MarketPage[]> => {
  const [days = "", ...buildIds] = key.split("|");
  const since = new Date(Date.now() - Number(days) * 86_400_000).toISOString();
  const pages = await Promise.all(
    buildIds.map((id) =>
      db.marketPages.where("[buildId+at]").between([id, since], [id, "\uffff"]).toArray(),
    ),
  );
  return pages.flat();
});

const pageById = sharedLiveQueryFamily((id) => db.marketPages.get(id));

/** One page, however old; undefined when it was taken back. */
export function useMarketPage(id: string | undefined): MarketPage | undefined {
  return useSharedQuery(id ? pageById(id) : NO_QUERY);
}

/** The pages read for these builds in the last `days`. */
export function useMarketPages(
  buildIds: readonly string[],
  days: number,
): MarketPage[] | undefined {
  return useSharedQuery(buildIds.length > 0 ? pagesSince([days, ...buildIds].join("|")) : NO_QUERY);
}
