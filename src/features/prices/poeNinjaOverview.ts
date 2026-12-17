// poe.ninja's economy overviews: which "types" a league's materials are filed under, and fetching them all.
import { leagueBase } from "@/features/league/catalogue";
import { leagueMaterialFamilies } from "@/knowledge/league-materials";
import { proxyBaseUrl } from "./source";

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

export interface NinjaOverview {
  lines: Array<{ id: string; primaryValue: number }>;
  items: Array<{ id: string; name: string; detailsId?: string }>;
}

/**
 * Every overview type the league has, fetched together. A type that fails is
 * skipped; all of them failing is the error.
 */
export async function fetchOverviews(
  league: string,
): Promise<Array<{ type: string; overview: NinjaOverview }>> {
  const base = proxyBaseUrl();
  const results = await Promise.allSettled(
    overviewTypes(league).map(async (type) => {
      const url = `${base}/ninja/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=${type}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${type}: HTTP ${res.status}`);
      return { type, overview: (await res.json()) as NinjaOverview };
    }),
  );
  const ok = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  if (ok.length === 0) {
    const reason = results.map((r) => (r.status === "rejected" ? String(r.reason) : "")).join("; ");
    throw new Error(`Could not reach poe.ninja (${reason})`);
  }
  return ok;
}
