/**
 * poe.ninja PoE2 economy source. Reached through the proxy because poe.ninja
 * sends no CORS headers. Values arrive already denominated in divines.
 */
import { DIVINE, type Rates } from "@/domain/money";
import { type MarketRates, type PriceSource, proxyBaseUrl } from "./source";

/** Overview "types" worth pulling. Each is one request. */
const OVERVIEW_TYPES = ["Currency", "Essences"];

interface NinjaOverview {
  lines: Array<{ id: string; primaryValue: number }>;
  items: Array<{ id: string; name: string }>;
}

interface NinjaIndexState {
  economyLeagues: Array<{ name: string; indexed: boolean; hardcore: boolean }>;
}

export const poeNinjaSource: PriceSource = {
  name: "poe.ninja",

  async fetchRates(league: string): Promise<MarketRates> {
    const rates: Rates = { [DIVINE]: 1 };
    const base = proxyBaseUrl();
    const results = await Promise.allSettled(
      OVERVIEW_TYPES.map(async (type) => {
        const url = `${base}/ninja/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=${type}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${type}: HTTP ${res.status}`);
        return (await res.json()) as NinjaOverview;
      }),
    );
    let any = false;
    for (const r of results) {
      if (r.status !== "fulfilled") continue;
      any = true;
      mergeOverview(rates, r.value);
    }
    if (!any) {
      const reason = results
        .map((r) => (r.status === "rejected" ? String(r.reason) : ""))
        .join("; ");
      throw new Error(`Could not reach poe.ninja (${reason})`);
    }
    return { rates, fetchedAt: new Date().toISOString(), league, source: "poe.ninja" };
  },

  async leagues(): Promise<string[]> {
    const res = await fetch(`${proxyBaseUrl()}/ninja/poe2/api/data/index-state`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const state = (await res.json()) as NinjaIndexState;
    return state.economyLeagues
      .filter((l) => l.indexed || !l.hardcore)
      .sort((a, b) => Number(b.indexed) - Number(a.indexed))
      .map((l) => l.name);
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
