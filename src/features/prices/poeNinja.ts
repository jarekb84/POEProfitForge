/**
 * poe.ninja PoE2 economy source. Reached through the proxy because poe.ninja
 * sends no CORS headers. Values arrive already denominated in divines.
 */
import { DIVINE, type Rates } from "@/domain/money";
import { derivedNinjaSlug, type LeagueInfo, leagueBase } from "@/features/league/catalogue";
import { leagueMaterialFamilies } from "@/knowledge/league-materials";
import { type MarketRates, type PriceSource, proxyBaseUrl } from "./source";

/**
 * poe.ninja files crafting materials under several overview "types", all
 * served by the same endpoint with the same shape. Each is one request; a
 * family that fails is skipped, not fatal. Keep this in step with the material
 * categories the knowledge seam admits (see poeNinja.test.ts).
 */
const OVERVIEW_TYPES = [
  "Currency",
  "Fragments",
  "Essences",
  "Ritual", // omens
  "Breach", // catalysts
  "Abyss", // abyssal bones
  "Delirium", // liquid emotions
  "Runes",
  "SoulCores",
] as const;

/** The types fetched for a league: every league's, plus its own league-only families. */
export function overviewTypes(league: string): string[] {
  return [...OVERVIEW_TYPES, ...leagueMaterialFamilies(leagueBase(league)).map((f) => f.ninjaType)];
}

interface NinjaOverview {
  lines: Array<{ id: string; primaryValue: number }>;
  items: Array<{ id: string; name: string }>;
}

interface NinjaIndexState {
  /** `url` is the slug its pages use ("forbiddenriteshc"); `name` is the trade site's id. */
  economyLeagues: Array<{ name: string; url?: string; hardcore: boolean }>;
}

export const poeNinjaSource: PriceSource = {
  name: "poe.ninja",

  async fetchRates(league: string): Promise<MarketRates> {
    const rates: Rates = { [DIVINE]: 1 };
    const base = proxyBaseUrl();
    const results = await Promise.allSettled(
      overviewTypes(league).map(async (type) => {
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
