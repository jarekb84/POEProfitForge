// Settings → Projections: how asking prices slide while stock waits, a figure per pace and age, each beside what sales fetched.
import { useMemo } from "react";
import { useAllItems } from "@/features/items/item.repo";
import { type SoldAt, soldByAge } from "@/features/repricing/record";
import {
  AGES,
  DEFAULT_SCHEDULE,
  PACES,
  type Pace,
  type PriceSchedule,
} from "@/features/repricing/schedule";
import { setPriceSchedule, usePriceSchedule, useSlide } from "@/features/repricing/useSlide";
import { NumberField } from "@/ui/inputs";
import { durationText } from "@/ui/time";

/** Fewer sales than this at an age are luck: shown dim. */
const ENOUGH = 5;
const NAME: Record<Pace, string> = { quick: "Cheap", usual: "Most", slow: "Dear" };

export function PriceScheduleTable() {
  const schedule = usePriceSchedule();
  const slide = useSlide();
  const items = useAllItems();
  const sold = useMemo(() => soldByAge(items ?? [], slide.paceOf), [items, slide]);
  const change = (o: Partial<PriceSchedule>) => void setPriceSchedule({ ...schedule, ...o });
  const setShare = (pace: Pace, i: number, pct: number | undefined) =>
    change({
      shares: {
        ...schedule.shares,
        [pace]: schedule.shares[pace].with(i, pct ?? DEFAULT_SCHEDULE.shares[pace][i] ?? 1),
      },
    });
  const limit = (key: "quickUnder" | "slowFrom", title: string) => (
    <NumberField
      value={schedule[key]}
      min={0}
      width={52}
      title={title}
      onCommit={(v) => change({ [key]: v ?? DEFAULT_SCHEDULE[key] })}
    />
  );
  const who: Record<Pace, React.ReactNode> = {
    quick: (
      <>
        under {limit("quickUnder", "Divines; empty restores 2")} div
        <span title="A cheap item that grades in the top third of its variant slides like most">
          and not graded high
        </span>
      </>
    ),
    usual: "the rest",
    slow: <>from {limit("slowFrom", "Divines; empty restores 20")} div</>,
  };

  return (
    <div className="schedule">
      <table className="schedule__table">
        <thead>
          <tr>
            <th>% of the asking price after</th>
            {AGES.map((h) => (
              <th key={h} className="r">
                {h < 24 ? `${h}h` : durationText(h / 24).replace(".0", "")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PACES.map((pace) => (
            <tr key={pace}>
              <td>
                <span className="row row--wrap schedule__who">
                  <b>{NAME[pace]}</b>
                  {who[pace]}
                </span>
              </td>
              {AGES.map((h, i) => (
                <td key={h} className="r">
                  <NumberField
                    value={schedule.shares[pace][i]}
                    min={1}
                    step={5}
                    width={46}
                    title={`Empty restores ${DEFAULT_SCHEDULE.shares[pace][i]}%`}
                    onCommit={(v) => setShare(pace, i, v)}
                  />
                  <Sold at={sold[pace][i]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="subtle" style={{ margin: 0, fontSize: 12.5 }}>
        Under each figure: what your sales around that age fetched of their first asking price, and
        how many there were. Projections and the suggested cuts (Inventory, Reprice) both follow
        these. Once you cut prices as suggested, the shares will repeat the table; the counts still
        say at which age things sell.{" "}
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => void setPriceSchedule(undefined)}
        >
          Restore all
        </button>
      </p>
    </div>
  );
}

function Sold({ at }: { at: SoldAt | undefined }) {
  if (at?.share === undefined) return <div className="schedule__sold dim">—</div>;
  return (
    <div
      className={`schedule__sold ${at.sales < ENOUGH ? "dim" : ""}`}
      title={`${at.sales} sale${at.sales === 1 ? "" : "s"}; the middle one fetched this`}
    >
      {Math.round(at.share * 100)}% <span className="dim">×{at.sales}</span>
    </div>
  );
}
