/**
 * The price toolbox's rows: which materials it lists, in what sections, and
 * what one of each is worth in exalts, chaos and divines at one snapshot's
 * rates. Pure; the table is ConversionTable.tsx, the panel PriceToolbox.tsx.
 */
import type { Variant } from "@/domain/entities";
import { CHAOS, type CurrencyName, DIVINE, EXALTED, type Rates, rateOf } from "@/domain/money";

/** The toolbox's columns, in this order. */
export const COLUMNS = [EXALTED, CHAOS, DIVINE] as const;

export interface ConversionSection {
  title: string;
  currencies: CurrencyName[];
}

/** The section the user keeps: always listed whole, wherever its materials also appear. */
export const FAVORITES = "Favorites";

type Plan = Pick<Variant, "standard" | "situational">;
const planOf = (v: Plan) => [...v.standard, ...v.situational].map((e) => e.currency);

/**
 * A batch's own sections: this variant's plan, what the batch used outside
 * it, then the craft's other variants' plans.
 */
export function batchSections(
  variant: Plan,
  oneOffs: CurrencyName[],
  others: Plan[],
): ConversionSection[] {
  return [
    { title: "This variant", currencies: planOf(variant) },
    { title: "One-offs here", currencies: oneOffs },
    { title: "Other variants", currencies: others.flatMap(planOf) },
  ];
}

/**
 * Each material's planned quantity, from the first plan that lists it
 * (pass the page's own variant first): where a row's ×n box starts when the
 * toolbox reads quantities from the plan.
 */
export function planQuantities(plans: Plan[]): Map<CurrencyName, number> {
  const out = new Map<CurrencyName, number>();
  for (const p of plans) {
    for (const e of [...p.standard, ...p.situational]) {
      if (!out.has(e.currency) && e.qty > 0) out.set(e.currency, e.qty);
    }
  }
  return out;
}

/** A craft page's section: every material its variants plan. */
export function craftSections(variants: Plan[]): ConversionSection[] {
  return [{ title: "This craft", currencies: variants.flatMap(planOf) }];
}

/**
 * Everything the toolbox lists, in order: the three anchors, the page's
 * sections, then the favorites. A material appears once, in the first
 * section that has it, and empty sections are left out; favorites are the
 * exception, listed whole (and always, even empty, so there is somewhere to
 * add the first one).
 */
export function toolboxSections(
  page: ConversionSection[],
  favorites: CurrencyName[],
): ConversionSection[] {
  const seen = new Set<CurrencyName>();
  const take = (list: CurrencyName[]) =>
    list.filter((c) => {
      if (seen.has(c)) return false;
      seen.add(c);
      return true;
    });
  const listed = [{ title: "Currency", currencies: [DIVINE, EXALTED, CHAOS] }, ...page]
    .map((s) => ({ ...s, currencies: take(s.currencies) }))
    .filter((s) => s.currencies.length > 0);
  return [...listed, { title: FAVORITES, currencies: [...new Set(favorites)] }];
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
