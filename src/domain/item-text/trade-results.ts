/**
 * The trade site's results page, copied as text (select, Ctrl+C) and read
 * back: each listing's name, base, modifiers, price, weighted sum and age.
 * The user copies what is on their screen; the app never contacts the site.
 */
import type { Money } from "../money";

export interface TradeListing {
  /** The rare's name, or the only name line of a magic or normal item. */
  name: string;
  base?: string;
  /** Every modifier line, implicits and runes included: the page doesn't mark which is which. */
  modifiers: string[];
  price?: Money;
  /** "Sum: 255": the weighted sum, on a weighted search. */
  sum?: number;
  corrupted: boolean;
  /** "2 hours ago", as shown. */
  listed: string;
}

export interface TradeResults {
  /** How many the search matched, loaded on the page or not. */
  total?: number;
  listings: TradeListing[];
}

/** "uberviewer#1335 listed 2 hours ago": the last line of every listing. */
const LISTED = /^\S.* listed (.+)$/;
/** "17×divineDivine Orb": the amount, the icon's alt text when it is copied along, the currency's name. */
const PRICE = /^([\d.,]+)\s*×\s*[a-z0-9-]*\s*([A-Z].*)$/;
const SUM = /^Sum: (-?[\d.,]+)$/;
/** "Showing 16 results", or "Showing 100 results (2287 matched)": the second is the whole search. */
const TOTAL = /^Showing ([\d,]+) results?(?: \(([\d,]+) matched\))?$/;

const numberOf = (text: string) => Number(text.replace(/,/g, ""));

/** Quick check for paste handlers: a listing's price and its "listed … ago" are both there. */
export function looksLikeTradeResults(text: string): boolean {
  return /^[\d.,]+\s*×/m.test(text) && /^\S.* listed .+$/m.test(text);
}

export function parseTradeResults(text: string): TradeResults {
  const listings: TradeListing[] = [];
  let total: number | undefined;
  let block: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const shown = TOTAL.exec(line);
    const count = shown?.[2] ?? shown?.[1];
    if (count) {
      // Everything above it is the page's own header.
      total = numberOf(count);
      block = [];
      continue;
    }
    const listed = LISTED.exec(line)?.[1];
    if (listed === undefined) {
      // An empty socket's or a gem's alt text, not part of the item.
      if (line && line !== "socket") block.push(line);
      continue;
    }
    const listing = readListing(block, listed);
    if (listing) listings.push(listing);
    block = [];
  }
  return { total, listings };
}

function readListing(lines: string[], listed: string): TradeListing | undefined {
  const name = lines[0];
  if (!name) return undefined;
  const requires = lines.findIndex((l) => l.startsWith("Requires: "));
  const itemLevel = lines.findIndex((l) => l.startsWith("Item Level: "));
  const start = Math.max(requires, itemLevel) + 1;
  // The modifiers end where the sum, a flag, the seller's note or the price begins.
  const end = lines.findIndex(
    (l, i) => i >= start && (SUM.test(l) || l === "Corrupted" || /^~|^[A-Z][a-z]+ Price:/.test(l)),
  );
  const price = lines.map((l) => PRICE.exec(l)).find((m) => m !== null);
  const sum = lines.map((l) => SUM.exec(l)?.[1]).find((s) => s !== undefined);
  const amount = price?.[1] ? numberOf(price[1]) : 0;
  // Name, base, class: a magic item has no base line of its own.
  const properties = lines.findIndex((l) => /^[A-Z][\w ]+: /.test(l));
  return {
    name,
    base: properties >= 3 ? lines[1] : undefined,
    modifiers: start > 0 ? lines.slice(start, end < 0 ? undefined : end) : [],
    price: price?.[2] && amount > 0 ? { amount, currency: price[2] } : undefined,
    sum: sum === undefined ? undefined : numberOf(sum),
    corrupted: lines.includes("Corrupted"),
    listed,
  };
}
