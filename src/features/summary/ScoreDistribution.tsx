// A group's results by grade score: the bucket table and, beside it, the chart of the same numbers.
import { useMemo } from "react";
import type { Item } from "@/domain/entities";
import { MoneyText } from "@/ui/money";
import { type Sorters, SortHeader, useSort } from "@/ui/sort";
import { SCORE_BUCKET, type ScoreBucket, scoreBuckets } from "./analytics";
import { ScoreChart } from "./ScoreChart";

const PCT = new Intl.NumberFormat(undefined, {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Shown once a group's results span more than one bucket; the chart needs a graded one. */
export function ScoreDistribution({ items }: { items: Item[] }) {
  const buckets = useMemo(() => scoreBuckets(items), [items]);
  if (buckets.length <= 1) return null;
  return (
    <div className="row row--wrap" style={{ gap: 18, alignItems: "flex-start" }}>
      <ScoreTable buckets={buckets} />
      <ScoreChart items={items} />
    </div>
  );
}

type ScoreColumn = "score" | "items" | "share" | "sold" | "avgSale" | "avgProfit";
const SCORE_SORTERS: Sorters<ScoreBucket, ScoreColumn> = {
  score: (b) => b.floor,
  items: (b) => b.items,
  share: (b) => b.share,
  sold: (b) => b.sold,
  avgSale: (b) => b.avgSaleDivine,
  avgProfit: (b) => b.avgProfitDivine,
};

function ScoreTable({ buckets }: { buckets: ScoreBucket[] }) {
  const { sorted, sort, toggle } = useSort(buckets, SCORE_SORTERS);
  const head = { sort, onSort: toggle };
  return (
    <table className="table table--compact" style={{ flex: "0 1 560px", alignSelf: "flex-start" }}>
      <thead>
        <tr>
          <th>
            <SortHeader
              label="Score"
              column="score"
              title={`Grade score, in buckets of ${SCORE_BUCKET}`}
              {...head}
            />
          </th>
          <th className="r">
            <SortHeader label="Items" column="items" {...head} />
          </th>
          <th className="r">
            <SortHeader
              label="Share"
              column="share"
              title="Of all this group's results, how many landed in this bucket"
              {...head}
            />
          </th>
          <th className="r">
            <SortHeader label="Sold" column="sold" {...head} />
          </th>
          <th className="r">
            <SortHeader label="Avg sale" column="avgSale" {...head} />
          </th>
          <th className="r">
            <SortHeader label="Avg profit" column="avgProfit" {...head} />
          </th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((b) => (
          <tr key={b.label}>
            <td>{b.label}</td>
            <td className="r">{b.items}</td>
            <td className="r num">{PCT.format(b.share)}</td>
            <td className="r">{b.sold}</td>
            <td className="r">
              <MoneyText divine={b.avgSaleDivine} />
            </td>
            <td className="r">
              <MoneyText divine={b.avgProfitDivine} signed tone="auto" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
