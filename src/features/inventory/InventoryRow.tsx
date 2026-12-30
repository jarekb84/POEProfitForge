// One item in stock or sold: its cost, its outcome, how fast it went, and while unsold the cells that sell it.
import { href } from "@/app/router";
import type { Item } from "@/domain/batch";
import { itemActive, itemCostSnapshotId, itemProfit, itemTotalCost } from "@/domain/item";
import type { PriceSnapshot } from "@/domain/snapshot";
import { GradePill } from "@/features/grading/GradeView";
import { ItemDossier, ScrapButton } from "@/features/items/ItemDossier";
import { ItemTitle } from "@/features/items/ItemView";
import { unscrapItem } from "@/features/items/item.repo";
import { OutcomePill, TimeToSell } from "@/features/items/OutcomePill";
import { undoSale } from "@/features/items/sale.repo";
import { ScorePill } from "@/features/pricing/panels/ScorePill";
import { listedAt } from "@/features/summary/profit";
import { SpeedHint } from "@/features/summary/SpeedHint";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { ListRow, Pill } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { SaleEntry } from "./SaleEntry";

/** One item in stock: its cost, and — while unsold — the cells that sell it. */
export function InventoryRow({
  item,
  snapshot,
  highlighted,
  open,
  onToggle,
  context,
  onLeftStock,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  highlighted: boolean;
  open: boolean;
  onToggle: () => void;
  context: string;
  /** Sold or scrapped: it left the unsold list. */
  onLeftStock: () => void;
}) {
  const shown = item.result ?? item.base;
  const cost = itemTotalCost(item);
  const profit = itemProfit(item);

  return (
    <div style={highlighted ? { outline: "2px solid var(--gold)", borderRadius: 6 } : undefined}>
      <ListRow
        open={open}
        onToggle={onToggle}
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
                {itemActive(item) && <ScrapButton itemId={item.id} onScrapped={onLeftStock} />}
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
            <SaleEntry
              item={item}
              snapshot={snapshot}
              autoFocus={highlighted}
              onSold={onLeftStock}
            />
          ) : undefined
        }
        alwaysShowActions
      >
        <ItemTitle item={shown} />
        <GradePill grade={item.grade} />
        <ScorePill item={item} />
        {!item.result && <Pill tone="muted">base only</Pill>}
        <span className="lrow__meta lrow__meta--gives" title={context}>
          {context}
        </span>
        <span className="lrow__meta" title="Total cost, frozen">
          cost <MoneyText divine={cost} at={itemCostSnapshotId(item)} />
        </span>
        {item.sale ? (
          <>
            <span className="lrow__meta">
              <MoneyAsPaid money={item.sale.price} /> · {relativeTime(item.sale.soldAt)}
              <TimeToSell item={item} />
            </span>
            {profit !== undefined && (
              <Pill tone={profit >= 0 ? "gain" : "loss"}>
                <MoneyText divine={profit} at={item.sale.price.snapshotId} signed tone="none" />{" "}
                {profit >= 0 ? "Profit" : "Loss"}
              </Pill>
            )}
          </>
        ) : item.scrapped ? (
          <>
            <span className="lrow__meta">scrapped · {relativeTime(item.scrapped.at)}</span>
            {profit !== undefined && (
              <Pill tone="loss">
                <MoneyText divine={profit} at={itemCostSnapshotId(item)} signed tone="none" /> Loss
              </Pill>
            )}
          </>
        ) : (
          <>
            {/* What it was hoped to fetch, beside the cells a sale is typed into. */}
            <OutcomePill item={item} />
            <span
              className="lrow__meta"
              title="Listed: since its first asking price, else its capture"
            >
              {relativeTime(listedAt(item))}
            </span>
          </>
        )}
        <SpeedHint item={item} />
      </ListRow>
    </div>
  );
}
