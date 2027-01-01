/**
 * The repricing pass over some items: what each one's price is due for, and
 * what this pass already did to it. A price changed or kept counts as just
 * done for ten minutes, the time in which a new one corrects it rather than
 * follows it: its tile stays where it was, with the way back on it. Pure.
 */
import type { Item } from "@/domain/batch";
import { itemActive } from "@/domain/item";
import { kept } from "@/domain/kept";
import type { Money, Rates } from "@/domain/money";
import { CORRECTION_MS, currentExpected } from "@/features/items/expected";
import { type NextPrice, nextPrice } from "./nextPrice";
import type { Slide } from "./slide";

export interface Planned {
  item: Item;
  /** The price it is listed at now. */
  price: Money;
  next: NextPrice | undefined;
  /** This pass changed its price, or looked and kept it. */
  done: "cut" | "kept" | undefined;
  /** The price it is filed under: while just cut, the one before, so the tile doesn't move mid-pass. */
  filed: Money;
}

/** Everything unsold that has a price, by id. */
export const repricePlan = kept(
  (items: Item[], slide: Slide, rates: Rates | undefined, now: number): Map<string, Planned> => {
    const plan = new Map<string, Planned>();
    for (const item of items) {
      const ask = currentExpected(item);
      if (!ask || !item.result || !itemActive(item)) continue;
      const lately = (at: string | undefined) => !!at && Date.parse(at) > now - CORRECTION_MS;
      const before = item.expected?.at(-2);
      const done = before && lately(ask.at) ? "cut" : lately(item.priceKeptAt) ? "kept" : undefined;
      plan.set(item.id, {
        item,
        price: ask.price,
        next: rates && nextPrice(item, slide, rates, now),
        done,
        filed: (done === "cut" && before?.price) || ask.price,
      });
    }
    return plan;
  },
);

export interface Cut {
  item: Item;
  to: Money;
}

/** The cuts that are due, among `items`. */
export const cutsDue = (plan: Map<string, Planned>, items: Iterable<Item> = []): Cut[] =>
  [...items].flatMap((item) => {
    const next = plan.get(item.id)?.next;
    return next?.kind === "cut" ? [{ item, to: next.to }] : [];
  });
