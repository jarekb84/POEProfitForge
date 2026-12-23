// The trade pages read while pricing, kept whole in their own table: too big to ride on the craft's record.
import { newId, now } from "@/db/ids";
import { NO_QUERY, sharedLiveQueryFamily, useSharedQuery } from "@/db/live";
import { db } from "@/db/schema";
import type { MarketPage } from "@/domain/market";

/** Days of pages a price is read off (fresh or as the last word). */
export const PRICING_DAYS = 7;

export async function addMarketPage(page: Omit<MarketPage, "id" | "at">): Promise<string> {
  const id = newId();
  await db.marketPages.add({ ...page, id, at: now() });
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

/** The pages read for these builds in the last `days`. */
export function useMarketPages(
  buildIds: readonly string[],
  days: number,
): MarketPage[] | undefined {
  return useSharedQuery(buildIds.length > 0 ? pagesSince([days, ...buildIds].join("|")) : NO_QUERY);
}
