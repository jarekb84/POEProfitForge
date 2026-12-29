/**
 * The weight to try for each modifier, and why. The fit to the user's own
 * sales comes first (fit.ts). What listings ask is a hint: a page holds the
 * cheapest a search found, which makes whatever is common look overweighed.
 * So that is tried on the user's sales before it is offered, and a lower
 * weight only when enough of them have the modifier: of the five such hints
 * that could be tried on 2026-12-28, four were wrong. Pure.
 */
import type { Weigh } from "./evidence";
import { type Change, type Fit, type FitQuery, worsens } from "./fit";

/** Fewer of the user's sales with a modifier can't check anything. */
export const CHECKS = 6;

export interface WeightHint {
  to: number;
  /** "refused": listings point there, and own sales would be ordered worse by it. */
  from: "sales" | "listings" | "refused";
  /** Own sales with the modifier. */
  sales: number;
}

export function weightHints(
  asks: Weigh,
  fit: Fit,
  query: FitQuery,
): ReadonlyMap<string, WeightHint> {
  const out = new Map<string, WeightHint>();
  for (const [ref, weight] of query.weights) {
    const extra = asks?.([ref])?.extra;
    if (extra === undefined) continue;
    const to = Number(Math.max(0, weight + extra).toPrecision(2));
    const having = query.sales.filter((s) => s.has.get(ref)).length;
    if (to === weight || (to < weight && having < CHECKS)) continue;
    const change: Change = { ref, from: weight, to };
    const from = worsens(query, [change]) ? "refused" : "listings";
    out.set(ref, { to, from, sales: having });
  }
  if (fit.is === "better")
    for (const { ref, to } of fit.changes)
      out.set(ref, {
        to,
        from: "sales",
        sales: query.sales.filter((s) => s.has.get(ref)).length,
      });
  return out;
}
