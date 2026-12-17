// The buy order in one paying currency, three ways: the game's order box, a ladder of nearby ratios like its order book, every whole order.
import type { CurrencyName } from "@/domain/money";
import { significantText } from "@/features/prices/readings";
import { CurrencyIcon, Panel, Pill } from "@/ui/primitives";
import type { PayColumn } from "./columns";
import { type EasierRatio, easierRatios, gameRatio, type Lot, wholeOrders } from "./ratio";

/** Whole orders listed: four rows in the drawer. */
const LISTED = 16;

/**
 * Nobody sells part of an orb, so sellers fill an order a whole batch at a
 * time (at 1 : 2.10 that is 10 for 21 c): a seller needs 10 to fill it
 * once. The same order is shown three ways, each one the game already
 * uses: its order box (want · ratio · have), a ladder of nearby ratios with
 * smaller batches sorted like its order book (dearest on top, yours marked),
 * and every order that fills to the last orb. A number never appears
 * without its icon, so want and have can't be swapped.
 */
export function OrderPanel({
  item,
  columns,
  chosen,
  cheapest,
  onPayWith,
  onUse,
}: {
  item: CurrencyName;
  columns: PayColumn[];
  chosen: CurrencyName | undefined;
  cheapest: CurrencyName | undefined;
  onPayWith: (payer: CurrencyName) => void;
  /** Put a ratio into the chosen column's order boxes. */
  onUse: (lot: Lot) => void;
}) {
  const column = columns.find((c) => c.payer === chosen);
  const lot = column?.lot;
  const payer = column?.payer;
  return (
    <Panel
      title="Buy order"
      right={
        <span className="row" style={{ gap: 6 }}>
          <span className="xorder__label">Pay with</span>
          <span className="xorder__pay" role="group" aria-label="Pay with">
            {columns.map((c) => (
              <button
                key={c.payer}
                type="button"
                className={`xorder__payer ${c.payer === chosen ? "xorder__payer--on" : ""}`}
                aria-pressed={c.payer === chosen}
                disabled={!c.lot}
                title={`Work out the order paying in ${c.payer}${
                  c.each !== undefined ? ` · ${significantText(c.each)} each` : ""
                }${c.payer === cheapest ? " · cheapest" : ""}`}
                onClick={() => onPayWith(c.payer)}
              >
                <CurrencyIcon currency={c.payer} size={20} title="" />
                {c.payer === cheapest && <span className="xorder__cheapest" aria-hidden />}
              </button>
            ))}
          </span>
        </span>
      }
    >
      {!lot || !payer || !column ? (
        <p className="dim">Type an order above, or pick a currency with a price.</p>
      ) : (
        <div className="xorder">
          <OrderBox item={item} payer={payer} lot={lot} />
          {lot.items > 1 && (
            <Ladder item={item} payer={payer} lot={lot} each={column.each ?? 0} onUse={onUse} />
          )}
          <WholeOrders item={item} payer={payer} lot={lot} />
        </div>
      )}
    </Panel>
  );
}

/** The game's own order box: what to type on each side, the ratio it prints between them. */
function OrderBox({ item, payer, lot }: { item: CurrencyName; payer: CurrencyName; lot: Lot }) {
  return (
    <div>
      <div className="xorder__box">
        <span className="xorder__side" title="As the exchange's boxes take it">
          <span className="xorder__label">I want</span>
          <Amount n={lot.items} currency={item} size={22} />
        </span>
        <span className="xorder__mid">
          <span
            className="xorder__ratio"
            title="How the exchange shows this order. Compare it with Competing Trades."
          >
            {gameRatio(lot)}
          </span>
          {lot.items === 1 ? (
            <Pill tone="gain" title="Any seller can fill it, one at a time">
              batch 1 · any seller fills
            </Pill>
          ) : (
            <Pill
              title={`Sellers fill your order a batch at a time: each fill needs a seller holding ${lot.items} ${item}. Smaller batch, more sellers can fill.`}
            >
              batch {lot.items}
            </Pill>
          )}
        </span>
        <span className="xorder__side xorder__side--have" title="As the exchange's boxes take it">
          <span className="xorder__label">I have</span>
          <Amount n={lot.pay} currency={payer} size={22} />
        </span>
      </div>
      {lot.items > 1 && (
        <p className="xorder__hint">
          A seller needs {lot.items} <CurrencyIcon currency={item} size={14} /> to fill it once.
          Closer to 1 fills sooner.
        </p>
      )}
    </div>
  );
}

