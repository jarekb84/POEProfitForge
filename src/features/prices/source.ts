/**
 * The one seam for external market prices. The app asks for "current rates
 * for this league" and gets a divine-denominated `Rates` map; where that comes
 * from (poe.ninja via the Worker proxy today) is an implementation detail.
 */
import type { Rates } from "@/domain/money";
import type { LeagueInfo } from "@/features/league/catalogue";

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
  /** Leagues the source currently prices, newest first. */
  leagues(): Promise<LeagueInfo[]>;
}

/**
 * Base URL of the proxy, always same-origin: in dev Vite's `server.proxy`
 * serves `/proxy/ninja`; deployed, the app's own Worker does (worker/).
 */
export function proxyBaseUrl(): string {
  return "/proxy";
}
