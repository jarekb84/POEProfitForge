/**
 * The single home for currency normalization and money formatting.
 *
 * Divine Orb is the unit of account across the whole app. A `Rates` map says
 * what one unit of every other currency is worth in divines, as of a moment.
 * Anything that stores a divine figure stores the rates (snapshot) it came from
 * — see `FrozenMoney` — and never recomputes it later.
 */

/** Canonical currency identity: the in-game item name, e.g. "Exalted Orb". */
export type CurrencyName = string;

export const DIVINE: CurrencyName = "Divine Orb";
export const EXALTED: CurrencyName = "Exalted Orb";
export const CHAOS: CurrencyName = "Chaos Orb";

/** Value of one unit of each currency, expressed in divines. Divine is always 1. */
export type Rates = Record<CurrencyName, number>;

/** An amount of some currency, as the user typed it. */
export interface Money {
  amount: number;
  currency: CurrencyName;
}

/**
 * A `Money` that has been converted to divines once, at a moment, and frozen.
 * `divine` is never recomputed; `snapshotId` says which rates produced it.
 */
export interface FrozenMoney extends Money {
  divine: number;
  snapshotId: string;
}

export function rateOf(rates: Rates, currency: CurrencyName): number | undefined {
  if (currency === DIVINE) return 1;
  const r = rates[currency];
  return typeof r === "number" && Number.isFinite(r) && r > 0 ? r : undefined;
}

/** Converts to divines using `rates`. Throws if the currency has no rate. */
export function toDivine(money: Money, rates: Rates): number {
  const r = rateOf(rates, money.currency);
  if (r === undefined) throw new MissingRateError(money.currency);
  return money.amount * r;
}

export function freeze(money: Money, rates: Rates, snapshotId: string): FrozenMoney {
  return { ...money, divine: toDivine(money, rates), snapshotId };
}

export function fromDivine(divine: number, currency: CurrencyName, rates: Rates): number {
  const r = rateOf(rates, currency);
  if (r === undefined) throw new MissingRateError(currency);
  return divine / r;
}

/** "One unit of `currency` is worth `value`" — how manual rates are entered. */
export interface RateEntry {
  currency: CurrencyName;
  value: Money;
}

/**
 * Turns user-entered rate statements into divine rates. Entries denominated in
 * divines resolve first, then the rest resolve through `base` overlaid with
 * those — so "1 ex = 0.01 div" and "1 omen = 6 ex" typed together agree.
 * Entries whose reference currency has no rate are reported in `missing`.
 */
export function resolveRateEntries(
  entries: RateEntry[],
  base: Rates,
): { rates: Rates; missing: CurrencyName[] } {
  const rates: Rates = {};
  const missing: CurrencyName[] = [];
  const valid = entries.filter(
    (e) => e.currency !== DIVINE && Number.isFinite(e.value.amount) && e.value.amount > 0,
  );
  for (const e of valid) if (e.value.currency === DIVINE) rates[e.currency] = e.value.amount;
  const merged: Rates = { ...base, ...rates };
  for (const e of valid) {
    if (e.value.currency === DIVINE) continue;
    const ref = e.value.currency === e.currency ? undefined : rateOf(merged, e.value.currency);
    if (ref === undefined) missing.push(e.currency);
    else rates[e.currency] = e.value.amount * ref;
  }
  return { rates, missing };
}

export class MissingRateError extends Error {
  constructor(public readonly currency: CurrencyName) {
    super(`No rate for ${currency}`);
    this.name = "MissingRateError";
  }
}

/* ---------------------------------------------------------------------------
 * Formatting
 * ------------------------------------------------------------------------- */

export interface FormattedMoney {
  /** Number ready to print, already rounded. */
  amount: number;
  /** Text form of `amount` with sane precision. */
  text: string;
  currency: CurrencyName;
  negative: boolean;
}

export interface FormatOptions {
  /** Denomination to fall back to when the value is under one divine. */
  smallUnit?: CurrencyName;
  /** Force a currency instead of choosing one. */
  currency?: CurrencyName;
  /** Always sign positive numbers ("+2.1"). */
  signed?: boolean;
}

/**
 * Chooses how to show a divine figure: whole/fractional divines when it is at
 * least one divine, otherwise the equivalent in `smallUnit` (default: exalts)
 * when a rate for it is known. `0.01 div` is never shown when `45 ex` can be.
 */
export function formatDivine(
  divine: number,
  rates: Rates | undefined,
  opts: FormatOptions = {},
): FormattedMoney {
  const negative = divine < 0;
  const abs = Math.abs(divine);
  const smallUnit = opts.smallUnit ?? EXALTED;
  const smallRate = rates ? rateOf(rates, smallUnit) : undefined;

  let currency: CurrencyName;
  let value: number;
  if (opts.currency) {
    currency = opts.currency;
    const r = rates ? rateOf(rates, currency) : currency === DIVINE ? 1 : undefined;
    value = r === undefined ? Number.NaN : abs / r;
  } else if (abs >= 1 || abs === 0 || smallRate === undefined) {
    currency = DIVINE;
    value = abs;
  } else {
    currency = smallUnit;
    value = abs / smallRate;
  }

  const rounded = roundForDisplay(value, currency);
  const sign = negative ? "-" : opts.signed && rounded > 0 ? "+" : "";
  return {
    amount: negative ? -rounded : rounded,
    text: `${sign}${numberText(rounded)}`,
    currency,
    negative,
  };
}

function roundForDisplay(value: number, currency: CurrencyName): number {
  if (!Number.isFinite(value)) return value;
  if (currency === DIVINE) {
    if (value >= 100) return roundTo(value, 0);
    if (value >= 10) return roundTo(value, 1);
    return roundTo(value, 2);
  }
  // Small denominations: whole units unless tiny.
  return roundTo(value, value >= 10 ? 0 : 1);
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * f) / f;
}

function numberText(n: number): string {
  if (!Number.isFinite(n)) return "?";
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** Short label for a currency, used only where an icon cannot be shown (titles, exports). */
export function currencyAbbrev(currency: CurrencyName): string {
  switch (currency) {
    case DIVINE:
      return "div";
    case EXALTED:
      return "ex";
    case CHAOS:
      return "c";
    default:
      return currency
        .replace(/\bOrb of\b/i, "")
        .replace(/\bOrb\b/i, "")
        .trim()
        .toLowerCase();
  }
}

export function sum(values: Iterable<number>): number {
  let t = 0;
  for (const v of values) t += v;
  return t;
}

/** Ratio helper for "margin as a multiple of cost". Returns undefined when cost is 0. */
export function ratio(revenue: number, cost: number): number | undefined {
  if (cost <= 0) return undefined;
  return revenue / cost;
}
