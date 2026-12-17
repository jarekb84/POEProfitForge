// A timing table: per row (a batch, or a group of them) the typical batch's time in each phase, per item, and all told.
import type { ReactNode } from "react";
import { clockText } from "@/ui/time";
import { VirtualList } from "@/ui/VirtualList";
import { PHASES, type Phase, type TimeRow } from "./phases";

const PHASE_NAME: Record<Phase, string> = {
  acquire: "Buying",
  craft: "Crafting",
  price: "Pricing",
};
const COLUMNS = 8;

export interface LabelledRow {
  row: TimeRow;
  label: ReactNode;
}

const keyOf = (r: LabelledRow) => r.row.key;

/**
 * `rows` grows with the batches, so it is virtual; `overall`, when given,
 * is a last row reading every batch above as one group. A row of one
 * batch shows that batch's times; a group's are its median batch.
 */
export function TimingTable({
  name,
  rows,
  overall,
}: {
  /** The first column's heading: "Batch", "Variant", "Day"… */
  name: string;
  rows: LabelledRow[];
  overall?: LabelledRow;
}) {
  return (
    <table className="table table--compact">
      <thead>
        <tr>
          <th>{name}</th>
          <th className="r" title="Batches worked on">
            Batches
          </th>
          <th className="r">Items</th>
          {PHASES.map((p) => (
            <th key={p} className="r" title={`${PHASE_NAME[p]}: a typical batch (the median)`}>
              {PHASE_NAME[p]}
            </th>
          ))}
          <th className="r" title="A typical batch, every phase (the median)">
            Per batch
          </th>
          <th className="r" title="A typical batch's time over its items (the median)">
            Per item
          </th>
          <th className="r" title="Every batch's worked time added up">
            All told
          </th>
        </tr>
      </thead>
      <VirtualList
        table={{ columns: COLUMNS }}
        items={rows}
        getKey={keyOf}
        estimateSize={33}
        renderItem={(r) => <Row r={r} />}
      />
      {overall && (
        <tbody>
          <Row r={overall} strong />
        </tbody>
      )}
    </table>
  );
}

function Row({ r, strong = false }: { r: LabelledRow; strong?: boolean }) {
  const { row } = r;
  const cell = (ms: number) => (ms > 0 ? clockText(ms) : <span className="dim">—</span>);
  return (
    <tr className={strong ? "timing__overall" : undefined}>
      <td>{r.label}</td>
      <td className="r">{row.batches}</td>
      <td className="r">{row.items}</td>
      {PHASES.map((p) => (
        <td key={p} className="r">
          {cell(row.typical[p])}
        </td>
      ))}
      <td className="r">
        <b>{cell(row.typical.total)}</b>
      </td>
      <td className="r">{row.perItem !== undefined ? cell(row.perItem) : "—"}</td>
      <td className="r dim">{cell(row.total)}</td>
    </tr>
  );
}
