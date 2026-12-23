// What an item should sell for, on its dossier: per build a score and a suggestion, the check that reads the market, its price in saved searches, and a cut when it sits unsold.
import { useEffect, useRef, useState } from "react";
import type { Item } from "@/domain/batch";
import type { Craft } from "@/domain/craft";
import { itemActive } from "@/domain/item";
import { looksLikeTradeResults, parseTradeResults } from "@/domain/item-text/trade-results";
import { DIVINE, freeze, type Money, rateOf } from "@/domain/money";
import { currentExpected } from "@/features/items/expected";
import { useAllItems } from "@/features/items/item.repo";
import { LeagueLink } from "@/features/league/LeagueLink";
import { encodeTradeLink } from "@/knowledge/trade-link";
import { IconExternal } from "@/ui/icons";
import { MoneyAsPaid, MoneyInput, MoneyText } from "@/ui/money";
import { usePagePaste } from "@/ui/paste";
import { Pill } from "@/ui/primitives";
import { relativeTime, shortDate } from "@/ui/time";
import { useGuarded, useToast } from "@/ui/toast";
import { aimCheck, checkFor, dropCheck } from "./checkTarget";
import { checkSearch } from "./conditions";
import { readMarket } from "./market";
import { repriceCut } from "./suggest";
import type { BuildGuide, PriceGuide } from "./usePriceGuide";
import { addRung } from "./weights.repo";

/** Saved searches named before the rest are only counted. */
const SEARCHES = 3;

export function PriceGuidePanel({
  item,
  craft,
  guide,
  focusCheck,
  onUse,
  onRead,
}: {
  item: Item;
  craft: Craft;
  guide: PriceGuide;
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

  const record = (
    b: BuildGuide,
    price: Money,
    more: { listings?: number; seen?: NonNullable<Parameters<typeof addRung>[2]["seen"]> } = {},
  ) =>
    guarded(async () => {
      if (rateOf(snapshot.rates, price.currency) === undefined)
        return toast.error(`No rate for ${price.currency} yet: refresh prices first.`);
      const id = await addRung(craft.id, b.build.id, {
        weightsId: b.weights.id,
        league,
        step: b.step,
        score: b.check,
        price: freeze(price, snapshot.rates, snapshot.id),
        ...more,
      });
      onRead(id);
    });

  // The results page, copied: the third-cheapest is read off it.
  usePagePaste(looksLikeTradeResults, (text) => {
    const b = builds.find((x) => x.build.id === checkFor(itemId));
    if (!b) return;
    const own = (items ?? []).flatMap((i) => (itemActive(i) && i.result ? [i.result] : []));
    const read = readMarket(parseTradeResults(text), {
      rates: snapshot.rates,
      minScore: b.check,
      own,
    });
    if ("problem" in read) return toast.error(read.problem);
    const mine = read.own.find((l) => l.sum !== undefined && l.name === item.result?.name);
    if (mine?.sum !== undefined && Math.abs(mine.sum - b.score) > Math.max(1, b.score * 0.01))
      toast.warn(
        `The site scores this item ${mine.sum}, the app ${b.score}. Its price may be off: tell Claude which modifiers it has.`,
      );
    void record(b, read.price, { listings: read.listings, seen: read.seen });
  });

  const asked = currentExpected(item);
  // A blind cut only while nothing better is known: a price read for it, or a saved search already under the ask.
  const seen = searches.find((s) => s.sure)?.tier.observed?.price.divine;
  const known =
    builds[0]?.suggestion !== undefined || (seen ?? Infinity) < (asked?.price.divine ?? 0);
  const cut = known ? undefined : repriceCut(asked, Date.now(), snapshot.rates);
  return (
    <div className="inset guide">
      {builds.map((b, i) => (
        <BuildLine
          key={b.build.id}
          guide={b}
          lead={i === 0}
          focusCheck={focusCheck && b === lead}
          onOpen={() => aimCheck({ itemId, buildId: b.build.id })}
          onPrice={(price) => record(b, price)}
          onUse={onUse}
        />
      ))}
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

function MoneyUnit({ money }: { money: Money }) {
  return <>{money.currency === DIVINE ? "div" : money.currency.replace(/ Orb$/, "")}</>;
}

/** One build: the item's score for it, what to ask, and the check that finds out. */
function BuildLine({
  guide,
  lead,
  focusCheck,
  onOpen,
  onPrice,
  onUse,
}: {
  guide: BuildGuide;
  lead: boolean;
  focusCheck: boolean;
  onOpen: () => void;
  onPrice: (price: Money) => void;
  onUse: (price: Money) => void;
}) {
  const { build, score, step, parts, view, suggestion, check } = guide;
  const url = useCheckUrl(guide);
  const [price, setPrice] = useState<Money>({ amount: 0, currency: DIVINE });
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusCheck) input.current?.focus();
  }, [focusCheck]);
  const reading = view.at ?? view.stale;
  return (
    <div className="guide__build">
      <span className="guide__name">{build.name}</span>
      <span
        className="guide__score"
        title={
          parts.length === 0
            ? "None of its modifiers count for this build"
            : parts
                .map(
                  (p) => `${Math.round(p.points * 10) / 10} = ${p.value} × ${p.weight}  ${p.ref}`,
                )
                .join("\n")
        }
      >
        <Pill tone={lead ? "gold" : "default"}>{score}</Pill>
        {step > 0 && <span className="dim"> +{step}</span>}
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
            <span onClickCapture={onOpen} onAuxClickCapture={onOpen} role="presentation">
              <LeagueLink
                url={url}
                className={`btn btn--sm ${suggestion ? "btn--ghost" : ""}`}
                title={`Everything scoring ${check} or more${step > 0 ? ` with +${step} or better` : ""}, cheapest first. Then select the results, copy, and paste here`}
              >
                <IconExternal /> Check {check}+
              </LeagueLink>
            </span>
          )}
          <MoneyInput
            size="sm"
            value={price}
            onChange={setPrice}
            placeholder="3rd price"
            inputRef={input}
            onSubmit={() => {
              if (price.amount <= 0) return;
              onPrice(price);
              setPrice({ amount: 0, currency: price.currency });
            }}
          />
        </span>
      )}
    </div>
  );
}

/** The build's search at this item's score; ready a moment after the row opens. */
function useCheckUrl({ weights, check, step }: BuildGuide): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let live = true;
    void encodeTradeLink(weights.url, checkSearch(weights, check, step)).then((u) => {
      if (live) setUrl(u);
    });
    return () => {
      live = false;
    };
  }, [weights, check, step]);
  return url;
}
