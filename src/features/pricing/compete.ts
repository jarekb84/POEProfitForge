/**
 * What else a buyer could have: the listings seen lately on a build's
 * searches that are as well protected as the item, each with its score,
 * price and age. Pure.
 */
import type { TradeListing } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences, MarketPage } from "@/domain/market";
import { type Rates, rateOf, toDivine } from "@/domain/money";
import { reaches } from "./defences";
import { isListingOf } from "./market";

const HOUR = 3_600_000;
/** A page says what is for sale for a day. */
export const PAGE_HOURS = 24;

export interface Rival {
  listing: TradeListing;
  score: number;
  divine: number;
  /** How long it has been listed, as of now; undefined when the page's words don't say. */
  hours?: number;
}

export function rivals(
  pages: readonly MarketPage[],
  q: {
    weightsId: string;
    league: string;
    rates: Rates;
    defences?: Defences;
    own: ParsedItem[];
    now: number;
  },
): Rival[] {
  const latest = new Map<string, Rival>();
  const current = pages
    .filter((p) => p.weightsId === q.weightsId && p.league === q.league)
    .filter((p) => q.now - Date.parse(p.at) <= PAGE_HOURS * HOUR)
    .sort((a, b) => a.at.localeCompare(b.at));
  for (const page of current)
    for (const l of page.listings) {
      // By name, not id: the script's id is missing from copied text, and one item can be on both.
      const key = `${l.name}|${l.base}|${l.sum}`;
      if (l.sum === undefined || !l.price || rateOf(q.rates, l.price.currency) === undefined)
        continue;
      if (!reaches(l.defences, q.defences) || q.own.some((i) => isListingOf(l, i))) continue;
      const seen = (q.now - Date.parse(page.at)) / HOUR;
      const listed = listedHours(l.listed);
      latest.set(key, {
        listing: l,
        score: l.sum,
        divine: toDivine(l.price, q.rates),
        hours: listed === undefined ? undefined : listed + seen,
      });
    }
  return [...latest.values()];
}

/** Those a buyer would take first: at least the score, for less. */
export function betterForLess(all: readonly Rival[], score: number, ask: number): Rival[] {
  return all.filter((r) => r.score >= score && r.divine < ask);
}

const UNIT_HOURS: Record<string, number> = {
  second: 0,
  minute: 1 / 60,
  hour: 1,
  day: 24,
  week: 168,
  month: 730,
  year: 8760,
};

/** "44 minutes ago", "a day ago", "yesterday" in hours. */
export function listedHours(text: string): number | undefined {
  if (/yesterday/i.test(text)) return 24;
  if (/just now/i.test(text)) return 0;
  const m = /(\d+|an?|few) (second|minute|hour|day|week|month|year)s? ago/i.exec(text);
  const unit = UNIT_HOURS[m?.[2]?.toLowerCase() ?? ""];
  return unit === undefined ? undefined : (Number(m?.[1]) || 1) * unit;
}
