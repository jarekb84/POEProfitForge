import { Fragment, useMemo, useState } from "react";
import type { Batch, Craft, Item, Variant } from "@/domain/entities";
import { useCrafts } from "@/features/crafts/craft.repo";
import { itemsByLeague } from "@/features/league/league";
import { useViewedData } from "@/features/league/lens";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { useAllVariants } from "@/features/variants/variant.repo";
import { MoneyText } from "@/ui/money";
import { Empty, LeagueHeading, PageTitle, Panel, Tabs } from "@/ui/primitives";
import { useSort } from "@/ui/sort";
import { useOpenRows, VirtualList } from "@/ui/VirtualList";
import { GroupRow } from "./GroupRow";
import { ProfitChart } from "./ProfitChart";
import { bucketBy, dayKey, itemWhen, summarize, weekKey } from "./profit";
import { formatDays, GROUP_SORTERS, type SummaryGroup, SummaryHeader } from "./SummaryColumns";

type Grouping = "day" | "batch" | "craft" | "variant" | "week";

export function SummaryPage({ craftId }: { craftId?: string }) {
  // The lens decides the league. Under "All leagues" every section below is
  // one league's figures; there is deliberately no grand total across them.
  const { items, batches, viewing, all } = useViewedData();
  const crafts = useCrafts();
  const variants = useAllVariants();
  const [grouping, setGrouping] = useState<Grouping>("day");
  const [filterCraft, setFilterCraft] = useState(craftId ?? "");

  const scoped = useMemo(
    () => (items ?? []).filter((i) => !filterCraft || i.craftId === filterCraft),
    [items, filterCraft],
  );
  const sections = useMemo(
    () =>
      all
        ? [...itemsByLeague(scoped, batches ?? [])]
        : viewing
          ? [[viewing, scoped] as [string, Item[]]]
          : [],
    [all, viewing, scoped, batches],
  );

  const craftById = useMemo(() => new Map((crafts ?? []).map((c) => [c.id, c])), [crafts]);
  const variantById = useMemo(() => new Map((variants ?? []).map((v) => [v.id, v])), [variants]);
  const batchById = useMemo(() => new Map((batches ?? []).map((b) => [b.id, b])), [batches]);

  const controls = (
    <span className="row" style={{ gap: 12 }}>
      <select
        className="input input--sm"
        value={filterCraft}
        onChange={(e) => setFilterCraft(e.target.value)}
      >
        <option value="">All crafts</option>
        {(crafts ?? []).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </span>
  );
  const groupingTabs = (
    <Tabs<Grouping>
      value={grouping}
      onChange={setGrouping}
      tabs={Object.entries(GROUPING_NAME).map(([id, label]) => ({ id: id as Grouping, label }))}
    />
  );

  return (
    <>
      <PageTitle right={<PriceStrip />}>Summary</PageTitle>
      {all && (
        <div className="row row--between mb">
          {groupingTabs}
          {controls}
        </div>
      )}
      {all && sections.length === 0 && <Empty title="Nothing to report yet" />}
      {sections.map(([league, list]) => (
        <Fragment key={league}>
          {all && <LeagueHeading league={league} />}
          <LeagueSummary
            items={list}
            grouping={grouping}
            craftById={craftById}
            variantById={variantById}
            batchById={batchById}
            controls={all ? undefined : controls}
            groupingTabs={all ? undefined : groupingTabs}
          />
        </Fragment>
      ))}
    </>
  );
}

/** One league's tiles, chart and grouped rows. Never receives items from two leagues. */
function LeagueSummary({
  items: scoped,
  grouping,
  craftById,
  variantById,
  batchById,
  controls,
  groupingTabs,
}: {
  items: Item[];
  grouping: Grouping;
  craftById: Map<string, Craft>;
  variantById: Map<string, Variant>;
  batchById: Map<string, Batch>;
  /** Page-level controls, rendered inside the panel when there is a single section. */
  controls?: React.ReactNode;
  groupingTabs?: React.ReactNode;
}) {
  const total = useMemo(() => summarize(scoped), [scoped]);
  const rows = useOpenRows();

  // Default order: calendar for day and week, batch number, else most profit first.
  const groups = useMemo(() => {
    const rows = [...bucketBy(scoped, (i) => groupKey(grouping, i))].map(
      ([key, items]): SummaryGroup => {
        const label = labelFor(grouping, key, craftById, variantById, batchById);
        return {
          key,
          items,
          line: summarize(items),
          label,
          name:
            grouping === "day" || grouping === "week"
              ? key
              : grouping === "batch"
                ? batchById.get(key)?.number
                : label,
        };
      },
    );
    if (grouping === "week" || grouping === "day") rows.sort((a, b) => b.key.localeCompare(a.key));
    else if (grouping === "batch")
      rows.sort(
        (a, b) => (batchById.get(b.key)?.number ?? 0) - (batchById.get(a.key)?.number ?? 0),
      );
    else rows.sort((a, b) => b.line.profit - a.line.profit);
    return rows;
  }, [scoped, grouping, craftById, variantById, batchById]);

  const losses = groups.filter((g) => g.line.profit < 0).length;
  const { sorted, sort, toggle } = useSort(groups, GROUP_SORTERS);

  return (
    <>
      <div className="tiles mb" style={{ marginBottom: 16 }}>
        <Tile label="Revenue" divine={total.revenue} sub={`${total.sold} sold`} />
        <Tile
          label="Cost"
          divine={total.cost}
          sub={
            <>
              bases <MoneyText divine={total.baseCost} /> · materials{" "}
              <MoneyText divine={total.craftCost} />
            </>
          }
        />
        <Tile
          label={total.profit >= 0 ? "Profit" : "Loss"}
          divine={total.profit}
          tone={total.profit >= 0 ? "gain" : "loss"}
          signed
          sub={total.multiple !== undefined ? `${total.multiple.toFixed(2)}× cost` : undefined}
        />
        <Tile
          label="Unsold"
          text={String(total.unsold)}
          sub={
            <>
              {total.unsold > 0 ? (
                <>waiting {formatDays(total.avgUnsoldAgeDays)} on average</>
              ) : (
                "all sold"
              )}
              {total.scrapped > 0 && (
                <>
                  {" "}
                  · {total.scrapped} scrapped, lost{" "}
                  <MoneyText divine={total.scrappedCost} tone="loss" />
                </>
              )}
            </>
          }
        />
        {losses > 0 && (
          <Tile
            label="Losing groups"
            text={String(losses)}
            tone="loss"
            sub={`of ${groups.length}`}
          />
        )}
      </div>

      <Panel flourish title="Profit by" right={controls}>
        {groupingTabs}
        {groups.length === 0 && (
          <Empty title="Nothing to report yet">Sell something and it shows up here.</Empty>
        )}
        {groups.length > 1 && (
          <div className="mb">
            <ProfitChart
              bars={[...groups].reverse().map((g) => ({
                key: g.key,
                label: g.label,
                tick: grouping === "day" ? weekday(g.key) : undefined,
                value: g.line.profit,
              }))}
            />
          </div>
        )}
        {groups.length > 0 && (
          <SummaryHeader name={GROUPING_NAME[grouping]} sort={sort} onSort={toggle} />
        )}
        <VirtualList
          items={sorted}
          getKey={groupKeyOf}
          estimateSize={44}
          gap={4}
          renderItem={(g) => (
            <GroupRow
              label={g.label}
              line={g.line}
              items={g.items}
              batch={grouping === "batch" ? batchById.get(g.key) : undefined}
              open={rows.isOpen(`${grouping}:${g.key}`)}
              onToggle={() => rows.toggle(`${grouping}:${g.key}`)}
            />
          )}
        />
      </Panel>
    </>
  );
}

const groupKeyOf = (g: { key: string }) => g.key;

const GROUPING_NAME: Record<Grouping, string> = {
  day: "Day",
  batch: "Batch",
  craft: "Craft",
  variant: "Variant",
  week: "Week",
};

function groupKey(grouping: Grouping, i: Item): string {
  switch (grouping) {
    case "day":
      return dayKey(itemWhen(i));
    case "batch":
      return i.batchId;
    case "craft":
      return i.craftId;
    case "variant":
      return i.variantId;
    case "week":
      return weekKey(itemWhen(i));
  }
}

function labelFor(
  grouping: Grouping,
  key: string,
  crafts: Map<string, Craft>,
  variants: Map<string, Variant>,
  batches: Map<string, Batch>,
): string {
  switch (grouping) {
    case "batch": {
      const b = batches.get(key);
      const v = b ? variants.get(b.variantId) : undefined;
      const c = b ? crafts.get(b.craftId) : undefined;
      return b
        ? `Batch #${b.number}${b.label ? ` — ${b.label}` : ""} · ${c?.name ?? "?"} · ${v?.name ?? "?"}`
        : "?";
    }
    case "craft":
      return crafts.get(key)?.name ?? "?";
    case "variant": {
      const v = variants.get(key);
      return v ? `${crafts.get(v.craftId)?.name ?? "?"} · ${v.name}` : "?";
    }
    case "week":
      return key;
    case "day":
      return dayLabel(key);
  }
}

const dayFmt = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "short",
  day: "numeric",
});
const dayYearFmt = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});
const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short" });

function dayDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 0, (m ?? 1) - 1, d ?? 1);
}

/** "Wed, Sep 23" — the year only when it is not this one. */
function dayLabel(key: string): string {
  const date = dayDate(key);
  return (date.getFullYear() === new Date().getFullYear() ? dayFmt : dayYearFmt).format(date);
}

/** "Wed" — the chart's axis; the tooltip carries the full date. */
function weekday(key: string): string {
  return weekdayFmt.format(dayDate(key));
}

function Tile({
  label,
  divine,
  text,
  sub,
  tone,
  signed,
}: {
  label: string;
  divine?: number;
  text?: string;
  sub?: React.ReactNode;
  tone?: "gain" | "loss";
  signed?: boolean;
}) {
  return (
    <div className={`tile ${tone ? `tile--${tone}` : ""}`}>
      <div className="tile__label">{label}</div>
      {divine !== undefined ? (
        <MoneyText divine={divine} size="big" tone={tone ?? "none"} signed={signed} />
      ) : (
        <span className={`money money--big ${tone ?? ""}`}>{text}</span>
      )}
      {sub && <div className="tile__sub">{sub}</div>}
    </div>
  );
}
