// A group's projected profit on its unsold stock, as a plain pill (a hope, not money): a batch's row and header, a summary column.
import { type ProfitLine, projectedProfit } from "@/features/summary/profit";
import { useProjectionFloor } from "@/features/summary/projectionFloor";
import { MoneyRange } from "@/ui/money";
import { Pill } from "@/ui/primitives";

/**
 * What the batch's priced unsold items still make once sold: their asking
 * prices, from the low end's share of them (Settings → Projections) up to
 * all of them, less what those items cost. Sold items are already in the
 * profit; unpriced ones wait for a price.
 * `bare` drops the word, where a column heading already says it.
 */
export function ProjectedPill({ line, bare }: { line: ProfitLine; bare?: boolean }) {
  const floor = useProjectionFloor();
  const range = projectedProfit(line, floor);
  if (!range) return null;
  const unpriced = line.unsold - line.priced;
  const items = (n: number) => `${n} unsold item${n === 1 ? "" : "s"}`;
  return (
    <Pill
      tone="muted"
      title={[
        `Profit still to make on the ${items(line.priced)} with an asking price, less what they cost: selling at ${Math.round(floor * 100)}% of it (low) up to all of it (high, a ceiling: prices slide the longer stock waits).`,
        "Sold items are already in the profit.",
        unpriced > 0 ? `The ${items(unpriced)} without one are left out until priced.` : "",
        "Projected profit; the low end's share is in Settings → Projections.",
      ]
        .filter(Boolean)
        .join("\n")}
    >
      <MoneyRange low={range.low} high={range.high} signed />
      {!bare && " proj"}
    </Pill>
  );
}
