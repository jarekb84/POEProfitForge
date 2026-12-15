// A variant's material lists, editable: reorder, quantities, remove, add by search; each priced in ex, c, div.
import type { MaterialPlanEntry, Variant } from "@/domain/entities";
import { type Rates, rateOf } from "@/domain/money";
import { CurrencySearch } from "@/features/prices/CurrencySearch";
import { PriceCells, PriceHeads } from "@/features/prices/PriceColumns";
import { useRates } from "@/features/prices/snapshot.repo";
import { DragGrip, moveEntry, useDragOrder } from "@/ui/dragOrder";
import { IconX } from "@/ui/icons";
import { NumberField } from "@/ui/inputs";
import { CurrencyIcon } from "@/ui/primitives";
import { updateVariant } from "./variant.repo";

/**
 * Both of a variant's lists side by side, written straight to the variant:
 * on the variant's own page (priced at the newest rates), and from inside
 * one of its batches (at the batch's craft-time `rates`).
 */
export function VariantPlans({ variant, rates: given }: { variant: Variant; rates?: Rates }) {
  const current = useRates();
  const rates = given ?? current;
  return (
    <div className="grid-2">
      <div className="inset stack">
        <div className="label">Standard materials — applied to every item</div>
        <PlanEditor
          entries={variant.standard}
          onChange={(standard) => updateVariant(variant.id, { standard })}
          rates={rates}
          minQty={0}
          qtyTitle="How many each item gets — by “Apply plan to all”, or one click on the item"
        />
      </div>
      <div className="inset stack">
        <div className="label">Situational — one click away on good rolls, qty per click</div>
        <PlanEditor
          entries={variant.situational}
          onChange={(situational) => updateVariant(variant.id, { situational })}
          rates={rates}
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
 * is the order the buttons sit in on every craft row. Each row states what
 * its quantity costs in ex, c and div: secondary to the list, so quiet.
 */
function PlanEditor({
  entries,
  onChange,
  rates,
  minQty,
  qtyTitle,
}: {
  entries: MaterialPlanEntry[];
  onChange: (e: MaterialPlanEntry[]) => void;
  rates: Rates | undefined;
  /** Standard allows 0 (listed, skipped by bulk apply); a situational click adds at least one. */
  minQty: number;
  qtyTitle: string;
}) {
  const drag = useDragOrder((from, to) => onChange(moveEntry(entries, from, to)));
  return (
    <div className="stack" style={{ gap: 6 }}>
      {entries.length > 0 && (
        <div className="row plan-head" aria-hidden>
          <span className="grow" />
          <span className="price-cols">
            <PriceHeads as="span" size={14} />
          </span>
          <span className="plan-head__x" />
        </div>
      )}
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
          <span className="price-cols" title={`${e.qty} × ${e.currency}`}>
            <PriceCells divine={planPrice(rates, e.currency, e.qty)} rates={rates} as="span" />
          </span>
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

/** What `qty` of a material is worth in divines; undefined without a price. */
function planPrice(rates: Rates | undefined, currency: string, qty: number): number | undefined {
  const r = rates ? rateOf(rates, currency) : undefined;
  return r === undefined ? undefined : r * qty;
}
