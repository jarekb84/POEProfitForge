// The exchange page's spot rates: ex and c per divine, ex per chaos, each its own market, as seen in-game now (the market's by default).
import { CHAOS, type CurrencyName, DIVINE, EXALTED } from "@/domain/money";
import { ratioText } from "@/features/prices/readings";
import type { PairHistory } from "@/features/prices/source";
import { IconX } from "@/ui/icons";
import { CurrencyIcon, Panel } from "@/ui/primitives";
import { Sparkline } from "@/ui/Sparkline";
import { relativeTime } from "@/ui/time";
import type { ExchangeState } from "./exchangeState";
import type { Spot } from "./ratio";

/** The three rates, their state keys, and the pair whose history each shows. */
const ROWS: Array<{ key: keyof Spot; from: CurrencyName; to: CurrencyName }> = [
  { key: "exPerDiv", from: DIVINE, to: EXALTED },
  { key: "chaosPerDiv", from: DIVINE, to: CHAOS },
  { key: "exPerChaos", from: CHAOS, to: EXALTED },
];

/**
 * Three rows, said the way the exchange shows them: "1 div = 221 ex". Each
 * takes what the exchange shows right now; empty, it reads the market's.
 * All three are typed: exalts for chaos is a market of its own, and it
 * drifts from what the other two imply. Beside each, the market's days.
 */
export function RatesPanel({
  state,
  market,
  history,
  onChange,
}: {
  state: ExchangeState;
  market: Partial<Spot>;
  /** Each rate's pair history, when poe.ninja has it. */
  history: Partial<Record<keyof Spot, PairHistory>>;
  onChange: (next: Partial<ExchangeState>) => void;
}) {
  const anyTyped = ROWS.some((r) => state[r.key] !== "");
  return (
    <Panel
      title="Rates"
      right={
        <span className="dim" style={{ fontSize: 12 }}>
          {anyTyped && state.spotAt
            ? `typed ${relativeTime(state.spotAt)} · clear a box for the market's`
            : "type what the exchange shows now"}
        </span>
      }
    >
      <div className="xrates">
        {ROWS.map((r) => (
          <RateRow
            key={r.key}
            from={r.from}
            to={r.to}
            value={state[r.key]}
            market={market[r.key]}
            pair={history[r.key]}
            onChange={(v) => onChange({ [r.key]: v, spotAt: new Date().toISOString() })}
          />
        ))}
      </div>
    </Panel>
  );
}

function RateRow({
  from,
  to,
  value,
  market,
  pair,
  onChange,
}: {
  from: CurrencyName;
  to: CurrencyName;
  value: string;
  market: number | undefined;
  pair: PairHistory | undefined;
  onChange: (v: string) => void;
}) {
  return (
    <div className="xrates__row">
      <span className="xrates__lhs">
        1 <CurrencyIcon currency={from} size={20} /> =
      </span>
      <span className="row" style={{ gap: 2 }}>
        <input
          className="input input--sm input--num"
          style={{ width: 72 }}
          inputMode="decimal"
          aria-label={`${to} per ${from}, now`}
          placeholder={market === undefined ? "?" : ratioText(market)}
          value={value}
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
      <CurrencyIcon currency={to} size={20} />
      <span className="xrates__market">
        {market !== undefined && <span className="dim">market {ratioText(market)}</span>}
        {pair && <Sparkline points={pair.history} format={ratioText} />}
      </span>
    </div>
  );
}
