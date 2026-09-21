import { useMemo } from "react";
import type { Item, PriceSnapshot, Variant } from "@/domain/entities";
import { itemActive, itemBaseCost, itemCraftCost, itemTotalCost } from "@/domain/entities";
import type { CurrencyName } from "@/domain/money";
import { GradePill } from "@/features/grading/GradeView";
import { ItemDossier, ScrapButton } from "@/features/items/ItemDossier";
import { AffixPills, ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import {
  applyMaterial,
  deleteItem,
  removeApplication,
  unscrapItem,
} from "@/features/items/item.repo";
import { IconTrash } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { CurrencyIcon, ListRow, Pill } from "@/ui/primitives";
import { useToast } from "@/ui/toast";

/** One item in the crafting stage: what it is, what went into it, what it cost. */
export function CraftRow({
  item,
  variant,
  snapshot,
  armed,
  onArm,
  open,
  onToggle,
  readOnly,
  focusPrice,
  onPriceFocused,
}: {
  item: Item;
  variant: Variant;
  snapshot: PriceSnapshot | undefined;
  armed: boolean;
  onArm: () => void;
  open: boolean;
  onToggle: () => void;
  /** Closed batch: no material buttons, no removal, no pasting. */
  readOnly: boolean;
  /** A base just added mid-craft: land the cursor in its purchase price. */
  focusPrice: boolean;
  onPriceFocused: () => void;
}) {
  const toast = useToast();
  const shown = item.result ?? item.base;
  // A scrapped or sold item takes no more materials and no more pastes.
  const inert = readOnly || !itemActive(item);

  const add = async (currency: CurrencyName) => {
    if (!snapshot) return toast.error("No craft-time prices.");
    try {
      await applyMaterial(item.id, currency, 1, snapshot);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  // Group applications by currency for a compact chip row; removal targets the newest of that currency.
  const grouped = useMemo(() => {
    const m = new Map<CurrencyName, { qty: number; divine: number; lastId: string }>();
    for (const a of item.applications) {
      const g = m.get(a.currency) ?? { qty: 0, divine: 0, lastId: a.id };
      g.qty += a.qty;
      g.divine += a.qty * a.divineEach;
      g.lastId = a.id;
      m.set(a.currency, g);
    }
    return [...m.entries()];
  }, [item.applications]);

  return (
    <ListRow
      open={open}
      onToggle={onToggle}
      detail={
        <CraftRowDetail
          item={item}
          snapshot={snapshot}
          readOnly={readOnly}
          focusPrice={focusPrice}
          onPriceFocused={onPriceFocused}
        />
      }
      id={`item-${item.id}`}
      className={item.scrapped ? "lrow--scrapped" : undefined}
    >
      <ItemTitle item={shown} />
      {item.result ? <GradePill grade={item.grade} /> : <AffixPills item={item.base} />}
      {item.result && <TierQualityPill item={item.result} />}
      {item.scrapped && (
        <Pill tone="muted" title={`Scrapped ${new Date(item.scrapped.at).toLocaleString()}`}>
          scrapped
        </Pill>
      )}
      {item.sale && (
        <Pill tone="gain" title={`Sold ${new Date(item.sale.soldAt).toLocaleString()}`}>
          sold <MoneyAsPaid money={item.sale.price} divine={item.sale.price.divine} />
        </Pill>
      )}

      <span className="mat-icons" style={{ marginLeft: 8 }}>
        {grouped.map(([currency, g]) => (
          <span
            key={currency}
            className="mat-chip"
            title={`${g.qty}× ${currency} — ${g.divine.toFixed(3)} div frozen`}
          >
            <CurrencyIcon currency={currency} size={16} />
            <span className="mat-chip__qty">{g.qty}</span>
            {!inert && (
              <button
                type="button"
                className="mat-chip__x"
                title={`Remove one ${currency}`}
                onClick={(e) => {
                  e.stopPropagation();
                  removeApplication(item.id, g.lastId);
                }}
              >
                ×
              </button>
            )}
          </span>
        ))}
        {!inert && (
          <span
            className="mat-add"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            role="presentation"
          >
            {variant.standard.map((s) => (
              <button
                key={s.currency}
                type="button"
                className="mat-add__btn"
                title={`+1 ${s.currency}`}
                onClick={() => add(s.currency)}
              >
                <CurrencyIcon currency={s.currency} size={16} />
              </button>
            ))}
            {variant.situational.map((c) => (
              <button
                key={c}
                type="button"
                className="mat-add__btn mat-add__btn--situational"
                title={`+1 ${c} (situational)`}
                onClick={() => add(c)}
              >
                <CurrencyIcon currency={c} size={16} />
              </button>
            ))}
          </span>
        )}
      </span>

      <span className="lrow__meta craft-cost" title="Base cost + crafting cost">
        <MoneyText divine={itemBaseCost(item)} /> <span className="dim">+</span>{" "}
        <MoneyText divine={itemCraftCost(item)} /> <span className="dim">=</span>{" "}
        <MoneyText divine={itemTotalCost(item)} />
        {!readOnly && !item.sale && (
          <span
            className={`lrow__actions craft-actions ${(!item.result && !item.scrapped) || armed ? "lrow__actions--always" : ""}`}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            role="presentation"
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
          </span>
        )}
      </span>
    </ListRow>
  );
}

function CraftRowDetail({
  item,
  snapshot,
  readOnly,
  focusPrice,
  onPriceFocused,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  readOnly: boolean;
  focusPrice: boolean;
  onPriceFocused: () => void;
}) {
  return (
    <ItemDossier
      item={item}
      mode={readOnly ? "readonly" : "crafting"}
      snapshot={snapshot}
      focusPrice={focusPrice}
      onPriceFocused={onPriceFocused}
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
