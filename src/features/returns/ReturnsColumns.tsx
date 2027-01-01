/** The returns table's columns: one header over the list, the same grid in every row. */
import type { ReactNode } from "react";
import { columnAmountText, DIVINE } from "@/domain/money";
import { CurrencyIcon } from "@/ui/primitives";
import { type Sorters, SortHeader, type SortState, type SortValue } from "@/ui/sort";
import { ENOUGH_SALES, type ReturnsRow } from "./returns";
import { VERDICT_BASIS, VerdictMark } from "./VerdictView";
import type { Verdict } from "./verdict";

export interface LabelledReturns {
  row: ReturnsRow;
  label: string;
  /** What the first column sorts by: the batch number where there is one, else the label. */
  name: SortValue;
  /** A variant's; other groupings have none. */
  verdict?: Verdict;
}

export type ReturnsColumn =
  | "name"
  | "sold"
  | "perItem"
  | "usual"
  | "topTenth"
  | "perHour"
  | "h12"
  | "d1"
  | "d3"
  | "d7"
  | "next";

const HAND: Array<{ column: ReturnsColumn; label: string; said: string; end?: boolean }> = [
  { column: "h12", label: "12h", said: "12 hours", end: true },
  { column: "d1", label: "1d", said: "a day" },
  { column: "d3", label: "3d", said: "3 days" },
  { column: "d7", label: "7d", said: "a week", end: true },
];

const NEXT_ORDER = ["ready", "selling", "bench", "early", "losing"];

export const RETURNS_SORTERS: Sorters<LabelledReturns, ReturnsColumn> = {
  name: (r) => r.name,
  sold: (r) => r.row.sold / r.row.items,
  perItem: (r) => r.row.perItem,
  usual: (r) => r.row.stats?.usual,
  topTenth: (r) => r.row.stats?.topTenth,
  perHour: (r) => r.row.perHour,
  h12: (r) => r.row.inHand[0],
  d1: (r) => r.row.inHand[1],
  d3: (r) => r.row.inHand[2],
  d7: (r) => r.row.inHand[3],
  // Highest first opens on what is ready.
  next: (r) => (r.verdict ? -NEXT_ORDER.indexOf(r.verdict.state) : undefined),
};

const gridClass = (next: boolean, early = false) =>
  `sumgrid retgrid ${next ? "" : "retgrid--plain"} ${early ? "retgrid--early" : ""}`;

export function ReturnsHeader({
  name,
  next,
  sort,
  onSort,
}: {
  /** The first column's heading: "Variant", "Batch"… */
  name: string;
  /** Whether the rows carry a verdict. */
  next: boolean;
  sort: SortState<ReturnsColumn> | undefined;
  onSort: (column: ReturnsColumn) => void;
}) {
  const head = { sort, onSort };
  return (
    <div className="sumhead">
      <span className="sumhead__chev" />
      <div className={gridClass(next)}>
        <span className="row" style={{ gap: 6 }}>
          <SortHeader label={name} column="name" {...head} />
          <span
            className="row dim"
            style={{ gap: 3, textTransform: "none" }}
            title="Every figure is in divines"
          >
            in <CurrencyIcon currency={DIVINE} size={14} />
          </span>
        </span>
        <span className="r retgrid__sold">
          <SortHeader
            label="Sold"
            column="sold"
            title="Sold, of all the items; sorts by the share"
            {...head}
          />
        </span>
        <span className="r">
          <SortHeader
            label="An item"
            column="perItem"
            title="Average profit per item. Sold items at their sale; stock for sale at the low end of what it would go for now (Settings → Projections); scrapped and unpriced ones as their cost"
            {...head}
          />
        </span>
        <span className="r retgrid__spread">
          <SortHeader
            label="Usual"
            column="usual"
            title="The middle sale's profit: half made more. Far under the average, a few hits carry the craft"
            {...head}
          />
        </span>
        <span className="r retgrid__spread">
          <SortHeader
            label="A hit"
            column="topTenth"
            title="What a good sale makes: one in ten made more than this"
            {...head}
          />
        </span>
        <span className="r">
          <SortHeader
            label="An hour"
            column="perHour"
            title="Profit per hour of work: buying, crafting and pricing, breaks over 20 minutes left out"
            {...head}
          />
        </span>
        <span className="retgrid__hand">
          <span
            className="retgrid__over"
            title="Average profit per item so long after listing, every item's cost already out: below zero, the money isn't back yet"
          >
            in hand per item after
          </span>
          {HAND.map((h) => (
            <span key={h.column} className={`r ${h.end ? "retgrid__end" : ""}`}>
              <SortHeader
                label={h.label}
                column={h.column}
                title={`Profit in hand per item ${h.said} after listing`}
                {...head}
              />
            </span>
          ))}
        </span>
        {next && (
          <span className="retgrid__next">
            <SortHeader
              label="Next"
              column="next"
              title={`Is another batch worth starting now? ${VERDICT_BASIS}; open the row for why`}
              {...head}
            />
          </span>
        )}
      </div>
    </div>
  );
}

/** A figure in divines, the heading saying so; a dash where there is too little to go by. */
function Figure({ n, strong, tone }: { n: number | undefined; strong?: boolean; tone?: boolean }) {
  if (n === undefined) return <span className="dim">—</span>;
  const text = columnAmountText(n);
  const classes = [strong && "retgrid__strong", (tone || n < 0) && (n < 0 ? "loss" : "gain")];
  return (
    <span className={classes.filter(Boolean).join(" ")} title={`${n.toFixed(2)} div`}>
      {text}
    </span>
  );
}

export function ReturnsCells({ r, next }: { r: LabelledReturns; next: boolean }): ReactNode {
  const { row, label, verdict } = r;
  return (
    <div className={gridClass(next, row.early)}>
      <span className="lrow__title sumgrid__label" title={label}>
        {label}
      </span>
      <span
        className="r retgrid__sold"
        title={
          row.early ? `Early: under ${ENOUGH_SALES} sales, so these figures may be luck` : undefined
        }
      >
        {row.sold}
        <span className="dim">/{row.items}</span>
      </span>
      <span className="r">
        <Figure n={row.perItem} strong tone />
      </span>
      <span className="r retgrid__spread">
        <Figure n={row.stats?.usual} />
      </span>
      <span className="r retgrid__spread">
        <Figure n={row.stats?.topTenth} />
      </span>
      <span className="r">
        <Figure n={row.perHour} strong tone />
      </span>
      <span className="retgrid__hand">
        {HAND.map((h, i) => (
          <span key={h.column} className={`r ${h.end ? "retgrid__end" : ""}`}>
            <Figure n={row.inHand[i]} />
          </span>
        ))}
      </span>
      {next && (
        <span className="retgrid__next">{verdict && <VerdictMark verdict={verdict} />}</span>
      )}
    </div>
  );
}
