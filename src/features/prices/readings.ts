import {
  CHAOS,
  currencyAbbrev,
  DIVINE,
  EXALTED,
  formatDivine,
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
