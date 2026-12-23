// What an item should sell for, on its dossier: per build a score and a suggestion, what else is for sale, its price in saved searches, and a cut when it sits unsold.
import { useEffect } from "react";
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { itemActive } from "@/domain/item";
import { looksLikeTradeResults, parseTradeResults } from "@/domain/item-text/trade-results";
import { freeze, type Money, rateOf } from "@/domain/money";
import { currentExpected } from "@/features/items/expected";
import { useAllItems } from "@/features/items/item.repo";
import { LeagueLink } from "@/features/league/LeagueLink";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { usePagePaste } from "@/ui/paste";
import { relativeTime, shortDate } from "@/ui/time";
import { useGuarded, useToast } from "@/ui/toast";
import { BuildLine, MoneyUnit } from "./BuildLine";
import { Competition } from "./Competition";
import { aimCheck, checkFor, dropCheck } from "./checkTarget";
import { readMarket } from "./market";
import { addMarketPage } from "./market.repo";
import { repriceCut } from "./suggest";
import type { BuildGuide, PriceGuide } from "./usePriceGuide";
import { addRung } from "./weights.repo";

/** Saved searches named before the rest are only counted. */
const SEARCHES = 3;

export function PriceGuidePanel({
  item,
  craft,
  guide,
  pricing,
  focusCheck,
  onUse,
  onRead,
}: {
  item: Item;
  craft: Craft;
  guide: PriceGuide;
  /** Opened to be priced: the competition shows at once. */
  pricing: boolean;
  /** Nothing fresh to suggest: put the cursor where the market price goes. */
  focusCheck: boolean;
  /** Ask this price. */
  onUse: (price: Money) => void;
  /** A reading was just taken (its id): the price is next. */
  onRead: (rungId: string) => void;
}) {
  const toast = useToast();
  const guarded = useGuarded();
  const items = useAllItems();
  const { snapshot, builds, searches, league } = guide;
  const lead = builds.find((b) => !b.suggestion && b.score > 0) ?? builds[0];
  const leadId = lead?.build.id;
  const itemId = item.id;
  // The item last opened takes a paste, until a check is opened by hand.
  useEffect(() => {
    if (leadId && !checkFor(itemId)) aimCheck({ itemId, buildId: leadId });
    return () => dropCheck(itemId);
  }, [itemId, leadId]);

  const own = (items ?? []).flatMap((i) => (itemActive(i) && i.result ? [i.result] : []));

  const record = async (
    b: BuildGuide,
    price: Money,
    more: { listings?: number; seen?: NonNullable<Parameters<typeof addRung>[2]["seen"]> } = {},
  ): Promise<string | undefined> => {
    if (rateOf(snapshot.rates, price.currency) === undefined) {
      toast.error(`No rate for ${price.currency} yet: refresh prices first.`);
      return undefined;
    }
    const id = await addRung(craft.id, b.build.id, {
      weightsId: b.weights.id,
      league,
      score: b.check,
      defences: b.defences,
      price: freeze(price, snapshot.rates, snapshot.id),
      ...more,
    });
    onRead(id);
    return id;
  };

  // The results page, copied: kept whole, and the third-cheapest read off it.
  usePagePaste(looksLikeTradeResults, (text) => {
    const b = builds.find((x) => x.build.id === checkFor(itemId));
    if (!b) return;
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
    void guarded(async () => {
      const { price, listings, seen, note } = read;
      const id = price && (await record(b, price, { listings, seen }));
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
      if (note) toast.warn(note);
    });
  });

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
          onPrice={(price) => void guarded(() => record(b, price))}
          onUse={onUse}
        />
      ))}
      {rivalsOf && (
        <Competition
          key={rivalsOf.build.id}
          guide={rivalsOf}
          league={league}
          rates={snapshot.rates}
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
