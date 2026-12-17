// Which currency to buy an item in: one column per payer, the order as typed and as the game prints it, what one costs, the cheapest.
import { type CurrencyName, currencyAbbrev } from "@/domain/money";
import { ratioText, significantText } from "@/features/prices/readings";
import { CurrencyIcon, Pill, Tabs } from "@/ui/primitives";
import { Sparkline } from "@/ui/Sparkline";
import type { PayColumn } from "./columns";
import { type ExchangeState, PAYERS } from "./exchangeState";
import { compareCosts, convert, gameRatio, type Spot } from "./ratio";

/**
 * The user's spreadsheet, made to read itself. Rows top to bottom: the
 * market's price, "I want / I have" as typed in-game (the market's in grey
 * until typed), the ratio as the exchange prints it (to match by eye), what
 * one costs in that currency, every column's cost in one unit (the
 * cheapest marked), and the batch a seller needs to fill it once. A column
 * header picks the currency the buy order below is for; "▼ order" marks it.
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
  const dimUnlessTyped = (c: PayColumn) => (c.typed ? undefined : "dim");
  return (
    <table className="table table--compact xcompare">
      <thead>
        <tr>
          <th />
          {columns.map((c) => (
            <th key={c.payer} className={c.payer === chosen ? "xcompare__th--chosen" : undefined}>
              <button
                type="button"
                className="xcompare__head"
                aria-pressed={c.payer === chosen}
                title={`Work out the buy order below paying in ${c.payer}`}
                onClick={() => onChange({ payWith: c.payer })}
              >
                <CurrencyIcon currency={c.payer} size={20} title="" />
                {c.payer.replace(" Orb", "")}
              </button>
              {c.payer === chosen && (
                <span
                  className="xcompare__mark"
                  title="The buy order below is worked out for this column"
                >
                  ▼ order
                </span>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <Row label="Market" title="poe.ninja's price for one in each currency, and its last week">
          {columns.map((c) => (
            <td key={c.payer}>
              {c.marketEach === undefined ? (
                <span className="dim">?</span>
              ) : (
                <span className="xcompare__market">
                  <span className="dim">{significantText(c.marketEach)}</span>
                  {c.pair && (
                    <Sparkline
                      points={c.pair.history}
                      format={significantText}
                      width={44}
                      stacked
                    />
                  )}
                </span>
              )}
            </td>
          ))}
        </Row>
        {(["want", "have"] as const).map((side) => (
          <Row
            key={side}
            label={side === "want" ? "I want" : "I have"}
            title={
              side === "want"
                ? "How many of the item the order asks for, as the exchange's box takes it"
                : "How much of the currency the order puts up"
            }
          >
            {columns.map((c) => (
              <td key={c.payer}>
                <span className="row" style={{ gap: 4 }}>
                  <input
                    className="input input--sm input--num"
                    style={{ width: 56 }}
                    inputMode="decimal"
                    aria-label={`${side === "want" ? "Want" : "Have"}, paying in ${c.payer}`}
                    placeholder={c.placeholder?.[side] ?? ""}
                    value={state.orders[item]?.[c.payer]?.[side] ?? ""}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => onOrder(c.payer, side, e.target.value)}
                  />
                  <CurrencyIcon currency={side === "want" ? item : c.payer} size={18} />
                </span>
              </td>
            ))}
          </Row>
        ))}
        <Row label="In game" title="The order's ratio as the exchange prints it between the boxes">
          {columns.map((c) => (
            <td key={c.payer} className="xcompare__ratio">
              {c.lot ? <span className={dimUnlessTyped(c)}>{gameRatio(c.lot)}</span> : "?"}
            </td>
          ))}
        </Row>
        <Row label="One costs" title="I have ÷ I want: one of the item, in that column's currency">
          {columns.map((c) => (
            <td key={c.payer}>
              {c.each === undefined ? (
                <span className="dim">?</span>
              ) : (
                <span className={dimUnlessTyped(c)}>
                  {significantText(c.each)} {currencyAbbrev(c.payer)}
                </span>
              )}
            </td>
          ))}
        </Row>
        <tr>
          <th className="xcompare__label" title="Every column's cost of one, read in one currency">
            <span className="xcompare__unit">
              Relative price in
              <Tabs
                tabs={PAYERS.map((p) => ({
                  id: p,
                  label: <CurrencyIcon currency={p} size={16} title="" />,
                  title: `Compare in ${p}`,
                }))}
                value={state.unit}
                onChange={(u) => onChange({ unit: u })}
              />
            </span>
          </th>
          {columns.map((c) => {
            const r = compared?.get(c.payer);
            return (
              <td key={c.payer}>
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
              </td>
            );
          })}
        </tr>
        <Row
          label="Batch"
          title="How many a seller must have to fill the order once: fewer, more sellers can"
        >
          {columns.map((c) => (
            <td key={c.payer}>
              {c.lot ? (
                <span className="row" style={{ gap: 4 }}>
                  <span className={dimUnlessTyped(c)}>{c.lot.items}</span>
                  <CurrencyIcon currency={item} size={16} />
                </span>
              ) : (
                <span className="dim">?</span>
              )}
            </td>
          ))}
        </Row>
      </tbody>
    </table>
  );
}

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

/** The sum behind a relative price, for its hover: the step the user kept getting lost in. */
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
