// A craft row's materials: one slot each, clicked to add, by fives, tens or fifties with a key held.
import { type MouseEvent, useMemo } from "react";
import type { Item } from "@/domain/batch";
import type { Variant } from "@/domain/craft";
import {
  type CurrencyName,
  currencyAbbrev,
  formatDivine,
  type Rates,
  rateOf,
} from "@/domain/money";
import { priceReadings } from "@/features/prices/readings";
import { HoverTip } from "@/ui/HoverTip";
import { CurrencyIcon, Island } from "@/ui/primitives";
import { type MaterialSlot, materialSlots } from "./materialSlots";
import { OneOffAdder } from "./OneOffAdder";

/** How many a click is worth: Shift 5, Ctrl 10, both 50; alone, the slot's own step. */
function clickQty(e: MouseEvent, alone: number): number {
  const ten = e.ctrlKey || e.metaKey;
  if (e.shiftKey) return ten ? 50 : 5;
  return ten ? 10 : alone;
}

/**
 * A craft row's materials, one fixed slot each: grey until applied, then lit
 * with its count as a stack-size badge; the row under the pointer has its
 * unused ones in colour. Click adds (by the slot's step), the
 * × takes back one; Shift, Ctrl or both do either by more. Nothing moves, so the same spot keeps clicking. Hovering
 * names the material at once (two runes look alike); resting on it adds
 * what one costs at the craft-time rates and what this item has had.
 */
export function MaterialBar({
  item,
  variant,
  rates,
  recent,
  inert,
  onAdd,
  onRemove,
}: {
  item: Item;
  variant: Variant;
  /** Craft-time rates: what a click costs. */
  rates: Rates | undefined;
  /** One-offs other items in the batch took, newest first: what the "+" offers before typing. */
  recent: CurrencyName[];
  /** Sold, scrapped or closed: shows only what was used, and takes no clicks. */
  inert: boolean;
  onAdd: (currency: CurrencyName, qty: number) => void;
  onRemove: (currency: CurrencyName, qty: number) => void;
}) {
  const slots = useMemo(
    () => materialSlots(variant, item.applications),
    [variant, item.applications],
  );
  return (
    <Island className="mat-bar">
      {slots.map((s, i) => {
        // A little air where the plan's materials end and the situational ones or the one-offs begin.
        const lead = i > 0 && slots[i - 1]?.kind !== s.kind ? "mat-slot--lead" : "";
        // Not used on an item that takes no more: its place stays empty, so the rest keep theirs.
        if (inert && s.qty === 0)
          return <span key={s.currency} className={`mat-gap ${lead}`} aria-hidden />;
        return (
          <HoverTip
            key={s.currency}
            className={`mat-slot ${s.qty > 0 ? "mat-slot--on" : ""} ${lead}`}
            label={s.currency}
            detail={<SlotDetail slot={s} rates={rates} inert={inert} />}
          >
            <button
              type="button"
              className="mat-slot__btn"
              aria-label={inert ? s.currency : `Add ${s.step} ${s.currency}`}
              disabled={inert}
              onClick={(e) => onAdd(s.currency, clickQty(e, s.step))}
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
                onClick={(e) => onRemove(s.currency, clickQty(e, 1))}
              >
                ×
              </button>
            )}
          </HoverTip>
        );
      })}
      {!inert && (
        <OneOffAdder
          recent={recent}
          exclude={slots.map((s) => s.currency)}
          rates={rates}
          onAdd={(c) => onAdd(c, 1)}
        />
      )}
    </Island>
  );
}

const KIND_NOTE: Record<MaterialSlot["kind"], string> = {
  standard: "",
  situational: "situational",
  other: "one-off on this item",
};

function SlotDetail({
  slot: s,
  rates,
  inert,
}: {
  slot: MaterialSlot;
  rates: Rates | undefined;
  inert: boolean;
}) {
  const each = rates ? rateOf(rates, s.currency) : undefined;
  const used = rates && formatDivine(s.divine, rates);
  return (
    <>
      <div>
        {each !== undefined && rates
          ? `Each ${priceReadings(each, rates).join(" · ")}`
          : "No craft-time price"}
      </div>
      {s.qty > 0 && used && (
        <div>
          {fmtQty(s.qty)} on this item: {used.text} {currencyAbbrev(used.currency)} frozen
        </div>
      )}
      {!inert && (
        <>
          <div className="dim">
            {[KIND_NOTE[s.kind], `click +${s.step}`, s.qty > 0 ? "× takes one back" : ""]
              .filter(Boolean)
              .join(" · ")}
          </div>
          <div className="dim">Shift 5 · Ctrl 10 · both 50</div>
        </>
      )}
    </>
  );
}

function fmtQty(q: number): string {
  return Number.isInteger(q) ? String(q) : q.toFixed(1);
}
