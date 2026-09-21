import { useEffect, useRef, useState } from "react";
import type { Item, PriceSnapshot } from "@/domain/entities";
import {
  CHAOS,
  type CurrencyName,
  currencyAbbrev,
  DIVINE,
  EXALTED,
  type Money,
} from "@/domain/money";
import { recordSale } from "@/features/items/item.repo";
import { CurrencyIcon } from "@/ui/primitives";
import { useToast } from "@/ui/toast";

/** The sale columns, in this order. One amount in one of them is the sale. */
const SALE_COLUMNS: CurrencyName[] = [EXALTED, CHAOS, DIVINE];
const SALE_CELL_WIDTH = 64;

/** Orb icons over the three amount columns; sits above the unsold list. */
export function SaleColumnsHeader() {
  return (
    <div className="sale-head" aria-hidden>
      {SALE_COLUMNS.map((c) => (
        <span key={c} className="sale-head__cell" style={{ width: SALE_CELL_WIDTH }}>
          <CurrencyIcon currency={c} size={18} />
        </span>
      ))}
      <span className="sale-head__cell" style={{ width: 54 }} />
    </div>
  );
}

/** Focuses the first unsold row's exalt cell — where Tab from the search box lands. */
export function focusFirstSaleCell(): boolean {
  const el = document.querySelector<HTMLInputElement>(`[data-sale-cell="${SALE_COLUMNS[0]}"]`);
  el?.focus();
  return el !== null;
}

/**
 * Three amount cells — exalt · chaos · divine. Typing in one disables the
 * other two, so Tab lands on Sold; Enter in any cell sells. The sale-time
 * snapshot is the current one (shown in the page header, editable there);
 * it is frozen against the sale on confirm.
 */
export function SaleEntry({
  item,
  snapshot,
  autoFocus,
  onSold,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  autoFocus: boolean;
  onSold: () => void;
}) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [currency, setCurrency] = useState<CurrencyName>();
  const firstRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) firstRef.current?.focus();
  }, [autoFocus]);

  const amount = Number.parseFloat(text);
  const money: Money | undefined =
    currency && Number.isFinite(amount) && amount > 0 ? { amount, currency } : undefined;

  const submit = async () => {
    if (!money) return;
    if (!snapshot) return toast.error("No price snapshot — refresh prices first.");
    try {
      await recordSale(item.id, money, snapshot);
      toast.notify("Sold.");
      onSold();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <span className="row" style={{ gap: 4 }}>
      {SALE_COLUMNS.map((c, i) => (
        <input
          key={c}
          ref={i === 0 ? firstRef : undefined}
          data-sale-cell={c}
          className="input input--sm input--num"
          style={{ width: SALE_CELL_WIDTH }}
          inputMode="decimal"
          placeholder={currencyAbbrev(c)}
          title={`Sold for … ${c}`}
          value={currency === c ? text : ""}
          disabled={currency !== undefined && currency !== c}
          onChange={(e) => {
            setText(e.target.value);
            setCurrency(e.target.value ? c : undefined);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape") {
              setText("");
              setCurrency(undefined);
            }
          }}
        />
      ))}
      <button
        type="button"
        className="btn btn--sm btn--primary"
        style={{ minWidth: 54 }}
        onClick={submit}
        disabled={!money}
      >
        Sold
      </button>
    </span>
  );
}
