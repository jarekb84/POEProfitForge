// One build's line in the price guide: the item's score for it, what to ask, and the check that finds out.
import { useEffect, useRef, useState } from "react";
import { DIVINE, type Money } from "@/domain/money";
import type { TradeQuery } from "@/domain/trade-query";
import { LeagueLink } from "@/features/league/LeagueLink";
import { encodeTradeLink } from "@/knowledge/trade-link";
import { IconExternal } from "@/ui/icons";
import { Pill } from "@/ui/primitives";
import { MarketLine } from "./MarketLine";
import { partsText } from "./score";
import type { BuildGuide } from "./usePriceGuide";

export function MoneyUnit({ money }: { money: Money }) {
  return <>{money.currency === DIVINE ? "div" : money.currency.replace(/ Orb$/, "")}</>;
}

export function BuildLine({
  guide,
  lead,
  shown,
  several,
  focusCheck,
  onShow,
  onPaste,
  onUse,
}: {
  guide: BuildGuide;
  /** It would pay the most. */
  lead: boolean;
  /** Its weights and must-haves are the ones on the result. */
  shown: boolean;
  /** There are others to choose. */
  several: boolean;
  focusCheck: boolean;
  onShow: () => void;
  /** Take a results page off the clipboard. */
  onPaste: () => void;
  onUse: (price: Money) => void;
}) {
  const { build, score, parts, suggestion, check } = guide;
  const url = useTradeUrl(guide.build.weights.url, guide.search);
  // Nothing to suggest: Enter opens the check, once its link is ready.
  const checkLink = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (focusCheck && url) checkLink.current?.querySelector("a")?.focus();
  }, [focusCheck, url]);
  return (
    <div className={`guide__line ${several && shown ? "guide__line--on" : ""}`}>
      {several ? (
        <button
          type="button"
          className="guide__name guide__pick"
          aria-pressed={shown}
          title={
            shown
              ? "The weights and must-haves above are this build's"
              : "Show this build's weights and must-haves above, and its rivals below"
          }
          onClick={onShow}
        >
          {build.name}
        </button>
      ) : (
        <span className="guide__name">{build.name}</span>
      )}
      <span
        className="guide__score"
        title={parts.length === 0 ? "None of its modifiers count for this build" : partsText(parts)}
      >
        <Pill tone={lead ? "gold" : "default"}>{score}</Pill>
      </span>
      <span className="row row--wrap guide__says">
        {suggestion && (
          <button
            type="button"
            className={`btn btn--sm ${lead ? "btn--primary" : ""}`}
            onClick={() => onUse(suggestion.price)}
            title="A tenth under the third-cheapest listing that is as good, or a cheaper one when there are only a few: your weights, and what it must have"
          >
            Ask {suggestion.price.amount} <MoneyUnit money={suggestion.price} />
          </button>
        )}
        <MarketLine guide={guide} />
      </span>
      {check > 0 && (
        <span className="guide__check">
          {url && (
            <span
              ref={checkLink}
              onClickCapture={onShow}
              onAuxClickCapture={onShow}
              role="presentation"
            >
              <LeagueLink
                url={url}
                className={`btn btn--sm ${suggestion ? "btn--ghost" : ""}`}
                title={`Everything scoring ${check} or more with what it must have, cheapest first. Copy it there with the Profit Forge button (Settings, Scripts), then paste it here`}
              >
                <IconExternal /> Check {check}+
              </LeagueLink>
            </span>
          )}
          {shown && (
            <button
              type="button"
              className="btn btn--sm"
              onClick={onPaste}
              title={`Take the copied results page off the clipboard. Ctrl+V anywhere here does the same.${several ? " It goes to the build whose Check it came from." : ""}`}
            >
              Paste results
            </button>
          )}
        </span>
      )}
    </div>
  );
}

/** `linkUrl` with `search` written into it; ready a moment after the row opens. */
export function useTradeUrl(linkUrl: string, search: TradeQuery | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let live = true;
    if (search)
      void encodeTradeLink(linkUrl, search).then((u) => {
        if (live) setUrl(u);
      });
    return () => {
      live = false;
    };
  }, [linkUrl, search]);
  return search && url;
}
