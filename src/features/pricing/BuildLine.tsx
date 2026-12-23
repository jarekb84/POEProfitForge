// One build's line in the price guide: the item's score for it, what to ask, and the check that finds out.
import { useEffect, useRef, useState } from "react";
import { DIVINE, type Money } from "@/domain/money";
import { LeagueLink } from "@/features/league/LeagueLink";
import { encodeTradeLink } from "@/knowledge/trade-link";
import { IconExternal } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { Pill } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { CopyScriptButton } from "./CopyScriptButton";
import { checkSearch } from "./conditions";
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
  const { build, score, parts, view, suggestion, check } = guide;
  const url = useCheckUrl(guide);
  // Nothing to suggest: Enter opens the check, once its link is ready.
  const checkLink = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (focusCheck && url) checkLink.current?.querySelector("a")?.focus();
  }, [focusCheck, url]);
  const reading = view.at ?? view.stale;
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
          title="A tenth under the third-cheapest listing that scores at least as well"
        >
          Ask {suggestion.price.amount} <MoneyUnit money={suggestion.price} />
        </button>
      )}
      {suggestion?.upTo !== undefined && (
        <span className="lrow__meta" title="What something better goes for">
          better ones from <MoneyText divine={suggestion.upTo} />
        </span>
      )}
      {reading ? (
        <span
          className={`lrow__meta ${view.at ? "" : "stale"}`}
          title={[
            `Third-cheapest scoring ${reading.score} or more${reading.listings ? `, of ${reading.listings} listed` : ""}`,
            ...(reading.seen ?? []).map(
              (s) =>
                `${s.price.amount} ${s.price.currency}${s.sum === undefined ? "" : `, scoring ${s.sum}`}, listed ${s.listed}`,
            ),
          ].join("\n")}
        >
          {view.at ? "market" : "was"} <MoneyAsPaid money={reading.price} /> at {reading.score}+ ·{" "}
          {relativeTime(reading.at)}
          {!view.at && ", check again"}
        </span>
      ) : (
        score > 0 && <span className="lrow__meta">no price near this score yet</span>
      )}
      {score > 0 && (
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
                title={`Everything scoring ${check} or more, cheapest first. Run the script there, or select and copy the results; then paste them here`}
              >
                <IconExternal /> Check {check}+
              </LeagueLink>
            </span>
          )}
          <CopyScriptButton />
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

/** The build's search at this item's score; ready a moment after the row opens. */
function useCheckUrl({ weights, check, defences }: BuildGuide): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let live = true;
    void encodeTradeLink(weights.url, checkSearch(weights, check, defences)).then((u) => {
      if (live) setUrl(u);
    });
    return () => {
      live = false;
    };
  }, [weights, check, defences]);
  return url;
}
