/**
 * The price toolbox's rows: which materials it lists, in what sections, and
 * what one of each is worth in exalts, chaos and divines at one snapshot's
 * rates. Pure; the table is ConversionTable.tsx.
 */
import type { Variant } from "@/domain/entities";
import { CHAOS, type CurrencyName, DIVINE, EXALTED, type Rates, rateOf } from "@/domain/money";

/** The toolbox's columns, in this order. */
export const COLUMNS = [EXALTED, CHAOS, DIVINE] as const;

export interface ConversionSection {
  title: string;
  currencies: CurrencyName[];
}

/**
 * The three anchors, then this variant's plan, then what this batch used
 * outside it, then the craft's other variants' plans. A material appears
 * once, in the first section that has it; empty sections are left out.
 */
export function conversionSections(
  variant: Pick<Variant, "standard" | "situational">,
  oneOffs: CurrencyName[],
  others: Array<Pick<Variant, "standard" | "situational">>,
): ConversionSection[] {
  const seen = new Set<CurrencyName>();
  const take = (list: CurrencyName[]) =>
    list.filter((c) => {
      if (seen.has(c)) return false;
      seen.add(c);
      return true;
    });
  const plan = (v: Pick<Variant, "standard" | "situational">) =>
    [...v.standard, ...v.situational].map((e) => e.currency);
  return [
    { title: "Currency", currencies: take([DIVINE, EXALTED, CHAOS]) },
    { title: "This variant", currencies: take(plan(variant)) },
    { title: "One-offs here", currencies: take(oneOffs) },
    { title: "Other variants", currencies: take(others.flatMap(plan)) },
  ].filter((s) => s.currencies.length > 0);
}

/** What `divine` divines are in `currency`, at `rates`; undefined without a rate. */
export function amountIn(
  divine: number,
  currency: CurrencyName,
  rates: Rates | undefined,
): number | undefined {
  const r = rates ? rateOf(rates, currency) : currency === DIVINE ? 1 : undefined;
  return r === undefined ? undefined : divine / r;
}
