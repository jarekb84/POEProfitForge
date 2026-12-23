// The summary's time spent: worked time per phase, by variant, craft, batch or day; folded on every visit.
import { useMemo, useState } from "react";
import type { Batch } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { labelFor } from "@/features/summary/grouping";
import { dayKey } from "@/features/summary/profit";
import { IconChevron } from "@/ui/icons";
import { Panel, Tabs } from "@/ui/primitives";
import { clockText } from "@/ui/time";
import { timeOverall, timeRows, timeRowsByDay } from "./phases";
import { type LabelledRow, TimingTable } from "./TimingTable";
import { useBatchTimes } from "./useBatchTimes";

type TimeGrouping = "variant" | "craft" | "batch" | "day";
const GROUPINGS: Array<{ id: TimeGrouping; label: string }> = [
  { id: "variant", label: "By variant" },
  { id: "craft", label: "By craft" },
  { id: "batch", label: "By batch" },
  { id: "day", label: "By day" },
];
const NAME: Record<TimeGrouping, string> = {
  variant: "Variant",
  craft: "Craft",
  batch: "Batch",
  day: "Day",
};

/**
 * How long the work takes: buying, crafting and pricing, a typical batch's
 * (the median, so one odd batch doesn't move it) per variant, craft or
 * batch, or what each day went into. `batches` are one league's.
 */
export function TimingPanel({
  batches,
  crafts,
  variants,
  batchById,
}: {
  batches: Batch[];
  crafts: Map<string, Craft>;
  variants: Map<string, Variant>;
  batchById: Map<string, Batch>;
}) {
  const [open, setOpen] = useState(false);
  const [grouping, setGrouping] = useState<TimeGrouping>("variant");
  const times = useBatchTimes(batches);
  const overall = useMemo(() => timeOverall(times), [times]);
  const rows = useMemo((): LabelledRow[] => {
    if (!open) return [];
    const list =
      grouping === "day"
        ? timeRowsByDay(times, dayKey).sort((a, b) => b.key.localeCompare(a.key))
        : grouping === "batch"
          ? timeRows(times, (b) => b.id).sort(
              (a, b) => (batchById.get(b.key)?.number ?? 0) - (batchById.get(a.key)?.number ?? 0),
            )
          : timeRows(times, (b) => (grouping === "craft" ? b.craftId : b.variantId)).sort(
              (a, b) => b.total - a.total,
            );
    return list.map((row) => ({
      row,
      label: labelFor(grouping, row.key, crafts, variants, batchById),
    }));
  }, [open, grouping, times, crafts, variants, batchById]);
  if (!overall) return null;

  return (
    <Panel
      title={
        <button
          type="button"
          className="panel-toggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <IconChevron /> Time spent
        </button>
      }
      right={
        <span className="subtle">
          {overall.batches} batch{overall.batches === 1 ? "" : "es"} · a typical batch{" "}
          {clockText(overall.typical.total)} · {clockText(overall.total)} in all
        </span>
      }
    >
      {open && (
        <>
          <div className="row row--between row--wrap mb">
            <Tabs<TimeGrouping> value={grouping} onChange={setGrouping} tabs={GROUPINGS} />
          </div>
          <TimingTable
            name={NAME[grouping]}
            rows={rows}
            overall={{ row: overall, label: "Every batch" }}
          />
          <div className="kbd-hint mt">
            Worked out from what was recorded and when; nothing extra is captured. Buying is each
            purchase and the start of crafting; crafting, each material applied and result pasted;
            pricing, each item's first asking price (later cuts are selling). The time before each
            goes to its phase, unless it is over 20 minutes: that was a break. So a batch kept open
            for weeks, or reopened days later, counts only the minutes it was worked in. A group
            shows its median batch, so one odd batch doesn't move it.
          </div>
        </>
      )}
    </Panel>
  );
}
