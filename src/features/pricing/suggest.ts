/**
 * The price to ask: under what buyers can already get at the item's score,
 * in a round number. A cut from the last ask when nothing newer is known.
 * Pure; what the market says is marketView.ts's.
 */
import type { ExpectedPrice } from "@/domain/batch";
import { DIVINE, denominationFor, type Money, type Rates, rateOf } from "@/domain/money";
import type { MarketView } from "./marketView";

/** How far under the market's third-cheapest to list. */
const UNDERCUT = 0.9;

export interface Suggestion {
  price: Money;
  divine: number;
  /** The pages it rests on. */
  rungs: string[];
}

/** To the nearest 5 divines from 30, to 1 from 5, to a half from 1; whole chaos or exalts under one. */
export function roundPrice(divine: number, rates: Rates | undefined): Money {
  if (divine < 1) {
    const currency = denominationFor(divine, rates);
    const rate = (rates && rateOf(rates, currency)) ?? 1;
    const amount = divine / rate;
    if (currency !== DIVINE) return { amount: Math.max(1, Math.round(amount)), currency };
    return { amount: Math.max(0.1, Math.round(amount * 10) / 10), currency };
  }
  const to = divine >= 30 ? 5 : divine >= 5 ? 1 : 0.5;
  return { amount: Math.round(divine / to) * to, currency: DIVINE };
}

function inDivines(m: Money, rates: Rates | undefined): number {
  return m.amount * ((rates && rateOf(rates, m.currency)) ?? 1);
}

export function suggestPrice(view: MarketView, rates: Rates | undefined): Suggestion | undefined {
  if (!view.at) return undefined;
  const price = roundPrice(view.at.divine * UNDERCUT, rates);
  return { price, divine: inDivines(price, rates), rungs: [view.at.page.id] };
}

const HOUR = 3_600_000;

/** Unsold for half a day: a tenth off the last ask; for a day: a fifth. Starting guesses, to be tuned. */
export function repriceCut(
  last: ExpectedPrice | undefined,
  now: number,
  rates: Rates | undefined,
): { price: Money; pct: number } | undefined {
  if (!last) return undefined;
  const hours = (now - Date.parse(last.at)) / HOUR;
  const pct = hours >= 24 ? 20 : hours >= 12 ? 10 : 0;
  if (!pct) return undefined;
  const price = roundPrice(last.price.divine * (1 - pct / 100), rates);
  return inDivines(price, rates) < last.price.divine ? { price, pct } : undefined;
}
