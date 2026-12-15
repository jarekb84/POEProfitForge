// Settings → Projections: the low end of every projected range, as a share of the asking price.
import { useMemo } from "react";
import { useAllItems } from "@/features/items/item.repo";
import { askingRecord } from "@/features/summary/expectations";
import {
  DEFAULT_FLOOR_PCT,
  setProjectionFloorPct,
  useProjectionFloor,
} from "@/features/summary/projectionFloor";
import { NumberField } from "@/ui/inputs";
import { Panel } from "@/ui/primitives";

/**
 * One number. Beside it, what the sales so far actually fetched against
 * their first asking price, the figure to tune it by.
 */
export function ProjectionsPanel() {
  const pct = Math.round(useProjectionFloor() * 100);
  const items = useAllItems();
  const record = useMemo(() => (items ? askingRecord(items) : undefined), [items]);
  return (
    <Panel title="Projections">
      <div className="stack">
        <span className="row" style={{ gap: 8 }}>
          Low end at
          <NumberField
            value={pct}
            min={0}
            step={5}
            width={64}
            suffix="%"
            title="0 to 100; empty restores 50"
            onCommit={(v) => void setProjectionFloorPct(v ?? DEFAULT_FLOOR_PCT)}
          />
          of the asking price
        </span>
        <p className="subtle" style={{ margin: 0, fontSize: 12.5 }}>
          A projected profit (the summary's Projected tile, a batch's pill and header) is a range:
          the low end if items sell at this share of their asking price, the high end if they sell
          at it. What the items cost counts in full at both ends.
          {record && (
            <>
              {" "}
              So far, {record.count} sale{record.count === 1 ? "" : "s"} fetched{" "}
              {Math.round(record.avgShare * 100)}% of the first asking price on average.
            </>
          )}
        </p>
      </div>
    </Panel>
  );
}
