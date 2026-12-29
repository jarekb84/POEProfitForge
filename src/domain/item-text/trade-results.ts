/**
 * The trade site's results page, copied as text (select, Ctrl+C) and read
 * back: each listing's name, base, modifiers, price, weighted sum and age.
 * The user copies what is on their screen; the app never contacts the site.
 */
import type { Defences } from "../market";
import type { Money } from "../money";
import { looksLikeTradePage, parseTradePage } from "./trade-page";
import type { ModifierKind } from "./types";

export interface ListedModifier {
  text: string;
  /** Undefined from copied text: the page doesn't say which is which there. */
  kind?: ModifierKind;
  /** "P2": its affix and tier, when the page shows them. */
  tier?: string;
}

export interface TradeListing {
  /** The site's id for it, cut short. */
  id?: string;
  /** The rare's name, or the only name line of a magic or normal item. */
  name: string;
  base?: string;
  itemLevel?: number;
  defences?: Defences;
  /** Every line, implicits and runes included. */
  modifiers: ListedModifier[];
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
  /** The site only said there are at least that many. */
  atLeast?: boolean;
  /** Known from the page's address, so only from the script. */
  league?: string;
  /** The page's address, which carries its search: only from the script. */
  url?: string;
  /** Sorted by price, cheapest first, by the site's own word. */
  byPrice?: boolean;
  listings: TradeListing[];
}

/** "uberviewer#1335 listed 2 hours ago": the last line of every listing. */
const LISTED = /^\S.* listed (.+)$/;
/** "17×divineDivine Orb": the amount, the icon's alt text when it is copied along, the currency's name. */
const PRICE = /^([\d.,]+)\s*×\s*[a-z0-9-]*\s*([A-Z].*)$/;
const SUM = /^Sum: (-?[\d.,]+)$/;
/** "Showing 16 results", "Showing 100 results (2287 matched)", "… (10,000+ matched)". */
const COUNT = /^Showing ([\d,]+)\+? results?(?: \((.*)\))?$/;
/** What the site shows at first of a longer list: exactly this many and no word of the rest may be cut off. */
export const PAGE_SIZES: readonly number[] = [50, 100];

const numberOf = (text: string) => Number(text.replace(/,/g, ""));

/** The page's own count of what its search matched. */
export function readCount(line: string): Pick<TradeResults, "total" | "atLeast"> | undefined {
  const [, shown, rest] = COUNT.exec(line) ?? [];
  if (!shown) return undefined;
  const matched = /[\d,]*\d/.exec(rest ?? "")?.[0];
  if (matched) return { total: numberOf(matched), atLeast: /\+|over|more|least/i.test(rest ?? "") };
  return { total: numberOf(shown), atLeast: PAGE_SIZES.includes(numberOf(shown)) };
}

/** Quick check for paste handlers: the page script's data, or a listing's price and its "listed … ago". */
export function looksLikeTradeResults(text: string): boolean {
  if (looksLikeTradePage(text)) return true;
  return /^[\d.,]+\s*×/m.test(text) && /^\S.* listed .+$/m.test(text);
}

export function parseTradeResults(text: string): TradeResults {
  if (looksLikeTradePage(text)) return parseTradePage(text);
  const listings: TradeListing[] = [];
  let count: ReturnType<typeof readCount>;
  let block: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const counted = readCount(line);
    if (counted) {
      // Everything above it is the page's own header.
      count = counted;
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
  return { ...count, listings };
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
    itemLevel:
      Number.parseInt(lines[itemLevel]?.slice("Item Level: ".length) ?? "", 10) || undefined,
    defences: readDefences(lines),
    modifiers:
      start > 0 ? lines.slice(start, end < 0 ? undefined : end).map((text) => ({ text })) : [],
    price: price?.[2] && amount > 0 ? { amount, currency: price[2] } : undefined,
    sum: sum === undefined ? undefined : numberOf(sum),
    corrupted: lines.includes("Corrupted"),
    listed,
  };
}

/** "Evasion255", under the item: its defences as the site compares them. */
function readDefences(lines: string[]): Defences {
  const of = (label: string) => {
    const line = lines.find(
      (l) => l.startsWith(label) && /^\s*[\d,]+$/.test(l.slice(label.length)),
    );
    return line === undefined ? undefined : numberOf(line.slice(label.length));
  };
  return { ar: of("Armour"), ev: of("Evasion"), es: of("Energy Shield") };
}
