// A variant's time spent, folded under its batches: each batch's phases, and the typical batch.
import { useMemo, useState } from "react";
import type { Batch } from "@/domain/entities";
import { IconChevron } from "@/ui/icons";
import { clockText } from "@/ui/time";
import { timeOverall, timeRows } from "./phases";
import { TimingTable } from "./TimingTable";
import { useBatchTimes } from "./useBatchTimes";

/** Folded on every visit; the folded line says what a typical batch takes. Absent with no worked time. */
export function VariantTiming({ batches }: { batches: Batch[] }) {
  const [open, setOpen] = useState(false);
  const times = useBatchTimes(batches);
  const { rows, overall } = useMemo(() => {
    const number = new Map(times.map((t) => [t.batch.id, t.batch]));
    const rows = timeRows(times, (b) => b.id)
      .map((row) => ({ row, batch: number.get(row.key) }))
      .sort((a, b) => (b.batch?.number ?? 0) - (a.batch?.number ?? 0))
      .map(({ row, batch }) => ({
        row,
        label: batch ? `#${batch.number}${batch.label ? ` — ${batch.label}` : ""}` : "?",
      }));
    return { rows, overall: timeOverall(times) };
  }, [times]);
  if (!overall) return null;

  return (
    <div className="stack" style={{ gap: 6 }}>
      <button
        type="button"
        className="panel-toggle label"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        title="Worked time from what was recorded and when; gaps over 20 minutes are breaks"
      >
        <IconChevron /> Time spent
        <span className="dim" style={{ textTransform: "none", letterSpacing: 0 }}>
          a typical batch {clockText(overall.typical.total)}
          {overall.perItem !== undefined && `, ${clockText(overall.perItem)} an item`}
        </span>
      </button>
      {open && (
        <TimingTable
          name="Batch"
          rows={rows}
          overall={rows.length > 1 ? { row: overall, label: "Typical" } : undefined}
        />
      )}
    </div>
  );
}
