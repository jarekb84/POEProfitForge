// What an item should sell for, on its dossier: per build a score and a suggestion, what else is for sale, its price in saved searches, and a cut when it sits unsold.
import { useEffect } from "react";
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Money } from "@/domain/money";
import { currentExpected } from "@/features/items/expected";
import { LeagueLink } from "@/features/league/LeagueLink";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { relativeTime, shortDate } from "@/ui/time";
import { BuildLine, MoneyUnit } from "./BuildLine";
import { Competition } from "./Competition";
import { aimCheck, checkFor, dropCheck } from "./checkTarget";
import { MarketSearched } from "./MarketSearched";
import { MustHaveRow } from "./MustHaveRow";
import { repriceCut } from "./suggest";
import { useMarketPaste } from "./useMarketPaste";
import type { PriceGuide } from "./usePriceGuide";

/** Saved searches named before the rest are only counted. */
const SEARCHES = 3;

export function PriceGuidePanel({
  item,
  craft,
  guide,
  own,
  pricing,
  focusCheck,
  onUse,
  onRead,
}: {
  item: Item;
  craft: Craft;
  guide: PriceGuide;
  /** The user's own items for sale. */
  own: readonly ParsedItem[];
  /** Opened to be priced: the competition shows at once. */
  pricing: boolean;
  /** Nothing fresh to suggest: put the focus on the check. */
  focusCheck: boolean;
  /** Ask this price. */
  onUse: (price: Money) => void;
  /** A page was just kept (its id): the price is next. */
  onRead: (pageId: string) => void;
}) {
  const { snapshot, builds, searches } = guide;
  const lead = builds.find((b) => !b.suggestion && b.score > 0) ?? builds[0];
  const leadId = lead?.build.id;
  const itemId = item.id;
  // The item last opened takes a paste, until a check is opened by hand.
  useEffect(() => {
    if (leadId && !checkFor(itemId)) aimCheck({ itemId, buildId: leadId });
    return () => dropCheck(itemId);
  }, [itemId, leadId]);

  const paste = useMarketPaste({ item, craft, guide, own, onRead });

  const asked = currentExpected(item);
  // A blind cut only while nothing better is known: a price read for it, or a saved search already under the ask.
  const seen = searches.find((s) => s.sure)?.tier.observed?.price.divine;
  const known =
    builds[0]?.suggestion !== undefined || (seen ?? Infinity) < (asked?.price.divine ?? 0);
  const cut = known ? undefined : repriceCut(asked, Date.now(), snapshot.rates);
  // The build whose suggestion leads, else the one being checked.
  const rivalsOf = builds[0]?.suggestion ? builds[0] : lead;
  return (
    <div className="inset guide">
      {builds.map((b, i) => (
        <BuildLine
          key={b.build.id}
          guide={b}
          lead={i === 0}
          focusCheck={focusCheck && b === lead}
          onOpen={() => aimCheck({ itemId, buildId: b.build.id })}
          onPaste={() => void paste(b)}
          onUse={onUse}
        />
      ))}
      {rivalsOf && item.result && <MustHaveRow item={item} parsed={item.result} guide={rivalsOf} />}
      {rivalsOf && <MarketSearched item={item} guide={rivalsOf} />}
      {rivalsOf && (
        <Competition
          key={rivalsOf.build.id}
          guide={rivalsOf}
          own={own}
          ask={asked?.price.divine}
          startOpen={pricing}
        />
      )}
      {searches.length > 0 && (
        <div className="guide__build">
          <span
            className="guide__name subtle"
            title="Your saved searches this item would show up in, dearest first"
          >
            In your searches
          </span>
          {searches.slice(0, SEARCHES).map(({ tier, sure }) => (
            <span key={tier.id} className="row" style={{ gap: 5 }}>
              <LeagueLink
                url={tier.tradeUrl ?? ""}
                title={sure ? tier.name : `${tier.name}: asks for something the app can't check`}
              >
                {tier.name}
                {!sure && "?"}
              </LeagueLink>
              {tier.observed && (
                <span className="lrow__meta">
                  <MoneyAsPaid money={tier.observed.price} /> · {relativeTime(tier.observed.at)}
                </span>
              )}
            </span>
          ))}
          {searches.length > SEARCHES && (
            <span
              className="dim"
              title={searches
                .slice(SEARCHES)
                .map((s) => s.tier.name)
                .join("\n")}
            >
              +{searches.length - SEARCHES} more
            </span>
          )}
        </div>
      )}
      {asked && (cut || asked.basis) && (
        <div className="guide__build">
          <span className="guide__name subtle">Asked {relativeTime(asked.at)}</span>
          {asked.basis && (
            <span className="lrow__meta">
              {asked.basis.build} {asked.basis.score}:{" "}
              {asked.basis.accepted ? "as suggested" : "the suggestion was"}{" "}
              <MoneyText divine={asked.basis.suggested} at={asked.price.snapshotId} />
            </span>
          )}
          {cut && (
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => onUse(cut.price)}
              title={`Unsold since ${shortDate(asked.at)}. A check above beats a blind cut.`}
            >
              Cut {cut.pct}% to {cut.price.amount} <MoneyUnit money={cut.price} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
