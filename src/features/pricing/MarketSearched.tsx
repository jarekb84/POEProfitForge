// The market an item was last priced against: the search as it ran on the site, how many it matched, whether that is a good number, and the way back to it.
import type { Item } from "@/domain/batch";
import type { MarketPage } from "@/domain/market";
import { currentExpected } from "@/features/items/expected";
import { LeagueLink } from "@/features/league/LeagueLink";
import { describeSearch } from "@/knowledge/trade-describe";
import { relativeTime } from "@/ui/time";
import { useTradeUrl } from "./BuildLine";
import { useMarketPage } from "./market.repo";
import { type MarketSize, matchesOf, sizeOf } from "./marketSize";
import type { BuildGuide } from "./usePriceGuide";

const SAYS: Record<MarketSize, { text: string; why: string; good: boolean }> = {
  narrow: {
    text: "few to go by: the price may be high",
    why: "Rings priced off fewer than 50 matches sold under the suggestion, or not at all. Drop a must-have buyers may not search for. A great item has few rivals whatever you ask for.",
    good: false,
  },
  fair: {
    text: "a good number",
    why: "Between 50 and 1,000 matches, rings sold close to what was suggested.",
    good: true,
  },
  loose: {
    text: "a loose search: the price may be low",
    why: "Rings priced off about 2,000 matches sold for two to four times the suggestion. Add a must-have, if it has another one buyers want.",
    good: false,
  },
};

export function MarketSearched({ item, guide }: { item: Item; guide: BuildGuide }) {
  const { build, view } = guide;
  const basis = currentExpected(item)?.basis;
  // Its own last check; else the page its price rests on, which may have been copied for another item.
  const kept = useMarketPage(
    item.checked?.[build.id] ?? (basis?.buildId === build.id ? basis.rungs[0] : undefined),
  );
  const page = kept ?? view.at?.page;
  if (!page) return null;
  return <Searched page={page} linkUrl={build.weights.url} />;
}

function Searched({ page, linkUrl }: { page: MarketPage; linkUrl: string }) {
  const url = useTradeUrl(linkUrl, page.query);
  const matches = matchesOf(page);
  const size = sizeOf(matches);
  const says = size && SAYS[size];
  return (
    <div className="guide__build">
      <span className="guide__name subtle">Compared with</span>
      <span title={page.query && describeSearch(page.query).lines.join("\n")}>
        {matches.count.toLocaleString()}
        {matches.orMore && " or more"} on the site
        <span className="lrow__meta">
          {" "}
          · {page.listings.length} copied {relativeTime(page.at)}
        </span>
      </span>
      {says && (
        <span className={says.good ? "gain" : "warn"} title={says.why}>
          {says.text}
        </span>
      )}
      {url && (
        <LeagueLink
          url={url}
          title="The search as it ran on the site, filters changed there included"
        >
          Open that search
        </LeagueLink>
      )}
    </div>
  );
}
