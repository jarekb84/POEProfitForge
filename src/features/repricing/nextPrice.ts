/**
 * What to do about an item's price now: cut it to this, or leave it and look
 * again then. The schedule says how far it has slid; this turns that into a
 * price one would type: whole steps that grow with the price, divines down
 * to three, then chaos, then exalts. Nothing is due within four hours of the
 * last change: most of what sells by then sells at the price it has. Pure.
 */
import type { Item } from "@/domain/batch";
import { CHAOS, DIVINE, EXALTED, type Money, type Rates, rateOf } from "@/domain/money";
import { currentExpected } from "@/features/items/expected";
import type { Slide } from "./slide";

const HOUR_MS = 3_600_000;
/** How long a price is left alone once set, or once looked at and kept. */
const LEAVE_MS = 4 * HOUR_MS;
/** As far ahead as a next look is worked out: the schedule's last entry. */
const AHEAD_MS = 7 * 24 * HOUR_MS;
/** Under this many divines a price is said in chaos. */
const DIVINES_FROM = 3;

export type NextPrice =
  | { kind: "cut"; to: Money }
  /** `until`: when a cut is due; absent, it is as low as it goes. */
  | { kind: "hold"; until?: number };

/** `steps`: [from this amount, in steps of], largest first. */
const inSteps = (amount: number, steps: ReadonlyArray<readonly [number, number]>): number => {
  const step = steps.find(([from]) => amount >= from)?.[1] ?? 1;
  return Math.max(1, Math.round(amount / step) * step);
};
const DIVINE_STEPS = [
  [200, 25],
  [100, 10],
  [30, 5],
] as const;
const SMALL_STEPS = [
  [200, 10],
  [20, 5],
] as const;

/** `divine` as a price to type. One in chaos or exalts stays there: it was put there on purpose. */
export function tidyPrice(divine: number, rates: Rates, current: string): Money {
  const chaos = rateOf(rates, CHAOS);
  const exalt = rateOf(rates, EXALTED);
  const small = current === CHAOS || current === EXALTED;
  if (!small && (divine >= DIVINES_FROM || chaos === undefined))
    return { amount: inSteps(divine, DIVINE_STEPS), currency: DIVINE };
  if (chaos !== undefined && current !== EXALTED && (divine >= chaos || exalt === undefined))
    return { amount: inSteps(divine / chaos, SMALL_STEPS), currency: CHAOS };
  if (exalt !== undefined)
    return { amount: inSteps(divine / exalt, SMALL_STEPS), currency: EXALTED };
  return { amount: inSteps(divine, DIVINE_STEPS), currency: DIVINE };
}

/** Undefined without a price, or without a rate for its currency. */
export function nextPrice(
  item: Item,
  slide: Slide,
  rates: Rates,
  now: number,
): NextPrice | undefined {
  const ask = currentExpected(item);
  const rate = ask && rateOf(rates, ask.price.currency);
  if (!ask || rate === undefined) return undefined;
  // At today's rates: what the listing in the game is worth, whatever the rate was when it was typed.
  const asked = ask.price.amount * rate;
  const cutAt = (t: number): Money | undefined => {
    const to = tidyPrice(asked * slide.left(item, t), rates, ask.price.currency);
    return to.amount * (rateOf(rates, to.currency) ?? 0) < asked * 0.995 ? to : undefined;
  };
  const touched = Math.max(Date.parse(ask.at), item.priceKeptAt ? Date.parse(item.priceKeptAt) : 0);
  const from = touched + LEAVE_MS;
  if (now >= from) {
    const to = cutAt(now);
    if (to) return { kind: "cut", to };
  }
  // The first moment a cut is due: the price only ever slides down, so halve the span until it is found.
  let early = Math.max(now, from);
  if (cutAt(early)) return { kind: "hold", until: early };
  let late = early + AHEAD_MS;
  if (!cutAt(late)) return { kind: "hold" };
  while (late - early > 60_000) {
    const mid = (early + late) / 2;
    if (cutAt(mid)) late = mid;
    else early = mid;
  }
  return { kind: "hold", until: late };
}
