import type { ReactNode } from "react";
import type { Item, PriceSnapshot } from "@/domain/entities";
import { itemBaseCost, itemCraftCost, itemTotalCost } from "@/domain/entities";
import { GradeExplain } from "@/features/grading/GradeView";
import { IconTrash } from "@/ui/icons";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { CurrencyIcon } from "@/ui/primitives";
import { ItemDetail } from "./ItemView";
import { removeApplication } from "./item.repo";
import { PriceCell } from "./PriceCell";

/**
 * Everything known about one item, the same everywhere an item row expands:
 * the base as bought (and what it cost), the result with every modifier,
 * the materials applied with their frozen costs, what the grade matched, and
 * the sale. Read-only except in `crafting` mode, where the purchase price is
 * editable and a material application can be removed.
 */
export function ItemDossier({
  item,
  mode = "readonly",
  snapshot,
  actions,
}: {
  item: Item;
  mode?: "readonly" | "crafting";
  /** Crafting mode: the snapshot purchase-price edits freeze against. */
  snapshot?: PriceSnapshot;
  /** Extra controls for the header row (remove item, undo sale, open batch…). */
  actions?: ReactNode;
}) {
  const cost = itemTotalCost(item);
  const profit = item.sale ? item.sale.price.divine - cost : undefined;
  return (
    <div className="stack">
      <div className="row row--between row--wrap">
        <span className="row row--wrap" style={{ gap: 14 }}>
          <span className="subtle" title="Base cost + materials = total, all frozen">
            <MoneyText divine={itemBaseCost(item)} /> <span className="dim">+</span>{" "}
            <MoneyText divine={itemCraftCost(item)} /> <span className="dim">=</span>{" "}
            <b>
              <MoneyText divine={cost} />
            </b>
          </span>
          {item.sale && (
            <>
              <span className="subtle">
                sold for <MoneyAsPaid money={item.sale.price} divine={item.sale.price.divine} />{" "}
                <span className="dim">=</span> <MoneyText divine={item.sale.price.divine} />{" "}
                <span className="dim">on {new Date(item.sale.soldAt).toLocaleDateString()}</span>
              </span>
              {profit !== undefined && (
                <span className={profit >= 0 ? "gain" : "loss"}>
                  <MoneyText divine={profit} signed tone="none" /> {profit >= 0 ? "profit" : "loss"}
                </span>
              )}
            </>
          )}
        </span>
        {actions && <span className="row">{actions}</span>}
      </div>

      <div className="grid-2">
        <div className="stack" style={{ gap: 6 }}>
          <div className="label row" style={{ gap: 8 }}>
            Base as bought
            {mode === "crafting" && snapshot ? (
              <PriceCell item={item} snapshot={snapshot} autoFocus={false} onFocused={noop} />
            ) : item.basePrice ? (
              <MoneyAsPaid money={item.basePrice} divine={item.basePrice.divine} />
            ) : (
              <span className="dim">no price</span>
            )}
            <span className="dim" style={{ textTransform: "none", letterSpacing: 0 }}>
              {new Date(item.acquiredAt).toLocaleString()}
            </span>
          </div>
          <ItemDetail item={item.base} />
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="label row" style={{ gap: 8 }}>
            Result
            {item.resultCapturedAt && (
              <span className="dim" style={{ textTransform: "none", letterSpacing: 0 }}>
                {new Date(item.resultCapturedAt).toLocaleString()}
              </span>
            )}
          </div>
          {item.result ? (
            <ItemDetail item={item.result} />
          ) : (
            <span className="dim">Not captured yet.</span>
          )}
        </div>
      </div>

      {item.applications.length > 0 && (
        <div>
          <div className="label mb">Materials applied</div>
          <table className="table table--compact" style={{ maxWidth: 620 }}>
            <tbody>
              {item.applications.map((a) => (
                <tr key={a.id}>
                  <td>
                    <CurrencyIcon currency={a.currency} size={16} /> {a.currency}
                  </td>
                  <td className="r">{a.qty}</td>
                  <td className="r">
                    <MoneyText divine={a.qty * a.divineEach} />
                  </td>
                  <td className="dim">{new Date(a.appliedAt).toLocaleString()}</td>
                  {mode === "crafting" && (
                    <td>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm btn--icon"
                        title="Remove"
                        onClick={() => removeApplication(item.id, a.id)}
                      >
                        <IconTrash />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {item.grade && (
        <div>
          <div className="label mb">What the grade matched</div>
          <div style={{ maxWidth: 720 }}>
            <GradeExplain grade={item.grade} />
          </div>
        </div>
      )}
    </div>
  );
}

const noop = () => {};
