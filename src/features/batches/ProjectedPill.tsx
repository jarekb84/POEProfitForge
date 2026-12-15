// A batch's projected profit as a plain pill (a hope, not money): on its row and in its header.
import { type ProfitLine, projectedProfit } from "@/features/summary/profit";
import { useProjectionFloor } from "@/features/summary/projectionFloor";
import { MoneyRange } from "@/ui/money";
import { Pill } from "@/ui/primitives";

/**
 * Where the batch lands once its priced stock sells: the profit so far
 * plus the asking prices, from the low end's share of them (Settings →
 * Projections) up to all of them. Unpriced items count as nothing.
 */
export function ProjectedPill({ line }: { line: ProfitLine }) {
  const floor = useProjectionFloor();
  const range = projectedProfit(line, floor);
  if (!range) return null;
  const unpriced = line.unsold - line.priced;
  const items = (n: number) => `${n} unsold item${n === 1 ? "" : "s"}`;
  return (
    <Pill
      tone="muted"
      title={[
        `The profit so far, plus the ${items(line.priced)} with an asking price selling at ${Math.round(floor * 100)}% of it (low) up to all of it (high, a ceiling: prices slide the longer stock waits).`,
        unpriced > 0 ? `The ${items(unpriced)} without one count as selling for nothing.` : "",
        "The low end's share is in Settings → Projections.",
      ]
        .filter(Boolean)
        .join("\n")}
    >
      <MoneyRange low={range.low} high={range.high} signed /> projected
    </Pill>
  );
}
