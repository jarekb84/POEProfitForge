/**
 * Saved links that follow the league. A trade search or a poe.ninja builds
 * page saved during one league names that league in its path; opened next
 * league, it should show the new one. The stored URL never changes — only the
 * link that is opened — so the original stays one click away (edit form) and
 * switching the league back restores it.
 *
 * Only these exact shapes are touched, and only the one path segment that
 * names the league; anything else (another site, another page of these
 * sites, a link without a league) opens exactly as saved:
 *   https://www.pathofexile.com/trade2/search/poe2/<League Name>/…
 *   https://www.pathofexile.com/trade2/exchange/poe2/<League Name>/…  (bulk exchange)
 *   https://poe.ninja/poe2/builds/<leagueslug>…
 *   https://poe.ninja/poe2/economy/<leagueslug>/<page>…
 * An economy page's league is only swapped when a page follows it, so a
 * league-less "/poe2/economy/currency" is never mistaken for one.
 */
import type { LeagueInfo } from "./catalogue";

interface LeaguePattern {
  /** Everything before the league segment, then the segment itself (up to `/`, `?`, `#` or the end). */
  re: RegExp;
  segment: (league: LeagueInfo) => string;
}

const PATTERNS: readonly LeaguePattern[] = [
  {
    re: /^(https?:\/\/(?:www\.)?pathofexile\.com\/trade2\/(?:search|exchange)\/poe2\/)([^/?#]+)/,
    segment: (l) => encodeURIComponent(l.name),
  },
  {
    re: /^(https?:\/\/poe\.ninja\/poe2\/builds\/)([^/?#]+)/,
    segment: (l) => l.slug,
  },
  {
    re: /^(https?:\/\/poe\.ninja\/poe2\/economy\/)([^/?#]+)(?=\/)/,
    segment: (l) => l.slug,
  },
];

/** `url` pointed at `league` when it is one of the league-bearing shapes; otherwise `url` unchanged. */
export function retargetLeague(url: string, league: LeagueInfo): string {
  for (const p of PATTERNS) {
    const m = p.re.exec(url);
    if (m?.[1] !== undefined) return m[1] + p.segment(league) + url.slice(m[0].length);
  }
  return url;
}
