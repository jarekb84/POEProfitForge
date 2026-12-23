// The summary's restock list: what crafting used over the last day, three days, week and ever, its prices' trend, how many to keep; sortable.
import { useMemo, useState } from "react";
import type { Batch, Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import {
  type CurrencyName,
  currencyAbbrev,
  formatDivine,
  type Rates,
  rateOf,
} from "@/domain/money";
import { ExchangeDrawer } from "@/features/exchange/ExchangeDrawer";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { labelFor } from "@/features/summary/grouping";
import { IconChevron } from "@/ui/icons";
import { MoneyText } from "@/ui/money";
import { CurrencyIcon, Panel, Pill, Tabs } from "@/ui/primitives";
import { Sparkline } from "@/ui/Sparkline";
import { type Sorters, SortHeader, type SortState, sortRows, useSort } from "@/ui/sort";
import { relativeTime } from "@/ui/time";
import { VirtualList } from "@/ui/VirtualList";
import { keepOnHand, type PriceReading, patternOf, readPrice } from "./reading";
import {
  type MaterialUse,
  materialUse,
  USE_WINDOWS,
  type UseGroup,
  type UseGrouping,
} from "./usage";
import { type DailyPoint, usePriceHistories } from "./usePriceHistories";

const GROUPINGS: Array<{ id: UseGrouping; label: string }> = [
  { id: "all", label: "Everything" },
  { id: "craft", label: "By craft" },
  { id: "variant", label: "By variant" },
  { id: "batch", label: "By batch" },
];
const COLUMNS = 8;

type Column = "material" | "day" | "three" | "week" | "all" | "price" | "trend" | "keep";
/** The list opens on what the last three days used: what the next session will want. */
const BY_THREE_DAYS: SortState<Column> = { key: "three", dir: -1 };

/**
 * Going into a session with everything the batch needs, without sitting on
 * a week of something whose price is sliding. Folded on every visit, and
 * low on the page: a planning view, not a resting one.
 * Prices are fetched only while it is open. `items` is one league's.
 */
export function RestockPanel({
  league,
  items,
  crafts,
  variants,
  batches,
}: {
  league: string;
  items: Item[];
  crafts: Map<string, Craft>;
  variants: Map<string, Variant>;
  batches: Map<string, Batch>;
}) {
  // Folded on every visit: open last time is no reason to be open now.
  const [open, setOpen] = useState(false);
  const [grouping, setGrouping] = useState<UseGrouping>("all");
  const [buying, setBuying] = useState<CurrencyName>();
  const groups = useMemo(() => materialUse(items, grouping), [items, grouping]);
  const everything = useMemo(() => materialUse(items, "all")[0]?.uses ?? [], [items]);
  const currencies = useMemo(() => everything.map((u) => u.currency), [everything]);
  const histories = usePriceHistories(league, currencies, open);
  const rates = useLatestSnapshot(league)?.rates;
  const readings = useMemo(() => {
    const out = new Map<CurrencyName, PriceReading>();
    for (const [c, h] of histories) {
      const r = readPrice(h);
      if (r) out.set(c, r);
    }
    return out;
  }, [histories]);
  const sorters = useMemo<Sorters<MaterialUse, Column>>(
    () => ({
      material: (u) => u.currency,
      day: (u) => u.qty[1],
      three: (u) => u.qty[3],
      week: (u) => u.qty[7],
      all: (u) => u.total,
      price: (u) => (rates ? rateOf(rates, u.currency) : undefined),
      trend: (u) => readings.get(u.currency)?.trend.week,
      keep: (u) =>
        keepOnHand(u, histories.get(u.currency) ? readings.get(u.currency) : undefined).qty,
    }),
    [rates, readings, histories],
  );
  // One sort for every group: the rows inside each are ordered by it.
  const { sort, toggle } = useSort(everything, sorters, BY_THREE_DAYS);
  const sortedGroups = useMemo(
    () => groups.map((g) => ({ ...g, uses: sortRows(g.uses, sorters, sort) })),
    [groups, sorters, sort],
  );
  if (everything.length === 0) return null;
  const head = { sort, onSort: toggle };
  const dips = [...readings.values()].filter((r) => r.signal === "dip").length;

  return (
    <Panel
      title={
        <button
          type="button"
          className="panel-toggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <IconChevron /> Restock
        </button>
      }
      right={
        <span className="subtle">
          {everything.length} material{everything.length === 1 ? "" : "s"} used this week
          {dips > 0 && ` · ${dips} at the week's low`}
        </span>
      }
    >
      {open && (
        <>
          <div className="row row--between row--wrap mb">
            <Tabs<UseGrouping> value={grouping} onChange={setGrouping} tabs={GROUPINGS} />
            <span className="subtle" style={{ fontSize: 12 }}>
              What crafting used, and how many to have on hand before the next session. A row opens
              the exchange.
            </span>
          </div>
          <table className="table table--compact restock">
            <thead>
              <tr>
                <th>
                  <SortHeader label="Material" column="material" {...head} />
                </th>
                <th className="r">
                  <SortHeader
                    label="Day"
                    column="day"
                    title="Units used in the last 24 hours"
                    {...head}
                  />
                </th>
                <th className="r">
                  <SortHeader
                    label="3 days"
                    column="three"
                    title="Units used in the last 72 hours"
                    {...head}
                  />
                </th>
                <th className="r">
                  <SortHeader
                    label="Week"
                    column="week"
                    title="Units used in the last 7 days"
                    {...head}
                  />
                </th>
                <th className="r">
                  <SortHeader label="All" column="all" title="Units used ever" {...head} />
                </th>
                <th className="r">
                  <SortHeader label="Price" column="price" {...head} />
                </th>
                <th>
                  <SortHeader
                    label="Trend"
                    column="trend"
                    title="poe.ninja's price over the last week, and its change over a day, a week and a month; sorts by the week's change"
                    {...head}
                  />
                </th>
                <th className="r">
                  <SortHeader
                    label="Keep"
                    column="keep"
                    title="How many to have on hand before the next session"
                    {...head}
                  />
                </th>
              </tr>
            </thead>
            <VirtualList
              table={{ columns: COLUMNS }}
              items={sortedGroups}
              getKey={groupKey}
              estimateSize={33 * 4}
              renderItem={(g) => (
                <>
                  {grouping !== "all" && (
                    <tr className="restock__group">
                      <td colSpan={COLUMNS}>
                        {labelFor(grouping, g.key, crafts, variants, batches)}
                        <span className="dim"> · last used {relativeTime(g.lastAt)}</span>
                      </td>
                    </tr>
                  )}
                  {g.uses.map((u) => (
                    <RestockRow
                      key={u.currency}
                      use={u}
                      history={histories.get(u.currency)}
                      reading={readings.get(u.currency)}
                      rates={rates}
                      onBuy={() => setBuying(u.currency)}
                    />
                  ))}
                </>
              )}
            />
          </table>
          <div className="kbd-hint mt">
            <WeekdayLine
              readings={readings}
              days={Math.max(0, ...[...histories.values()].map((h) => h.length))}
            />{" "}
            Keep: a crafting day's worth (the week's use over the days it was used on), never under
            the biggest batch this week; three days' worth at the week's low; only the next batch
            while the price falls (10% over the week, or 20% over the month).
          </div>
        </>
      )}
      {buying && <ExchangeDrawer item={buying} onClose={() => setBuying(undefined)} />}
    </Panel>
  );
}

