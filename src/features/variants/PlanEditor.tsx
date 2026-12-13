// A variant's material lists, editable: reorder, quantities, remove, add by search.
import type { MaterialPlanEntry, Variant } from "@/domain/entities";
import { CurrencySearch } from "@/features/prices/CurrencySearch";
import { DragGrip, moveEntry, useDragOrder } from "@/ui/dragOrder";
import { IconX } from "@/ui/icons";
import { NumberField } from "@/ui/inputs";
import { CurrencyIcon } from "@/ui/primitives";
import { updateVariant } from "./variant.repo";

/**
 * Both of a variant's lists side by side, written straight to the variant:
 * on the variant's own page, and from inside one of its batches.
 */
export function VariantPlans({ variant }: { variant: Variant }) {
  return (
    <div className="grid-2">
      <div className="inset stack">
        <div className="label">Standard materials — applied to every item</div>
        <PlanEditor
          entries={variant.standard}
          onChange={(standard) => updateVariant(variant.id, { standard })}
          minQty={0}
          qtyTitle="How many each item gets — by “Apply plan to all”, or one click on the item"
        />
      </div>
      <div className="inset stack">
        <div className="label">Situational — one click away on good rolls, qty per click</div>
        <PlanEditor
          entries={variant.situational}
          onChange={(situational) => updateVariant(variant.id, { situational })}
          minQty={1}
          qtyTitle="How many one click adds. Removing always takes back one."
        />
      </div>
    </div>
  );
}

/**
 * A variant's material list: standard (qty per item, bulk-applied) or
 * situational (qty per click). Rows reorder by dragging the grip; the order
 * is the order the buttons sit in on every craft row.
 */
function PlanEditor({
  entries,
  onChange,
  minQty,
  qtyTitle,
}: {
  entries: MaterialPlanEntry[];
  onChange: (e: MaterialPlanEntry[]) => void;
  /** Standard allows 0 (listed, skipped by bulk apply); a situational click adds at least one. */
  minQty: number;
  qtyTitle: string;
}) {
  const drag = useDragOrder((from, to) => onChange(moveEntry(entries, from, to)));
  return (
    <div className="stack" style={{ gap: 6 }}>
      {entries.map((e, i) => (
        <div key={e.currency} {...drag.row(i, "row")}>
          <DragGrip {...drag.grip(i)} />
          <CurrencyIcon currency={e.currency} size={20} />
          <span className="grow">{e.currency}</span>
          <NumberField
            value={e.qty}
            min={minQty}
            width={60}
            title={qtyTitle}
            onCommit={(qty) =>
              onChange(
                entries.map((x) =>
                  x.currency === e.currency ? { ...x, qty: Math.max(minQty, qty ?? minQty) } : x,
                ),
              )
            }
          />
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon"
            title="Remove"
            onClick={() => onChange(entries.filter((x) => x.currency !== e.currency))}
          >
            <IconX />
          </button>
        </div>
      ))}
      <CurrencySearch
        exclude={entries.map((e) => e.currency)}
        onPick={(currency) => onChange([...entries, { currency, qty: 1 }])}
      />
    </div>
  );
}
