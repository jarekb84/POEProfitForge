// Everything crafted, as one: what an hour and an item of it make, and any of those figures day by day or week by week.
import { type ReactNode, useMemo } from "react";
import { columnAmountText, DIVINE } from "@/domain/money";
import { useLowEnd } from "@/features/repricing/useSlide";
import { labelFor, weekday } from "@/features/summary/grouping";
import { type ChartBar, ProfitChart } from "@/features/summary/ProfitChart";
import { CurrencyIcon, Panel, Tabs } from "@/ui/primitives";
import { clockText } from "@/ui/time";
import { useRemembered } from "@/ui/useRemembered";
import { figuresOf, MEASURES, type Measure, periodsOf, soldOf, together } from "./overTime";
import type { BatchReturn } from "./returns";

/** `plot`: what a column of its chart is. */
const SAID: Record<Measure, { label: string; title: string; plot: string }> = {
  perHour: {
    label: "An hour",
    title: "Profit per hour of work: buying, crafting and pricing, breaks over 20 minutes left out",
    plot: "What an hour's work that day makes, over the batches it went into",
  },
  perItem: {
    label: "An item",
    title: "Average profit per item; stock for sale at the low end of what it would go for now",
    plot: "Average profit of the items listed that day",
  },
  usual: {
    label: "Usual",
    title: "The middle sale's profit: half made more",
    plot: "The middle sale of the items listed that day",
  },
  topTenth: {
    label: "A hit",
    title: "What a good sale makes: one in ten made more than this",
    plot: "What one in ten of the items listed that day made more than",
  },
  h12: {
    label: "After 12h",
    title: "Profit in hand per item 12 hours after listing, every item's cost already out",
    plot: "In hand per item 12 hours after listing, for items listed that day",
  },
  d1: {
    label: "After 1d",
    title: "Profit in hand per item a day after listing",
    plot: "In hand per item a day after listing, for items listed that day",
  },
  d3: {
    label: "After 3d",
    title: "Profit in hand per item 3 days after listing",
    plot: "In hand per item 3 days after listing, for items listed that day",
  },
  d7: {
    label: "After 7d",
    title: "Profit in hand per item a week after listing",
    plot: "In hand per item a week after listing, for items listed that day",
  },
};

/** Under this share sold a figure is mostly what the stock is hoped to fetch: drawn fainter. */
const SETTLED = 0.8;
/** The trend: each day with the six before it. */
const TREND_DAYS = 7;
const NO_NAMES = new Map();

export function OverallPanel({
  returns,
  controls,
}: {
  returns: BatchReturn[];
  controls?: ReactNode;
}) {
  const [measure, setMeasure] = useRemembered<Measure>("summary.overall", "perHour");
  const [by, setBy] = useRemembered<"day" | "week">("summary.overall.by", "day");
  const lowEnd = useLowEnd();
  const periods = useMemo(() => periodsOf(returns, by), [returns, by]);
  const all = useMemo(() => together(periods), [periods]);
  const total = useMemo(() => figuresOf(all, lowEnd), [all, lowEnd]);
  const bars = useMemo(
    () =>
      periods.map((p, i): ChartBar => {
        const { sold, of } = soldOf(p, measure);
        const week = together(periods.slice(Math.max(0, i + 1 - TREND_DAYS), i + 1));
        return {
          key: p.key,
          label: labelFor(by, p.key, NO_NAMES, NO_NAMES, NO_NAMES),
          tick: by === "day" ? weekday(p.key) : undefined,
          value: figuresOf(p, lowEnd)[measure],
          trend: by === "day" ? figuresOf(week, lowEnd)[measure] : undefined,
          soft: sold < of * SETTLED,
          note: (
            <div className="subtle">
              {p.ms > 0 && <div>{clockText(p.ms)} worked</div>}
              {of > 0 && (
                <div>
                  {sold} of {of} sold
                </div>
              )}
            </div>
          ),
        };
      }),
    [periods, lowEnd, measure, by],
  );
  if (periods.length === 0) return null;

  return (
    <Panel
      title={
        <>
          Overall <CurrencyIcon currency={DIVINE} size={16} />
        </>
      }
      right={controls}
    >
      <div className="overall">
        {MEASURES.map((m) => {
          const n = total[m];
          return (
            <button
              key={m}
              type="button"
              className={`overall__figure ${m === measure ? "overall__figure--on" : ""}`}
              aria-pressed={m === measure}
              title={`${SAID[m].title}. Click to plot it`}
              onClick={() => setMeasure(m)}
            >
              <span className="label">{SAID[m].label}</span>
              {n === undefined ? <span className="dim">—</span> : columnAmountText(n)}
            </button>
          );
        })}
      </div>
      <Tabs<"day" | "week">
        value={by}
        onChange={setBy}
        tabs={[
          { id: "day", label: "Day" },
          { id: "week", label: "Week" },
        ]}
      />
      <ProfitChart bars={bars} />
      <div className="kbd-hint">
        {by === "day" ? SAID[measure].plot : SAID[measure].plot.replaceAll("that day", "that week")}
        . Fainter: under {SETTLED * 100}% sold, so it will still move.
        {by === "day" && (
          <>
            {" "}
            <i className="overall__key" />
            the last {TREND_DAYS} days together
          </>
        )}
      </div>
    </Panel>
  );
}
