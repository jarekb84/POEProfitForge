// What the must-haves beyond the build's pairs are worth, if anyone looks for them: the price without them.
import { MoneyText } from "@/ui/money";
import type { MarketView } from "./marketView";

export function PairOnly({
  view: { at, atMost },
  pairs,
}: {
  view: MarketView;
  /** The build has pairs, still required here. */
  pairs: boolean;
}) {
  const divine = at?.divine ?? atMost?.divine;
  if (divine === undefined) return null;
  return (
    <div className="guide__build">
      <span className="guide__name subtle">{pairs ? "Pairs alone" : "Score alone"}</span>
      <span
        className="lrow__meta"
        title={`What listings with this score ask ${pairs ? "when only the build's pairs are required" : "whatever else they have"}. Yours is worth more than that only to a buyer who looks for the others.`}
      >
        without the {pairs && "other "}must-haves {!at && "at most "}
        <MoneyText divine={divine} />
      </span>
    </div>
  );
}
