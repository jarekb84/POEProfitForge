// A summary group as a row: its figures at rest, its cost mix, score spread and items when open.
import { href } from "@/app/router";
import type { Batch, Item } from "@/domain/batch";
import { salesStats } from "@/features/returns/returns";
import { MoneyText } from "@/ui/money";
import { ListRow } from "@/ui/primitives";
import { costComposition } from "./analytics";
import { askingRecord } from "./expectations";
import { ItemTable } from "./ItemTable";
import type { ProfitLine } from "./profit";
import { SalesLine } from "./SalesLine";
import { ScoreDistribution } from "./ScoreDistribution";
import { SummaryCells } from "./SummaryColumns";

/** One group (day, batch, craft, variant or week) as a row; opens into its items. */
export function GroupRow({
  label,
  line,
  items,
  batch,
  open,
  onToggle,
}: {
  label: string;
  line: ProfitLine;
  items: Item[];
  batch?: Batch;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <ListRow
      open={open}
      onToggle={onToggle}
      detail={<GroupDetail line={line} items={items} batch={batch} />}
    >
      <SummaryCells label={label} line={line} />
    </ListRow>
  );
}

function GroupDetail({ line, items, batch }: { line: ProfitLine; items: Item[]; batch?: Batch }) {
  const comp = costComposition(items);
  const asked = askingRecord(items);
  const stats = salesStats(items);
  return (
    <div className="stack">
      <div className="row row--wrap" style={{ gap: 18 }}>
        <span className="subtle" title="Cost composition">
          bases <MoneyText divine={comp.base} /> · materials <MoneyText divine={comp.materials} />
          {comp.baseShare !== undefined && (
            <span className="dim"> ({Math.round(comp.baseShare * 100)}% bases)</span>
          )}
        </span>
        {line.scrapped > 0 && (
          <span className="subtle" title="Cost of the scrapped items — already inside the loss">
            {line.scrapped} scrapped · lost <MoneyText divine={line.scrappedCost} tone="loss" />
          </span>
        )}
        {asked && (
          <span
            className="subtle"
            title="Each sale against the price first asked for it, averaged over the items that had one"
          >
            sold at {Math.round(asked.avgShare * 100)}% of the first asking price on average (
            {asked.count} item{asked.count === 1 ? "" : "s"}, {asked.near} within 10%)
          </span>
        )}
        {batch && (
          <a className="btn btn--sm" href={href({ view: "batch", batchId: batch.id })}>
            Open batch
          </a>
        )}
      </div>
      {stats && <SalesLine stats={stats} />}
      <ScoreDistribution items={items} />
      <ItemTable items={items} />
    </div>
  );
}
