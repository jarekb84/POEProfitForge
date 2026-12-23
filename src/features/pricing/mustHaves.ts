/**
 * What a listing must have, besides the score, to compete with an item. A
 * ring with both manas is bought by people who search for both: one that
 * reaches its score by other means is cheaper, and no rival. The build's
 * "better together" pairs are asked for by themselves; the user adds others,
 * or a search changed on the site brings its own. Pure; needs the modifier data.
 */

import type { ParsedItem } from "@/domain/item-text/types";
import type { MustHave } from "@/domain/market";
import { activeGroups, type TradeQuery } from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import { shortStat, weightName } from "@/knowledge/trade-describe";
import { modifierLines, type StatLine, statLines, statValue } from "./itemStats";
import { pairsOn, type Scale, scoreParts, weightGroup } from "./score";

/** One in force: what the item has of it, and the least a listing may have. */
export interface Need {
  id: string;
  /** As the game words it. */
  ref: string;
  value: number;
  /** 0: any of it at all. */
  min: number;
}

/** "mana 162+", "mana 7%+": without its unit both would be "mana". */
export function leastText({ ref, min }: Pick<Need, "ref" | "min">): string {
  return min > 0 ? `${shortStat(ref)} ${min}${unitOf(ref)}+` : `${shortStat(ref)}, any`;
}

export const unitOf = (ref: string): string => (ref.startsWith("#%") ? "%" : "");

/** A buyer hardly minds this much less of a big roll. */
const SHARE = 0.8;
/** Up to here a roll is a handful of steps, each a price of its own: 7% mana isn't 6%, +2 levels aren't +1. */
const EXACT = 10;

const leastOf = (value: number): number => (value < EXACT ? value : Math.floor(value * SHARE));

/** The trade site's id for a modifier a build weighs: the link's own, else the plain one. */
export function siteId(ref: string, { weights }: Scale): string | undefined {
  const linked = weightGroup(weights.query)?.filters.find((f) => weightName(f.id) === ref);
  if (linked) return linked.id;
  const stat = knowledge.statByTemplateText(ref);
  return stat && knowledge.tradeStatId(stat);
}

function needOf(lines: StatLine[], { id, min }: MustHave): Need[] {
  const value = statValue(lines, id) ?? 0;
  return value > 0 ? [{ id, ref: weightName(id), value, min: min ?? leastOf(value) }] : [];
}

/** In force for `item`: the ones chosen for it, else both halves of each pair it has. */
export function needsOf(item: ParsedItem, scale: Scale, chosen: MustHave[] | undefined): Need[] {
  const lines = statLines(item);
  if (chosen) return chosen.flatMap((m) => needOf(lines, m));
  return [...pairsOn(lines, scale).keys()].flatMap((ref) => {
    const id = siteId(ref, scale);
    return id ? needOf(lines, { id }) : [];
  });
}

/** All the item could be compared by: what counts for the build first, then its other modifiers. */
export function possibleNeeds(item: ParsedItem, scale: Scale, inForce: readonly Need[]): Need[] {
  const lines = statLines(item);
  const counted = scoreParts(lines, scale).map((p) => p.ref);
  const others = item.modifiers
    .filter((m) => m.kind !== "rune" && m.kind !== "enchant")
    .map(modifierLines)
    .filter((own) => scoreParts(own, scale).length === 0)
    .flatMap((own) => own.map((l) => l.ref));
  const out = new Map(inForce.map((n) => [n.id, n]));
  for (const ref of [...counted, ...others]) {
    const id = siteId(ref, scale);
    const [need] = id && !out.has(id) ? needOf(lines, { id }) : [];
    if (need) out.set(need.id, need);
  }
  return [...out.values()];
}

export function meets(lines: StatLine[], needs: readonly Need[]): boolean {
  return needs.every((n) => {
    const value = statValue(lines, n.id) ?? 0;
    return value > 0 && value >= n.min;
  });
}

/**
 * `needs` with what a search changed on the site asks for on top, when the
 * item has it: comparing goes by what the user just looked at. Undefined
 * when there is nothing to add.
 */
export function needsAsked(
  item: ParsedItem,
  needs: readonly Need[],
  query: TradeQuery,
  /** Asked for by every check of this build, whether the item has it or not. */
  always: ReadonlySet<string>,
): MustHave[] | undefined {
  const lines = statLines(item);
  const extra = activeGroups(query)
    .filter((g) => g.type === "and")
    .flatMap((g) => g.filters)
    .filter((f) => !always.has(f.id) && !needs.some((n) => n.id === f.id))
    .map((f): MustHave & { min: number } => ({ id: f.id, min: f.value?.min ?? 0 }))
    .filter(({ id, min }) => {
      const value = statValue(lines, id) ?? 0;
      return value > 0 && value >= min;
    });
  return extra.length > 0 ? [...needs.map(({ id, min }) => ({ id, min })), ...extra] : undefined;
}
