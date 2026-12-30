// "Still profitable?" by score: what each band of scores asks and sold for, against the cost of making one.
import type { Craft } from "@/domain/craft";
import { ratio } from "@/domain/money";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { SETTING_KEYS, setSetting, useLeague, useSetting } from "@/features/settings/settings.repo";
import { MoneyText } from "@/ui/money";
import { shortDate, stalenessClass } from "@/ui/time";
import { bucketsOf } from "../buckets";
import type { WeightedBuild } from "../score";
import { useBuildMarkets } from "../useBuildMarkets";
import { useOwnSales } from "../useOwnSales";

/** Days of pages the bands are read off: older asks are another market. */
const BUCKET_DAYS = 3;
const COUNTS = [5, 10];

/** How many bands, for every build. */
export function BucketCount() {
  const count = useSetting<number>(SETTING_KEYS.scoreBuckets, 5);
  return (
    <span className="row subtle" style={{ gap: 2 }} title="How finely scores are split into bands">
      Score bands
      {COUNTS.map((n) => (
        <button
          key={n}
          type="button"
          className={`btn btn--sm ${count === n ? "" : "btn--ghost"}`}
          aria-pressed={count === n}
          onClick={() => void setSetting(SETTING_KEYS.scoreBuckets, n)}
        >
          {n}
        </button>
      ))}
    </span>
  );
}

/** Rows for the spread table: score, listed, price, multiple, margin, seen. */
export function ScoreBuckets({
  craft,
  build,
  cost,
}: {
  craft: Craft;
  build: WeightedBuild;
  /** Of one hit, or of one item without a hit chance. */
  cost: number;
}) {
  const league = useLeague();
  const rates = useLatestSnapshot(league)?.rates;
  const offers = useBuildMarkets(craft, league, rates, BUCKET_DAYS).get(build.id)?.offers ?? [];
  const sales = useOwnSales(craft, build);
  const count = useSetting<number>(SETTING_KEYS.scoreBuckets, 5);
  return bucketsOf(offers, sales, count).map((b) => {
    const price = b.asks ?? b.soldFor;
    const multiple = price === undefined ? undefined : ratio(price, cost);
    return (
      <tr key={b.from} className="score-bucket">
        <td>
          <span style={{ whiteSpace: "nowrap" }}>
            Score {b.from}–{b.to}
          </span>
          {b.soldFor !== undefined && (
            <span className="lrow__meta" title="The middle one of your sales with such a score">
              {" "}
              · {b.sold} sold, <MoneyText divine={b.soldFor} />
            </span>
          )}
        </td>
        <td className="r num" title="Listings with such a score among the pages of the last 3 days">
          {b.count || ""}
        </td>
        <td
          className="r"
          title={
            b.asks !== undefined
              ? "The third-cheapest listing scoring this or more"
              : price !== undefined
                ? "Fewer than three listings with such a score were captured: your sales stand in"
                : "Fewer than three listings with such a score were captured, and none of yours sold"
          }
        >
          <span className={b.asks === undefined ? "dim" : ""}>
            {price === undefined ? "too few" : <MoneyText divine={price} />}
          </span>
        </td>
        <td className="r">
          {multiple !== undefined && (
            <span className={multiple >= 2 ? "gain" : multiple >= 1 ? "warn" : "loss"}>
              {multiple.toFixed(2)}×
            </span>
          )}
        </td>
        <td className="r">
          {price !== undefined && <MoneyText divine={price - cost} signed tone="auto" />}
        </td>
        <td className={stalenessClass(b.at, 1)}>
          {b.at ? shortDate(b.at) : price !== undefined && "your sales"}
        </td>
      </tr>
    );
  });
}
