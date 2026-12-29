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
  focusCheck,
  onOpen,
  onPaste,
  onUse,
}: {
  guide: BuildGuide;
  lead: boolean;
  focusCheck: boolean;
  onOpen: () => void;
  /** Take a results page off the clipboard for this build. */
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
    <div className="guide__build">
      <span className="guide__name">{build.name}</span>
      <span
        className="guide__score"
        title={parts.length === 0 ? "None of its modifiers count for this build" : partsText(parts)}
      >
        <Pill tone={lead ? "gold" : "default"}>{score}</Pill>
      </span>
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
      {check > 0 && (
        <span className="guide__check">
          {url && (
            <span
              ref={checkLink}
              onClickCapture={onOpen}
              onAuxClickCapture={onOpen}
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
          <button
            type="button"
            className="btn btn--sm"
            onClick={onPaste}
            title="Take the copied results page off the clipboard. Ctrl+V anywhere here does the same."
          >
            Paste results
          </button>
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
