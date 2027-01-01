/**
 * When to go over the prices, and which ones each time. Nobody cuts a price
 * the minute it is due: one goes over them all in one go, a few times a day
 * and once before bed. So each round sets the price that is right for the
 * middle of the wait until the next one. What comes due soon after is taken
 * along, what has longer to go waits, and the last round of the day takes
 * what would come due in the small hours. The times are those at which the
 * listed prices stray least from the schedule until morning, the one before
 * bed fixed. Pure.
 */

import type { Item } from "@/domain/batch";
import { type Money, type Rates, rateOf } from "@/domain/money";
import { currentExpected } from "@/features/items/expected";
import { type Day, nightAhead } from "./day";
import { cutTo } from "./nextPrice";
import type { Slide } from "./slide";

const HOUR_MS = 3_600_000;
const HALF_HOUR_MS = HOUR_MS / 2;
/** How long a price is left alone once set, or looked at and kept; two rounds are never closer. */
export const LEAVE_MS = 2 * HOUR_MS;
/** One round for about this much of the day, when nobody says how many. */
const USUAL_GAP_MS = 4 * HOUR_MS;
const MOST_ROUNDS = 4;
/** Another round has to bring the prices at least this much closer, or it isn't worth getting up for. */
const WORTH_IT = 0.03;

/** An item with a price, as the planning sees it. */
export interface Stock {
  item: Item;
  listed: Money;
  /** When its price was last set or kept. */
  touched: number;
  /** What the schedule makes of it at a moment, in today's divines. */
  worth: (at: number) => number;
}

export function stockOf(items: readonly Item[], slide: Slide, rates: Rates): Stock[] {
  return items.flatMap((item) => {
    const ask = currentExpected(item);
    const track = slide.track(item);
    const rate = ask && rateOf(rates, ask.price.currency);
    if (!ask || !track || rate === undefined || ask.price.divine <= 0) return [];
    // At today's rates: what the listing in the game is worth, whatever the rate was when it was typed.
    const today = (ask.price.amount * rate) / ask.price.divine;
    const kept = item.priceKeptAt ? Date.parse(item.priceKeptAt) : 0;
    return [
      {
        item,
        listed: { amount: ask.price.amount, currency: ask.price.currency },
        touched: Math.max(Date.parse(ask.at), kept),
        worth: (at: number) => track(at) * today,
      },
    ];
  });
}

export interface Cut {
  item: Item;
  to: Money;
  /** Kept with the price (`ExpectedPrice.slid`). */
  slid: { divine: number; at: number };
}

export interface Round {
  at: number;
  /** The next one, which its prices are to last until. */
  until: number;
  cuts: Cut[];
}

/** An item's cuts at each of `times`, each round lasting until the next. */
function cutsOf(s: Stock, times: readonly number[], rates: Rates): Array<Cut | undefined> {
  let { listed, touched } = s;
  return times.map((at, n) => {
    const middle = (at + (times[n + 1] ?? at + USUAL_GAP_MS)) / 2;
    const divine = s.worth(middle);
    const to = at - touched >= LEAVE_MS ? cutTo(listed, divine, rates) : undefined;
    if (!to) return undefined;
    listed = to;
    touched = at;
    return { item: s.item, to, slid: { divine, at: middle } };
  });
}

/** The rounds at `times`, one after the other; the last is the morning's. */
export function roundsAt(stock: readonly Stock[], times: readonly number[], rates: Rates): Round[] {
  const cuts = stock.map((s) => cutsOf(s, times, rates));
  return times.map((at, n) => ({
    at,
    until: times[n + 1] ?? at + USUAL_GAP_MS,
    cuts: cuts.flatMap((c) => c[n] ?? []),
  }));
}

/** How many rounds until bed make sense: what to do unasked, and the most. */
export function roundCounts(now: number, day: Day): { usual: number; most: number } {
  const left = nightAhead(now, day).bed - now;
  const room = (gap: number) => Math.min(MOST_ROUNDS, 1 + Math.floor(left / gap));
  return { usual: room(USUAL_GAP_MS), most: room(LEAVE_MS) };
}

/**
 * When to do them: up to `count` until bed, the last one at bedtime, then the
 * morning. `start`: the first is now, on top of the others.
 */
export function roundTimes(
  stock: readonly Stock[],
  rates: Rates,
  now: number,
  day: Day,
  count: number,
  start = false,
): number[] {
  const { bed, morning } = nightAhead(now, day);
  const first = start ? [now] : [];
  const fixed = !start || bed - now >= LEAVE_MS ? [...first, bed] : first;
  const astray = strayedBy(stock, rates, now, morning);

  const slots = [now];
  for (let t = Math.ceil(now / HALF_HOUR_MS) * HALF_HOUR_MS; t < bed; t += HALF_HOUR_MS)
    slots.push(t);
  /** `others` with the slot that helps most; as they were when none helps enough. */
  const better = (others: readonly number[]): number[] => {
    let best = [...others];
    let least = astray(best) * (1 - WORTH_IT);
    for (const slot of slots) {
      if (others.some((t) => Math.abs(t - slot) < LEAVE_MS)) continue;
      const times = [...others, slot].sort((a, b) => a - b);
      const by = astray(times);
      if (by < least) [best, least] = [times, by];
    }
    return best;
  };
  let times = fixed;
  for (let n = fixed.length; n < count + first.length; n++) times = better(times);
  // Each was the best next to those before it: look at each once more beside all the others.
  for (const t of times)
    if (!fixed.includes(t) && times.includes(t)) times = better(times.filter((x) => x !== t));
  return [...times, morning];
}

/** How far listed prices are from the schedule until morning with rounds at `times`: every item alike, a dear one's tenth like a cheap one's. */
function strayedBy(stock: readonly Stock[], rates: Rates, now: number, morning: number) {
  const moments: number[] = [];
  for (let t = now; t < morning; t += HALF_HOUR_MS) moments.push(t);
  const worths = stock.map((s) => moments.map(s.worth));
  const divine = (m: Money) => m.amount * (rateOf(rates, m.currency) ?? 0);
  return (times: readonly number[]): number =>
    stock.reduce((sum, s, i) => {
      const cuts = cutsOf(s, [...times, morning], rates);
      let listed = divine(s.listed);
      let next = 0;
      let off = 0;
      for (const [m, t] of moments.entries()) {
        for (; next < times.length && (times[next] ?? 0) <= t; next++) {
          const cut = cuts[next];
          if (cut) listed = divine(cut.to);
        }
        const worth = worths[i]?.[m] ?? listed;
        off += Math.abs(listed - worth) / worth;
      }
      return sum + off;
    }, 0);
}
