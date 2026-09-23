import { useMemo } from "react";
import type { Item, Variant } from "@/domain/entities";
import type { CurrencyName } from "@/domain/money";
import { CurrencyIcon, Island } from "@/ui/primitives";
import { type MaterialSlot, materialSlots } from "./materialSlots";

/**
 * A craft row's materials, one fixed slot each: dim until applied, then lit
 * with its count as a stack-size badge. Click adds (by the slot's step), the
 * × takes back one. Nothing moves, so the same spot keeps clicking.
 */
export function MaterialBar({
  item,
  variant,
  inert,
  onAdd,
  onRemoveOne,
}: {
  item: Item;
  variant: Variant;
  /** Sold, scrapped or closed: shows only what was used, and takes no clicks. */
  inert: boolean;
  onAdd: (currency: CurrencyName, qty: number) => void;
  onRemoveOne: (currency: CurrencyName) => void;
}) {
  const slots = useMemo(
    () => materialSlots(variant, item.applications),
    [variant, item.applications],
  );
  const shown = inert ? slots.filter((s) => s.qty > 0) : slots;
  if (shown.length === 0) return null;
  return (
    <Island className="mat-bar">
      {shown.map((s) => (
        <span
          key={s.currency}
          className={`mat-slot ${s.qty > 0 ? "mat-slot--on" : ""} ${
            s.kind === "situational" && s.qty === 0 ? "mat-slot--situational" : ""
          }`}
        >
          <button
            type="button"
            className="mat-slot__btn"
            title={slotTitle(s, inert)}
            disabled={inert}
            onClick={() => onAdd(s.currency, s.step)}
          >
            <CurrencyIcon currency={s.currency} size={18} title="" />
            {s.qty > 0 && <span className="mat-slot__qty">{fmtQty(s.qty)}</span>}
          </button>
          {!inert && s.qty > 0 && (
            <button
              type="button"
              className="mat-slot__x"
              title={`Remove one ${s.currency}`}
              aria-label={`Remove one ${s.currency}`}
              onClick={() => onRemoveOne(s.currency)}
            >
              ×
            </button>
          )}
        </span>
      ))}
    </Island>
  );
}

function slotTitle(s: MaterialSlot, inert: boolean): string {
  const used =
    s.qty > 0 ? `${fmtQty(s.qty)}× ${s.currency} — ${s.divine.toFixed(3)} div frozen` : "";
  if (inert) return used;
  const add = `Click: +${s.step} ${s.currency}${s.kind === "situational" ? " (situational)" : ""}`;
  return used ? `${used}\n${add} · ×: remove one` : add;
}

function fmtQty(q: number): string {
  return Number.isInteger(q) ? String(q) : q.toFixed(1);
}
