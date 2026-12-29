// A build's modifiers with their weights, editable, beside what each source says about them.
import type { WeightedBuild } from "@/features/pricing/score";
import { IconX } from "@/ui/icons";
import { moveFocusInColumn, NumberField } from "@/ui/inputs";
import { InfoTip, Pill } from "@/ui/primitives";
import { type Sorters, SortHeader, useSort } from "@/ui/sort";
import { type Evidence, isSure } from "./evidence";
import { CHECKS, type WeightHint } from "./suggestions";
import { UsePicker } from "./UsePicker";
import { useModifierUses } from "./uses";
import { setOwnWeight } from "./worth.repo";
import { topPoints, type WorthRow } from "./worthRows";

type Column = "name" | "affix" | "weight" | "top" | "usage" | "premium" | "asks" | "sales";
const SORTERS: Sorters<WorthRow, Column> = {
  name: (r) => r.ref,
  affix: (r) => r.affixes?.join(),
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
  hints,
}: {
  craftId: string;
  build: WeightedBuild;
  rows: readonly WorthRow[];
  hints: ReadonlyMap<string, WeightHint>;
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
            <SortHeader label="Affix" column="affix" {...head} />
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
              <InfoTip text="How many times as often it sits on dear items as its commonness explains, over every meetthemarket.gg page pasted. 1 is ordinary; 3 or more is what people pay up for. ≤: the site stops counting at 10k, so it is that or less. Those are every buyer's items, not only this build's: it is a hint, and changes no score." />
            </th>
          )}
          {has.asks && (
            <th className="r">
              <SortHeader label="Listings" column="asks" {...head} />
              <InfoTip text="What listings with it ask, next to what their score says. 1×: the weight is right. 1.3×: they ask 1.3 times that, so the weight looks too low. 0.7×: too high. Faint: could be chance. Only a hint: a page holds the cheapest of a search, which makes common modifiers look worse than they are." />
            </th>
          )}
          {has.sales && (
            <th className="r">
              <SortHeader label="Your sales" column="sales" {...head} />
              <InfoTip text="The same, from what you sold in this league: 1× is right, over it the weight is too low, under it too high." />
            </th>
          )}
          <th className="r">
            <SortHeader label="Weight" column="weight" {...head} />
            <InfoTip text="Points for each 1 of it. Yours replaces the link's here and in every score; the trade search keeps the link's." />
          </th>
          <th>
            Try
            <InfoTip text="A weight worth trying, one click to take. From a fit of all weights to your sales, or from listings when your sales don't speak against it. Struck out: listings say so, and your own sales disagree." />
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
              {r.affixes?.map((a) => (
                <Pill key={a} tone={a}>
                  {a}
                </Pill>
              ))}
            </td>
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
                    title={`${r.premium.above} dear items have it, and ${r.premium.below}${r.premium.atMost ? " or more" : ""} ordinary ones`}
                  >
                    {r.premium.atMost && "≤"}
                    {times(r.premium.times)}
                  </span>
                )}
              </td>
            )}
            {has.asks && <EvidenceCell of={r.asks} what="listings" />}
            {has.sales && <EvidenceCell of={r.sales} what="sales" />}
            <td className="r">
              <NumberField
                value={r.own ?? r.link}
                width={64}
                placeholder="0"
                title={r.link === undefined ? "Not in the trade link" : `The link's: ${r.link}`}
                onCommit={(v) => set(r.ref, v)}
              />
            </td>
            <td>
              <HintCell hint={hints.get(r.ref)} row={r} onTake={(w) => set(r.ref, w)} />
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

function EvidenceCell({ of, what }: { of: Evidence | undefined; what: "listings" | "sales" }) {
  if (!of) return <td />;
  const sure = isSure(of);
  const verdict = sure
    ? `its weight looks too ${of.times > 1 ? "low" : "high"}`
    : "which could be chance";
  return (
    <td className="r num">
      <span
        className={sure ? "" : "dim"}
        title={`${of.count} ${what} with it, ${of.without} without: ${times(of.times)} what the score says, ${verdict}`}
      >
        {times(of.times)}
      </span>
    </td>
  );
}

function HintCell({
  hint,
  row,
  onTake,
}: {
  hint: WeightHint | undefined;
  row: WorthRow;
  onTake: (weight: number) => void;
}) {
  if (!hint) return null;
  if (hint.from === "refused")
    return (
      <s
        className="dim"
        title={`Listings point to ${hint.to}. With that weight the score would put your own sales in a worse order, so it isn't offered.`}
      >
        {hint.to}
      </s>
    );
  const why =
    hint.from === "sales"
      ? `Fitted to your sales, ${hint.sales} of them with it.`
      : hint.sales >= CHECKS
        ? "From listings; your own sales don't speak against it."
        : `From listings only: ${hint.sales || "none"} of your sales have it, too few to check it.`;
  return (
    <button
      type="button"
      className={`btn btn--sm ${hint.from === "sales" ? "" : "btn--ghost"}`}
      title={`${why} Click to weigh it ${hint.to} instead of ${row.weight}.`}
      onClick={() => onTake(hint.to)}
    >
      {hint.to}
    </button>
  );
}
