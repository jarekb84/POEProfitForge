// Where an item stands against its cost, beside the cost line: sold and what it made, or its projected sale price.
import type { Item } from "@/domain/entities";
import { itemProfit, itemTotalCost } from "@/domain/item";
import { columnAmountText } from "@/domain/money";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { Pill } from "@/ui/primitives";
import { currentExpected } from "./expected";

/**
 * Sold: the sale as paid and the profit, green or red. Unsold with an asking
 * price: that price, plain, since it's a hope and not money; the hover says
 * what it would make. Otherwise nothing.
 */
export function OutcomePill({ item }: { item: Item }) {
  const profit = itemProfit(item);
  if (item.sale && profit !== undefined) {
    return (
      <Pill
        tone={profit >= 0 ? "gain" : "loss"}
        title={`Sold ${new Date(item.sale.soldAt).toLocaleString()}; ${profit >= 0 ? "profit" : "loss"} after every cost`}
      >
        sold <MoneyAsPaid money={item.sale.price} />
        <span className="dim">·</span>
        <MoneyText divine={profit} at={item.sale.price.snapshotId} signed tone="none" />
      </Pill>
    );
  }
  const ask = item.scrapped ? undefined : currentExpected(item);
  if (!ask) return null;
  const would = ask.price.divine - itemTotalCost(item);
  return (
    <Pill
      tone="muted"
      title={`Projected sale price (the asking price), not earned yet. Sold at it, this item would make ${would >= 0 ? "+" : "−"}${columnAmountText(Math.abs(would))} div.`}
    >
      projected <MoneyAsPaid money={ask.price} />
    </Pill>
  );
}
