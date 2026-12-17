// How a price reads in each currency: a unit price, an amount as paid.
import {
  anchorsOf,
  CHAOS,
  currencyAbbrev,
  DIVINE,
  EXALTED,
  formatDivine,
  type Money,
  type Rates,
  rateOf,
} from "@/domain/money";

/**
 * Every way of reading a unit price, chosen denomination first: "22 ex",
 * "0.4 c", "0.05 div", "18 per div". Only readings with a known rate.
 */
export function priceReadings(divine: number, rates: Rates): string[] {
  const shown = formatDivine(divine, rates).currency;
  const order = [shown, ...[EXALTED, CHAOS, DIVINE].filter((c) => c !== shown)];
  const out = order
    .filter((c) => rateOf(rates, c) !== undefined)
    .map((c) => `${formatDivine(divine, rates, { currency: c }).text} ${currencyAbbrev(c)}`);
  const perDiv = 1 / divine;
  if (perDiv >= 1) out.push(`${ratioText(perDiv)} per div`);
  return out;
}

/** A ratio such as "476" or "8.25": enough digits to read, no trailing zeros. */
export function ratioText(n: number): string {
  if (!Number.isFinite(n)) return "?";
  if (n >= 100) return String(Math.round(n));
  if (n >= 10) return n.toFixed(1).replace(/\.0$/, "");
  return n.toFixed(2).replace(/\.?0+$/, "");
}

const SIGNIFICANT = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 3 });
const SMALL = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 2 });

/**
 * A cost to compare against others: three significant digits from one up
 * ("2.25", "15.1", "221"), two below it ("0.071", "0.0096", "0.26"). Fixed
 * decimals would read 0.071 and 0.075 both as 0.07, the very difference
 * being looked for; more digits than this is noise.
 */
export function significantText(n: number): string {
  if (!Number.isFinite(n)) return "?";
  if (n >= 1000) return String(Math.round(n));
  return (n >= 1 ? SIGNIFICANT : SMALL).format(n);
}

/** An amount as paid and its divines; a sum of several payments names no one snapshot. */
export type PaidMoney = Money & { divine: number; snapshotId?: string };

const AMOUNT_FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });

/**
 * An amount as paid, read in the other currencies at the rates it was frozen
 * against, and those rates: "4 c = 1.6 ex = 0.1 div · at Dec 11, 14:02: 1
 * div = 40 c = 100 ex". Without its rates, only the frozen divines.
 */
export function asPaidReadings(money: PaidMoney, rates: Rates | undefined, when?: string): string {
  const head = `${AMOUNT_FORMAT.format(money.amount)} ${currencyAbbrev(money.currency)}`;
  if (!rates) {
    if (money.currency === DIVINE) return head;
    return `${head} = ${money.divine.toFixed(4)} div (frozen when recorded)`;
  }
  const others = [EXALTED, CHAOS, DIVINE]
    .filter((c) => c !== money.currency && rateOf(rates, c) !== undefined)
    .map((c) => `${formatDivine(money.divine, rates, { currency: c }).text} ${currencyAbbrev(c)}`);
  const a = anchorsOf(rates);
  const anchors = [
    a.chaosPerDiv !== undefined ? `${ratioText(a.chaosPerDiv)} c` : "",
    a.exPerDiv !== undefined ? `${ratioText(a.exPerDiv)} ex` : "",
  ].filter(Boolean);
  const line = [head, ...others].join(" = ");
  if (anchors.length === 0) return line;
  return `${line} · ${when ? `at ${when}` : "then"}: 1 div = ${anchors.join(" = ")}`;
}
