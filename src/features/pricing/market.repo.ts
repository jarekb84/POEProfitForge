// The trade pages read while pricing, kept whole in their own table: too big to ride on the craft's record.
import { newId, now } from "@/db/ids";
import { NO_QUERY, sharedLiveQueryFamily, useSharedQuery } from "@/db/live";
import { db } from "@/db/schema";
import type { MarketPage } from "@/domain/market";
import { PAGE_HOURS } from "./compete";

/** `id`: the reading (`LadderRung.id`) it gave, when it gave one. */
export async function addMarketPage(
  page: Omit<MarketPage, "id" | "at">,
  id: string = newId(),
): Promise<void> {
  await db.marketPages.add({ ...page, id, at: now() });
}

const recentPages = sharedLiveQueryFamily((buildId) => {
  const since = new Date(Date.now() - PAGE_HOURS * 3_600_000).toISOString();
  return db.marketPages
    .where("[buildId+at]")
    .between([buildId, since], [buildId, "\uffff"])
    .toArray();
});

/** The pages read for a build in the last day. */
export function useRecentPages(buildId: string | undefined): MarketPage[] | undefined {
  return useSharedQuery(buildId ? recentPages(buildId) : NO_QUERY);
}