/**
 * Nearby ratios with smaller batches, sorted like the exchange's order book:
 * dearest on top. Above yours pays a little more and sits higher among buy
 * orders (sooner); below pays less and waits longer (cheaper). The bar is
 * the batch against yours: shorter, more sellers can fill. A row is the
 * button that takes that ratio.
 */
function Ladder({
  item,
  payer,
  lot,
  each,
  onUse,
}: {
  item: CurrencyName;
  payer: CurrencyName;
  lot: Lot;
  each: number;
  onUse: (lot: Lot) => void;
}) {
  const { cheaper, dearer } = easierRatios(each, lot);
  if (cheaper.length === 0 && dearer.length === 0) return null;
  const rows: Array<EasierRatio & { kind: "sooner" | "yours" | "cheaper" }> = [
    ...dearer.map((r) => ({ ...r, kind: "sooner" as const })),
    { ...lot, diff: 0, kind: "yours" as const },
    ...[...cheaper].reverse().map((r) => ({ ...r, kind: "cheaper" as const })),
  ];
  return (
    <div>
      <div
        className="row row--between xorder__heading"
        title="Ratios near yours with smaller batches. Higher pays more and sits higher among buy orders; lower pays less and waits longer."
      >
        <span>Fill more — pick a ratio</span>
        <span className="dim">click to use</span>
      </div>
      <div className="xladder">
        {rows.map((r) => {
          const yours = r.kind === "yours";
          const body = (
            <>
              <span className="xladder__ratio">{gameRatio(r)}</span>
              <span className="xladder__order">
                <Amount n={r.items} currency={item} /> for <Amount n={r.pay} currency={payer} />
              </span>
              <span className="xladder__bar" aria-hidden>
                <span style={{ width: `${Math.min(100, (r.items / lot.items) * 100)}%` }} />
              </span>
              <span className="xladder__batch">{r.items}</span>
              <span className="xladder__diff">
                {yours ? "" : `${r.diff > 0 ? "+" : "−"}${Math.abs(r.diff * 100).toFixed(1)}%`}
              </span>
              {yours ? (
                <Pill tone="muted">yours</Pill>
              ) : r.kind === "sooner" ? (
                <Pill tone="gold" title="Pays a little more, fills sooner">
                  sooner
                </Pill>
              ) : (
                <Pill tone="gain" title="Pays a little less, fills slower">
                  cheaper
                </Pill>
              )}
            </>
          );
          return yours ? (
            <div key="yours" className="xladder__row xladder__row--yours">
              {body}
            </div>
          ) : (
            <button
              key={`${r.items}:${r.pay}`}
              type="button"
              className="xladder__row"
              title={`Use ${r.items} for ${r.pay}: ${significantText(r.pay / r.items)} each, batch ${r.items}`}
              onClick={() => onUse(r)}
            >
              {body}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Every order at the ratio that fills to the last orb: a whole number of batches. */
function WholeOrders({ item, payer, lot }: { item: CurrencyName; payer: CurrencyName; lot: Lot }) {
  const orders = wholeOrders(lot, lot.items * LISTED);
  return (
    <div>
      <div
        className="xorder__heading"
        title="Every order at this ratio that fills to the last orb: a whole number of batches"
      >
        Whole orders at {gameRatio(lot)}
      </div>
      <div className="xorder__grid" role="list" aria-label="Every order that fills in whole orbs">
        {orders.map((o) => (
          <span key={o.items} role="listitem" className="xorder__cell">
            <Amount n={o.items} currency={item} /> <span className="dim">for</span>{" "}
            <Amount n={o.pay} currency={payer} />
          </span>
        ))}
      </div>
    </div>
  );
}

function Amount({ n, currency, size = 16 }: { n: number; currency: CurrencyName; size?: number }) {
  return (
    <span className="xorder__amount">
      {n}
      <CurrencyIcon currency={currency} size={size} />
    </span>
  );
}
