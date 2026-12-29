// An item's cost as one line: the base as paid + materials = total, each read at its own rates.
import type { Item } from "@/domain/batch";
import { itemCostSnapshotId, itemCraftCost, itemTotalCost } from "@/domain/item";
import { MoneyAsPaid, MoneyText } from "@/ui/money";

/**
 * "4 c + 30 ex = 0.4 div". The base reads exactly as it was paid; the
 * materials and the total at the rates the item was last costed at, so the
 * line does not drift as the market moves.
 */
export function ItemCostLine({ item, bold = false }: { item: Item; bold?: boolean }) {
  const at = itemCostSnapshotId(item);
  const total = <MoneyText divine={itemTotalCost(item)} at={at} />;
  return (
    <span className="item-cost">
      <span className="item-cost__parts">
        <BasePaid item={item} /> <span className="dim">+</span>{" "}
        <MoneyText divine={itemCraftCost(item)} at={at} />
      </span>{" "}
      <span className="item-cost__total">
        <span className="dim">=</span> {bold ? <b>{total}</b> : total}
      </span>
    </span>
  );
}

/** What the base cost, as paid; a plain zero when no price was entered. */
export function BasePaid({ item }: { item: Item }) {
  return item.basePrice ? <MoneyAsPaid money={item.basePrice} /> : <MoneyText divine={0} />;
}