const groupKey = (g: UseGroup) => g.key;

const SIGNAL_PILL = {
  falling: { tone: "loss", text: "falling" },
  dip: { tone: "gold", text: "week's low" },
  rising: { tone: "warn", text: "rising" },
} as const;

function RestockRow({
  use: u,
  history,
  reading,
  rates,
  onBuy,
}: {
  use: MaterialUse;
  history: DailyPoint[] | undefined;
  reading: PriceReading | undefined;
  rates: Rates | undefined;
  onBuy: () => void;
}) {
  const keep = keepOnHand(u, history ? reading : undefined);
  const price = rates ? rateOf(rates, u.currency) : undefined;
  const pill = reading && reading.signal !== "steady" ? SIGNAL_PILL[reading.signal] : undefined;
  const format = (n: number) => {
    const f = formatDivine(n, rates);
    return `${f.text} ${currencyAbbrev(f.currency)}`;
  };
  return (
    <tr className="restock__row" onClick={onBuy} title={`Buy ${u.currency} on the exchange`}>
      <td>
        <span className="row" style={{ gap: 6 }}>
          <CurrencyIcon currency={u.currency} size={18} />
          {u.currency}
        </span>
      </td>
      {USE_WINDOWS.map((w) => (
        <td key={w} className={`r ${u.qty[w] === 0 ? "dim" : ""}`}>
          {u.qty[w]}
        </td>
      ))}
      <td className="r dim">{u.total}</td>
      <td className="r">
        <MoneyText divine={price} rates={rates} />
      </td>
      <td>
        {history === undefined ? (
          <span className="dim">…</span>
        ) : (
          <Sparkline points={history} format={format} month />
        )}
      </td>
      <td
        className="r"
        title={[keep.why, reading && weekText(reading, format)].filter(Boolean).join("\n")}
      >
        <span className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
          {pill && (
            <Pill tone={pill.tone} size="xs">
              {pill.text}
            </Pill>
          )}
          <b>{keep.qty}</b>
        </span>
      </td>
    </tr>
  );
}

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });
/** 2026-11-01 was a Sunday: day `d` of the week, by name. */
const weekdayName = (d: number) => WEEKDAY.format(new Date(Date.UTC(2026, 10, 1 + d)));
const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(Math.round(v * 100))}%`;

/** The hover's second line: the week's range, and the weekday pattern when there is one. */
function weekText(r: PriceReading, format: (n: number) => string): string {
  const range = `This week ${format(r.low)} to ${format(r.high)}.`;
  if (!r.weekday) return range;
  const w = r.weekday;
  return w.flat
    ? `${range} No weekday pattern.`
    : `${range} Cheapest on ${weekdayName(w.cheapest)}s (${pct(w.byDay[w.cheapest] ?? 0)}), dearest on ${weekdayName(w.dearest)}s (${pct(w.byDay[w.dearest] ?? 0)}).`;
}

/** Across every material with enough weeks: is there a day of the week to buy on? */
function WeekdayLine({
  readings,
  days,
}: {
  readings: Map<CurrencyName, PriceReading>;
  days: number;
}) {
  const patterns = [...readings.values()].flatMap((r) => (r.weekday ? [r.weekday.byDay] : []));
  if (patterns.length === 0) {
    return days > 0 ? (
      <>A weekday pattern needs about three weeks of prices ({days} days so far).</>
    ) : null;
  }
  const mean = Array.from(
    { length: 7 },
    (_, d) => patterns.reduce((s, p) => s + (p[d] ?? 0), 0) / patterns.length,
  );
  const w = patternOf(mean);
  return w.flat ? (
    <>No weekday pattern across these materials.</>
  ) : (
    <>
      Across these materials, cheapest on {weekdayName(w.cheapest)}s ({pct(mean[w.cheapest] ?? 0)}),
      dearest on {weekdayName(w.dearest)}s ({pct(mean[w.dearest] ?? 0)}).
    </>
  );
}
