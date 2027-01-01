/**
 * What sales fetched of their asking price, by pace and by how long they had
 * waited: the evidence beside the schedule, to tune it by. Once prices are
 * cut as the schedule says, the share at each age repeats the schedule; what
 * still tells is how many sold where. Pure.
 */
import type { Item } from "@/domain/batch";
import { median } from "@/domain/stats";
import { AGES, PACES, type Pace } from "./schedule";
import { type Slide, slideStart } from "./slide";

const HOUR_MS = 3_600_000;

export interface SoldAt {
  sales: number;
  /** The middle sale, as a share of the price its clock ran from. */
  share: number | undefined;
}

/** For each pace, the sales nearest each of `AGES`. */
export function soldByAge(items: Iterable<Item>, paceOf: Slide["paceOf"]): Record<Pace, SoldAt[]> {
  const shares = Object.fromEntries(PACES.map((p) => [p, AGES.map((): number[] => [])])) as Record<
    Pace,
    number[][]
  >;
  for (const item of items) {
    const start = slideStart(item);
    const pace = paceOf(item);
    if (!item.sale || !start || !pace || start.price.divine <= 0) continue;
    const hours = (Date.parse(item.sale.soldAt) - Date.parse(start.at)) / HOUR_MS;
    if (hours < 0) continue;
    shares[pace][nearestAge(hours)]?.push(item.sale.price.divine / start.price.divine);
  }
  const read = (pace: Pace) =>
    shares[pace].map((s): SoldAt => ({ sales: s.length, share: median(s) }));
  return { quick: read("quick"), usual: read("usual"), slow: read("slow") };
}

/** Which of `AGES` the hours are closest to, halfway between two going to the later. */
function nearestAge(hours: number): number {
  const i = AGES.findIndex((at, n) => hours < (at + (AGES[n + 1] ?? Infinity)) / 2);
  return i < 0 ? AGES.length - 1 : i;
}
