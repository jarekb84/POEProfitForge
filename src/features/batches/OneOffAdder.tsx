// The "+" at the end of a craft row's materials: any material, once, on this item only.
import { useEffect, useRef, useState } from "react";
import type { CurrencyName, Rates } from "@/domain/money";
import { CurrencySearch } from "@/features/prices/CurrencySearch";
import { IconPlus } from "@/ui/icons";

/**
 * A one-off: a divine on a good roll, a rune tried once. Click "+", type a
 * few letters, Enter — one unit lands on this item and a slot for it joins
 * the row, where further clicks add more. The empty field offers what other
 * items in the batch already took. Nothing here touches the variant.
 */
export function OneOffAdder({
  onAdd,
  recent,
  exclude,
  rates,
}: {
  onAdd: (currency: CurrencyName) => void;
  /** One-offs used elsewhere in the batch, newest first. */
  recent: CurrencyName[];
  /** Already a slot on this row. */
  exclude: CurrencyName[];
  rates: Rates | undefined;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <span
      ref={wrap}
      className="mat-add"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        className="mat-add__btn"
        title="One-off: add any material to this item only"
        aria-label="Add a one-off material to this item"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <IconPlus />
      </button>
      {open && (
        <span className="mat-add__pop popover">
          <CurrencySearch
            autoFocus
            placeholder="One-off on this item…"
            first={recent}
            exclude={exclude}
            rates={rates}
            onPick={(c) => {
              setOpen(false);
              onAdd(c);
            }}
          />
        </span>
      )}
    </span>
  );
}
