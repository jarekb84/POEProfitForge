/**
 * How market rates and manual overrides combine into a snapshot's effective
 * rates. Pure; `market.ts` persists the results.
 *
 * An override is a statement about a currency ("the essence is 30 ex, not
 * 79") and outlives market refreshes until the user reverts it. The market
 * map is kept alongside so reverting is exact and the UI can show both.
 */

import type { CurrencyName, Rates } from "@/domain/money";
import type { PriceSnapshot, SnapshotSource } from "@/domain/snapshot";

export interface SnapshotRates {
  rates: Rates;
  market: Rates | undefined;
  overrides: Rates | undefined;
  source: SnapshotSource;
}

type Prev = Pick<PriceSnapshot, "rates" | "market" | "overrides"> | undefined;

/** A fresh market fetch, with the previous snapshot's overrides carried on top. */
export function withMarket(prev: Prev, market: Rates): SnapshotRates {
  const overrides = nonEmpty(prev?.overrides);
  return {
    rates: { ...market, ...(overrides ?? {}) },
    market: { ...market },
    overrides,
    source: overrides ? "mixed" : "market",
  };
}

/** Manual rates typed on top of `prev` (or on nothing). */
export function withOverrides(prev: Prev, typed: Rates): SnapshotRates {
  const overrides = nonEmpty({ ...(prev?.overrides ?? {}), ...typed });
  const market = prev?.market;
  return {
    rates: { ...(prev?.rates ?? {}), ...typed },
    market,
    overrides,
    source: market ? (overrides ? "mixed" : "market") : "manual",
  };
}

/** Drops one override; the currency falls back to its market rate, or to none. */
export function withoutOverride(prev: Prev, currency: CurrencyName): SnapshotRates {
  const { [currency]: _, ...rest } = prev?.overrides ?? {};
  const overrides = nonEmpty(rest);
  const rates = { ...(prev?.rates ?? {}) };
  const m = prev?.market?.[currency];
  if (m === undefined) delete rates[currency];
  else rates[currency] = m;
  const market = prev?.market;
  return { rates, market, overrides, source: market ? (overrides ? "mixed" : "market") : "manual" };
}

export function isOverridden(snap: Prev, currency: CurrencyName): boolean {
  return snap?.overrides?.[currency] !== undefined;
}

function nonEmpty(r: Rates | undefined): Rates | undefined {
  return r && Object.keys(r).length > 0 ? { ...r } : undefined;
}
