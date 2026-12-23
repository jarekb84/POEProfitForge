// What else a buyer could have, under a build's price line: how many beat the item, then all of them as a plot or a table.
import { useMemo, useState } from "react";
import type { ParsedItem } from "@/domain/item-text/types";
import { MoneyText } from "@/ui/money";
import { ListingsTable } from "./ListingsTable";
import { MarketPlot } from "./MarketPlot";
import { asGood, betterForLess, competing, type Offer } from "./offers";
import type { BuildGuide } from "./usePriceGuide";

/** Listed longer ago than this, a page no longer says what is for sale. */
const SHOWN_HOURS = 24;

type View = "plot" | "table";

export function Competition({
  guide,
  own,
  ask,
  startOpen,
}: {
  guide: BuildGuide;
  /** The user's own items for sale: never their own competition. */
  own: readonly ParsedItem[];
  /** In divines. */
  ask?: number;
  startOpen: boolean;
}) {
  const [view, setView] = useState<View | undefined>(startOpen ? "plot" : undefined);
  const { offers, defences } = guide;
  const all = useMemo(() => {
    const since = new Date(Date.now() - SHOWN_HOURS * 3_600_000).toISOString();
    return competing(
      offers.filter((o) => o.page.at >= since),
      { defences, own },
    );
  }, [offers, defences, own]);
  if (all.length === 0) return null;
  const better = betterForLess(all, guide, ask ?? Infinity);
  const good = (o: Offer) => asGood(o, guide);
  const cheapest = Math.min(...better.map((r) => r.divine));
  return (
    <div>
      <div className="guide__build">
        <span className="guide__name subtle">For sale</span>
        <span
          className={ask !== undefined && better.length >= 3 ? "warn" : "subtle"}
          title={`Scoring ${guide.score} or more${guide.needs.length > 0 ? ", with what they must have" : ""}`}
        >
          {better.length} of {all.length} seen are as good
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
        {(["plot", "table"] as const).map((v) => (
          <button
            key={v}
            type="button"
            className={`btn btn--sm ${view === v ? "" : "btn--ghost"}`}
            aria-expanded={view === v}
            onClick={() => setView((now) => (now === v ? undefined : v))}
          >
            {v === "plot" ? "Plot" : "Table"}
          </button>
        ))}
      </div>
      {view === "plot" && <MarketPlot offers={all} item={guide.score} good={good} ask={ask} />}
      {view === "table" && <ListingsTable offers={all} good={good} />}
    </div>
  );
}
