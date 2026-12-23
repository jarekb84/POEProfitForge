// The sale cells on an unsold row: one amount in exalts, chaos or divines, then Sold.
import { useState } from "react";
import type { Item } from "@/domain/batch";
import type { PriceSnapshot } from "@/domain/snapshot";
import { recordSale } from "@/features/items/item.repo";
import { usePriceCheck } from "@/features/items/usePriceCheck";
import {
  AMOUNT_COLUMNS,
  AmountCells,
  amountOf,
  type CellAmount,
  NO_AMOUNT,
} from "@/ui/AmountCells";
import { CurrencyIcon } from "@/ui/primitives";
import { useGuarded, useToast } from "@/ui/toast";

/** The sale columns: the shared amount cells, in their order. One amount in one of them is the sale. */
const SALE_COLUMNS = AMOUNT_COLUMNS;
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
  const guarded = useGuarded();
  const check = usePriceCheck();
  const [value, setValue] = useState<CellAmount>(NO_AMOUNT);
  const money = amountOf(value);

  const submit = () => {
    if (!money) return;
    if (!snapshot) return toast.error("No price snapshot — refresh prices first.");
    return guarded(async () => {
      await recordSale(item.id, money, snapshot);
      check(item, money, snapshot.rates, true);
      onSold();
    }, "Sold.");
  };

  return (
    <span className="row" style={{ gap: 4 }}>
      <AmountCells
        value={value}
        onChange={setValue}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void submit();
          }
        }}
        focus={autoFocus ? SALE_COLUMNS[0] : undefined}
        lock
        width={SALE_CELL_WIDTH}
        attr="sale"
        title={(c) => `Sold for … ${c}`}
      />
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
