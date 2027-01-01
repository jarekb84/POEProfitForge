/**
 * A price one would type: whole steps that grow with the price, divines down
 * to three, then chaos, then exalts. And whether what an item has slid to
 * comes to a lower one than it is listed at. Pure.
 */
import { CHAOS, DIVINE, EXALTED, type Money, type Rates, rateOf } from "@/domain/money";

/** Under this many divines a price is said in chaos. */
const DIVINES_FROM = 3;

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

/** The price to cut to from `listed`, when `divine` comes to a lower one; else undefined. */
export function cutTo(listed: Money, divine: number, rates: Rates): Money | undefined {
  const to = tidyPrice(divine, rates, listed.currency);
  const worth = (m: Money) => m.amount * (rateOf(rates, m.currency) ?? 0);
  return worth(to) < worth(listed) * 0.995 ? to : undefined;
}
