/**
 * A trade search in words, from the link itself, so a saved search says what
 * it looks for even after its query has changed: "2+ projectile levels · 3 of
 * 12 · evasion gloves". Pure; needs the modifier data loaded to name them.
 */
import {
  type ActiveFilter,
  activeFilters,
  activeGroups,
  type TradeQuery,
  type TradeStatFilter,
} from "@/domain/trade-query";
import { knowledge } from "./index";

export interface SearchDescription {
  /** One line, for a name. */
  text: string;
  /** Every part in full, for a hover. */
  lines: string[];
}

/** The modifier a filter asks for, as the game words it: "#% increased Attack Speed". */
export function statName(id: string): string {
  return knowledge.statByTradeStatId(id)?.ref ?? id;
}

/** A modifier's wording cut to what tells it apart: "projectile levels", "flat fire", "cold res". */
export function shortStat(ref: string): string {
  const s = ref
    .replace(/^\+?#%? (?:total )?to Level of all (.+?) Skills$/i, "$1 levels")
    .replace(/^Adds # to # (\w+) damage(?: to Attacks)?$/i, "flat $1")
    .replace(/^(?:\+?#%? |#% )?(?:total )?(?:increased |to )?/i, "")
    .replace(/ Resistances?$/i, " res")
    .replace(/^maximum /i, "")
    .replace(/ Rating$/i, "");
  return s.replace(/[A-Z]/g, (c) => c.toLowerCase()).trim();
}

const bound = (v: TradeStatFilter["value"]): string =>
  v?.min !== undefined && v.max !== undefined
    ? `${v.min}–${v.max} `
    : v?.min !== undefined
      ? `${v.min}+ `
      : v?.max !== undefined
        ? `up to ${v.max} `
        : "";

/** How the site names a property filter, where its key doesn't say it. */
const FILTER_NAMES: Record<string, string> = {
  "equipment_filters.ar": "armour",
  "equipment_filters.ev": "evasion",
  "equipment_filters.es": "energy shield",
  "equipment_filters.crit": "crit chance",
  "equipment_filters.rune_sockets": "rune sockets",
  "type_filters.ilvl": "item level",
  "req_filters.lvl": "level requirement",
  "req_filters.str": "strength requirement",
  "req_filters.dex": "dexterity requirement",
  "req_filters.int": "intelligence requirement",
};

/** "evasion 150+", "corrupted: false", "level requirement up to 93" */
export function filterName(f: ActiveFilter): string {
  const name = FILTER_NAMES[f.key] ?? (f.key.split(".").at(-1) ?? f.key).replace(/_/g, " ");
  if (f.value.option !== undefined) return `${name}: ${String(f.value.option)}`;
  return `${name} ${bound(f.value).trim() || "any"}`;
}

/** The kind of item: "evasion gloves", from the category and the defences it must have. */
function itemKind(filters: ActiveFilter[]): string {
  const category = filters.find((f) => f.key === "type_filters.category")?.value.option;
  const defences = ["ar", "ev", "es"].flatMap((d) => {
    const f = filters.find((x) => x.key === `equipment_filters.${d}`);
    return f?.value.min ? [FILTER_NAMES[f.key] ?? d] : [];
  });
  const kind = typeof category === "string" ? (category.split(".").at(-1) ?? "") : "";
  return [defences.join("/"), kind].filter(Boolean).join(" ");
}

export function describeSearch(query: TradeQuery): SearchDescription {
  const short: string[] = [];
  const lines: string[] = [];
  for (const g of activeGroups(query)) {
    const names = g.filters.map((f) => `${bound(f.value)}${statName(f.id)}`);
    const brief = g.filters.map((f) => `${bound(f.value)}${shortStat(statName(f.id))}`);
    if (g.type === "and") {
      // Past three, the count says as much as the list; the hover has them all.
      short.push(...(brief.length <= 3 ? brief : [`${brief.length} modifiers`]));
      lines.push(...names);
    } else if (g.type === "count") {
      const need = g.value?.min ?? 0;
      short.push(
        brief.length === 1 && need === 1 ? (brief[0] ?? "") : `${need} of ${brief.length}`,
      );
      lines.push(`${need} of these ${names.length}:`, ...names.map((n) => `  ${n}`));
    } else if (g.type.startsWith("weight")) {
      short.push(`weighted${g.value?.min !== undefined ? ` ${g.value.min}+` : ""}`);
      lines.push(`${bound(g.value)}weighted sum of ${names.length}:`);
      lines.push(...g.filters.map((f) => `  ${statName(f.id)} × ${f.value?.weight ?? 0}`));
    } else {
      short.push(`${g.type} ${brief.length}`);
      lines.push(`${g.type}:`, ...names.map((n) => `  ${n}`));
    }
  }
  const filters = activeFilters(query);
  const kind = itemKind(filters);
  if (kind) short.push(kind);
  lines.push(...filters.map(filterName));
  return { text: short.join(" · "), lines };
}
