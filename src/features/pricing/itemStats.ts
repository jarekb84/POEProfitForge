/**
 * An item's modifiers as the trade site counts them. Checked against 16
 * listings' own sums: "explicit." asks for the plain, fractured, desecrated
 * and crafted lines together; implicits, runes and enchants stay out; flat
 * damage is the average of its two numbers. Pure; needs the modifier data.
 */
import {
  type ModifierKind,
  type ParsedItem,
  type ParsedModifier,
  scaleRoll,
} from "@/domain/item-text/types";
import { knowledge } from "@/knowledge";

export interface StatLine {
  /** The stat's canonical wording. */
  ref: string;
  /** The line as the item shows it. */
  text: string;
  kind: ModifierKind;
  value: number;
}

/** Kinds the site keeps apart from a plain "explicit." search. */
const NOT_EXPLICIT: ReadonlySet<ModifierKind> = new Set([
  "implicit",
  "rune",
  "enchant",
  "corrupted",
]);

export function statLines(item: ParsedItem): StatLine[] {
  return [...item.implicits, ...item.modifiers].flatMap(modifierLines);
}

export function modifierLines(m: ParsedModifier): StatLine[] {
  return m.lines.flatMap((l) => {
    const ref = knowledge.statByTemplateText(l.template)?.ref;
    if (!ref) return [];
    return [
      { ref, text: l.text, kind: m.kind, value: lineValue(l.template, l.values, m.increasedPct) },
    ];
  });
}

function lineValue(template: string, values: number[], increasedPct = 0): number {
  // A line with no number ("Cannot be Frozen") counts as having it.
  if (values.length === 0) return 1;
  // Catalyst quality: the paste keeps the raw roll, the game and the site show it scaled.
  const scaled = increasedPct ? values.map((v) => scaleRoll(v, increasedPct)) : values;
  const mean = scaled.reduce((a, b) => a + b, 0) / scaled.length;
  return knowledge.isNegated(template) ? -mean : mean;
}

const ATTRIBUTE =
  /^# to ((?:Strength|Dexterity|Intelligence)(?:(?:,| and) (?:Strength|Dexterity|Intelligence))*|all Attributes)$/;
const RESISTANCE =
  /^#% to ((?:Fire|Cold|Lightning|Chaos)(?:(?:,| and) (?:Fire|Cold|Lightning|Chaos))*|all Elemental) Resistances?$/;
const ELEMENTS = ["Fire", "Cold", "Lightning"];

/** The site's own totals the app can work out, as how many times a line counts toward each. */
const PSEUDO: Record<string, (ref: string) => number> = {
  strength: (r) => attribute(r, "Strength"),
  dexterity: (r) => attribute(r, "Dexterity"),
  intelligence: (r) => attribute(r, "Intelligence"),
  fire_resistance: (r) => resists(r).filter((e) => e === "Fire").length,
  cold_resistance: (r) => resists(r).filter((e) => e === "Cold").length,
  lightning_resistance: (r) => resists(r).filter((e) => e === "Lightning").length,
  chaos_resistance: (r) => resists(r).filter((e) => e === "Chaos").length,
  elemental_resistance: (r) => resists(r).filter((e) => e !== "Chaos").length,
  resistance: (r) => resists(r).length,
  life: (r) => (r === "# to maximum Life" ? 1 : 0),
  mana: (r) => (r === "# to maximum Mana" ? 1 : 0),
};

function attribute(ref: string, name: string): number {
  const m = ATTRIBUTE.exec(ref)?.[1];
  return m && (m === "all Attributes" || m.includes(name)) ? 1 : 0;
}

function resists(ref: string): string[] {
  const m = RESISTANCE.exec(ref)?.[1];
  if (!m) return [];
  return m === "all Elemental" ? ELEMENTS : [...ELEMENTS, "Chaos"].filter((e) => m.includes(e));
}

/** Every listing is asked for the same few stats by every page's search: counted once for each set of lines. */
const counted = new WeakMap<StatLine[], Map<string, number | undefined>>();

/**
 * What the item has of the stat a search names: 0 when it lacks it,
 * undefined when the app can't tell (a total it doesn't work out, an option).
 */
export function statValue(lines: StatLine[], id: string): number | undefined {
  let known = counted.get(lines);
  if (!known) {
    known = new Map();
    counted.set(lines, known);
  }
  if (!known.has(id)) known.set(id, countStat(lines, id));
  return known.get(id);
}

function countStat(lines: StatLine[], id: string): number | undefined {
  const [scope = "", name = ""] = id.split(".");
  if (scope === "pseudo") {
    if (name === "pseudo_increased_movement_speed")
      return sum(lines, (l) => (l.ref === "#% increased Movement Speed" ? 1 : 0));
    const counts = PSEUDO[name.replace(/^pseudo_total_/, "")];
    return (
      counts && sum(lines, (l) => (l.kind === "rune" || l.kind === "enchant" ? 0 : counts(l.ref)))
    );
  }
  const ref = knowledge.statByTradeStatId(id)?.ref;
  if (!ref) return undefined;
  if (scope === "explicit") return refValue(lines, ref);
  return sum(lines, (l) => (l.ref === ref && l.kind === scope ? 1 : 0));
}

/** What the item has of a modifier by its wording, counted as an "explicit." search does. */
export function refValue(lines: StatLine[], ref: string): number {
  return sum(lines, (l) => (l.ref === ref && !NOT_EXPLICIT.has(l.kind) ? 1 : 0));
}

function sum(lines: StatLine[], times: (l: StatLine) => number): number {
  // Two decimals are all a modifier has: what adding them leaves past that isn't on the item.
  return Math.round(lines.reduce((n, l) => n + l.value * times(l), 0) * 100) / 100;
}
