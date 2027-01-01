// The summary's first view: one league's tiles, and its profit by day, batch, craft, variant or week.

import { type ReactNode, useMemo } from "react";
import type { Item } from "@/domain/batch";
import { usePriceNow } from "@/features/repricing/useSlide";
import { Empty, Panel, Tabs } from "@/ui/primitives";
import { useSort } from "@/ui/sort";
import { useRemembered } from "@/ui/useRemembered";
import { useOpenRows, VirtualList } from "@/ui/VirtualList";
import { GroupRow } from "./GroupRow";
import { GROUPING_NAME, type Grouping, groupKey, labelFor, weekday } from "./grouping";
import { ProfitChart } from "./ProfitChart";
import { bucketBy, summarize } from "./profit";
import { GROUP_SORTERS, type SummaryGroup, SummaryHeader } from "./SummaryColumns";
import type { Names } from "./SummaryPage";
import { SummaryTiles } from "./SummaryTiles";

const TABS = Object.entries(GROUPING_NAME).map(([id, label]) => ({ id: id as Grouping, label }));

export function ProfitView({
  items: scoped,
  names,
  controls,
  next,
}: {
  items: Item[];
  names: Names;
  controls?: ReactNode;
  /** What to craft next, between the totals and what they are made of. */
  next?: ReactNode;
}) {
  const [grouping, setGrouping] = useRemembered<Grouping>("summary.grouping", "day");
  const priceNow = usePriceNow();
  const total = useMemo(() => summarize(scoped, priceNow), [scoped, priceNow]);
  const rows = useOpenRows();

  // Default order: calendar for day and week, batch number, else most profit first.
  const groups = useMemo(() => {
    const number = (key: string) => names.batches.get(key)?.number;
    const rows = [...bucketBy(scoped, (i) => groupKey(grouping, i))].map(
      ([key, items]): SummaryGroup => {
        const label = labelFor(grouping, key, names.crafts, names.variants, names.batches);
        return {
          key,
          items,
          line: summarize(items, priceNow),
          label,
          name:
            grouping === "day" || grouping === "week"
              ? key
              : grouping === "batch"
                ? number(key)
                : label,
        };
      },
    );
    if (grouping === "week" || grouping === "day") rows.sort((a, b) => b.key.localeCompare(a.key));
    else if (grouping === "batch") rows.sort((a, b) => (number(b.key) ?? 0) - (number(a.key) ?? 0));
    else rows.sort((a, b) => b.line.profit - a.line.profit);
    return rows;
  }, [scoped, grouping, names, priceNow]);

  const losses = groups.filter((g) => g.line.profit < 0).length;
  const { sorted, sort, toggle } = useSort(groups, GROUP_SORTERS);

  return (
    <>
      <SummaryTiles total={total} losses={losses} groups={groups.length} />
      {next}
      <Panel flourish title="Profit by" right={controls}>
        <Tabs<Grouping> value={grouping} onChange={setGrouping} tabs={TABS} />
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
              batch={grouping === "batch" ? names.batches.get(g.key) : undefined}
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
