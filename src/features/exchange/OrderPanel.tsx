// The buy order for one paying currency: the whole-number orders near the quantity wanted, and nearby ratios that fill easier.
import { type CurrencyName, currencyAbbrev } from "@/domain/money";
import { significantText } from "@/features/prices/readings";
import { CurrencyIcon } from "@/ui/primitives";
import type { PayColumn } from "./columns";
import { type EasierRatio, easierRatios, type Lot, ordersAround, wholeOrders } from "./ratio";

/** Past this many lots the list stops: the closest pair above already answers. */
const MAX_LISTED = 60;

/**
 * Nobody sells a quarter of an orb, so an order fills a whole lot at a time
 * (at 1 for 2.25 that is 4 for 9) and must be a whole number of lots, or
 * the last part never fills. This says the lot, the two orders either side
 * of the quantity wanted, every order that fills (the spreadsheet's green
 * cells, and only those), and, when the lot is coarse, the nearby ratios
 * that fill a few at a time: a touch cheaper, or a touch dearer and sooner.
 */
export function OrderPanel({
  item,
  column,
  target,
  onTarget,
  onUse,
}: {
  item: CurrencyName;
  column: PayColumn | undefined;
  target: string;
  onTarget: (v: string) => void;
  /** Put a ratio into the column's order boxes. */
  onUse: (lot: Lot) => void;
}) {
  const lot = column?.lot;
  const wanted = Number.parseInt(target, 10);
  const goal = Number.isFinite(wanted) && wanted > 0 ? wanted : undefined;
  const payer = column?.payer;
  const c = payer ? currencyAbbrev(payer) : "";
  return (
    <div className="xorder">
      <div className="row row--wrap" style={{ gap: 8 }}>
        <span>How many do you want?</span>
        <input
          className="input input--sm input--num"
          style={{ width: 64 }}
          inputMode="numeric"
          aria-label="How many to buy"
          placeholder="100"
          value={target}
          onFocus={(e) => e.target.select()}
          onChange={(e) => onTarget(e.target.value)}
        />
        <CurrencyIcon currency={item} size={18} />
        {payer && (
          <span className="dim">
            paying in <CurrencyIcon currency={payer} size={18} />
          </span>
        )}
      </div>
      {!lot || !payer || !column ? (
        <p className="dim">Type an order above, or pick a column with a market price.</p>
      ) : (
        <>
          <p className="xorder__lot">
            {lot.items === 1 ? (
              <>
                Any whole number fills: each one is {lot.pay} {c}.
              </>
            ) : (
              <>
                Sellers fill it <strong>{lot.items}</strong> at a time, for{" "}
                <strong>
                  {lot.pay} {c}
                </strong>{" "}
                each time. Order a whole number of those.
              </>
            )}
          </p>
          <OrderChoices lot={lot} goal={goal ?? 100} c={c} />
          {lot.items > 1 && <EasierRatios each={column.each ?? 0} lot={lot} c={c} onUse={onUse} />}
        </>
      )}
    </div>
  );
}

function OrderChoices({ lot, goal, c }: { lot: Lot; goal: number; c: string }) {
  const around = ordersAround(lot, goal);
  const all = lot.items === 1 ? [] : wholeOrders(lot, Math.max(goal * 1.5, lot.items * 8));
  const listed = all.slice(0, MAX_LISTED);
  const closest = new Set(around.map((o) => o.items));
  return (
    <>
      <div className="row row--wrap" style={{ gap: 8 }}>
        <span className="dim">Closest to {goal}:</span>
        {around.map((o) => (
          <span key={o.items} className="xorder__best">
            want <strong>{o.items}</strong> · have{" "}
            <strong>
              {o.pay} {c}
            </strong>
          </span>
        ))}
      </div>
      {listed.length > 0 && (
        <div className="xorder__grid" role="list" aria-label="Every order that fills in whole orbs">
          {listed.map((o) => (
            <span
              key={o.items}
              role="listitem"
              className={`xorder__cell ${closest.has(o.items) ? "xorder__cell--near" : ""}`}
            >
              {o.items} <span className="dim">→</span> {o.pay}
            </span>
          ))}
          {all.length > listed.length && <span className="dim">…</span>}
        </div>
      )}
    </>
  );
}

function EasierRatios({
  each,
  lot,
  c,
  onUse,
}: {
  each: number;
  lot: Lot;
  c: string;
  onUse: (lot: Lot) => void;
}) {
  const { cheaper, dearer } = easierRatios(each, lot);
  if (cheaper.length === 0 && dearer.length === 0) return null;
  const list = (title: string, hint: string, ratios: EasierRatio[]) =>
    ratios.length > 0 && (
      <div className="xorder__easier">
        <span className="dim" title={hint}>
          {title}
        </span>
        {ratios.map((r) => (
          <button
            key={r.items}
            type="button"
            className="btn btn--ghost btn--sm"
            title={`Use ${r.items} for ${r.pay} ${c}: ${significantText(r.pay / r.items)} ${c} each, fills ${r.items} at a time`}
            onClick={() => onUse(r)}
          >
            {r.items} for {r.pay}
            <span className="dim">
              {" "}
              {r.diff > 0 ? "+" : "−"}
              {Math.abs(r.diff * 100).toFixed(1)}%
            </span>
          </button>
        ))}
      </div>
    );
  return (
    <div className="stack" style={{ gap: 4 }}>
      <span className="subtle">
        Ratios near yours that fill in smaller lots (more sellers can hit them):
      </span>
      {list("Cheaper", "Pays a little less: sits lower among buy orders", cheaper)}
      {list("Sooner", "Pays a little more: sits higher, fills sooner", dearer)}
    </div>
  );
}
