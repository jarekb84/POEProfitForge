// How much likelier a modifier is on dear items, as one figure: gold when people pay up for it.
import type { Premium } from "./premium";

/** This many times as common on dear items as it should be: what people pay up for. */
const PREMIUM = 3;

export const timesText = (n: number) => `${n >= 10 ? Math.round(n) : n.toFixed(n < 2 ? 2 : 1)}×`;

export function PremiumMark({ of }: { of: Premium }) {
  return (
    <span
      className={of.times >= PREMIUM ? "gold-text" : "subtle"}
      title={`${of.above} dear items have it, and ${of.below}${of.atMost ? " or more" : ""} ordinary ones`}
    >
      {of.atMost && "≤"}
      {timesText(of.times)}
    </span>
  );
}
