/**
 * Which saved searches an item would turn up in, so the price last seen on
 * one is shown while pricing the item. Pure; needs the modifier data.
 */
import type { ParsedItem } from "@/domain/item-text/types";
import type { Defences } from "@/domain/market";
import {
  type ActiveFilter,
  activeFilters,
  activeGroups,
  type TradeQuery,
  type TradeStatFilter,
  type TradeStatGroup,
} from "@/domain/trade-query";
import { defencesOf } from "./defences";
import { type StatLine, statLines, statValue } from "./itemStats";

/** "maybe": it meets everything the app can check, and something it can't is asked for. */
export type Match = "yes" | "no" | "maybe";

export function matchSearch(item: ParsedItem, query: TradeQuery): Match {
  return all([
    linesMatch(statLines(item), query),
    ...activeFilters(query).map((f) => filterMatch(item, f)),
  ]);
}

function linesMatch(lines: StatLine[], query: TradeQuery): Match {
  return all(activeGroups(query).map((g) => groupMatch(lines, g)));
}

/** The modifiers it asks for by themselves, its weighted sum apart: for a listing, whose page doesn't show the rest. */
export function hasAsked(lines: StatLine[], query: TradeQuery): boolean {
  return activeGroups(query).every(
    (g) => g.type.startsWith("weight") || groupMatch(lines, g) === "yes",
  );
}

const all = (checks: Match[]): Match =>
  checks.includes("no") ? "no" : checks.includes("maybe") ? "maybe" : "yes";

function statMatch(lines: StatLine[], f: TradeStatFilter): Match {
  const v = statValue(lines, f.id);
  if (v === undefined || f.value?.option !== undefined) return "maybe";
  const { min, max } = f.value ?? {};
  // A negative minimum ("-10% reduced requirements") still needs the modifier there.
  return v !== 0 && v >= (min ?? -Infinity) && v <= (max ?? Infinity) ? "yes" : "no";
}

function groupMatch(lines: StatLine[], { type, value, filters }: TradeStatGroup): Match {
  if (type.startsWith("weight")) {
    const sum = filters.reduce(
      (n, f) => n + (statValue(lines, f.id) ?? 0) * (f.value?.weight ?? 0),
      0,
    );
    return sum >= (value?.min ?? 0) && sum <= (value?.max ?? Infinity) ? "yes" : "no";
  }
  const each = filters.map((f) => statMatch(lines, f));
  const yes = each.filter((m) => m === "yes").length;
  const maybe = each.filter((m) => m === "maybe").length;
  if (type === "not") return yes > 0 ? "no" : maybe > 0 ? "maybe" : "yes";
  if (type !== "and" && type !== "count") return "maybe";
  const need = type === "and" ? filters.length : (value?.min ?? 1);
  return yes >= need ? "yes" : yes + maybe >= need ? "maybe" : "no";
}

function filterMatch(item: ParsedItem, f: ActiveFilter): Match {
  const within = (v: number) =>
    v >= (f.value.min ?? -Infinity) && v <= (f.value.max ?? Infinity) ? "yes" : "no";
  const defence = /^equipment_filters\.(ar|ev|es)$/.exec(f.key)?.[1];
  if (defence) return within(defencesOf(item)[defence as keyof Defences] ?? 0);
  if (f.key === "type_filters.ilvl") return item.itemLevel ? within(item.itemLevel) : "maybe";
  if (f.key === "misc_filters.corrupted")
    return String(f.value.option) === String(item.corrupted) ? "yes" : "no";
  // The category and rarity are the craft's own, a price or a level says nothing about the item's worth.
  if (/^(?:type_filters|trade_filters|req_filters)\./.test(f.key)) return "yes";
  return "maybe";
}
