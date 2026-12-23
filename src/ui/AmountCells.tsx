// One amount typed in one of three currency cells (exalt · chaos · divine): the cell is the currency, so there is no picker to switch.
import { type KeyboardEvent, useEffect, useRef } from "react";
import { CHAOS, type CurrencyName, currencyAbbrev, DIVINE, EXALTED } from "@/domain/money";
import { CurrencyIcon } from "./primitives";

/** The cells, in this order, wherever an amount is typed this way. */
export const AMOUNT_COLUMNS: CurrencyName[] = [EXALTED, CHAOS, DIVINE];

/** What the cells hold: the text as typed, and the cell it was typed in. */
export interface CellAmount {
  text: string;
  currency?: CurrencyName;
}

export const NO_AMOUNT: CellAmount = { text: "" };

/** The amount as a number, when the text is one above zero. */
export function amountOf(v: CellAmount): { amount: number; currency: CurrencyName } | undefined {
  const amount = Number.parseFloat(v.text);
  return v.currency && Number.isFinite(amount) && amount > 0
    ? { amount, currency: v.currency }
    : undefined;
}

/**
 * Typing in a cell makes it the currency and empties the others; the first
 * letter of a currency (e, c, d) moves the amount to its cell without
 * leaving the keyboard. Escape empties them all. `lock` disables the other
 * cells while one holds text, so Tab leaves the group (the sale's Sold
 * button); `icons` puts each currency's orb beside its cell instead of
 * naming it in the placeholder. `attr` names the data attribute each cell
 * carries (`data-<attr>-cell="Divine Orb"`), for focusing it from outside.
 */
export function AmountCells({
  value,
  onChange,
  onKeyDown,
  focus,
  lock = false,
  icons = false,
  width,
  attr,
  title,
}: {
  value: CellAmount;
  onChange: (v: CellAmount) => void;
  /** Keys the cells don't handle themselves (Enter, Tab). */
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  /** Put the cursor in this cell (on mount and whenever it changes). */
  focus?: CurrencyName;
  lock?: boolean;
  icons?: boolean;
  width: number;
  attr: string;
  title: (c: CurrencyName) => string;
}) {
  const refs = useRef(new Map<CurrencyName, HTMLInputElement>());
  useEffect(() => {
    // Selected, so typing replaces what is there.
    if (focus) refs.current.get(focus)?.select();
  }, [focus]);

  return (
    <span className="row" style={{ gap: icons ? 8 : 4 }}>
      {AMOUNT_COLUMNS.map((c) => {
        const input = (
          <input
            key={c}
            ref={(el) => {
              if (el) refs.current.set(c, el);
              else refs.current.delete(c);
            }}
            {...{ [`data-${attr}-cell`]: c }}
            className="input input--sm input--num"
            style={{ width }}
            inputMode="decimal"
            placeholder={icons ? "" : currencyAbbrev(c)}
            title={title(c)}
            value={value.currency === c ? value.text : ""}
            disabled={
              lock && value.currency !== undefined && value.text !== "" && value.currency !== c
            }
            onChange={(e) => {
              const text = e.target.value;
              onChange(text ? { text, currency: c } : NO_AMOUNT);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") return onChange(NO_AMOUNT);
              if (/^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
                const k = e.key.toLowerCase();
                const hit = AMOUNT_COLUMNS.find((x) => currencyAbbrev(x).startsWith(k));
                if (!hit) return;
                e.preventDefault();
                if (value.text) {
                  onChange({ text: value.text, currency: hit });
                  // After the render that enables it, when the others are locked.
                  requestAnimationFrame(() => refs.current.get(hit)?.focus());
                }
                return;
              }
              onKeyDown?.(e);
            }}
          />
        );
        return icons ? (
          <span key={c} className="row" style={{ gap: 3 }}>
            {input}
            <CurrencyIcon currency={c} size={16} />
          </span>
        ) : (
          input
        );
      })}
    </span>
  );
}
