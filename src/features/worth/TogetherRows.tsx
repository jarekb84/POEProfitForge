// Modifiers worth more on one item than apart: each pair with how many times over their points count.
import { useState } from "react";
import type { WeightedBuild } from "@/features/pricing/score";
import { IconPlus, IconX } from "@/ui/icons";
import { NumberField } from "@/ui/inputs";
import { isSure, type Weigh } from "./evidence";
import { addTogether, setTogether } from "./worth.repo";
import type { WorthRow } from "./worthRows";

/** A first guess: two good ones make half as much again. */
const TIMES = 1.5;

export function TogetherRows({
  craftId,
  build,
  rows,
  asks,
  sales,
}: {
  craftId: string;
  build: WeightedBuild;
  /** What can be paired: the modifiers with a weight. */
  rows: readonly WorthRow[];
  asks: Weigh;
  sales: Weigh;
}) {
  const [picked, setPicked] = useState<string[]>();
  const pairs = build.worth?.together ?? [];
  const pick = (at: number, ref: string) => {
    const next = [...(picked ?? [])];
    next[at] = ref;
    const [a, b] = next;
    if (!a || !b || a === b) return setPicked(next);
    setPicked(undefined);
    void addTogether(craftId, build.id, { refs: [a, b], times: TIMES });
  };
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div
        className="label"
        title="With both on one item, the points of the two count this many times over"
      >
        Better together
      </div>
      {pairs.map((p) => (
        <div key={p.id} className="row worth__pair">
          <span className="mod">{p.refs.join("  +  ")}</span>
          <NumberField
            value={p.times}
            width={52}
            min={1}
            suffix="×"
            onCommit={(v) => void setTogether(craftId, build.id, p.id, v)}
          />
          {(
            [
              ["listings", asks?.(p.refs)],
              ["sales", sales?.(p.refs)],
            ] as const
          ).map(
            ([what, e]) =>
              e && (
                <span
                  key={what}
                  className={isSure(e) ? "subtle" : "dim"}
                  title={`${e.count} ${what} with both, ${e.without} without${isSure(e) ? "" : ": could be chance"}. At 1 the bonus is right; over 1, too small.`}
                >
                  {what} {e.times.toFixed(2)}×
                </span>
              ),
          )}
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon"
            title="Take the pair out"
            onClick={() => void setTogether(craftId, build.id, p.id, undefined)}
          >
            <IconX />
          </button>
        </div>
      ))}
      {picked ? (
        <div className="row">
          {[0, 1].map((at) => (
            <select
              key={at}
              className="input input--sm"
              aria-label={at === 0 ? "First modifier" : "Second modifier"}
              value={picked[at] ?? ""}
              onChange={(e) => pick(at, e.target.value)}
            >
              <option value="">{at === 0 ? "This modifier…" : "with this one…"}</option>
              {rows.map((r) => (
                <option key={r.ref} value={r.ref}>
                  {r.ref}
                </option>
              ))}
            </select>
          ))}
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setPicked(undefined)}
          >
            Cancel
          </button>
        </div>
      ) : (
        <span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPicked([])}>
            <IconPlus /> Pair
          </button>
        </span>
      )}
    </div>
  );
}
