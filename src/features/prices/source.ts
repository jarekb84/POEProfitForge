/**
 * The one seam for external market prices. The app asks for "current rates
 * for this league" and gets a divine-denominated `Rates` map; where that comes
 * from (poe.ninja via the Worker proxy today) is an implementation detail.
 */
import type { CurrencyName, Rates } from "@/domain/money";
import type { LeagueInfo } from "@/features/league/catalogue";

export interface MarketRates {
  rates: Rates;
  fetchedAt: string;
  league: string;
  /** Human-readable origin, stored on snapshots for the "where did this number come from" view. */
  source: string;
}

/** One day's reading of a pair: `rate` units of the paying currency for one. */
interface PricePoint {
  at: string;
  rate: number;
}

/**
 * What one unit of a currency trades for in another (`currency`): the
 * market's figure now, and day by day, oldest first. The exchange's own
 * pair, not a conversion through divines.
 */
export interface PairHistory {
  currency: CurrencyName;
  rate: number;
  history: PricePoint[];
}

export interface PriceSource {
  readonly name: string;
  fetchRates(league: string): Promise<MarketRates>;
  /** `currency`'s pairs against divines, exalts and chaos; empty when the source has none. */
  pairHistory(league: string, currency: CurrencyName): Promise<PairHistory[]>;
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
