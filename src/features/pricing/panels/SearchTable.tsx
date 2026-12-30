// The searches an item was checked with, a row each: what it had to have, how many the site has, the cheapest as good, what to ask. A click compares by it again.
import type { Item } from "@/domain/batch";
import { DIVINE, type Money } from "@/domain/money";
import { currentExpected } from "@/features/items/expected";
import { LeagueLink } from "@/features/league/LeagueLink";
import { describeSearch } from "@/knowledge/trade-describe";
import { IconExternal } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { relativeTime } from "@/ui/time";
import type { Gap } from "../coverage";
import { type MarketSize, matchesOf, sizeOf } from "../marketSize";
import { FRESH_MS } from "../marketView";
import { leastText } from "../mustHaves";
import { askedFrom, type SearchRow, searchLabels } from "../searches";
import type { ItemPricing } from "../useItemPricing";
import { useTradeUrl } from "../useTradeUrl";

const SAYS: Record<MarketSize, { word?: string; why: string }> = {
  narrow: {
    word: "few",
    why: "Few to go by: the price may be high. Rings priced off fewer than 50 matches sold under the suggestion, or not at all. Drop a must-have buyers may not search for. A great item has few rivals whatever you ask for.",
  },
  fair: {
    why: "A good number: between 50 and 1,000 matches, rings sold close to what was suggested.",
  },
  loose: {
    word: "too many",
    why: "A loose search: the price may be low. Rings priced off about 2,000 matches sold for two to four times the suggestion. Add a must-have, if it has another one buyers want.",
  },
};

export function MoneyUnit({ money }: { money: Money }) {
  return <>{money.currency === DIVINE ? "div" : money.currency.replace(/ Orb$/, "")}</>;
}

export function SearchTable({
  item,
  pricing,
  onPeek,
}: {
  item: Item;
  pricing: ItemPricing;
  /** Pointed at: its must-haves are outlined on the modifiers. */
  onPeek: (row: SearchRow | undefined) => void;
}) {
  const { rows, guide } = pricing;
  if (rows.length === 0) return null;
  const labels = searchLabels(rows);
  return (
    <div className="inset searches">
      <div className="searches__heads label">
        <span title="What each search asked for besides the score. Click one to compare by it again.">
          Search
        </span>
        <span title="How many it matched there">On the site</span>
        <span
          className="r"
          title="The cheapest listings scoring as well with what it must have. The price to ask is a tenth under the last one shown: the first are often mistakes, or gone."
        >
          Cheapest as good
        </span>
        <span className="r">Ask</span>
        <span />
      </div>
      {rows.map((row) => (
        <Row
          key={row.key}
          item={item}
          row={row}
          label={labels.get(row.key) ?? ""}
          named={(guide?.builds.length ?? 0) > 1}
          pricing={pricing}
          onPeek={onPeek}
        />
      ))}
    </div>
  );
}

