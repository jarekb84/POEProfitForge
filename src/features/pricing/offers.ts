/**
 * The listings a build's captured pages hold, each once as last seen, scored
 * by the build's own weights: what a buyer could have instead. A listing a
 * newer page of the same search should show and doesn't is gone. Pure; needs
 * the modifier data.
 */
import { parseModifierLine } from "@/domain/item-text/parse";
import type { TradeListing } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences, MarketListing, MarketPage } from "@/domain/market";
import { type Rates, rateOf, toDivine } from "@/domain/money";
import { reaches } from "./defences";
import { modifierLines, type StatLine } from "./itemStats";
import { judge, roundPoints, type Scale, type ScorePart, siteScore } from "./score";

const HOUR = 3_600_000;

export interface Offer {
  key: string;
  listing: MarketListing;
  page: MarketPage;
  /** By the build's own weights. */
  score: number;
  /** By the link's: what the site's sum says. */
  site: number;
  parts: ScorePart[];
  divine: number;
  /** How long it has been listed, as of now; undefined when the page's words don't say. */
  hours?: number;
}

export interface OfferQuery {
  league: string;
  /** For pages whose prices weren't frozen when they were read. */
  rates: Rates;
  now: number;
}

/** The page shows everything like it that is for sale. */
export const isWhole = (p: MarketPage): boolean =>
  !p.capped && p.total !== undefined && p.total <= p.listings.length;

export function offersOf(
  pages: readonly MarketPage[],
  scale: Scale,
  { league, rates, now }: OfferQuery,
): Offer[] {
  const found = new Map<string, Offer>();
  const newer: Array<{ page: MarketPage; dearest: number }> = [];
  const latestFirst = pages
    .filter((p) => p.league === league)
    .sort((a, b) => b.at.localeCompare(a.at));
  for (const page of latestFirst) {
    let dearest = 0;
    const seen = (now - Date.parse(page.at)) / HOUR;
    for (const l of page.listings) {
      const divine = divineOf(l, rates);
      const scored = divine !== undefined && scoreListing(l, page, scale);
      if (!scored || divine === undefined) continue;
      dearest = Math.max(dearest, divine);
      // By name, not id: the script's id is missing from copied text, and one item can be on both.
      const key = `${l.name}|${l.base}|${Math.round(l.sum ?? scored.site)}`;
      if (found.has(key)) continue;
      if (newer.some((n) => shouldShow(n, page, scored.site, divine))) continue;
      const listed = listedHours(l.listed);
      found.set(key, {
        key,
        listing: l,
        page,
        ...scored,
        divine,
        hours: listed === undefined ? undefined : listed + seen,
      });
    }
    newer.push({ page, dearest });
  }
  return [...found.values()];
}

/** Whether a newer page of the same search covers this listing, so its absence there means it sold or left. */
function shouldShow(
  { page, dearest }: { page: MarketPage; dearest: number },
  older: MarketPage,
  site: number,
  divine: number,
): boolean {
  if (page.search === undefined || page.search !== older.search) return false;
  if (page.weightsId !== older.weightsId || page.asked === undefined || site < page.asked + 1)
    return false;
  return isWhole(page) || (page.cheapest === true && divine < dearest);
}

function divineOf(l: MarketListing, rates: Rates): number | undefined {
  if (l.divine !== undefined) return l.divine;
  return l.price && rateOf(rates, l.price.currency) !== undefined
    ? toDivine(l.price, rates)
    : undefined;
}

/** Only the script says which lines are implicits and runes. */
export const kindsKnown = (l: TradeListing): boolean =>
  l.modifiers.some((m) => m.kind && m.kind !== "unknown");

const linesOf = new WeakMap<TradeListing, StatLine[]>();
export function listingLines(l: TradeListing): StatLine[] {
  let lines = linesOf.get(l);
  if (!lines) {
    lines = l.modifiers.flatMap((m) =>
      modifierLines({ kind: m.kind ?? "unknown", tags: [], lines: [parseModifierLine(m.text)] }),
    );
    linesOf.set(l, lines);
  }
  return lines;
}

function scoreListing(
  l: TradeListing,
  page: MarketPage,
  scale: Scale,
): Pick<Offer, "score" | "site" | "parts"> | undefined {
  const lines = listingLines(l);
  const site = siteScore(lines, scale.weights.query);
  const { score, parts } = judge(lines, scale);
  if (kindsKnown(l)) return { score, site, parts };
  // Copied text: the site's sum is right, and only what our own weights change is added to it.
  if (l.sum === undefined || page.weightsId !== scale.weights.id) return undefined;
  return { score: roundPoints(l.sum + score - site), site: l.sum, parts };
}

/** Those an item competes with: at least as well protected, the user's own left out. */
export function competing(
  offers: readonly Offer[],
  { defences, own }: { defences?: Defences; own: readonly ParsedItem[] },
): Offer[] {
  return offers.filter(
    (o) => reaches(o.listing.defences, defences) && !own.some((i) => isListingOf(o.listing, i)),
  );
}

/** Those a buyer would take first: at least the score, for less. */
export function betterForLess(all: readonly Offer[], score: number, ask: number): Offer[] {
  return all.filter((r) => r.score >= score && r.divine < ask);
}

/** The same rare by name and base: rares' names are made of two random words. */
export function isListingOf(listing: TradeListing, item: ParsedItem): boolean {
  return (
    listing.name === item.name &&
    (!item.baseType ||
      !listing.base ||
      item.baseType.includes(listing.base) ||
      listing.base.includes(item.baseType))
  );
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
