/**
 * The trade site's Merchant History as public/scripts/trade.user.js copies
 * it: what sold, for what, and when to the second. The script passes on the
 * page's own wording; reading it is done here.
 */
import type { Timestamp } from "../common";
import { type Fields, fields, list, str } from "../json-fields";
import type { Money } from "../money";

const MARK = '"profitForge":"trade-history"';

export const looksLikeTradeHistory = (text: string): boolean =>
  text.trimStart().startsWith("{") && text.includes(MARK);

export interface TradeSale {
  /** As the site names it: a rare's name and base together, "Dire Whorl Sapphire Ring". */
  item: string;
  price: Money;
  soldAt: Timestamp;
}

export interface TradeHistory {
  league?: string;
  sales: TradeSale[];
  /** Rows whose price or time didn't read, by name: never dropped in silence. */
  unread: string[];
}

/** More than the page lists. */
const MOST = 2000;

export function parseTradeHistory(text: string): TradeHistory {
  let page: Fields;
  try {
    page = fields(JSON.parse(text));
  } catch {
    return { sales: [], unread: [] };
  }
  const out: TradeHistory = {
    // "PoE2 - Conquerors of Wraeclast"
    league: str(page.league)?.replace(/^PoE\s*2\s*-\s*/i, ""),
    sales: [],
    unread: [],
  };
  for (const row of list(page.sales).slice(0, MOST).map(fields)) {
    const item = str(row.item);
    if (!item) continue;
    const amount = amountOf(str(row.price) ?? "");
    const currency = str(row.currency);
    const soldAt = localTime(str(row.time) ?? "");
    if (amount && currency && soldAt) out.sales.push({ item, price: { amount, currency }, soldAt });
    else out.unread.push(item);
  }
  return out;
}

/** "65x", "1,200x". */
function amountOf(text: string): number | undefined {
  const m = /^([\d,]*\.?\d+)\s*[x×]?$/.exec(text.trim());
  return m?.[1] ? Number(m[1].replace(/,/g, "")) : undefined;
}

/**
 * "December 23, 2026 at 5:22:41 PM", in this computer's time zone, as the
 * site writes it. A date without its month in letters is refused: which
 * number is the month would be a guess.
 */
function localTime(text: string): Timestamp | undefined {
  if (!/^(?:\d{1,2} )?[a-z]{3,}/i.test(text)) return undefined;
  const at = new Date(text.replace(/\s+/g, " ").replace(/,? at /, " "));
  return Number.isNaN(at.getTime()) ? undefined : at.toISOString();
}
