import { useState } from "react";
import { href } from "@/app/router";
import type { Item, PriceSnapshot } from "@/domain/entities";
import { itemActive, itemTotalCost } from "@/domain/entities";
import { GradePill } from "@/features/grading/GradeView";
import { ItemDossier, ScrapButton } from "@/features/items/ItemDossier";
import { ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import { undoSale, unscrapItem } from "@/features/items/item.repo";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { ListRow, Pill, relativeTime } from "@/ui/primitives";
import { SaleEntry } from "./SaleEntry";

/** One item in stock: its cost, and — while unsold — the cells that sell it. */
export function InventoryRow({
  item,
  snapshot,
  highlighted,
  context,
  onSold,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  highlighted: boolean;
  context: string;
  onSold: () => void;
}) {
  const [open, setOpen] = useState(highlighted);
  const shown = item.result ?? item.base;
  const cost = itemTotalCost(item);
  const profit = item.sale ? item.sale.price.divine - cost : item.scrapped ? -cost : undefined;

  return (
    <div style={highlighted ? { outline: "2px solid var(--gold)", borderRadius: 6 } : undefined}>
      <ListRow
        open={open}
        onToggle={() => setOpen((o) => !o)}
        className={item.scrapped ? "lrow--scrapped" : undefined}
        detail={
          <ItemDossier
            item={item}
            actions={
              <>
                {item.sale && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => undoSale(item.id)}
                  >
                    Undo sale
                  </button>
                )}
                {item.scrapped && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => unscrapItem(item.id)}
                    title="Put it back in play"
                  >
                    Unscrap
                  </button>
                )}
                {itemActive(item) && <ScrapButton itemId={item.id} />}
                <a
                  className="btn btn--ghost btn--sm"
                  href={href({ view: "batch", batchId: item.batchId })}
                >
                  Open batch
                </a>
              </>
            }
          />
        }
        actions={
          itemActive(item) ? (
            <SaleEntry item={item} snapshot={snapshot} autoFocus={highlighted} onSold={onSold} />
          ) : undefined
        }
        alwaysShowActions
      >
        <ItemTitle item={shown} />
        <GradePill grade={item.grade} />
        {item.result && <TierQualityPill item={item.result} />}
        {!item.result && <Pill tone="muted">base only</Pill>}
        <span className="lrow__meta">{context}</span>
        <span className="lrow__meta" title="Total cost, frozen">
          cost <MoneyText divine={cost} />
        </span>
        {item.sale ? (
          <>
            <span className="lrow__meta">
              <MoneyAsPaid money={item.sale.price} divine={item.sale.price.divine} /> ·{" "}
              {relativeTime(item.sale.soldAt)}
            </span>
            {profit !== undefined && (
              <Pill tone={profit >= 0 ? "gain" : "loss"}>
                <MoneyText divine={profit} signed tone="none" /> {profit >= 0 ? "Profit" : "Loss"}
              </Pill>
            )}
          </>
        ) : item.scrapped ? (
          <>
            <span className="lrow__meta">scrapped · {relativeTime(item.scrapped.at)}</span>
            {profit !== undefined && (
              <Pill tone="loss">
                <MoneyText divine={profit} signed tone="none" /> Loss
              </Pill>
            )}
          </>
        ) : (
          <span className="lrow__meta">
            {relativeTime(item.resultCapturedAt ?? item.acquiredAt)}
          </span>
        )}
      </ListRow>
    </div>
  );
}
