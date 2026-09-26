/**
 * What a variant costs per item at *current* rates. Never frozen — this is a
 * projection for decisions, not a record.
 */
import type { MaterialPlanEntry, Variant } from "@/domain/entities";
import { type CurrencyName, type Rates, rateOf, toDivine } from "@/domain/money";

export interface CostShare {
  currency: CurrencyName;
  qty: number;
  divine: number | undefined;
  /** Fraction of the total, 0–1. Undefined when the total is unknown. */
  share: number | undefined;
}

export interface ProjectedCost {
  materials: CostShare[];
  materialsDivine: number;
  baseDivine: number | undefined;
  /** materials + base. */
  totalDivine: number;
  /** Currencies in the plan with no rate in `rates`. */
  missing: CurrencyName[];
}

export function projectPlanCost(
  plan: MaterialPlanEntry[],
  rates: Rates | undefined,
): {
  materials: CostShare[];
  total: number;
  missing: CurrencyName[];
} {
  const missing: CurrencyName[] = [];
  let total = 0;
  const materials: CostShare[] = plan.map((p) => {
    const r = rates ? rateOf(rates, p.currency) : undefined;
    if (r === undefined) {
      missing.push(p.currency);
      return { currency: p.currency, qty: p.qty, divine: undefined, share: undefined };
    }
    const d = p.qty * r;
    total += d;
    return { currency: p.currency, qty: p.qty, divine: d, share: undefined };
  });
  return { materials, total, missing };
}

export function projectVariantCost(variant: Variant, rates: Rates | undefined): ProjectedCost {
  const { materials, total, missing } = projectPlanCost(variant.standard, rates);
  let baseDivine: number | undefined;
  if (variant.baseEstimate && variant.baseEstimate.amount > 0) {
    try {
      baseDivine = rates ? toDivine(variant.baseEstimate, rates) : undefined;
    } catch {
      baseDivine = undefined;
      missing.push(variant.baseEstimate.currency);
    }
  }
  const totalDivine = total + (baseDivine ?? 0);
  for (const m of materials) {
    if (m.divine !== undefined && totalDivine > 0) m.share = m.divine / totalDivine;
  }
  return { materials, materialsDivine: total, baseDivine, totalDivine, missing };
}

/** What one hit costs on average: attempts per hit × cost per attempt. Undefined without a chance. */
export function costPerHit(costDivine: number, hitChance: number | undefined): number | undefined {
  return hitChance !== undefined && hitChance > 0 ? costDivine / hitChance : undefined;
}

/** 0.21 → "21 %", 0.125 → "12.5 %". */
export function formatChance(hitChance: number): string {
  return `${Math.round(hitChance * 1000) / 10} %`;
}
