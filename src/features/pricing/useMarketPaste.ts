// A results page landing on an open item, by Ctrl+V anywhere or the row's button: kept whole, and a price read off it.
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { looksLikeTradeResults, parseTradeResults } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import { freeze } from "@/domain/money";
import { usePagePaste } from "@/ui/paste";
import { useGuarded, useToast } from "@/ui/toast";
import { aimCheck, checkFor } from "./checkTarget";
import { readMarket } from "./market";
import { addMarketPage } from "./market.repo";
import type { BuildGuide, PriceGuide } from "./usePriceGuide";
import { addRung } from "./weights.repo";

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
  own: ParsedItem[];
  /** A reading was just taken (its id). */
  onRead: (rungId: string) => void;
}): (b: BuildGuide) => Promise<void> {
  const toast = useToast();
  const guarded = useGuarded();
  const { snapshot, league, builds } = guide;

  const take = (b: BuildGuide, text: string) => {
    const results = parseTradeResults(text);
    const read = readMarket(results, {
      rates: snapshot.rates,
      weights: b.weights,
      league,
      minScore: b.check,
      defences: b.defences,
      own,
    });
    if ("problem" in read) return toast.error(read.problem);
    const mine = read.own.find((l) => l.sum !== undefined && l.name === item.result?.name);
    if (mine?.sum !== undefined && Math.abs(mine.sum - b.score) > Math.max(1, b.score * 0.01))
      toast.warn(
        `The site scores this item ${mine.sum}, the app ${b.score}. The suggestion may be off for it.`,
      );
    return guarded(async () => {
      const { price, listings, seen, note } = read;
      const id =
        price &&
        (await addRung(craft.id, b.build.id, {
          weightsId: b.weights.id,
          league,
          score: b.check,
          defences: b.defences,
          price: freeze(price, snapshot.rates, snapshot.id),
          listings,
          seen,
        }));
      await addMarketPage(
        {
          craftId: craft.id,
          buildId: b.build.id,
          weightsId: b.weights.id,
          league,
          total: results.total,
          listings: results.listings,
        },
        id,
      );
      if (id) onRead(id);
      if (note) toast.warn(note);
    });
  };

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
    if (looksLikeTradeResults(text)) return take(b, text);
    toast.error(
      "No trade results on the clipboard. Run the script on the trade page, or select and copy its results.",
    );
  };
}
