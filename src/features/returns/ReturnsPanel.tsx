// The summary's returns: what each variant, craft or batch makes per item, per hour of work and per day of waiting.
import { type ReactNode, useMemo } from "react";
import { href } from "@/app/router";
import type { Item } from "@/domain/batch";
import { labelFor } from "@/features/summary/grouping";
import { SalesLine } from "@/features/summary/SalesLine";
import type { Names } from "@/features/summary/SummaryPage";
import { MoneyText } from "@/ui/money";
import { Empty, ListRow, Panel, Tabs } from "@/ui/primitives";
import { useSort } from "@/ui/sort";
import { clockText } from "@/ui/time";
import { useRemembered } from "@/ui/useRemembered";
import { useOpenRows, VirtualList } from "@/ui/VirtualList";
import { OverallPanel } from "./OverallPanel";
import {
  type LabelledReturns,
  RETURNS_SORTERS,
  ReturnsCells,
  ReturnsHeader,
} from "./ReturnsColumns";
import { type ReturnsRow, returnsRows } from "./returns";
import { useBatchReturns, useVerdicts } from "./useReturns";
import { VERDICT_BASIS, VerdictReason } from "./VerdictView";

type By = "variant" | "craft" | "batch";
const TABS: Array<{ id: By; label: string }> = [
  { id: "variant", label: "Variant" },
  { id: "craft", label: "Craft" },
  { id: "batch", label: "Batch" },
];

/** `items` are one league's, under the craft filter. */
export function ReturnsPanel({
  items,
  names,
  controls,
}: {
  items: Item[];
  names: Names;
  controls?: ReactNode;
}) {
  const [by, setBy] = useRemembered<By>("summary.returns", "variant");
  const returns = useBatchReturns(items, names.batches);
  const verdicts = useVerdicts(returns);
  const open = useOpenRows();
  // Batches newest first; variants and crafts by what an hour of them makes.
  const rows = useMemo(() => {
    const keyOf = { variant: "variantId", craft: "craftId", batch: "id" } as const;
    return returnsRows(returns, (b) => b[keyOf[by]])
      .map((row): LabelledReturns => {
        const label = labelFor(by, row.key, names.crafts, names.variants, names.batches);
        return {
          row,
          label,
          name: by === "batch" ? names.batches.get(row.key)?.number : label,
          verdict: by === "variant" ? verdicts.get(row.key) : undefined,
        };
      })
      .sort((a, b) =>
        by === "batch"
          ? Number(b.name ?? 0) - Number(a.name ?? 0)
          : (b.row.perHour ?? -Infinity) - (a.row.perHour ?? -Infinity),
      );
  }, [returns, verdicts, by, names]);
  const { sorted, sort, toggle } = useSort(rows, RETURNS_SORTERS);
  const next = by === "variant";

  return (
    <>
      <OverallPanel returns={returns} controls={controls} />
      <Panel flourish title="Returns by">
        <Tabs<By> value={by} onChange={setBy} tabs={TABS} />
        {rows.length === 0 ? (
          <Empty title="Nothing to compare yet">
            A batch counts from its first asking price or sale.
          </Empty>
        ) : (
          <ReturnsHeader
            name={TABS.find((t) => t.id === by)?.label ?? ""}
            next={next}
            sort={sort}
            onSort={toggle}
          />
        )}
        <VirtualList
          items={sorted}
          getKey={keyOfRow}
          estimateSize={42}
          gap={4}
          renderItem={(r) => (
            <ListRow
              open={open.isOpen(`${by}:${r.row.key}`)}
              onToggle={() => open.toggle(`${by}:${r.row.key}`)}
              detail={<ReturnsDetail r={r} by={by} names={names} />}
            >
              <ReturnsCells r={r} next={next} />
            </ListRow>
          )}
        />
      </Panel>
    </>
  );
}

const keyOfRow = (r: LabelledReturns) => r.row.key;

/** The verdict's reason, a typical batch, what the sales were like, and the whole wait. */
function ReturnsDetail({ r, by, names }: { r: LabelledReturns; by: By; names: Names }) {
  const { row, verdict } = r;
  const { typical } = row;
  const craftId = names.variants.get(row.key)?.craftId;
  return (
    <div className="stack" style={{ gap: 6 }}>
      {verdict && (
        <div title={`${VERDICT_BASIS}; the figures above are over all of them`}>
          <span className="label">Next</span> <VerdictReason verdict={verdict} />
        </div>
      )}
      <div className="subtle">
        {by === "batch" ? "This batch" : "A typical batch"}: <MoneyText divine={typical.cost} /> in,{" "}
        <MoneyText divine={typical.makes} signed tone="auto" />
        {typical.ms > 0 && <>, {clockText(typical.ms)} of work</>}
        {row.batches.length > 1 && <> (the middle of {row.batches.length})</>}
      </div>
      {row.stats && <SalesLine stats={row.stats} />}
      <WaitLine row={row} />
      {row.forSale > 0 && (
        <div className="subtle">
          {row.forSale} for sale, counted at the low end of what they would go for now
          {row.unpriced > 0 && <>; {row.unpriced} of them have no price yet and count as cost</>}
        </div>
      )}
      <div>
        {by === "variant" && craftId && (
          <a
            className="btn btn--sm"
            href={href({ view: "craft", craftId, tab: "variants", focus: row.key })}
          >
            Open variant
          </a>
        )}
        {by === "batch" && (
          <a className="btn btn--sm" href={href({ view: "batch", batchId: row.key })}>
            Open batch
          </a>
        )}
      </div>
    </div>
  );
}

const WAITS = ["12 hours", "a day", "3 days", "a week"];

function WaitLine({ row }: { row: ReturnsRow }) {
  const read = row.inHand.flatMap((n, i) => (n === undefined ? [] : [{ n, after: WAITS[i] }]));
  if (read.length === 0) return null;
  return (
    <div className="subtle">
      In hand per item, its cost already out:{" "}
      {read.map(({ n, after }, i) => (
        <span key={after}>
          {i > 0 && " · "}
          <MoneyText divine={n} signed tone="auto" /> after {after}
        </span>
      ))}
    </div>
  );
}
