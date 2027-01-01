// Where an item stands against its cost, beside the cost line: sold and what it made, or its projected sale price.
import type { Item } from "@/domain/batch";
import { itemProfit, itemTotalCost } from "@/domain/item";
import { columnAmountText } from "@/domain/money";
import { usePriceNow } from "@/features/repricing/useSlide";
import { daysSinceReprice, daysToSell, projectRange } from "@/features/summary/profit";
import { useProjectionFloor } from "@/features/summary/projectionFloor";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { Pill } from "@/ui/primitives";
import { durationText, relativeTime } from "@/ui/time";
import { currentExpected } from "./expected";

/** ", in 45m": how long a sale took, the first thing that says whether the price was right. `alone`: on its own line, no comma. */
export function TimeToSell({ item, alone }: { item: Item; alone?: boolean }) {
  const days = daysToSell(item);
  if (days === undefined) return null;
  const repriced = daysSinceReprice(item);
  return (
    <span
      className="dim"
      title={`From its first asking price (its capture, if it had none) until ${item.sale?.exact ? "it sold, by the trade site" : "the sale was recorded here"}${repriced === undefined ? "" : `; ${durationText(repriced)} after its last price change`}`}
    >
      {alone ? "in" : ", in"} {durationText(days)}
    </span>
  );
}

/**
 * Sold: the sale as paid and the profit, green or red. Unsold with an asking
 * price: that price, or what it has slid to by now, plain, since it's a hope
 * and not money; the hover says what it would make. Otherwise nothing. `timed={false}` leaves how long the
 * sale took to the caller.
 */
export function OutcomePill({
  item,
  timed = true,
  headed = false,
}: {
  item: Item;
  timed?: boolean;
  /** Under a heading that says it is a projection: the amount alone. */
  headed?: boolean;
}) {
  const floor = useProjectionFloor();
  const priceNow = usePriceNow();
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
        {timed && <TimeToSell item={item} />}
      </Pill>
    );
  }
  const ask = item.scrapped ? undefined : currentExpected(item);
  if (!ask) return null;
  const now = priceNow(item) ?? ask.price.divine;
  const slid = now < ask.price.divine * 0.995;
  const range = projectRange(-itemTotalCost(item), now, floor);
  const asked = `${ask.price.amount} ${ask.price.currency}`;
  const div = (n: number) => `${n >= 0 ? "+" : "−"}${columnAmountText(Math.abs(n))} div`;
  return (
    <Pill
      tone="muted"
      title={`Projected sale price, not earned yet: ${slid ? `asked ${asked} ${relativeTime(ask.at)}, and by now items like it go for about this (Settings → Projections)` : "the asking price"}. Sold at it, this item would make ${div(range.high)}; at ${Math.round(floor * 100)}% of it, ${div(range.low)}.`}
    >
      {!headed && "proj "}
      {slid ? (
        <MoneyText divine={now} at={ask.price.snapshotId} />
      ) : (
        <MoneyAsPaid money={ask.price} />
      )}
    </Pill>
  );
}
