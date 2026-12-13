// Every listed material's unit price in exalts, chaos and divines side by side, plus a converter.
import { Fragment, useState } from "react";
import {
  CHAOS,
  type CurrencyName,
  currencyAbbrev,
  EXALTED,
  formatDivine,
  type Money,
  type Rates,
  rateOf,
} from "@/domain/money";
import { MoneyInput } from "@/ui/money";
import { CurrencyIcon } from "@/ui/primitives";
import { amountIn, COLUMNS, type ConversionSection } from "./conversion";

const SIG = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 3 });

/**
 * One row per material, one column per currency: the same price read three
 * ways, so a rib listed in chaos and a rune listed in exalts compare at a
 * glance. The cell in the denomination the rest of the app would state it
 * in is lit. The first row converts any amount typed into it.
 */
export function ConversionTable({
  sections,
  rates,
}: {
  sections: ConversionSection[];
  rates: Rates | undefined;
}) {
  const [typed, setTyped] = useState<Money>({ amount: 0, currency: CHAOS });
  const typedRate = rates ? rateOf(rates, typed.currency) : undefined;
  const typedDivine =
    typed.amount > 0 && typedRate !== undefined ? typed.amount * typedRate : undefined;
  return (
    <table className="table table--compact conv">
      <thead>
        <tr>
          <th />
          {COLUMNS.map((c) => (
            <th key={c} className="r" title={c}>
              <CurrencyIcon currency={c} size={16} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr className="conv__typed">
          <td>
            <MoneyInput
              size="sm"
              value={typed}
              onChange={setTyped}
              placeholder="convert"
              choices={[CHAOS, EXALTED, ...COLUMNS.filter((c) => c !== CHAOS && c !== EXALTED)]}
            />
          </td>
          <Cells divine={typedDivine} rates={rates} />
        </tr>
        {sections.map((s) => (
          <Fragment key={s.title}>
            <tr className="conv__section">
              <td colSpan={COLUMNS.length + 1}>{s.title}</td>
            </tr>
            {s.currencies.map((c) => (
              <tr key={c}>
                <td className="conv__name" title={c}>
                  <CurrencyIcon currency={c} size={18} />
                  <span>{c}</span>
                </td>
                <Cells divine={rates ? rateOf(rates, c) : undefined} rates={rates} />
              </tr>
            ))}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

function Cells({ divine, rates }: { divine: number | undefined; rates: Rates | undefined }) {
  const lit: CurrencyName | undefined =
    divine !== undefined ? formatDivine(divine, rates).currency : undefined;
  return (
    <>
      {COLUMNS.map((c) => {
        const n = divine === undefined ? undefined : amountIn(divine, c, rates);
        return (
          <td
            key={c}
            className={`r ${c === lit ? "conv__lit" : "dim"}`}
            title={n === undefined ? "" : `${n} ${currencyAbbrev(c)}`}
          >
            {n === undefined ? "—" : SIG.format(n)}
          </td>
        );
      })}
    </>
  );
}
