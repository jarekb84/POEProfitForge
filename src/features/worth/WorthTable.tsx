// A build's modifiers with their weights, editable, beside what each source says about them.
import type { WeightedBuild } from "@/features/pricing/score";
import { IconX } from "@/ui/icons";
import { moveFocusInColumn, NumberField } from "@/ui/inputs";
import { InfoTip } from "@/ui/primitives";
import { type Sorters, SortHeader, useSort } from "@/ui/sort";
import { type Evidence, isSure } from "./evidence";
import { UsePicker } from "./UsePicker";
import { useModifierUses } from "./uses";
import { setOwnWeight } from "./worth.repo";
import { topPoints, type WorthRow } from "./worthRows";

type Column = "name" | "weight" | "top" | "usage" | "premium" | "asks" | "sales";
const SORTERS: Sorters<WorthRow, Column> = {
  name: (r) => r.ref,
  weight: (r) => r.weight,
  top: (r) => (r.top === undefined ? undefined : topPoints(r)),
  usage: (r) => r.usage,
  premium: (r) => r.premium?.times,
  asks: (r) => r.asks?.times,
  sales: (r) => r.sales?.times,
};

/** This many times as common on dear items as it should be: what people pay up for. */
const PREMIUM = 3;

const tidy = (n: number) => Number(n.toPrecision(3));

export function WorthTable({
  craftId,
  build,
  rows,
}: {
  craftId: string;
  build: WeightedBuild;
  rows: readonly WorthRow[];
}) {
  const { setUses } = useModifierUses();
  const { sorted, sort, toggle } = useSort<WorthRow, Column>(rows, SORTERS);
  const head = { sort, onSort: toggle };
  const has = {
    usage: rows.some((r) => r.usage !== undefined),
    premium: rows.some((r) => r.premium),
    asks: rows.some((r) => r.asks),
    sales: rows.some((r) => r.sales),
  };
  const set = (ref: string, weight: number | undefined) =>
    void setOwnWeight(craftId, build.id, ref, weight);
  return (
    <table className="table table--compact worth">
      <thead>
        <tr>
          <th>
            <SortHeader label="Modifier" column="name" {...head} />
          </th>
          <th>
            For
            <InfoTip text="Who it helps: attacks, spells, minions. Guessed from the wording; click a letter to correct it, once for every craft." />
          </th>
          {has.usage && (
            <th className="r">
              <SortHeader label="Worn by" column="usage" {...head} />
              <InfoTip text="Share of this build's characters with it (poe.ninja). Says what they can afford as much as what they want, so it never sets a weight." />
            </th>
          )}
          {has.premium && (
            <th className="r">
              <SortHeader label="meetthemarket" column="premium" {...head} />
              <InfoTip text="How many times as often it sits on dear items as its commonness explains, over every meetthemarket.gg page pasted. 1 is ordinary; 3 or more is what people pay up for. Those are every buyer's items, not only this build's: it is a hint, and changes no score." />
            </th>
          )}
          {has.asks && (
            <th className="r">
              <SortHeader label="Asks" column="asks" {...head} />
              <InfoTip text="Listings with it ask this many times what their score says, among those with a pair from Better together. Over 1: the weight is too low. Faint: could be chance. Click a sure one to take the weight it points to." />
            </th>
          )}
          {has.sales && (
            <th className="r">
              <SortHeader label="Your sales" column="sales" {...head} />
              <InfoTip text="The same, from what you sold in this league." />
            </th>
          )}
          <th className="r">
            <SortHeader label="Weight" column="weight" {...head} />
            <InfoTip text="Points for each 1 of it. Yours replaces the link's here and in every score; the trade search keeps the link's." />
          </th>
          <th className="r">
            <SortHeader label="Top roll" column="top" {...head} />
            <InfoTip text="Points for the best roll on this kind of base: how modifiers compare. Type here if that is easier than a weight." />
          </th>
          <th />
        </tr>
      </thead>
      <tbody onKeyDown={moveFocusInColumn}>
        {sorted.map((r) => (
          <tr key={r.ref} className={r.useful ? undefined : "dim"}>
            <td className="mod">{r.ref}</td>
            <td>
              <UsePicker uses={r.uses} onChange={(u) => setUses(r.ref, u)} />
            </td>
            {has.usage && (
              <td className="r num">{r.usage !== undefined && `${Math.round(r.usage)}%`}</td>
            )}
            {has.premium && (
              <td className="r num">
                {r.premium && (
                  <span
                    className={r.premium.times >= PREMIUM ? "gold-text" : "subtle"}
                    title={`${r.premium.above} dear items have it, and ${r.premium.below} ordinary ones`}
                  >
                    {times(r.premium.times)}
                  </span>
                )}
              </td>
            )}
            {has.asks && <EvidenceCell of={r.asks} row={r} what="listings" onTake={set} />}
            {has.sales && <EvidenceCell of={r.sales} row={r} what="sales" onTake={set} />}
            <td className="r">
              <NumberField
                value={r.own ?? r.link}
                width={64}
                placeholder="0"
                title={r.link === undefined ? "Not in the trade link" : `The link's: ${r.link}`}
                onCommit={(v) => set(r.ref, v)}
              />
            </td>
            <td className="r">
              {r.top !== undefined && (
                <NumberField
                  value={Math.round(topPoints(r) * 10) / 10}
                  width={64}
                  title={`A top roll is ${r.top}`}
                  onCommit={(v) => set(r.ref, v === undefined ? undefined : tidy(v / (r.top ?? 1)))}
                />
              )}
            </td>
            <td>
              {r.own !== undefined && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm btn--icon"
                  title={
                    r.link === undefined ? "Take the weight out" : `Back to the link's ${r.link}`
                  }
                  onClick={() => set(r.ref, undefined)}
                >
                  <IconX />
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const times = (n: number) => `${n >= 10 ? Math.round(n) : n.toFixed(n < 2 ? 2 : 1)}×`;

function EvidenceCell({
  of,
  row,
  what,
  onTake,
}: {
  of: Evidence | undefined;
  row: WorthRow;
  what: "listings" | "sales";
  onTake: (ref: string, weight: number) => void;
}) {
  if (!of) return <td />;
  const sure = isSure(of);
  const says = `${of.count} ${what} with it, ${of.without} without: ${times(of.times)} what the score says${sure ? "" : ", which could be chance"}`;
  const weight = of.extra === undefined ? undefined : tidy(Math.max(0, row.weight + of.extra));
  return (
    <td className="r num">
      {weight === undefined ? (
        <span className={sure ? "" : "dim"} title={says}>
          {times(of.times)}
        </span>
      ) : (
        <button
          type="button"
          className={`btn btn--ghost btn--sm ${of.times > 1 ? "gain" : "loss"}`}
          title={`${says}.\nClick to weigh it ${weight} instead of ${row.weight}.`}
          onClick={() => onTake(row.ref, weight)}
        >
          {times(of.times)}
        </button>
      )}
    </td>
  );
}
