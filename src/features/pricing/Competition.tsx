// What else a buyer could have, under a build's price line: how many beat the item or come close, then those like it as a plot or a table.
import { useMemo, useState } from "react";
import type { ParsedItem } from "@/domain/item-text/types";
import { MoneyText } from "@/ui/money";
import { ListingsTable } from "./ListingsTable";
import { MarketPlot } from "./MarketPlot";
import { meets } from "./mustHaves";
import { asGood, betterForLess, competing, listingLines, nearlyAsGood, type Offer } from "./offers";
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
  // Another ring that shares nothing but its price range is another market: left out until asked for.
  const [wide, setWide] = useState(false);
  const { offers, defences, needs } = guide;
  const all = useMemo(() => {
    const since = new Date(Date.now() - SHOWN_HOURS * 3_600_000).toISOString();
    return competing(
      offers.filter((o) => o.page.at >= since),
      { defences, own },
    );
  }, [offers, defences, own]);
  const alike = useMemo(
    () => all.filter((o) => meets(listingLines(o.listing), needs)),
    [all, needs],
  );
  if (all.length === 0) return null;
  const shown = wide || alike.length === 0 ? all : alike;
  const better = betterForLess(alike, guide, ask ?? Infinity);
  const nearly = alike.filter((o) => o.divine < (ask ?? Infinity) && nearlyAsGood(o, guide));
  const good = (o: Offer) => asGood(o, guide);
  const cheapest = (some: readonly Offer[]) => Math.min(...some.map((r) => r.divine));
  return (
    <div>
      <div className="guide__build">
        <span className="guide__name subtle">Rivals</span>
        <span
          className={ask !== undefined && better.length >= 3 ? "warn" : "subtle"}
          title={`Of ${all.length} copied in the last day, ${alike.length} have the must-haves. As good: scoring ${guide.score} or more.`}
        >
          {better.length || "none"} as good
          {ask !== undefined && (
            <>
              {" "}
              under your <MoneyText divine={ask} />
            </>
          )}
          {better.length > 0 && (
            <>
              , from <MoneyText divine={cheapest(better)} />
            </>
          )}
        </span>
        {nearly.length > 0 && (
          <span
            className="subtle"
            title="They have what it must and score up to a tenth less. Much cheaper ones are what a buyer weighs yours against."
          >
            · {nearly.length} a little worse, from <MoneyText divine={cheapest(nearly)} />
          </span>
        )}
        <span className="lrow__meta">
          of {alike.length} {needs.length > 0 ? "with its must-haves" : "copied"}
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
        {view && alike.length > 0 && alike.length < all.length && (
          <button
            type="button"
            className={`btn btn--sm ${wide ? "" : "btn--ghost"}`}
            aria-pressed={wide}
            title="Show the ones without its must-haves as well"
            onClick={() => setWide((w) => !w)}
          >
            All {all.length}
          </button>
        )}
      </div>
      {view === "plot" && <MarketPlot offers={shown} item={guide.score} good={good} ask={ask} />}
      {view === "table" && <ListingsTable offers={shown} good={good} />}
    </div>
  );
}
