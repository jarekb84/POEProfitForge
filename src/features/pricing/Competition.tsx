// What else a buyer could have, under a build's price line: how many beat the item, and the plot of them all.
import { useState } from "react";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Rates } from "@/domain/money";
import { MoneyText } from "@/ui/money";
import { betterForLess, rivals } from "./compete";
import { MarketPlot } from "./MarketPlot";
import { useRecentPages } from "./market.repo";
import type { BuildGuide } from "./usePriceGuide";

export function Competition({
  guide,
  league,
  rates,
  own,
  ask,
  startOpen,
}: {
  guide: BuildGuide;
  league: string;
  rates: Rates;
  /** The user's own items for sale: never their own competition. */
  own: ParsedItem[];
  /** In divines. */
  ask?: number;
  startOpen: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const pages = useRecentPages(guide.build.id);
  const all = rivals(pages ?? [], {
    weightsId: guide.weights.id,
    league,
    rates,
    defences: guide.defences,
    own,
    now: Date.now(),
  });
  if (all.length === 0) return null;
  const better = betterForLess(all, guide.score, ask ?? Infinity);
  const cheapest = Math.min(...better.map((r) => r.divine));
  return (
    <div>
      <div className="guide__build">
        <span className="guide__name subtle">For sale</span>
        <span className={ask !== undefined && better.length >= 3 ? "warn" : "subtle"}>
          {better.length} of {all.length} seen score {guide.score} or more
          {ask !== undefined && (
            <>
              {" "}
              for less than your <MoneyText divine={ask} />
            </>
          )}
          {better.length > 0 && (
            <>
              , from <MoneyText divine={cheapest} />
            </>
          )}
        </span>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Hide plot" : "Plot"}
        </button>
      </div>
      {open && <MarketPlot rivals={all} score={guide.score} ask={ask} />}
    </div>
  );
}
