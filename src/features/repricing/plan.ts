/**
 * Each priced item as its tile shows it: what the round in hand cuts it to,
 * else which round takes it, and what was already done to it. A price
 * changed or kept counts as just done for ten minutes, the time in which a
 * new one corrects it rather than follows it: its tile stays where it was,
 * with the way back on it. Pure.
 */
import type { Item } from "@/domain/batch";
import { itemActive } from "@/domain/item";
import type { Money } from "@/domain/money";
import { CORRECTION_MS, currentExpected } from "@/features/items/expected";
import type { Cut, Round } from "./rounds";

export interface Planned {
  item: Item;
  /** The price it is listed at now. */
  price: Money;
  /** To be made now. */
  cut: Cut | undefined;
  /** When the round that next cuts it is, while none does now. */
  next: number | undefined;
  /** Its price was just changed, or looked at and kept. */
  done: "cut" | "kept" | undefined;
  /** The price it is filed under: while just cut, the one before, so the tile doesn't move mid-round. */
  filed: Money;
}

/** Everything unsold that has a price, by id. */
export function planOf(
  items: readonly Item[],
  rounds: { now: Round | undefined; next: readonly Round[] },
  now: number,
): Map<string, Planned> {
  const cuts = new Map(rounds.now?.cuts.map((c) => [c.item.id, c]));
  const next = new Map<string, number>();
  for (const r of rounds.next)
    for (const c of r.cuts) if (!next.has(c.item.id)) next.set(c.item.id, r.at);
  const lately = (at: string | undefined) => !!at && Date.parse(at) > now - CORRECTION_MS;
  return new Map(
    items.flatMap((item): Array<[string, Planned]> => {
      const ask = currentExpected(item);
      if (!ask || !item.result || !itemActive(item)) return [];
      const before = item.expected?.at(-2);
      const done = before && lately(ask.at) ? "cut" : lately(item.priceKeptAt) ? "kept" : undefined;
      const filed = (done === "cut" && before?.price) || ask.price;
      const { id } = item;
      return [[id, { item, price: ask.price, cut: cuts.get(id), next: next.get(id), done, filed }]];
    }),
  );
}
