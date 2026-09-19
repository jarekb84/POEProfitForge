/**
 * The asking price a trader put in an item's note, as money. Bases bought
 * from a merchant tab paste with "~b/o 60 exalted" already on them; that is
 * the purchase price, so nobody should have to type it again.
 */
import type { ParsedItem } from "@/domain/item-text/types";
import { CHAOS, type CurrencyName, DIVINE, EXALTED, type Money } from "@/domain/money";
import { knowledge } from "@/knowledge";

/** The tags that matter before the knowledge data loads, plus trader shorthand. */
const KNOWN_TAGS: Record<string, CurrencyName> = {
  divine: DIVINE,
  div: DIVINE,
  exalted: EXALTED,
  ex: EXALTED,
  exa: EXALTED,
  chaos: CHAOS,
  c: CHAOS,
};

export function currencyForTag(tag: string): CurrencyName | undefined {
  const t = tag.toLowerCase();
  return KNOWN_TAGS[t] ?? (knowledge.isLoaded ? knowledge.currencyForTradeTag(t)?.name : undefined);
}

export function listedMoney(item: Pick<ParsedItem, "listedPrice">): Money | undefined {
  if (!item.listedPrice) return undefined;
  const currency = currencyForTag(item.listedPrice.tag);
  return currency ? { amount: item.listedPrice.amount, currency } : undefined;
}
