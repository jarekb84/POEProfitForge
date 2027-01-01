/** The summary rows' columns: one header over the list, the same grid in every row. */
import type { Item } from "@/domain/batch";
import { ProjectedPill } from "@/features/batches/ProjectedPill";
import { MoneyText } from "@/ui/money";
import { Pill } from "@/ui/primitives";
import { type Sorters, SortHeader, type SortState, type SortValue } from "@/ui/sort";
import { durationText } from "@/ui/time";
import { sellThrough } from "./analytics";
import type { ProfitLine } from "./profit";

/** One row of the summary list: a day, batch, craft, variant or week. */
export interface SummaryGroup {
  key: string;
  label: string;
  /** What the first column sorts by: the date or batch number where there is one, else the label. */
  name: SortValue;
  line: ProfitLine;
  items: Item[];
}

export type GroupColumn =
  | "name"
  | "items"
  | "sold"
  | "sellsIn"
  | "unsold"
  | "age"
  | "scrapped"
  | "revenue"
  | "cost"
  | "profit"
  | "return"
  | "perSale"
  | "projected";

export const GROUP_SORTERS: Sorters<SummaryGroup, GroupColumn> = {
  name: (g) => g.name,
  items: (g) => g.line.items,
  sold: (g) => sellThrough(g.line),
  sellsIn: (g) => g.line.avgDaysToSell,
  unsold: (g) => g.line.unsold,
  age: (g) => g.line.avgUnsoldAgeDays,
  scrapped: (g) => g.line.scrapped,
  revenue: (g) => g.line.revenue,
  cost: (g) => g.line.cost,
  profit: (g) => g.line.profit,
  return: (g) => g.line.multiple,
  perSale: (g) => g.line.perSale,
  // By the ceiling, which the low end's setting doesn't move.
  projected: (g) => (g.line.priced > 0 ? g.line.askingNow - g.line.pricedCost : undefined),
};

/** Column heads, aligned with `SummaryCells` through the shared `.sumgrid` template. */
export function SummaryHeader({
  name,
  sort,
  onSort,
}: {
  /** The first column's heading: "Day", "Craft"… */
  name: string;
  sort: SortState<GroupColumn> | undefined;
  onSort: (column: GroupColumn) => void;
}) {
  const head = { sort, onSort };
  return (
    <div className="sumhead">
      <span className="sumhead__chev" />
      <div className="sumgrid">
        <span>
          <SortHeader label={name} column="name" {...head} />
        </span>
        <span className="r">
          <SortHeader label="Items" column="items" {...head} />
        </span>
        <span className="r">
          <SortHeader label="Sold" column="sold" title="Share of the items that sold" {...head} />
        </span>
        <span className="r">
          <SortHeader
            label="Sells in"
            column="sellsIn"
            title="Average days from finished craft to sale"
            {...head}
          />
        </span>
        <span className="r">
          <SortHeader label="Unsold" column="unsold" {...head} />
        </span>
        <span className="r sumgrid__minor">
          <SortHeader
            label="Age"
            column="age"
            title="Average days the unsold items have waited so far"
            {...head}
          />
        </span>
        <span className="r sumgrid__minor">
          <SortHeader label="Scrapped" column="scrapped" {...head} />
        </span>
        <span className="r sumgrid__money">
          <SortHeader label="Revenue" column="revenue" {...head} />
        </span>
        <span className="r sumgrid__money">
          <SortHeader label="Cost" column="cost" {...head} />
        </span>
        <span className="r">
          <SortHeader label="Profit" column="profit" {...head} />
        </span>
        <span className="r">
          <SortHeader
            label="Return"
            column="return"
            title="Revenue ÷ cost: 2× means every divine spent came back twice"
            {...head}
          />
        </span>
        <span className="r sumgrid__money">
          <SortHeader
            label="Per sale"
            column="perSale"
            title="Average profit on the items that sold; open the row for the usual sale and the good ones"
            {...head}
          />
        </span>
        <span className="r">
          <SortHeader
            label="Projected"
            column="projected"
            title="Profit still to make on the unsold items with an asking price, less what they cost: from the low end's share of what they would go for now up to all of it"
            {...head}
          />
        </span>
      </div>
    </div>
  );
}

/**
 * One group's figures, a value per column — the header carries the words.
 * Revenue − cost = profit reads left to right: a minus sits between the
 * first two (unsold stock is cost with no revenue yet), then the return,
 * then what the unsold stock may still make.
 */
export function SummaryCells({ label, line }: { label: string; line: ProfitLine }) {
  const st = sellThrough(line) ?? 0;
  const scrapShare = line.items > 0 ? line.scrapped / line.items : 0;
  return (
    <div className="sumgrid">
      <span className="lrow__title sumgrid__label" title={label}>
        {label}
      </span>
      <span className="r">{line.items}</span>
      <span
        className="r sellbar"
        title={`${line.sold} sold · ${line.unsold} unsold · ${line.scrapped} scrapped`}
      >
        <span className="sellbar__track">
          <span className="sellbar__sold" style={{ width: `${st * 100}%` }} />
          <span className="sellbar__scrapped" style={{ width: `${scrapShare * 100}%` }} />
        </span>
        <span className="sellbar__pct">{Math.round(st * 100)}%</span>
      </span>
      <span className="r">{formatDays(line.avgDaysToSell)}</span>
      <Count n={line.unsold} />
      <span className="r sumgrid__minor">{formatDays(line.avgUnsoldAgeDays)}</span>
      <Count n={line.scrapped} minor />
      <span className="r sumgrid__money">
        <MoneyText divine={line.revenue} />
      </span>
      <span className="r sumgrid__money">
        <span className="sumgrid__minus" aria-hidden>
          −
        </span>
        <MoneyText divine={line.cost} />
      </span>
      <span className="r">
        <Pill tone={line.profit >= 0 ? "gain" : "loss"}>
          <MoneyText divine={line.profit} signed tone="none" />
        </Pill>
      </span>
      <span className="r">
        {line.multiple !== undefined ? `${line.multiple.toFixed(2)}×` : null}
      </span>
      <span className="r sumgrid__money">
        <MoneyText divine={line.perSale} />
      </span>
      <span className="r">
        <ProjectedPill line={line} bare />
      </span>
    </div>
  );
}

function Count({ n, minor = false }: { n: number; minor?: boolean }) {
  return <span className={`r ${minor ? "sumgrid__minor" : ""}`}>{n > 0 ? n : null}</span>;
}

/** "5h", "2.4d", "12d"; blank when there is nothing to average. */
export function formatDays(days: number | undefined) {
  return days === undefined ? null : durationText(days);
}
