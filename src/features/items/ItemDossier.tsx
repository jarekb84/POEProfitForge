import { type ReactNode, useState } from "react";
import type { Item, PriceSnapshot, ResultCapture } from "@/domain/entities";
import { itemBaseCost, itemCraftCost, itemTotalCost } from "@/domain/entities";
import { GradeExplain } from "@/features/grading/GradeView";
import { IconTrash } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { CurrencyIcon, relativeTime } from "@/ui/primitives";
import { diffModifiers } from "./diff";
import { ItemDetail, type PriorCapture } from "./ItemView";
import { removeApplication, scrapItem } from "./item.repo";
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
  // A scrapped item's cost is a realized loss, not sunk-until-sold.
  const profit = item.sale ? item.sale.price.divine - cost : item.scrapped ? -cost : undefined;
  const history = item.resultHistory ?? [];
  // What capture `i` (history index; history.length = the current result) is compared against.
  const priorOf = (i: number): PriorCapture => {
    const h = history[i - 1];
    return h ? { item: h.parsed, grade: h.grade } : { item: item.base };
  };
  const removedNow = item.result
    ? diffModifiers(priorOf(history.length).item, item.result).removed.length
    : 0;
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
          {item.scrapped && profit !== undefined && (
            <span className="loss" title="Vendored for gold; the cost stays as a loss">
              scrapped {new Date(item.scrapped.at).toLocaleDateString()} ·{" "}
              <MoneyText divine={profit} signed tone="none" /> loss
            </span>
          )}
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
            {history.length > 0 && (
              <span
                className="dim"
                style={{ textTransform: "none", letterSpacing: 0 }}
                title="Re-pasted results; every earlier capture is kept below"
              >
                · capture {history.length + 1}
              </span>
            )}
            {removedNow > 0 && (
              <span className="loss" style={{ textTransform: "none", letterSpacing: 0 }}>
                −{removedNow} removed
              </span>
            )}
          </div>
          {item.result ? (
            <ItemDetail item={item.result} previous={priorOf(history.length)} />
          ) : (
            <span className="dim">Not captured yet.</span>
          )}
          {history.length > 0 && <EarlierCaptures history={history} priorOf={priorOf} />}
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

/**
 * Vendor it for gold: out of the crafting and selling lists, costs kept as a
 * loss. Two clicks, reversible — unlike Remove, which deletes the spend.
 */
export function ScrapButton({ itemId }: { itemId: string }) {
  return (
    <ConfirmButton
      className="btn btn--ghost btn--sm"
      title="Scrap: vendored for gold. Its cost stays in the batch as a loss; it leaves the lists. Reversible."
      confirmText="Scrap?"
      onConfirm={() => scrapItem(itemId)}
    >
      Scrap
    </ConfirmButton>
  );
}

/** The re-pasted results before the current one, one click from being read in full. */
function EarlierCaptures({
  history,
  priorOf,
}: {
  history: ResultCapture[];
  priorOf: (i: number) => PriorCapture;
}) {
  const [open, setOpen] = useState<number>();
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row row--wrap" style={{ gap: 6 }}>
        <span className="dim" style={{ fontSize: 11.5 }}>
          Earlier captures
        </span>
        {history.map((h, i) => (
          <button
            key={h.capturedAt}
            type="button"
            className={`btn btn--sm ${open === i ? "" : "btn--ghost"}`}
            onClick={() => setOpen((o) => (o === i ? undefined : i))}
            title={new Date(h.capturedAt).toLocaleString()}
          >
            {i + 1} · {relativeTime(h.capturedAt)}
          </button>
        ))}
      </div>
      {open !== undefined && history[open] && (
        <div className="inset" style={{ padding: 8 }}>
          <ItemDetail item={history[open].parsed} previous={priorOf(open)} />
        </div>
      )}
    </div>
  );
}
