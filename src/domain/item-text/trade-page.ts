/**
 * The results page as public/scripts/trade.user.js copies it: the same listings as
 * the copied text, plus what the text loses (each modifier's kind and tier,
 * the league, the site's own order). Comes off the clipboard, so every field
 * is checked.
 */
import type { ListedModifier, TradeListing, TradeResults } from "./trade-results";
import type { ModifierKind } from "./types";

const MARK = '"profitForge":"trade-page"';

export const looksLikeTradePage = (text: string): boolean =>
  text.trimStart().startsWith("{") && text.includes(MARK);

const KINDS = new Set<string>([
  "implicit",
  "explicit",
  "rune",
  "enchant",
  "desecrated",
  "fractured",
  "crafted",
  "corrupted",
] satisfies ModifierKind[]);

type Fields = Record<string, unknown>;
const fields = (v: unknown): Fields => (v && typeof v === "object" ? (v as Fields) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
const num = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;

export function parseTradePage(text: string): TradeResults {
  let page: Fields;
  try {
    page = fields(JSON.parse(text));
  } catch {
    return { listings: [] };
  }
  return {
    total: num(page.total),
    league: str(page.league),
    url: str(page.url),
    byPrice: typeof page.byPrice === "boolean" ? page.byPrice : undefined,
    listings: list(page.listings).flatMap(readListing),
  };
}

function readListing(value: unknown): TradeListing[] {
  const l = fields(value);
  const name = str(l.name);
  if (!name) return [];
  const price = fields(l.price);
  const amount = num(price.amount);
  const currency = str(price.currency);
  return [
    {
      id: str(l.id),
      name,
      base: str(l.base),
      itemLevel: num(l.itemLevel),
      defences: { ar: num(l.ar), ev: num(l.ev), es: num(l.es) },
      modifiers: list(l.modifiers).flatMap(readModifier),
      price: amount && amount > 0 && currency ? { amount, currency } : undefined,
      sum: num(l.sum),
      corrupted: l.corrupted === true,
      listed: str(l.listed) ?? "",
    },
  ];
}

function readModifier(value: unknown): ListedModifier[] {
  const m = fields(value);
  const text = str(m.text);
  if (!text) return [];
  const kind = str(m.kind);
  return [
    {
      text,
      kind: kind && KINDS.has(kind) ? (kind as ModifierKind) : "unknown",
      tier: str(m.tier),
    },
  ];
}