function Row({
  item,
  row,
  label,
  named,
  pricing: { pick, ask, next, lead, opened },
  onPeek,
}: {
  item: Item;
  row: SearchRow;
  label: string;
  /** Several builds: say whose. */
  named: boolean;
  pricing: ItemPricing;
  onPeek: (row: SearchRow | undefined) => void;
}) {
  const { guide, page, on } = row;
  const { build, needs, suggestion } = guide;
  const url = useTradeUrl(build.weights.url, row.borrowed ? undefined : page?.query);
  const asked = currentExpected(item);
  const taken = asked && askedFrom(asked.basis, row) && asked.basis?.accepted;
  const waiting = on && opened;
  return (
    <div
      className={`searches__row ${on ? "searches__row--on" : ""}`}
      onPointerEnter={() => onPeek(row)}
      onPointerLeave={() => onPeek(undefined)}
    >
      <button
        type="button"
        className="searches__asks"
        aria-pressed={on}
        title={[
          on ? "What it is compared by now" : "Click to compare it by this again",
          ...(page?.query && !row.borrowed
            ? describeSearch(page.query).lines
            : needs.map(leastText)),
        ].join("\n")}
        onClick={() => pick(row)}
      >
        {named && <span className="searches__build">{build.name}</span>}
        {label}
      </button>
      {waiting || !page ? (
        <span className="searches__note">
          {waiting ? "Opened. Copy its page, then paste it here" : "Not checked yet"}
          {!waiting && guide.view.atMost && (
            <span
              title={`The third-cheapest of ${guide.view.atMost.found} already captured that are as good. A check can only find cheaper ones.`}
            >
              : at most <MoneyText divine={guide.view.atMost.divine} />
            </span>
          )}
        </span>
      ) : (
        <>
          <Market row={row} />
          <Cheapest row={row} />
          <span className="r">
            {taken ? (
              <span
                className="gain searches__asked"
                title={`Asked ${relativeTime(asked.at)}, as suggested`}
              >
                asked <MoneyAsPaid money={asked.price} />
              </span>
            ) : (
              suggestion && (
                <button
                  type="button"
                  className={`btn btn--sm ${on ? "" : "btn--ghost"} ${
                    next === "ask" && guide === lead ? "btn--next" : ""
                  }`}
                  title="Ask this: a tenth under the last of the cheapest as good"
                  onClick={() => ask(suggestion.price, guide)}
                >
                  Ask {suggestion.price.amount} <MoneyUnit money={suggestion.price} />
                </button>
              )
            )}
          </span>
          <span className={`searches__age ${isOld(row) ? "warn" : ""}`}>
            {relativeTime(page.at)}
            {url && (
              <LeagueLink
                url={url}
                title="Open this search: as it ran on the site, filters changed there included"
              >
                <IconExternal />
              </LeagueLink>
            )}
          </span>
        </>
      )}
    </div>
  );
}

const isOld = ({ page, guide: { view } }: SearchRow): boolean =>
  !view.at && page !== undefined && Date.now() - Date.parse(page.at) > FRESH_MS;

function Market({ row: { page, borrowed } }: { row: SearchRow }) {
  if (!page) return <span />;
  if (borrowed)
    return (
      <span
        className="dim"
        title="Not checked by itself. A page read for another search, or another item, shows every listing that would compete with it."
      >
        from another
      </span>
    );
  const matches = matchesOf(page);
  const size = sizeOf(matches);
  const says = size && SAYS[size];
  return (
    <span title={[says?.why, `${page.listings.length} copied`].filter(Boolean).join("\n")}>
      {matches.count.toLocaleString()}
      {matches.orMore && "+"} {says?.word && <span className="warn">{says.word}</span>}
    </span>
  );
}

/** The listings the price is read off, the one that sets it last and bright; or why there is no price. */
function Cheapest({ row }: { row: SearchRow }) {
  const { guide, gap } = row;
  const { view } = guide;
  const read = view.at ?? view.stale;
  if (read)
    return (
      <span
        className={`searches__cheapest ${view.at ? "" : "stale"}`}
        title={read.offers
          .map(
            (o) =>
              `${o.listing.price?.amount} ${o.listing.price?.currency}, scoring ${o.score}, listed ${o.listing.listed}`,
          )
          .join("\n")}
      >
        {read.offers.slice(-3).map((o) => (
          <MoneyText key={o.key} divine={o.divine} />
        ))}
        {!view.at && " check again"}
      </span>
    );
  if (isOld(row)) return <span className="searches__cheapest stale">check again</span>;
  if (gap) return <span className="searches__cheapest dim">{gapText(gap)}</span>;
  const found = view.over?.found ?? 0;
  return (
    <span
      className="searches__cheapest dim"
      title="Too few to read a price off. Scroll further there and copy the page again, or drop a must-have."
    >
      {found === 0 ? "none as good" : `only ${found} as good`}
    </span>
  );
}

function gapText(gap: Gap): string {
  switch (gap.why) {
    case "unsorted":
      return "not sorted by price";
    case "other search":
      return "other weights than now";
    case "above":
      return `starts at ${gap.asked}, over its ${gap.sum}`;
    case "narrower":
      return "asks for more than this";
  }
}
