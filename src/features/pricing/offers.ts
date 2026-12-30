/**
 * The listings a build's captured pages hold, each once as last seen, scored
 * by the build's own weights: what a buyer could have instead. A listing a
 * newer page should show and doesn't is gone. Pure; needs
 * the modifier data.
 */
import { parseModifierLine } from "@/domain/item-text/parse";
import type { TradeListing } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences, MarketListing, MarketPage } from "@/domain/market";
import { type Rates, rateOf, toDivine } from "@/domain/money";
import { searchOf, wouldShow } from "./coverage";
import { reaches } from "./defences";
import { modifierLines, type StatLine, statLines } from "./itemStats";
import { meets, type Need } from "./mustHaves";
import { judge, roundPoints, type Scale, type ScorePart, siteScore } from "./score";

const HOUR = 3_600_000;

export interface Offer {
  key: string;
  listing: MarketListing;
  /** The newest page it was on. */
  page: MarketPage;
  /** Every page it was on. */
  pages: MarketPage[];
  /** By the build's own weights. */
  score: number;
  /** The sum the site showed, by the weights that search had. */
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
      // By our score, not the site's sum: that changes with the weights a search was made with.
      const key = `${l.name}|${l.base}|${Math.round(scored.score)}`;
      const already = found.get(key);
      if (already) {
        already.pages.push(page);
        continue;
      }
      const lines = listingLines(l);
      if (newer.some((n) => wouldShow(n, lines, page, divine, scale.weights))) continue;
      const listed = listedHours(l.listed);
      found.set(key, {
        key,
        listing: l,
        page,
        pages: [page],
        ...scored,
        divine,
        hours: listed === undefined ? undefined : listed + seen,
      });
    }
    newer.push({ page, dearest });
  }
  return [...found.values()];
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
  const { score, parts } = judge(lines, scale);
  const search = searchOf(page, scale.weights);
  const site = search && siteScore(lines, search);
  if (kindsKnown(l)) return { score, site: l.sum ?? site ?? score, parts };
  // Copied text: the site's sum is right, and only what our own weights change is added to it.
  if (l.sum === undefined || site === undefined) return undefined;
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

/** What makes a listing as good as an item: the score, and what it must have. */
export interface Standard {
  score: number;
  needs: readonly Need[];
}

export function asGood(o: Offer, { score, needs }: Standard): boolean {
  return o.score >= score && meets(listingLines(o.listing), needs);
}

/** Short of the item's score by no more than this, a much cheaper one is a real choice for a buyer. */
const NEARLY = 0.9;

/** Has what it must, and scores just under it. */
export function nearlyAsGood(o: Offer, { score, needs }: Standard): boolean {
  return o.score < score && o.score >= score * NEARLY && meets(listingLines(o.listing), needs);
}

/** Those a buyer would take first: as good, for less. */
export function betterForLess(all: readonly Offer[], than: Standard, ask: number): Offer[] {
  return all.filter((r) => r.divine < ask && asGood(r, than));
}

/**
 * The same rare: by name and base, and by its modifiers. Names are two words
 * out of a short list, so they repeat: of 105 captured listings with the name
 * of one of the user's items, 12 were that item (2026-12-30). Those shared
 * 70% of their lines or more, the others under half; the rest of a line's
 * leeway is for an item listed before it was finished.
 */
export function isListingOf(listing: TradeListing, item: ParsedItem): boolean {
  if (listing.name !== item.name) return false;
  const sameBase =
    !item.baseType ||
    !listing.base ||
    item.baseType.includes(listing.base) ||
    listing.base.includes(item.baseType);
  return sameBase && sharesLines(listingLines(listing), statLines(item));
}

function sharesLines(a: readonly StatLine[], b: readonly StatLine[]): boolean {
  // Nothing to tell them apart by: the name stands.
  if (a.length === 0 || b.length === 0) return true;
  const near = (x: StatLine, y: StatLine) =>
    x.ref === y.ref && Math.abs(x.value - y.value) <= Math.max(0.51, Math.abs(y.value) * 0.02);
  const same = a.filter((x) => b.some((y) => near(x, y))).length;
  return same * 2 >= Math.max(a.length, b.length);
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
