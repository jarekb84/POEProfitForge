// Which currency to buy an item in: one column per payer, the order as typed, what one costs, the cheapest in one unit.
import { type CurrencyName, currencyAbbrev } from "@/domain/money";
import { ratioText, significantText } from "@/features/prices/readings";
import { CurrencyIcon, Pill, Tabs } from "@/ui/primitives";
import { Sparkline } from "@/ui/Sparkline";
import type { PayColumn } from "./columns";
import { type ExchangeState, PAYERS } from "./exchangeState";
import { compareCosts, convert, type Lot, type Spot } from "./ratio";

/**
 * The user's spreadsheet, made to read itself. Rows top to bottom: the
 * market's price, "I want / I have" as typed in-game (the market's in grey
 * until typed), what one costs in that currency, that cost in one unit for
 * all three (the cheapest marked), and the lot the order fills in. A column
 * header picks the currency the buy order below is worked out for.
 */
export function ComparePanel({
  item,
  columns,
  state,
  spot,
  chosen,
  onOrder,
  onChange,
}: {
  item: CurrencyName;
  columns: PayColumn[];
  state: ExchangeState;
  spot: Spot | undefined;
  /** The column the buy order is for. */
  chosen: CurrencyName | undefined;
  onOrder: (payer: CurrencyName, side: "want" | "have", value: string) => void;
  onChange: (next: Partial<ExchangeState>) => void;
}) {
  const compared = spot
    ? compareCosts(
        columns.map((c) => ({ currency: c.payer, each: c.each })),
        state.unit,
        spot,
      )
    : undefined;
  const unit = currencyAbbrev(state.unit);
  return (
    <table className="table table--compact xcompare">
      <thead>
        <tr>
          <th />
          {columns.map((c) => (
            <th key={c.payer} className={c.payer === chosen ? "xcompare--chosen" : undefined}>
              <button
                type="button"
                className="xcompare__head"
                aria-pressed={c.payer === chosen}
                title={`Work out the buy order paying in ${c.payer}`}
                onClick={() => onChange({ payWith: c.payer })}
              >
                <CurrencyIcon currency={c.payer} size={20} title="" />
                {c.payer.replace(" Orb", "")}
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <Row label="Market" title="poe.ninja's price for one, in each currency, and its last days">
          {columns.map((c) => (
            <Cell key={c.payer} column={c} chosen={chosen}>
              {c.marketEach === undefined ? (
                <span className="dim">?</span>
              ) : (
                <span className="row" style={{ gap: 6 }}>
                  <span className="dim">{significantText(c.marketEach)}</span>
                  {c.pair && <Sparkline points={c.pair.history} format={significantText} stacked />}
                </span>
              )}
            </Cell>
          ))}
        </Row>
        {(["want", "have"] as const).map((side) => (
          <Row
            key={side}
            label={side === "want" ? "I want" : "I have"}
            title={
              side === "want"
                ? "How many of the item the order asks for, as the exchange's boxes take it"
                : "How much of the currency the order puts up"
            }
          >
            {columns.map((c) => (
              <Cell key={c.payer} column={c} chosen={chosen}>
                <span className="row" style={{ gap: 4 }}>
                  <input
                    className="input input--sm input--num"
                    style={{ width: 64 }}
                    inputMode="decimal"
                    aria-label={`${side === "want" ? "Want" : "Have"}, paying in ${c.payer}`}
                    placeholder={c.placeholder?.[side] ?? ""}
                    value={state.orders[item]?.[c.payer]?.[side] ?? ""}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => onOrder(c.payer, side, e.target.value)}
                  />
                  <CurrencyIcon currency={side === "want" ? item : c.payer} size={18} />
                </span>
              </Cell>
            ))}
          </Row>
        ))}
        <Row label="One costs" title="I have ÷ I want: one of the item, in that column's currency">
          {columns.map((c) => (
            <Cell key={c.payer} column={c} chosen={chosen}>
              {c.each === undefined ? (
                <span className="dim">?</span>
              ) : (
                <span className={c.typed ? undefined : "dim"}>
                  {significantText(c.each)} {currencyAbbrev(c.payer)}
                </span>
              )}
            </Cell>
          ))}
        </Row>
        <tr>
          <th className="xcompare__label">
            <span className="row" style={{ gap: 6 }}>
              In
              <Tabs
                tabs={PAYERS.map((p) => ({ id: p, label: currencyAbbrev(p) }))}
                value={state.unit}
                onChange={(u) => onChange({ unit: u })}
              />
            </span>
          </th>
          {columns.map((c) => {
            const r = compared?.get(c.payer);
            return (
              <Cell key={c.payer} column={c} chosen={chosen}>
                {r === undefined || c.each === undefined || !spot ? (
                  <span className="dim">?</span>
                ) : (
                  <span
                    className="row"
                    style={{ gap: 6 }}
                    title={explain(c, r.inUnit, state.unit, spot)}
                  >
                    <strong className={r.cheapest ? "gain" : undefined}>
                      {significantText(r.inUnit)} {unit}
                    </strong>
                    {r.cheapest ? (
                      <Pill tone="gain">cheapest</Pill>
                    ) : (
                      <span className="dim">+{Math.round(r.dearerBy * 100)}%</span>
                    )}
                  </span>
                )}
              </Cell>
            );
          })}
        </tr>
        <Row
          label="Fills"
          title="The smallest whole trade at this ratio: an order fills a lot at a time"
        >
          {columns.map((c) => (
            <Cell key={c.payer} column={c} chosen={chosen}>
              {c.lot ? (
                <span
                  className={coarse(c.lot) ? "loss" : "dim"}
                  title={
                    coarse(c.lot)
                      ? "Neither side of a lot is small: few sellers can fill it. See the ratios near it below."
                      : undefined
                  }
                >
                  {c.lot.items} for {c.lot.pay} {currencyAbbrev(c.payer)}
                </span>
              ) : (
                <span className="dim">?</span>
              )}
            </Cell>
          ))}
        </Row>
      </tbody>
    </table>
  );
}

/** A lot neither side of which is small (100 for 193): few sellers can fill it. */
const coarse = (lot: Lot) => Math.min(lot.items, lot.pay) >= 20;

function Row({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <tr>
      <th className="xcompare__label" title={title}>
        {label}
      </th>
      {children}
    </tr>
  );
}

function Cell({
  column,
  chosen,
  children,
}: {
  column: PayColumn;
  chosen: CurrencyName | undefined;
  children: React.ReactNode;
}) {
  return <td className={column.payer === chosen ? "xcompare--chosen" : undefined}>{children}</td>;
}

/** The sum behind a normalized cost, for its hover: the step the user kept getting lost in. */
function explain(c: PayColumn, inUnit: number, unit: CurrencyName, spot: Spot): string {
  const p = currencyAbbrev(c.payer);
  const u = currencyAbbrev(unit);
  const each = significantText(c.each ?? 0);
  const head = `One costs ${each} ${p}`;
  const r = convert(1, c.payer, unit, spot);
  if (c.payer === unit || r === undefined) return `${head}.`;
  const sum =
    r >= 1
      ? `1 ${p} = ${ratioText(r)} ${u}, so ${each} × ${ratioText(r)}`
      : `1 ${u} = ${ratioText(1 / r)} ${p}, so ${each} ÷ ${ratioText(1 / r)}`;
  return `${head}. ${sum} = ${significantText(inUnit)} ${u}.`;
}
