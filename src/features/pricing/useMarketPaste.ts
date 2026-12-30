// A results page landing on an open item, by Ctrl+V anywhere or the row's button: kept whole, scored at home.
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { looksLikeTradeResults, parseTradeResults } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import { decodeTradeLink } from "@/knowledge/trade-link";
import { usePagePaste } from "@/ui/paste";
import { useGuarded, useToast } from "@/ui/toast";
import { aimCheck, checkFor } from "./checkTarget";
import { statLines } from "./itemStats";
import { keepCheckedPage } from "./market.repo";
import { needsSearched } from "./mustHaves";
import { buildOfPage, readPage } from "./readPage";
import { siteScore } from "./score";
import type { BuildGuide, PriceGuide } from "./usePriceGuide";

/**
 * Returns the button's action: take the page off the clipboard. It goes to
 * the build whose search it is; one that doesn't say, to the build in hand.
 */
export function useMarketPaste({
  item,
  craft,
  guide,
  own,
  onRead,
}: {
  item: Item;
  craft: Craft;
  guide: PriceGuide;
  /** The user's own items for sale. */
  own: readonly ParsedItem[];
  /** A page was just kept: its id, and the build it is for. */
  onRead: (pageId: string, buildId: string) => void;
}): (b: BuildGuide) => Promise<void> {
  const toast = useToast();
  const guarded = useGuarded();
  const { snapshot, league, builds } = guide;

  const take = (inHand: BuildGuide, text: string) =>
    guarded(async () => {
      const results = parseTradeResults(text);
      const query = results.url ? await decodeTradeLink(results.url) : undefined;
      const b = (query && buildOfPage(query, builds)) ?? inHand;
      const parsed = item.result ?? item.base;
      const read = readPage(results, {
        rates: snapshot.rates,
        league,
        item: parsed,
        check: b.search,
        own,
        query,
      });
      if ("problem" in read) return toast.error(read.problem);
      const { page } = read;
      const mine = read.own.find((l) => l.sum !== undefined && l.name === item.result?.name);
      const site = page.query && siteScore(statLines(parsed), page.query);
      if (site && mine?.sum !== undefined && Math.abs(mine.sum - site) > Math.max(1, site * 0.01))
        toast.warn(
          `The site scores this item ${mine.sum}, the app ${site}. The suggestion may be off for it.`,
        );
      // The search as it ran on the site is what the item is compared by, filters changed there included.
      const asked = query && needsSearched(parsed, b, query);
      const kept = { ...page, craftId: craft.id, buildId: b.build.id, itemId: item.id };
      const id = await keepCheckedPage(
        kept,
        item.id,
        asked,
        builds.map((x) => x.build.id),
      );
      onRead(id, b.build.id);
      if (builds.length > 1) toast.notify(`Read for ${b.build.name}.`);
      if (!page.query)
        toast.warn(
          "Those sums aren't from this build's weights: the listings are scored and compared, but no price is read from them alone.",
        );
      else if (!page.cheapest)
        toast.warn(
          `Kept ${page.listings.length} of ${page.total} listings, but they aren't the cheapest: sort by price for a suggestion.`,
        );
    });

  usePagePaste(looksLikeTradeResults, (text) => {
    const b = builds.find((x) => x.build.id === checkFor(item.id));
    if (b) void take(b, text);
  });

  return async (b) => {
    aimCheck({ itemId: item.id, buildId: b.build.id });
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      return toast.notify("The browser keeps the clipboard to itself: press Ctrl+V instead.");
    }
    if (looksLikeTradeResults(text)) return void (await take(b, text));
    toast.error(
      "No trade results on the clipboard. On the trade page, click the Profit Forge button (Settings, Scripts), or select and copy the results.",
    );
  };
}
