import type { MaterialPlanEntry } from "@/domain/entities";
import type { CurrencyName } from "@/domain/money";
import { knowledge } from "@/knowledge";
import { useKnowledge } from "@/knowledge/ready";
import { Autocomplete } from "@/ui/autocomplete";
import { DragGrip, moveEntry, useDragOrder } from "@/ui/dragOrder";
import { IconX } from "@/ui/icons";
import { NumberField } from "@/ui/inputs";
import { CurrencyIcon } from "@/ui/primitives";

/** Add-by-search over the whole currency catalogue — setup only, never the batch view. */
function CurrencySearch({
  onPick,
  exclude,
}: {
  onPick: (c: CurrencyName) => void;
  exclude: CurrencyName[];
}) {
  const ready = useKnowledge();
  return (
    <Autocomplete<CurrencyName>
      size="sm"
      placeholder={ready ? "Add material…" : "Loading…"}
      width={220}
      suggest={(q) =>
        (ready ? knowledge.searchCurrency(q, 10) : [])
          .filter((c) => !exclude.includes(c.name))
          .map((c) => ({
            key: c.name,
            value: c.name,
            label: (
              <>
                <CurrencyIcon currency={c.name} size={18} /> {c.name}
              </>
            ),
          }))
      }
      onPick={onPick}
    />
  );
}

/**
 * A variant's material list: standard (qty per item, bulk-applied) or
 * situational (qty per click). Rows reorder by dragging the grip; the order
 * is the order the buttons sit in on every craft row.
 */
export function PlanEditor({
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
