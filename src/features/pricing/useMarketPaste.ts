// A results page landing on an open item, by Ctrl+V anywhere or the row's button: kept whole, scored at home.
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { looksLikeTradeResults, parseTradeResults } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import { decodeTradeLink } from "@/knowledge/trade-link";
import { usePagePaste } from "@/ui/paste";
import { useGuarded, useToast } from "@/ui/toast";
import { aimCheck, checkFor } from "./checkTarget";
import { addMarketPage } from "./market.repo";
import { readPage } from "./readPage";
import type { BuildGuide, PriceGuide } from "./usePriceGuide";

/** Returns the button's action: take the page off the clipboard for one build. */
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
  /** A page was just kept (its id). */
  onRead: (pageId: string) => void;
}): (b: BuildGuide) => Promise<void> {
  const toast = useToast();
  const guarded = useGuarded();
  const { snapshot, league, builds } = guide;

  const take = (b: BuildGuide, text: string) =>
    guarded(async () => {
      const results = parseTradeResults(text);
      const read = readPage(results, {
        rates: snapshot.rates,
        scale: b.build,
        league,
        item: item.result ?? item.base,
        asked: b.check,
        defences: b.defences,
        own,
        query: results.url ? await decodeTradeLink(results.url) : undefined,
      });
      if ("problem" in read) return toast.error(read.problem);
      const { page } = read;
      const mine = read.own.find((l) => l.sum !== undefined && l.name === item.result?.name);
      if (
        page.weightsId &&
        mine?.sum !== undefined &&
        Math.abs(mine.sum - b.site) > Math.max(1, b.site * 0.01)
      )
        toast.warn(
          `The site scores this item ${mine.sum}, the app ${b.site}. The suggestion may be off for it.`,
        );
      const id = await addMarketPage({ ...page, craftId: craft.id, buildId: b.build.id });
      onRead(id);
      if (!page.weightsId)
        toast.warn(
          "Another search than this build's: its listings are scored and compared, but no price is read from it alone.",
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
