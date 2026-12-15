// One amount read in exalts, chaos and divines, three cells side by side, and the heads over them.
import {
  type CurrencyName,
  columnAmountText,
  currencyAbbrev,
  formatDivine,
  type Rates,
} from "@/domain/money";
import { CurrencyIcon } from "@/ui/primitives";
import { amountIn, COLUMNS } from "./conversion";

/**
 * The same worth in each of `COLUMNS`, in table cells or in spans (a flex
 * row lines them up with fixed widths, `.price-cols`). `lit` marks the cell
 * in the denomination the rest of the app would state it in: the toolbox
 * wants that, a plan's quieter columns don't. The exact figure is the hover.
 */
export function PriceCells({
  divine,
  rates,
  as: Cell = "td",
  lit = false,
}: {
  divine: number | undefined;
  rates: Rates | undefined;
  as?: "td" | "span";
  lit?: boolean;
}) {
  const shownIn: CurrencyName | undefined =
    lit && divine !== undefined ? formatDivine(divine, rates).currency : undefined;
  return (
    <>
      {COLUMNS.map((c) => {
        const n = divine === undefined ? undefined : amountIn(divine, c, rates);
        return (
          <Cell
            key={c}
            className={`r price-cell ${c === shownIn ? "price-cell--lit" : ""}`}
            title={n === undefined ? "no price" : `${n} ${currencyAbbrev(c)}`}
          >
            {n === undefined ? "—" : columnAmountText(n)}
          </Cell>
        );
      })}
    </>
  );
}

/** The three columns' heads: the currency's icon, its name on hover. */
export function PriceHeads({ as: Cell = "th", size = 16 }: { as?: "th" | "span"; size?: number }) {
  return (
    <>
      {COLUMNS.map((c) => (
        <Cell key={c} className="r price-cell" title={c}>
          <CurrencyIcon currency={c} size={size} />
        </Cell>
      ))}
    </>
  );
}
