// One item in the crafting stage: what it is, what went into it, what it cost, and how it sold or should.
import type { Item } from "@/domain/batch";
import type { Variant } from "@/domain/craft";
import { itemActive } from "@/domain/item";
import type { CurrencyName } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { GradePill } from "@/features/grading/GradeView";
import { ItemCostLine } from "@/features/items/ItemCost";
import { ItemDossier, ScrapButton } from "@/features/items/ItemDossier";
import { AffixPills, ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import { applyMaterial, deleteItem, removeUnits, unscrapItem } from "@/features/items/item.repo";
import { OutcomePill } from "@/features/items/OutcomePill";
import { ScorePill } from "@/features/pricing/ScorePill";
import { SpeedHint } from "@/features/summary/SpeedHint";
import { IconTrash } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { Island, ListRow, Pill } from "@/ui/primitives";
import { useGuarded, useToast } from "@/ui/toast";
import { MaterialBar } from "./MaterialBar";

/** One item in the crafting stage: what it is, what went into it, what it cost. */
export function CraftRow({
  item,
  variant,
  snapshot,
  purchaseSnapshot,
  oneOffs,
  armed,
  onArm,
  open,
  onToggle,
  readOnly,
  focus,
  onFocused,
  onPriced,
}: {
  item: Item;
  variant: Variant;
  /** Craft-time rates: what a material click freezes at. */
  snapshot: PriceSnapshot | undefined;
  /** The newest rates: what a purchase price typed now freezes at. */
  purchaseSnapshot: PriceSnapshot | undefined;
  /** Materials outside the plan that items in this batch took, newest first. */
  oneOffs: CurrencyName[];
  armed: boolean;
  onArm: () => void;
  open: boolean;
  onToggle: () => void;
  /** Closed batch: no material buttons, no removal, no pasting. */
  readOnly: boolean;
  /** Land the cursor in a field: a base just added (price), the next row to price (projected). */
  focus: "price" | "projected" | undefined;
  onFocused: () => void;
  /** Its projected price was entered with Enter or Tab. */
  onPriced: () => void;
}) {
  const toast = useToast();
  const guarded = useGuarded();
  const shown = item.result ?? item.base;
  // A scrapped or sold item takes no more materials and no more pastes.
  const inert = readOnly || !itemActive(item);

  const add = (currency: CurrencyName, qty: number) => {
    if (!snapshot) return toast.error("No craft-time prices.");
    return guarded(() => applyMaterial(item.id, currency, qty, snapshot));
  };

  return (
    <ListRow
      open={open}
      onToggle={onToggle}
      detail={
        <CraftRowDetail
          item={item}
          snapshot={purchaseSnapshot}
          readOnly={readOnly}
          focus={focus}
          onFocused={onFocused}
          onPriced={onPriced}
        />
      }
      id={`item-${item.id}`}
      className={item.scrapped ? "lrow--scrapped" : undefined}
    >
      <ItemTitle item={shown} />
      {item.result ? <GradePill grade={item.grade} /> : <AffixPills item={item.base} />}
      <ScorePill item={item} />
      {item.result && <TierQualityPill item={item.result} />}
      {item.scrapped && (
        <Pill tone="muted" title={`Scrapped ${new Date(item.scrapped.at).toLocaleString()}`}>
          scrapped
        </Pill>
      )}

      <MaterialBar
        item={item}
        variant={variant}
        rates={snapshot?.rates}
        recent={oneOffs}
        inert={inert}
        onAdd={add}
        onRemove={(currency, qty) => guarded(() => removeUnits(item.id, currency, qty))}
      />

      <span className="lrow__meta craft-cost" title="Base cost + crafting cost">
        <ItemCostLine item={item} />
        <OutcomePill item={item} />
        <SpeedHint item={item} />
        {!readOnly && !item.sale && (
          <Island
            className={`lrow__actions craft-actions ${(!item.result && !item.scrapped) || armed ? "lrow__actions--always" : ""}`}
          >
            {item.scrapped ? (
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                onClick={() => unscrapItem(item.id)}
                title="Put it back in play"
              >
                Unscrap
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={`btn btn--sm ${armed ? "btn--primary" : "btn--ghost"}`}
                  onClick={onArm}
                  title="Record the item on the clipboard as this base's result"
                >
                  {item.result ? "Re-paste result" : "Paste result"}
                </button>
                <ScrapButton itemId={item.id} />
              </>
            )}
          </Island>
        )}
      </span>
    </ListRow>
  );
}

function CraftRowDetail({
  item,
  snapshot,
  readOnly,
  focus,
  onFocused,
  onPriced,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  readOnly: boolean;
  focus: "price" | "projected" | undefined;
  onFocused: () => void;
  onPriced: () => void;
}) {
  return (
    <ItemDossier
      item={item}
      mode={readOnly ? "readonly" : "crafting"}
      snapshot={snapshot}
      focus={focus}
      onFocused={onFocused}
      onPriced={onPriced}
      actions={
        !readOnly &&
        !item.sale && (
          <>
            {item.scrapped ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => unscrapItem(item.id)}
              >
                Unscrap
              </button>
            ) : (
              <ScrapButton itemId={item.id} />
            )}
            <ConfirmButton
              className="btn btn--ghost btn--sm btn--danger"
              title="Delete this item and its costs from the batch"
              confirmText="Remove item?"
              onConfirm={() => deleteItem(item.id)}
            >
              <IconTrash /> Remove
            </ConfirmButton>
          </>
        )
      }
    />
  );
}
