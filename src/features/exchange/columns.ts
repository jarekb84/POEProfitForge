/**
 * What each paying currency's column reads for the item being bought: the
 * market's price, the order (as typed, else the market's as a placeholder),
 * what one costs and the lot it fills in. Pure.
 */
import { type CurrencyName, type Rates, rateOf } from "@/domain/money";
import type { PairHistory } from "@/features/prices/source";
import type { OrderText } from "./exchangeState";
import { costEach, type Lot, lotOf, type Order, orderFor, parseAmount } from "./ratio";

export interface PayColumn {
  payer: CurrencyName;
  /** The market's cost of one in this currency: the exchange pair, else through divines. */
  marketEach?: number;
  pair?: PairHistory;
  /** The market's order, shown in the empty boxes. */
  placeholder?: OrderText;
  /** The user typed this column's order (else it reads the market's). */
  typed: boolean;
  order?: Order;
  each?: number;
  lot?: Lot;
}

/**
 * One typed side is enough: "have 2.25" alone is 1 for 2.25, "want 14"
 * alone is 14 for 1. Nothing typed reads the market's order.
 */
function orderOf(typed: OrderText | undefined, placeholder: OrderText | undefined) {
  const isTyped = Boolean(typed?.want.trim() || typed?.have.trim());
  const source = isTyped ? typed : placeholder;
  if (!source) return { isTyped, order: undefined };
  const want = parseAmount(source.want || "1");
  const have = parseAmount(source.have || "1");
  return { isTyped, order: want && have ? { want, have } : undefined };
}

export function payColumns({
  item,
  payers,
  typed,
  pairs,
  rates,
}: {
  item: CurrencyName;
  payers: readonly CurrencyName[];
  typed: Record<CurrencyName, OrderText> | undefined;
  pairs: PairHistory[] | undefined;
  rates: Rates | undefined;
}): PayColumn[] {
  const itemRate = rates ? rateOf(rates, item) : undefined;
  return payers
    .filter((p) => p !== item)
    .map((payer) => {
      const pair = pairs?.find((x) => x.currency === payer);
      const payerRate = rates ? rateOf(rates, payer) : undefined;
      const marketEach = pair?.rate ?? (itemRate && payerRate ? itemRate / payerRate : undefined);
      const placeholder = marketEach ? orderFor(marketEach) : undefined;
      const { isTyped, order } = orderOf(typed?.[payer], placeholder);
      return {
        payer,
        marketEach,
        pair,
        placeholder,
        typed: isTyped,
        order,
        each: order ? costEach(order) : undefined,
        lot: order ? lotOf(order) : undefined,
      };
    });
}
