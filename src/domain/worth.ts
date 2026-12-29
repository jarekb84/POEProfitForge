/**
 * What modifiers are worth to a build beyond its trade link: the user's own
 * weights and pairs, and what other sites say about demand. Stored on the
 * build and the craft; every field is optional and additive.
 */
import type { Id, Timestamp } from "./common";

/** What kind of character a modifier helps, or a build is. */
export type Use = "attack" | "spell" | "minion";
export const USES: readonly Use[] = ["attack", "spell", "minion"];

/** Points for each 1 of a modifier, in place of the link's (or where the link has none). */
interface OwnWeight {
  /** The modifier as the game words it, "(implicit)" after one the link weighs apart. */
  ref: string;
  weight: number;
}

/** Modifiers worth more on one item than apart: with all of them there, their points count `times` over. */
export interface Together {
  id: Id;
  refs: string[];
  times: number;
}

export interface BuildWorth {
  mods: OwnWeight[];
  together: Together[];
}

/** How many of a build's characters wear each modifier, copied off a filtered poe.ninja page. */
export interface UsageReading {
  at: Timestamp;
  url?: string;
  /** "Ring Mods" */
  title: string;
  characters?: number;
  mods: Array<{
    text: string;
    /** Absent for a modifier the page was filtered by: everyone counted has it. */
    pct?: number;
  }>;
}

/** How often each modifier sits on dear and on ordinary items, copied off a meetthemarket.gg page. */
export interface PremiumReading {
  at: Timestamp;
  /** The page it came from; a newer copy of the same page replaces it. */
  url: string;
  title: string;
  mods: Array<{
    text: string;
    /** "desecrated", "crafted", "essence": listed apart from the plain modifier. */
    tag?: string;
    /** Items with it priced under and over the page's line. */
    below: number;
    above: number;
    /** The page only said "10k+" under the line. Absent before 1.23, when such a count was kept as 10. */
    orMore?: true;
  }>;
}
