// Everything captured for a craft's builds, on the Builds tab: a plot and a table over a chosen stretch of days, and the pages behind them.
import { useState } from "react";
import type { Craft } from "@/domain/craft";
import { useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { useLeague } from "@/features/settings/settings.repo";
import { IconX } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { Panel } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { removeMarketPage } from "../market.repo";
import { isWeighted } from "../points";
import { useBuildMarkets } from "../useBuildMarkets";
import { useOwnSales } from "../useOwnSales";
import { ListingsTable } from "./ListingsTable";
import { MarketPlot } from "./MarketPlot";

const SPANS: Array<[days: number, label: string]> = [
  [1, "Day"],
  [3, "3 days"],
  [7, "Week"],
  [3650, "All"],
];
/** Newest pages listed. */
const PAGES = 12;

export function CapturedMarket({ craft }: { craft: Craft }) {
  const league = useLeague();
  const rates = useLatestSnapshot(league)?.rates;
  const [days, setDays] = useState(3);
  const [picked, setPicked] = useState<string>();
  const [table, setTable] = useState(false);
  const weighted = (craft.builds ?? []).filter(isWeighted);
  const build = weighted.find((b) => b.id === picked) ?? weighted[0];
  const market = useBuildMarkets(craft, league, rates, days).get(build?.id ?? "");
  const sold = useOwnSales(craft, build);
  if (!build) return null;
  const { offers = [], pages = [] } = market ?? {};
  const latest = [...pages].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Panel
      flourish
      title="Captured listings"
      right={
        <span className="row row--wrap" style={{ gap: 12 }}>
          {weighted.length > 1 && (
            <Choice
              options={weighted.map((b) => [b.id, b.name])}
              value={build.id}
              onPick={setPicked}
            />
          )}
          <Choice options={SPANS} value={days} onPick={setDays} />
        </span>
      }
    >
      {offers.length === 0 ? (
        <div className="subtle">
          No trade pages in this stretch. Each one pasted while pricing an item adds its listings.
        </div>
      ) : (
        <div className="stack">
          <MarketPlot offers={offers} sold={sold} />
          <div className="row row--between row--wrap">
            <button
              type="button"
              className="btn btn--sm"
              aria-expanded={table}
              onClick={() => setTable((t) => !t)}
            >
              {table ? "Hide" : "Show"} {offers.length} listings
            </button>
            <span className="row row--wrap subtle" style={{ gap: 10, fontSize: 12 }}>
              Pages:
              {latest.slice(0, PAGES).map((p) => (
                <span key={p.id} className="row" style={{ gap: 2 }}>
                  <span
                    title={
                      p.asked === undefined ? undefined : `Asked for a sum of ${p.asked} or more`
                    }
                  >
                    {p.listings.length} of {p.total ?? "?"}, {relativeTime(p.at)}
                  </span>
                  <ConfirmButton
                    className="btn btn--ghost btn--sm btn--icon"
                    title="Take this page back: the wrong search, or another item's"
                    confirmText="Remove?"
                    onConfirm={() => removeMarketPage(p.id)}
                  >
                    <IconX />
                  </ConfirmButton>
                </span>
              ))}
              {latest.length > PAGES && <span className="dim">+{latest.length - PAGES} older</span>}
            </span>
          </div>
          {table && <ListingsTable offers={offers} />}
        </div>
      )}
    </Panel>
  );
}

function Choice<T extends string | number>({
  options,
  value,
  onPick,
}: {
  options: ReadonlyArray<readonly [T, string]>;
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <span className="row" style={{ gap: 2 }}>
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          className={`btn btn--sm ${v === value ? "" : "btn--ghost"}`}
          aria-pressed={v === value}
          onClick={() => onPick(v)}
        >
          {label}
        </button>
      ))}
    </span>
  );
}
