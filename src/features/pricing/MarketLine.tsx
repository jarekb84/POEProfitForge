// What the market says at an item's score, in one line; and when it can't say, why not and the most it could be.
import { MoneyText } from "@/ui/money";
import { relativeTime } from "@/ui/time";
import { checkScore } from "./check";
import type { Gap } from "./coverage";
import { leastText } from "./mustHaves";
import type { BuildGuide } from "./usePriceGuide";

export function MarketLine({ guide: { score, needs, view } }: { guide: BuildGuide }) {
  const reading = view.at ?? view.stale;
  if (reading)
    return (
      <span
        className={`lrow__meta ${view.at ? "" : "stale"}`}
        title={[
          `Scoring ${checkScore(score)} or more${needs.length > 0 ? ", with what they must have" : ""}, cheapest first:`,
          ...reading.offers.map(
            (o) =>
              `${o.listing.price?.amount} ${o.listing.price?.currency}, scoring ${o.score}, listed ${o.listing.listed}`,
          ),
        ].join("\n")}
      >
        {view.at ? "others as good ask" : "others as good asked"}{" "}
        <MoneyText divine={reading.divine} />, seen {relativeTime(reading.page.at)}
        {!view.at && ": check again"}
      </span>
    );
  if (view.over)
    return (
      <span
        className="lrow__meta"
        title="Load more results on the trade page and copy it again, or check for a higher sum"
      >
        {view.over.found === 0 ? "none" : `only ${view.over.found}`} of the copied ones{" "}
        {view.over.found === 1 ? "is" : "are"} as good, up to{" "}
        <MoneyText divine={view.over.divine} />: scroll for more there, copy again
      </span>
    );
  if (score <= 0) return null;
  return (
    <span className="lrow__meta">
      {view.gap ? <GapText gap={view.gap} /> : "not checked in the last 12 hours"}
      {view.atMost && (
        <span
          title={`The third-cheapest of ${view.atMost.found} already captured that are as good. A check can only find cheaper ones.`}
        >
          {" "}
          · at most <MoneyText divine={view.atMost.divine} />
        </span>
      )}
    </span>
  );
}

function GapText({ gap }: { gap: Gap }) {
  switch (gap.why) {
    case "above":
      return (
        <span title="Cheaper ones just under that sum would compete with it, and that page left them out">
          the last page started at {gap.asked}, over its {gap.sum}
        </span>
      );
    case "narrower":
      return (
        <span title="Rivals with less than that aren't on that page, and would compete with it">
          the last page asked for {gap.asks.map(leastText).join(", ")}
        </span>
      );
    case "unsorted":
      return <>the last page wasn’t sorted by price</>;
    case "other search":
      return <>the last page was another search, or from before the weights changed</>;
  }
}
