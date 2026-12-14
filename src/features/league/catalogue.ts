/**
 * Which leagues exist, what each is called on each site, and which game
 * version it belongs to. Pure. The list itself comes from the price source
 * (`catalogue.repo.ts` keeps the last one); everything here also works from a
 * bare league name, so a league the list has not reached yet still behaves.
 *
 * One league, two spellings: the trade site and poe.ninja's API use the name
 * ("HC Forbidden Rites"), poe.ninja's pages a slug ("forbiddenriteshc").
 */

export interface LeagueInfo {
  /** The trade site's league id, as poe.ninja's API names it: "HC Forbidden Rites". */
  name: string;
  /** poe.ninja's path segment: "forbiddenriteshc". */
  slug: string;
  hardcore: boolean;
}

/**
 * Game version per league, by base name. No API carries it, so it is kept
 * here: add a line when a league is announced. A league missing from this
 * list still groups with its hardcore and SSF variants, just without a version.
 */
const LEAGUE_VERSIONS: Record<string, string> = {
  "Conquerors of Wraeclast": "1.0.0",
  "Forbidden Rites": "0.5.5",
  "Runes of Aldur": "0.5.0",
};

/** The leagues that never end; they group together, after every timed league. */
const PERMANENT = new Set(["Standard", "Hardcore"]);

interface LeagueParts {
  /** "Forbidden Rites" for "HC SSF Forbidden Rites"; "Standard" for "Hardcore". */
  base: string;
  hardcore: boolean;
  ssf: boolean;
  permanent: boolean;
}

/** A league name taken apart: its prefixes ("HC", "SSF") and the league it is a variant of. */
function partsOf(name: string): LeagueParts {
  const words = name.trim().split(/\s+/);
  let hardcore = false;
  let ssf = false;
  for (;;) {
    if (words[0] === "HC") hardcore = true;
    else if (words[0] === "SSF") ssf = true;
    else break;
    words.shift();
  }
  const rest = words.join(" ");
  if (rest === "Hardcore") hardcore = true;
  const permanent = PERMANENT.has(rest);
  return { base: permanent ? "Standard" : rest, hardcore, ssf, permanent };
}

/**
 * poe.ninja's slug for a league it has not listed (yet): lowercase letters and
 * digits, then "hc" and "ssf" for those variants ("HC SSF Forbidden Rites" →
 * "forbiddenriteshcssf"); a private league is its id ("… (PL88735)" → "pl88735").
 */
export function derivedNinjaSlug(name: string): string {
  const privateId = /\((PL\d+)\)\s*$/.exec(name);
  if (privateId?.[1]) return privateId[1].toLowerCase();
  const { hardcore, ssf } = partsOf(name);
  const core = name
    .replace(/^(?:(?:HC|SSF)\s+)+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const permanent = core === "standard" || core === "hardcore";
  return core + (hardcore && !permanent ? "hc" : "") + (ssf ? "ssf" : "");
}

/** The league as both sites spell it: from the catalogue when listed, derived otherwise. */
export function leagueInfo(name: string, catalogue: readonly LeagueInfo[] = []): LeagueInfo {
  return (
    catalogue.find((l) => l.name === name) ?? {
      name,
      slug: derivedNinjaSlug(name),
      hardcore: partsOf(name).hardcore,
    }
  );
}

/** The league a variant belongs to: "Forbidden Rites" for "HC SSF Forbidden Rites", "Standard" for "Hardcore". */
export function leagueBase(name: string): string {
  return partsOf(name).base;
}

/** "0.5.5", or undefined for a league whose version is not known (or a permanent one). */
export function leagueVersion(name: string): string | undefined {
  return LEAGUE_VERSIONS[partsOf(name).base];
}

export interface LeagueGroup {
  /** "0.5.5 · Forbidden Rites", "Forbidden Rites" when the version is unknown, "Standard". */
  label: string;
  leagues: string[];
}

/**
 * Leagues grouped by the league they are a variant of (softcore, hardcore and
 * SSF together), groups in the order their first league appears (the price
 * source lists the newest first), the permanent leagues last.
 */
export function groupLeagues(names: readonly string[]): LeagueGroup[] {
  const groups = new Map<string, LeagueGroup & { permanent: boolean }>();
  for (const name of names) {
    const { base, permanent } = partsOf(name);
    let g = groups.get(base);
    if (!g) {
      const version = LEAGUE_VERSIONS[base];
      g = { label: version ? `${version} · ${base}` : base, leagues: [], permanent };
      groups.set(base, g);
    }
    if (!g.leagues.includes(name)) g.leagues.push(name);
  }
  const all = [...groups.values()];
  return [...all.filter((g) => !g.permanent), ...all.filter((g) => g.permanent)].map(
    ({ label, leagues }) => ({ label, leagues }),
  );
}
