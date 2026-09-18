/**
 * The one seam for external market prices. The app asks for "current rates
 * for this league" and gets a divine-denominated `Rates` map; where that comes
 * from (poe.ninja via the Worker proxy today) is an implementation detail.
 */
import type { Rates } from "@/domain/money";

export interface MarketRates {
  rates: Rates;
  fetchedAt: string;
  league: string;
  /** Human-readable origin, stored on snapshots for the "where did this number come from" view. */
  source: string;
}

export interface PriceSource {
  readonly name: string;
  fetchRates(league: string): Promise<MarketRates>;
  /** Leagues the source currently prices. */
  leagues(): Promise<string[]>;
}

/**
 * Base URL of the proxy. In dev, Vite's `server.proxy` serves `/proxy/ninja`;
 * in production `VITE_PRICE_PROXY_URL` points at the deployed Worker.
 */
export function proxyBaseUrl(): string {
  const configured = import.meta.env.VITE_PRICE_PROXY_URL as string | undefined;
  return (configured ?? "/proxy").replace(/\/$/, "");
}
