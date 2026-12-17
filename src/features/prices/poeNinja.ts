/**
 * poe.ninja PoE2 economy source. Reached through the proxy because poe.ninja
 * sends no CORS headers. Values arrive already denominated in divines.
 */
import { DIVINE, type Rates } from "@/domain/money";
import { derivedNinjaSlug, type LeagueInfo } from "@/features/league/catalogue";
import { fetchPairHistory, rememberCatalogue } from "./poeNinjaHistory";
import { fetchOverviews, type NinjaOverview } from "./poeNinjaOverview";
import { type MarketRates, type PriceSource, proxyBaseUrl } from "./source";

interface NinjaIndexState {
  /** `url` is the slug its pages use ("forbiddenriteshc"); `name` is the trade site's id. */
  economyLeagues: Array<{ name: string; url?: string; hardcore: boolean }>;
}

export const poeNinjaSource: PriceSource = {
  name: "poe.ninja",

  async fetchRates(league: string): Promise<MarketRates> {
    const rates: Rates = { [DIVINE]: 1 };
    const overviews = await fetchOverviews(league);
    for (const { overview } of overviews) mergeOverview(rates, overview);
    rememberCatalogue(league, overviews);
    return { rates, fetchedAt: new Date().toISOString(), league, source: "poe.ninja" };
  },

  pairHistory: (league, currency) => fetchPairHistory(league, currency),

  async leagues(): Promise<LeagueInfo[]> {
    const res = await fetch(`${proxyBaseUrl()}/ninja/poe2/api/data/index-state`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const state = (await res.json()) as NinjaIndexState;
    // poe.ninja lists the current challenge league first, then its
    // predecessor, the hardcore variants, and finally Standard/Hardcore.
    // That order is what the user expects; `indexed` is unrelated to it.
    return state.economyLeagues.map((l) => ({
      name: l.name,
      slug: l.url ?? derivedNinjaSlug(l.name),
      hardcore: l.hardcore,
    }));
  },
};

/** Exposed for tests: folds one overview response into a rates map. */
export function mergeOverview(rates: Rates, overview: NinjaOverview): void {
  const nameById = new Map(overview.items.map((i) => [i.id, i.name]));
  for (const line of overview.lines) {
    const name = nameById.get(line.id);
    if (!name || name === DIVINE) continue;
    if (typeof line.primaryValue === "number" && line.primaryValue > 0)
      rates[name] = line.primaryValue;
  }
}
