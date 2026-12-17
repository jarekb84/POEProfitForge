/**
 * The currency exchange's arithmetic, pure. An order is said the way the
 * game says it: "I want W of the item, I have H of the paying currency".
 * From it: what one costs, that cost in any unit at the spot rates, and the
 * whole-number lots the order can be filled in, since nobody can sell a
 * quarter of an orb or be paid one.
 */
import { CHAOS, type CurrencyName, DIVINE, EXALTED } from "@/domain/money";

/** A positive rational, kept exact so 2.25 reads as 9/4 and never as 2.2499999. */
export interface Fraction {
  n: number;
  d: number;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

function reduced(n: number, d: number): Fraction {
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

/** A typed amount ("2.25", "17", ".5", "1,5"), exactly; undefined unless a positive number. */
export function parseAmount(text: string | undefined): Fraction | undefined {
  const t = (text ?? "").trim().replace(",", ".");
  const m = /^(\d*)(?:\.(\d{0,6}))?$/.exec(t);
  if (!m || (m[1] === "" && !m[2])) return undefined;
  const decimals = m[2] ?? "";
  const n = Number.parseInt(`${m[1]}${decimals}` || "0", 10);
  if (!(n > 0)) return undefined;
  return reduced(n, 10 ** decimals.length);
}

/** A typed amount as a number; undefined unless positive. */
export function amountOf(text: string | undefined): number | undefined {
  const f = parseAmount(text);
  return f && f.n / f.d;
}

/** One order: so many of the item wanted for so much of the paying currency. */
export interface Order {
  want: Fraction;
  have: Fraction;
}

/** What one of the item costs in the paying currency. */
export function costEach(o: Order): number {
  return o.have.n / o.have.d / (o.want.n / o.want.d);
}

/**
 * The order's ratio as the exchange prints it, so the two can be matched by
 * eye: the item side is 1 when the payment is the bigger number ("1 : 2.10",
 * 2.10 c each), the payment side when the item is ("3.90 : 1", 3.9 for a
 * chaos). Two decimals, none when whole ("1 : 2", "30 : 1").
 */
export function gameRatio(lot: { items: number; pay: number }): string {
  const fmt = (n: number) => {
    const r = Math.round(n * 100) / 100;
    return Number.isInteger(r) ? String(r) : r.toFixed(2);
  };
  return lot.pay >= lot.items
    ? `1 : ${fmt(lot.pay / lot.items)}`
    : `${fmt(lot.items / lot.pay)} : 1`;
}

/** Whole numbers on both sides, as small as they go: `items` for `pay`. */
export interface Lot {
  items: number;
  pay: number;
}

/**
 * The smallest whole-number trade at the order's ratio: 1 for 2.25 is 4 for
 * 9. A seller fills an order a lot at a time, so an order must be a whole
 * number of lots, and the lot is how coarse it is.
 */
export function lotOf(o: Order): Lot {
  const f = reduced(o.want.n * o.have.d, o.have.n * o.want.d);
  return { items: f.n, pay: f.d };
}

/** Every order that fills in whole lots, up to `upTo` items: 4 for 9, 8 for 18, … */
export function wholeOrders(lot: Lot, upTo: number): Lot[] {
  const out: Lot[] = [];
  for (let k = 1; k * lot.items <= upTo; k++) out.push({ items: k * lot.items, pay: k * lot.pay });
  return out;
}

/** A ratio near the one asked that fills in smaller lots. */
export interface EasierRatio extends Lot {
  /** Its cost each, against the asked one: −0.012 is 1.2% cheaper. */
  diff: number;
}

/**
 * Ratios close to `each` (within `within`, as a share) whose lots are smaller
 * than `current`'s: the best approximations from below (cheaper, slower to
 * fill) and from above (dearer, quicker), smallest lot first and each at
 * least twice as close as the last, `limit` a side. These are the "1.55 or 1.57 or 1.6?"
 * answers: 1.57 fills 100 at a time, 11 for 7 (1.571) fills 7 at a time.
 */
export function easierRatios(
  each: number,
  current: Lot,
  within = 0.05,
  limit = 3,
): { cheaper: EasierRatio[]; dearer: EasierRatio[] } {
  const cheaper: EasierRatio[] = [];
  const dearer: EasierRatio[] = [];
  if (!(each > 0)) return { cheaper, dearer };
  const eps = 1e-9;
  let low = 0;
  let high = Number.POSITIVE_INFINITY;
  for (let q = 1; q < current.items; q++) {
    const pLow = Math.floor(each * q + eps);
    const pHigh = Math.ceil(each * q - eps);
    if (pLow >= 1 && pLow / q > low + eps && pLow / q < each - eps) {
      low = pLow / q;
      cheaper.push({ items: q, pay: pLow, diff: low / each - 1 });
    }
    if (pHigh / q < high - eps && pHigh / q > each + eps) {
      high = pHigh / q;
      dearer.push({ items: q, pay: pHigh, diff: high / each - 1 });
    }
  }
  // Each one listed at least halves the gap of the one before: a spread from
  // "simple" to "close", not three near-identical steps.
  const near = (list: EasierRatio[]) => {
    const out: EasierRatio[] = [];
    for (const r of list) {
      const gap = Math.abs(r.diff);
      const last = out.at(-1);
      if (gap <= within && (!last || gap <= Math.abs(last.diff) / 2)) out.push(r);
    }
    return out.slice(0, limit);
  };
  return { cheaper: near(cheaper), dearer: near(dearer) };
}

/**
 * The spot rates, three independent markets: exalts and chaos per divine,
 * and exalts per chaos. The third is traded on its own and drifts from what
 * the other two imply (7.38 against 205 ÷ 27 = 7.59), so it is never derived.
 */
export interface Spot {
  exPerDiv: number;
  chaosPerDiv: number;
  exPerChaos: number;
}

/** How many of `to` one `from` buys, on the pair between them. */
function rate(from: CurrencyName, to: CurrencyName, spot: Spot): number | undefined {
  if (from === to) return 1;
  const pairs: Array<[CurrencyName, CurrencyName, number]> = [
    [DIVINE, EXALTED, spot.exPerDiv],
    [DIVINE, CHAOS, spot.chaosPerDiv],
    [CHAOS, EXALTED, spot.exPerChaos],
  ];
  for (const [a, b, r] of pairs) {
    if (!(r > 0)) continue;
    if (from === a && to === b) return r;
    if (from === b && to === a) return 1 / r;
  }
  return undefined;
}

/** `amount` of `from` read in `to`, on their own pair: 2.25 c at 30 c/div is 0.075 div. */
export function convert(
  amount: number,
  from: CurrencyName,
  to: CurrencyName,
  spot: Spot,
): number | undefined {
  const r = rate(from, to, spot);
  return r === undefined ? undefined : amount * r;
}

/**
 * Each column's cost of one, read in one unit, and which is cheapest; the
 * others carry how much dearer they are (0.13 = 13% more). Columns without a
 * figure are left out of the race.
 */
export function compareCosts(
  costs: Array<{ currency: CurrencyName; each: number | undefined }>,
  unit: CurrencyName,
  spot: Spot,
): Map<CurrencyName, { inUnit: number; cheapest: boolean; dearerBy: number }> {
  const read = costs.flatMap(({ currency, each }) => {
    const inUnit = each === undefined ? undefined : convert(each, currency, unit, spot);
    return inUnit === undefined ? [] : [{ currency, inUnit }];
  });
  const best = Math.min(...read.map((r) => r.inUnit));
  return new Map(
    read.map((r) => [
      r.currency,
      { inUnit: r.inUnit, cheapest: r.inUnit === best, dearerBy: r.inUnit / best - 1 },
    ]),
  );
}

/**
 * A market price as the order the game would take, for a field's placeholder:
 * 16.03 ex each is "want 1, have 16"; 2.364 c is "want 1, have 2.36"; 0.071 div
 * each is "want 14, have 1". Ten or more reads whole, as the game would take it.
 */
export function orderFor(each: number): { want: string; have: string } {
  const short = (n: number) => String(n >= 10 ? Math.round(n) : Number(n.toPrecision(3)));
  return each >= 1 ? { want: "1", have: short(each) } : { want: short(1 / each), have: "1" };
}
