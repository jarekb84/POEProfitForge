// The exchange page's spot rates: exalts and chaos per divine as seen in-game now (market as the default), exalts per chaos from them.
import { CHAOS, type CurrencyName, DIVINE, EXALTED } from "@/domain/money";
import { ratioText } from "@/features/prices/readings";
import type { PairHistory } from "@/features/prices/source";
import { IconX } from "@/ui/icons";
import { CurrencyIcon, Panel } from "@/ui/primitives";
import { Sparkline } from "@/ui/Sparkline";
import { relativeTime } from "@/ui/time";
import type { ExchangeState } from "./exchangeState";
import type { Spot } from "./ratio";
import { usePairHistory } from "./usePairHistory";

const pairOf = (pairs: PairHistory[] | undefined, c: CurrencyName) =>
  pairs?.find((p) => p.currency === c);

/**
 * Three rows, said the way the exchange shows them: "1 div = 221 ex".
 * The two per-divine rates take what the exchange shows right now; empty,
 * they read the market's (the price snapshot). The third follows from them,
 * so the three never disagree. Beside each, the market's last days.
 */
export function RatesPanel({
  league,
  state,
  market,
  spot,
  onChange,
}: {
  league: string;
  state: ExchangeState;
  market: { exPerDiv?: number; chaosPerDiv?: number };
  /** The rates in use: typed, else the market's. */
  spot: Spot | undefined;
  onChange: (next: Partial<ExchangeState>) => void;
}) {
  const perDiv = usePairHistory(league, DIVINE);
  const perChaos = usePairHistory(league, CHAOS);
  const set = (key: "exPerDiv" | "chaosPerDiv") => (v: string) =>
    onChange({ [key]: v, spotAt: new Date().toISOString() });
  const anyTyped = state.exPerDiv !== "" || state.chaosPerDiv !== "";

  return (
    <Panel
      title="Rates"
      right={
        anyTyped && state.spotAt ? (
          <span className="dim" style={{ fontSize: 12 }}>
            typed {relativeTime(state.spotAt)} · clear a box for the market's
          </span>
        ) : (
          <span className="dim" style={{ fontSize: 12 }}>
            type what the exchange shows now
          </span>
        )
      }
    >
      <div className="xrates">
        <RateRow
          from={DIVINE}
          to={EXALTED}
          value={state.exPerDiv}
          market={market.exPerDiv}
          pair={pairOf(perDiv, EXALTED)}
          onChange={set("exPerDiv")}
        />
        <RateRow
          from={DIVINE}
          to={CHAOS}
          value={state.chaosPerDiv}
          market={market.chaosPerDiv}
          pair={pairOf(perDiv, CHAOS)}
          onChange={set("chaosPerDiv")}
        />
        <RateRow
          from={CHAOS}
          to={EXALTED}
          derived={spot ? spot.exPerDiv / spot.chaosPerDiv : undefined}
          market={
            market.exPerDiv && market.chaosPerDiv ? market.exPerDiv / market.chaosPerDiv : undefined
          }
          pair={pairOf(perChaos, EXALTED)}
        />
      </div>
    </Panel>
  );
}

function RateRow({
  from,
  to,
  value,
  derived,
  market,
  pair,
  onChange,
}: {
  from: CurrencyName;
  to: CurrencyName;
  value?: string;
  /** A row worked out from the others, not typed. */
  derived?: number;
  market: number | undefined;
  pair: PairHistory | undefined;
  onChange?: (v: string) => void;
}) {
  return (
    <div className="xrates__row">
      <span className="xrates__lhs">
        1 <CurrencyIcon currency={from} size={20} /> =
      </span>
      {onChange ? (
        <span className="row" style={{ gap: 2 }}>
          <input
            className="input input--sm input--num"
            style={{ width: 72 }}
            inputMode="decimal"
            aria-label={`${to} per ${from}, now`}
            placeholder={market === undefined ? "?" : ratioText(market)}
            value={value ?? ""}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onChange(e.target.value)}
          />
          {value ? (
            <button
              type="button"
              className="btn btn--ghost btn--icon btn--sm"
              title="Back to the market's rate"
              onClick={() => onChange("")}
            >
              <IconX width={12} height={12} />
            </button>
          ) : (
            <span style={{ width: 22 }} />
          )}
        </span>
      ) : (
        <span className="xrates__derived" title="From the two rates above">
          {derived === undefined ? "?" : ratioText(derived)}
          <span style={{ width: 22 }} />
        </span>
      )}
      <CurrencyIcon currency={to} size={20} />
      <span className="xrates__market">
        {market !== undefined && <span className="dim">market {ratioText(market)}</span>}
        {pair && <Sparkline points={pair.history} format={ratioText} />}
      </span>
    </div>
  );
}
