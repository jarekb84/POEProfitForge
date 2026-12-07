/**
 * The last league list the price source gave, kept in settings so the
 * league picker and every league-following link work offline and from the
 * first render. Refreshed at startup and when Settings opens; a failed
 * refresh keeps the list it had.
 */
import { useCallback, useMemo } from "react";
import { priceSource } from "@/features/prices/market";
import { SETTING_KEYS, setSetting, useLeague, useSetting } from "@/features/settings/settings.repo";
import { type LeagueInfo, leagueInfo } from "./catalogue";
import { retargetLeague } from "./links";

const NONE: LeagueInfo[] = [];

/** Fetches the league list and stores it. Returns it, or undefined when the source is unreachable. */
export async function refreshLeagueCatalogue(): Promise<LeagueInfo[] | undefined> {
  try {
    const leagues = await priceSource.leagues();
    if (leagues.length > 0) await setSetting(SETTING_KEYS.leagueCatalogue, leagues);
    return leagues;
  } catch {
    return undefined;
  }
}

/** The stored league list, newest league first; empty until the first refresh lands. */
export function useLeagueCatalogue(): LeagueInfo[] {
  return useSetting<LeagueInfo[]>(SETTING_KEYS.leagueCatalogue, NONE);
}

/**
 * The link to open for a saved URL: pointed at the selected league when it
 * is a trade search, a bulk exchange or a poe.ninja builds or economy page
 * (`links.ts`), as saved
 * otherwise, and as saved while no league is selected.
 */
export function useLeagueLink(): (url: string) => string {
  const selected = useLeague();
  const catalogue = useLeagueCatalogue();
  const target = useMemo(
    () => (selected ? leagueInfo(selected, catalogue) : undefined),
    [selected, catalogue],
  );
  return useCallback((url: string) => (target ? retargetLeague(url, target) : url), [target]);
}
