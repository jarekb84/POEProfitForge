// What the exchange page remembers, per league: typed spot rates, the item being bought, its orders, the unit.
import { useEffect, useState } from "react";
import { CHAOS, type CurrencyName, DIVINE, EXALTED } from "@/domain/money";
import { SETTING_KEYS, setSetting, useSetting } from "@/features/settings/settings.repo";

/** The currencies an item is bought with, in the toolbox's column order. */
export const PAYERS: readonly CurrencyName[] = [EXALTED, CHAOS, DIVINE];

/** An order as typed: "I want [want] of the item, I have [have] of the payer". */
export interface OrderText {
  want: string;
  have: string;
}

export interface ExchangeState {
  /** Typed spot rates (in-game, now); empty reads the price snapshot's. */
  exPerDiv: string;
  chaosPerDiv: string;
  /** Exalts per chaos: its own market, never worked out from the two above. */
  exPerChaos: string;
  /** When a spot rate was last typed: such a figure goes stale within hours. */
  spotAt?: string;
  /** What's being bought. */
  item?: CurrencyName;
  /** The last few items bought here, newest first: one click back to each. */
  recent: CurrencyName[];
  /** Per item, per payer: the order as typed. */
  orders: Record<CurrencyName, Record<CurrencyName, OrderText>>;
  /** The unit the costs are compared in. */
  unit: CurrencyName;
  /** The column the buy order is worked out for; the cheapest when unset. */
  payWith?: CurrencyName;
  /** How many the user means to buy. */
  target: string;
}

const RECENT = 8;
const EMPTY: ExchangeState = {
  exPerDiv: "",
  chaosPerDiv: "",
  exPerChaos: "",
  recent: [],
  orders: {},
  unit: DIVINE,
  target: "",
};

const text = (v: unknown, max = 16) => (typeof v === "string" ? v.slice(0, max) : "");
const name = (v: unknown) => (typeof v === "string" && v.length <= 120 ? v : undefined);
const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const payer = (v: unknown) => PAYERS.find((p) => p === v);

/** A stored value (a backup can carry anything) as a well-formed state. */
export function saneExchange(raw: unknown): ExchangeState {
  const r = record(raw);
  const orders: ExchangeState["orders"] = {};
  for (const [item, byPayer] of Object.entries(record(r.orders))) {
    const kept: Record<CurrencyName, OrderText> = {};
    for (const [p, o] of Object.entries(record(byPayer))) {
      const typed = record(o);
      if (payer(p)) kept[p] = { want: text(typed.want), have: text(typed.have) };
    }
    if (name(item) && Object.keys(kept).length > 0) orders[item] = kept;
  }
  return {
    exPerDiv: text(r.exPerDiv),
    chaosPerDiv: text(r.chaosPerDiv),
    exPerChaos: text(r.exPerChaos),
    spotAt: name(r.spotAt),
    item: name(r.item),
    recent: (Array.isArray(r.recent) ? r.recent : [])
      .flatMap((c) => name(c) ?? [])
      .slice(0, RECENT),
    orders,
    unit: payer(r.unit) ?? DIVINE,
    payWith: payer(r.payWith),
    target: text(r.target),
  };
}

/** Picking an item puts it first among the recent ones. */
export function withItem(s: ExchangeState, item: CurrencyName): ExchangeState {
  return {
    ...s,
    item,
    payWith: undefined,
    recent: [item, ...s.recent.filter((c) => c !== item)].slice(0, RECENT),
  };
}

/**
 * The league's state and its setter. What the user types is held here while
 * the page is open, so a keystroke never waits on the database; every change
 * is also written through.
 */
export function useExchangeState(
  league: string,
): [ExchangeState, (f: (s: ExchangeState) => ExchangeState) => void] {
  const stored = useSetting<unknown>(SETTING_KEYS.exchange, undefined);
  const [draft, setDraft] = useState<{ league: string; state: ExchangeState }>();
  const saved = record(stored)[league];
  // Once the store holds what was typed, read the store again: the toolbox's
  // drawer and the page can both write it.
  useEffect(() => {
    if (draft && JSON.stringify(draft.state) === JSON.stringify(saved)) setDraft(undefined);
  }, [draft, saved]);
  const state = draft?.league === league ? draft.state : saneExchange(saved ?? EMPTY);
  const update = (f: (s: ExchangeState) => ExchangeState) => {
    const next = f(state);
    setDraft({ league, state: next });
    void setSetting(SETTING_KEYS.exchange, { ...record(stored), [league]: next });
  };
  return [state, update];
}
