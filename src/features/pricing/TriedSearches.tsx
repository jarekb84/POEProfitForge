// The searches an item was checked with, a line each: what it asked for, how big that market was, what it says to ask. A click goes back to one.
import { useMemo } from "react";
import type { Item } from "@/domain/batch";
import type { ParsedItem } from "@/domain/item-text/types";
import { currentExpected } from "@/features/items/expected";
import { setMustHaves } from "@/features/items/item.repo";
import { LeagueLink } from "@/features/league/LeagueLink";
import { describeSearch } from "@/knowledge/trade-describe";
import { MoneyText } from "@/ui/money";
import { relativeTime } from "@/ui/time";
import { useTradeUrl } from "./BuildLine";
import { useMarketPage } from "./market.repo";
import { type MarketSize, matchesOf, sizeOf } from "./marketSize";
import { leastText } from "./mustHaves";
import { type Tried, triedFor } from "./tried";
import type { BuildGuide, PriceGuide } from "./usePriceGuide";

const SAYS: Record<MarketSize, { text: string; why: string; good: boolean }> = {
  narrow: {
    text: "few to go by",
    why: "The price may be high: rings priced off fewer than 50 matches sold under the suggestion, or not at all. Drop a must-have buyers may not search for. A great item has few rivals whatever you ask for.",
    good: false,
  },
  fair: {
    text: "a good number",
    why: "Between 50 and 1,000 matches, rings sold close to what was suggested.",
    good: true,
  },
  loose: {
    text: "too loose",
    why: "The price may be low: rings priced off about 2,000 matches sold for two to four times the suggestion. Add a must-have, if it has another one buyers want.",
    good: false,
  },
};

export function TriedSearches({
  item,
  guide,
  shown,
  own,
  onShow,
}: {
  item: Item;
  guide: PriceGuide;
  shown: BuildGuide;
  own: readonly ParsedItem[];
  onShow: (buildId: string) => void;
}) {
  const { builds, league, snapshot } = guide;
  const basis = currentExpected(item)?.basis;
  const shownId = shown.build.id;
  // Its last check however old; else the page its price rests on, which may have been copied for another item.
  const kept = useMarketPage(
    item.checked?.[shownId] ?? (basis?.buildId === shownId ? basis.rungs[0] : undefined),
  );
  const read = shown.view.at?.page;
  const tried = useMemo(() => {
    if (!item.result) return [];
    const also = kept ? [kept] : read ? [read] : [];
    const { rates } = snapshot;
    const now = Date.now();
    return triedFor({ item, parsed: item.result, builds, shownId, also, own, league, rates, now });
  }, [item, builds, shownId, kept, read, own, league, snapshot]);
  if (tried.length === 0) return null;
  const several = builds.length > 1;
  return (
    <div className="guide__tried">
      <span
        className="guide__name subtle"
        title="Every search checked for this item in the last week. Click one to go back to what it asked for."
      >
        Compared with
      </span>
      {tried.map((t) => (
        <TriedLine
          key={t.page.id}
          tried={t}
          named={several}
          onPick={() => {
            onShow(t.guide.build.id);
            if (!t.on)
              void setMustHaves(
                item.id,
                builds.map((b) => b.build.id),
                t.needs.map(({ id, min }) => ({ id, min })),
              );
          }}
        />
      ))}
    </div>
  );
}

function TriedLine({
  tried: { page, guide, needs, view, suggestion, on },
  named,
  onPick,
}: {
  tried: Tried;
  /** Several builds: say which. */
  named: boolean;
  onPick: () => void;
}) {
  const url = useTradeUrl(guide.build.weights.url, page.query);
  const matches = matchesOf(page);
  const size = sizeOf(matches);
  const says = size && SAYS[size];
  const last = view.stale?.divine;
  return (
    <div className={`guide__try ${on ? "guide__try--on" : ""}`}>
      <button
        type="button"
        className="guide__asks"
        aria-pressed={on}
        title={[
          on ? "What it is compared by now" : "Click to compare it by this again",
          ...(page.query ? describeSearch(page.query).lines : []),
        ].join("\n")}
        onClick={onPick}
      >
        {named && <span className="guide__for">{guide.build.name}</span>}{" "}
        {needs.map(leastText).join(", ") || "the score alone"}
      </button>
      <span title={`${page.listings.length} copied ${relativeTime(page.at)}`}>
        {matches.count.toLocaleString()}
        {matches.orMore && " or more"} on the site{" "}
        {says && (
          <span className={says.good ? "gain" : "warn"} title={says.why}>
            {says.text}
          </span>
        )}
      </span>
      <span className="r">
        {suggestion ? (
          <MoneyText divine={suggestion.divine} />
        ) : last !== undefined ? (
          <span className="stale" title="Too long ago to go by">
            <MoneyText divine={last} />
          </span>
        ) : (
          <span className="dim" title="Too few on it are as good as this one to read a price off">
            no price
          </span>
        )}
      </span>
      <span className="lrow__meta">{relativeTime(page.at)}</span>
      {url ? (
        <LeagueLink
          url={url}
          title="The search as it ran on the site, filters changed there included"
        >
          Open it
        </LeagueLink>
      ) : (
        <span />
      )}
    </div>
  );
}
