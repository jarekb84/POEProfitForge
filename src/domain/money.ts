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

/**
 * "1 div = N units" — the direction the user reads and types anchor rates in.
 * Maps to the `RateEntry` `resolveRateEntries` expects (one unit = 1/N div).
 */
export function perDivineEntry(currency: CurrencyName, unitsPerDivine: number): RateEntry {
  const amount =
    Number.isFinite(unitsPerDivine) && unitsPerDivine > 0 ? 1 / unitsPerDivine : Number.NaN;
  return { currency, value: { amount, currency: DIVINE } };
}

/** How many units of `currency` one divine buys, when its rate is known. */
export function unitsPerDivine(
  rates: Rates | undefined,
  currency: CurrencyName,
): number | undefined {
  const r = rates ? rateOf(rates, currency) : undefined;
  return r === undefined ? undefined : 1 / r;
}

/**
 * The three ratios that locate any price: exalts and chaos per divine, and
 * exalts per chaos. The last is derived from the first two, never stored, and
 * absent when either is missing.
 */
export interface Anchors {
  exPerDiv?: number;
  chaosPerDiv?: number;
  exPerChaos?: number;
}

export function anchorsOf(rates: Rates | undefined): Anchors {
  const exPerDiv = unitsPerDivine(rates, EXALTED);
  const chaosPerDiv = unitsPerDivine(rates, CHAOS);
  const exPerChaos =
    exPerDiv !== undefined && chaosPerDiv !== undefined ? exPerDiv / chaosPerDiv : undefined;
  return { exPerDiv, chaosPerDiv, exPerChaos };
}

/** Currencies whose rates are read as anchors ("1 div = N"), never as prices. */
export const ANCHOR_CURRENCIES: readonly CurrencyName[] = [EXALTED, CHAOS];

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
  /**
   * Denomination for anything under one divine, instead of letting
   * `denominationFor` choose between chaos and exalts. For callers that must
   * echo a unit the user picked.
   */
  smallUnit?: CurrencyName;
  /** Force a currency instead of choosing one. */
  currency?: CurrencyName;
  /** Always sign positive numbers ("+2.1"). */
  signed?: boolean;
  /** Round to at most this many decimals, for a figure where precision is noise (a range). */
  maxDecimals?: number;
}

/**
 * Below this fraction of a divine a figure is stated in exalts; from here up
 * to one divine it is stated in chaos (when a chaos rate is known). A ratio,
 * not an absolute, so it holds at league start (1 div = 80 ex) as well as
 * mid-league (1 div = 500 ex). Set from the user's own numbers (~80 ex of a
 * 400-ex divine); flip to 1 to retire the chaos band altogether.
 */
export const CHAOS_BAND_DIVINE = 1 / 5;

/**
 * The one rule for how any figure is stated: divines from one divine up,
 * chaos in the middle band, exalts below it and for zero. A band whose
 * currency has no rate falls through to the next one that does; divines are
 * the last resort. `smallUnit` replaces both sub-divine bands.
 */
export function denominationFor(
  divine: number,
  rates: Rates | undefined,
  smallUnit?: CurrencyName,
): CurrencyName {
  const abs = Math.abs(divine);
  if (abs >= 1) return DIVINE;
  const known = (c: CurrencyName) => (rates && rateOf(rates, c) !== undefined ? c : undefined);
  if (smallUnit) return known(smallUnit) ?? DIVINE;
  const order = abs >= CHAOS_BAND_DIVINE ? [CHAOS, EXALTED] : [EXALTED, CHAOS];
  return order.map(known).find((c) => c !== undefined) ?? DIVINE;
}

/**
 * Renders a divine figure in the denomination `denominationFor` picks (or the
 * one forced by `currency`). `0.01 div` is never shown when `45 ex` can be.
 */
export function formatDivine(
  divine: number,
  rates: Rates | undefined,
  opts: FormatOptions = {},
): FormattedMoney {
  const negative = divine < 0;
  const abs = Math.abs(divine);
  const currency = opts.currency ?? denominationFor(divine, rates, opts.smallUnit);
  const r = rates ? rateOf(rates, currency) : currency === DIVINE ? 1 : undefined;
  const value = r === undefined ? Number.NaN : abs / r;

  const rounded = roundForDisplay(value, currency, opts.maxDecimals);
  const sign = negative && rounded > 0 ? "-" : opts.signed && rounded > 0 ? "+" : "";
  return {
    amount: negative ? -rounded : rounded,
    text: `${sign}${numberText(rounded)}`,
    currency,
    negative,
  };
}

function roundForDisplay(value: number, currency: CurrencyName, maxDecimals = 2): number {
  if (!Number.isFinite(value)) return value;
  const decimals =
    currency === DIVINE
      ? value >= 100
        ? 0
        : value >= 10
          ? 1
          : 2
      : // Small denominations: whole units unless tiny.
        value >= 10
        ? 0
        : 1;
  return roundTo(value, Math.min(decimals, maxDecimals));
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * f) / f;
}

// One formatter: `toLocaleString` with options builds a new one per call,
// and every money figure on screen passes through here.
const NUMBER_FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function numberText(n: number): string {
  if (!Number.isFinite(n)) return "?";
  return NUMBER_FORMAT.format(n);
}

// Column amounts taper: two decimals below 10, one below 100, none above.
const COLUMN_FORMATS = [0, 1, 2].map(
  (d) => new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: d }),
);

/**
 * A number in a column whose currency the heading states: the price
 * toolbox, a plan's prices, the cost breakdown. At most two decimals, fewer
 * as it grows ("0.07", "12.5", "156"), so three columns sit side by side.
 * Something worth anything never reads as nothing: below 0.01 it rounds up
 * to "0.01". The exact figure belongs in the cell's hover.
 */
export function columnAmountText(n: number): string {
  if (!Number.isFinite(n)) return "?";
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs === 0) return "0";
  if (abs < 0.01) return `${sign}0.01`;
  const decimals = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  return `${sign}${COLUMN_FORMATS[decimals]?.format(abs)}`;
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

/** Ratio helper for "margin as a multiple of cost". Returns undefined when cost is 0. */
export function ratio(revenue: number, cost: number): number | undefined {
  if (cost <= 0) return undefined;
  return revenue / cost;
}
