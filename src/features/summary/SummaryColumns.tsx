/** The summary rows' columns: one header over the list, the same grid in every row. */
import { MoneyText } from "@/ui/money";
import { Pill } from "@/ui/primitives";
import { sellThrough } from "./analytics";
import type { ProfitLine } from "./profit";

/** Column heads, aligned with `SummaryCells` through the shared `.sumgrid` template. */
export function SummaryHeader() {
  return (
    <div className="sumhead" aria-hidden>
      <span className="sumhead__chev" />
      <div className="sumgrid">
        <span />
        <span className="r">Items</span>
        <span className="r" title="Share of the items that sold">
          Sold
        </span>
        <span className="r" title="Average days from finished craft to sale">
          Sells in
        </span>
        <span className="r">Unsold</span>
        <span className="r" title="Average days the unsold items have waited so far">
          Age
        </span>
        <span className="r">Scrapped</span>
        <span className="r sumgrid__money">Revenue</span>
        <span className="r sumgrid__money">Cost</span>
        <span className="r" title="Revenue ÷ cost: 2× means every divine spent came back twice">
          Return
        </span>
        <span className="r">Profit</span>
      </div>
    </div>
  );
}

/** One group's figures, a value per column — the header carries the words. */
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
      <span className="r">{formatDays(line.avgUnsoldAgeDays)}</span>
      <Count n={line.scrapped} />
      <span className="r sumgrid__money">
        <MoneyText divine={line.revenue} />
      </span>
      <span className="r sumgrid__money">
        <MoneyText divine={line.cost} />
      </span>
      <span className="r">
        {line.multiple !== undefined ? `${line.multiple.toFixed(2)}×` : <Dash />}
      </span>
      <span className="r">
        <Pill tone={line.profit >= 0 ? "gain" : "loss"}>
          <MoneyText divine={line.profit} signed tone="none" />
        </Pill>
      </span>
    </div>
  );
}

function Count({ n }: { n: number }) {
  return <span className="r">{n > 0 ? n : <Dash />}</span>;
}

function Dash() {
  return <span className="dim">—</span>;
}

/** "5h", "2.4d", "12d" — a dimmed dash when there is nothing to average. */
export function formatDays(days: number | undefined) {
  if (days === undefined) return <Dash />;
  const hours = Math.round(days * 24);
  if (hours < 24) return `${Math.max(1, hours)}h`;
  return days < 10 ? `${days.toFixed(1)}d` : `${Math.round(days)}d`;
}
