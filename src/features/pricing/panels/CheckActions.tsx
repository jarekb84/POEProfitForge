// The two steps that find a price, beside the price: open the search in force, take its copied page.
import { useEffect, useRef } from "react";
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import type { ParsedItem } from "@/domain/item-text/types";
import { LeagueLink } from "@/features/league/LeagueLink";
import { IconExternal } from "@/ui/icons";
import { aimCheck, checkFor, dropCheck } from "../checkTarget";
import type { ItemPricing } from "../useItemPricing";
import { useMarketPaste } from "../useMarketPaste";
import type { BuildGuide, PriceGuide } from "../usePriceGuide";
import { useTradeUrl } from "../useTradeUrl";

export function CheckActions({
  item,
  craft,
  guide,
  shown,
  own,
  pricing: { next, checkFirst, onOpened, onRead },
}: {
  item: Item;
  craft: Craft;
  guide: PriceGuide;
  shown: BuildGuide;
  /** The user's own items for sale. */
  own: readonly ParsedItem[];
  pricing: ItemPricing;
}) {
  const buildId = shown.build.id;
  const { check } = shown;
  const paste = useMarketPaste({ item, craft, guide, own, onRead });
  const url = useTradeUrl(shown.build.weights.url, shown.search);
  // The item last opened takes a paste, until a check is opened by hand.
  useEffect(() => {
    if (!checkFor(item.id)) aimCheck({ itemId: item.id, buildId });
    return () => dropCheck(item.id);
  }, [item.id, buildId]);
  const open = () => {
    aimCheck({ itemId: item.id, buildId });
    onOpened();
  };
  // Nothing to suggest: Enter opens the check, once its link is ready.
  const link = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (checkFirst && url) link.current?.querySelector("a")?.focus();
  }, [checkFirst, url]);
  if (check <= 0) return null;
  return (
    <span className="row dossier__check">
      {url && (
        <span ref={link} onClickCapture={open} onAuxClickCapture={open} role="presentation">
          <LeagueLink
            url={url}
            className={`btn btn--sm ${next === "check" ? "btn--next" : ""}`}
            title={`Everything scoring ${check} or more for ${shown.build.name} with the lit must-haves, cheapest first. Copy it there with the Profit Forge button (Settings, Scripts), then paste it here`}
          >
            <IconExternal /> Check {check}+
          </LeagueLink>
        </span>
      )}
      <button
        type="button"
        className={`btn btn--sm ${next === "paste" ? "btn--next" : ""}`}
        onClick={() => void paste(shown)}
        title={`Take the copied results page off the clipboard. Ctrl+V anywhere here does the same.${
          guide.builds.length > 1 ? " It goes to the build whose check it is." : ""
        }`}
      >
        Paste results
      </button>
    </span>
  );
}
