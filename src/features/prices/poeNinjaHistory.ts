// poe.ninja's per-currency details: what one unit trades for in divines, exalts and chaos, now and by day.
import { CHAOS, type CurrencyName, DIVINE, EXALTED } from "@/domain/money";
import { fetchOverviews, type NinjaOverview } from "./poeNinjaOverview";
import { type PairHistory, proxyBaseUrl } from "./source";

/** Where poe.ninja files a currency: the overview type it is listed under and its details id. */
interface CatalogueEntry {
  type: string;
  detailsId: string;
}
type Catalogue = Map<CurrencyName, CatalogueEntry>;

/** Per league, for the session: details ids don't change, and a refresh renews it anyway. */
const catalogues = new Map<string, Promise<Catalogue>>();

/** A price refresh already fetched every overview: keep where each currency is filed. */
export function rememberCatalogue(
  league: string,
  overviews: Array<{ type: string; overview: NinjaOverview }>,
): void {
  catalogues.set(league, Promise.resolve(catalogueOf(overviews)));
}

/** Exposed for tests. */
export function catalogueOf(
  overviews: Array<{ type: string; overview: NinjaOverview }>,
): Catalogue {
  const out: Catalogue = new Map();
  for (const { type, overview } of overviews) {
    for (const item of overview.items) {
      if (item.detailsId && !out.has(item.name))
        out.set(item.name, { type, detailsId: item.detailsId });
    }
  }
  return out;
}

function catalogue(league: string): Promise<Catalogue> {
  let c = catalogues.get(league);
  if (!c) {
    c = fetchOverviews(league).then(catalogueOf);
    c.catch(() => catalogues.delete(league));
    catalogues.set(league, c);
  }
  return c;
}

/** The details endpoint's shape, as far as it is read. */
interface NinjaDetails {
  pairs?: Array<{
    id: string;
    rate: number;
    history?: Array<{ timestamp: string; rate: number }>;
  }>;
  core?: { items?: Array<{ id: string; name: string }> };
}

/** poe.ninja's ids for the three it pairs everything against, when `core` doesn't name them. */
const CORE_IDS: Record<string, CurrencyName> = { divine: DIVINE, exalted: EXALTED, chaos: CHAOS };

/** Exposed for tests: the pairs with a usable rate, each history oldest first. */
export function parseDetails(details: NinjaDetails): PairHistory[] {
  const names = new Map(Object.entries(CORE_IDS));
  for (const i of details.core?.items ?? []) names.set(i.id, i.name);
  const out: PairHistory[] = [];
  for (const p of details.pairs ?? []) {
    const currency = names.get(p.id);
    if (!currency || !(p.rate > 0)) continue;
    const history = (p.history ?? [])
      .filter((h) => h.rate > 0 && typeof h.timestamp === "string")
      .map((h) => ({ at: h.timestamp, rate: h.rate }))
      .sort((a, b) => a.at.localeCompare(b.at));
    out.push({ currency, rate: p.rate, history });
  }
  return out;
}

/** The Worker caches the same five minutes; a page revisit inside it costs nothing. */
const HISTORY_MS = 5 * 60 * 1000;
const histories = new Map<string, { at: number; value: Promise<PairHistory[]> }>();

export function fetchPairHistory(league: string, currency: CurrencyName): Promise<PairHistory[]> {
  const key = `${league}\u0000${currency}`;
  const hit = histories.get(key);
  if (hit && Date.now() - hit.at < HISTORY_MS) return hit.value;
  const value = (async () => {
    const entry = (await catalogue(league)).get(currency);
    if (!entry) return [];
    const q = new URLSearchParams({ league, type: entry.type, id: entry.detailsId });
    const res = await fetch(
      `${proxyBaseUrl()}/ninja/poe2/api/economy/exchange/current/details?${q}`,
    );
    if (!res.ok) throw new Error(`poe.ninja details: HTTP ${res.status}`);
    return parseDetails((await res.json()) as NinjaDetails);
  })();
  value.catch(() => histories.delete(key));
  histories.set(key, { at: Date.now(), value });
  return value;
}
