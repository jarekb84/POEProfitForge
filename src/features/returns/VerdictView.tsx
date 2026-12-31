// A verdict in words: its state as a dot and a word, and the figures it rests on.
import { Fragment, type ReactNode } from "react";
import { MoneyText } from "@/ui/money";
import { clockText } from "@/ui/time";
import { ENOUGH_SALES } from "./returns";
import { type NextState, RECENT_BATCHES, type Verdict } from "./verdict";

const WORD: Record<NextState, string> = {
  ready: "ready",
  selling: "still selling",
  bench: "being made",
  early: "early",
  losing: "not paying",
};

export function VerdictMark({ verdict }: { verdict: Verdict }) {
  return <span className={`verdict verdict--${verdict.state}`}>{WORD[verdict.state]}</span>;
}

/** Why, then what else to know before starting one. */
export function VerdictReason({ verdict: v }: { verdict: Verdict }) {
  const parts = [reason(v), ...caveats(v)];
  return (
    <span>
      {parts.map((p, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one sentence, never reordered
        <Fragment key={i}>
          {i > 0 && " · "}
          {p}
        </Fragment>
      ))}
    </span>
  );
}

function reason(v: Verdict): ReactNode {
  const r = v.recent;
  if (v.state === "bench") return `batch #${v.bench} has no prices yet`;
  if (!r) return "nothing priced yet";
  switch (v.state) {
    case "ready":
      return (
        <>
          {r.perHour !== undefined && (
            <>
              <MoneyText divine={r.perHour} maxDecimals={0} /> an hour ·{" "}
            </>
          )}
          a batch makes <MoneyText divine={v.aBatch} maxDecimals={0} />
          {r.typical.ms > 0 && ` in ${clockText(r.typical.ms)}`}
        </>
      );
    case "selling":
      return (
        <>
          <MoneyText divine={v.toCome} maxDecimals={0} /> still to come · a batch makes{" "}
          <MoneyText divine={v.aBatch} maxDecimals={0} />
        </>
      );
    case "early":
      return `${r.sold} of ${r.items} sold, wait for ${ENOUGH_SALES}`;
    case "losing":
      return (
        <>
          <MoneyText divine={r.perItem} signed /> an item over{" "}
          {r.batches.length === 1 ? "its last batch" : `its last ${r.batches.length} batches`}
          {r.perItem > 0 && ", a loss without its best sale"}
        </>
      );
  }
}

function caveats(v: Verdict): string[] {
  const unpriced = v.recent?.unpriced ?? 0;
  const paying = v.state === "ready" || v.state === "selling";
  return [
    paying && v.oneSale !== undefined && `one sale made ${Math.round(v.oneSale * 100)}% of that`,
    v.old > 0 && `${v.old} unsold over a week`,
    v.state === "ready" &&
      v.idleDays !== undefined &&
      `last made ${Math.round(v.idleDays)} days ago`,
    v.state === "losing" && unpriced > 0 && `${unpriced} without a price yet count as cost alone`,
  ].filter((c) => c !== false);
}

export const VERDICT_BASIS = `By its last ${RECENT_BATCHES} batches`;
