/**
 * What a listing must have, besides the score, to compete with an item. A
 * ring with both manas is bought by people who search for both: one that
 * reaches its score by other means is cheaper, and no rival. The build's
 * "better together" pairs and the item's strongest others are asked for by
 * themselves; the user adds and drops some, or a search changed on the site
 * brings its own. Pure; needs the modifier data.
 */

import type { Item } from "@/domain/batch";
import type { ParsedItem, ParsedModifier } from "@/domain/item-text/types";
import type { MustHave } from "@/domain/market";
import { activeGroups, type TradeQuery } from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import { shortStat, weightName } from "@/knowledge/trade-describe";
import { ELEMENTAL, elementsAlike } from "./elements";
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

/** The same where the modifier itself is beside it: "162+". */
export const leastShort = ({ ref, min }: Pick<Need, "ref" | "min">): string =>
  min > 0 ? `${min}${unitOf(ref)}+` : "any";

const unitOf = (ref: string): string => (ref.startsWith("#%") ? "%" : "");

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

/** What a search asks for to have `ref`: any element will do when the build pays the same for each. */
const askedAs = (ref: string, scale: Scale): string | undefined =>
  isElemental(ref) && elementsAlike(scale) ? ELEMENTAL : siteId(ref, scale);

function needOf(lines: StatLine[], { id, min }: MustHave): Need[] {
  const value = statValue(lines, id) ?? 0;
  return value > 0 ? [{ id, ref: weightName(id), value, min: min ?? leastOf(value) }] : [];
}

/**
 * How many are picked beyond the pair. The user's own picks on 65 rings
 * (2026-12-29): 94% of the two strongest were among them. Searches with three
 * matched 64 listings at the median and those rings sold for 0.8 of the
 * suggestion; with two, 73 and all of it.
 */
const PICKS = 2;
/** Less of the score than this isn't what an item is bought for. */
const PICK_SHARE = 0.04;

/**
 * What was chosen for an item counts for every build it could be sold to:
 * the choice is about the item. One made before 1.25 was kept for a single
 * build; the last of those speaks for the rest, but not for a build it was
 * checked for without any.
 */
export const chosenFor = (
  { mustHaves = {}, checked }: Pick<Item, "mustHaves" | "checked">,
  buildId: string,
): MustHave[] | undefined =>
  mustHaves[buildId] ?? (checked?.[buildId] ? undefined : Object.values(mustHaves).at(-1));

/** In force for `item`: the ones chosen for it, else its pairs and its strongest other modifiers. */
export function needsOf(item: ParsedItem, scale: Scale, chosen: MustHave[] | undefined): Need[] {
  if (chosen) return chosen.flatMap((m) => needOf(statLines(item), m));
  const pairs = pairNeeds(item, scale);
  // Half a pair doesn't sell an item: its buyers look for both.
  const halves = new Set(scale.worth?.together.flatMap((t) => t.refs));
  const parts = scoreParts(statLines(item), scale);
  const least = parts.reduce((n, p) => n + p.points, 0) * PICK_SHARE;
  const possible = possibleNeeds(item, scale, []);
  const strongest = parts
    .filter((p) => p.points >= least && p.points > 0 && !halves.has(p.ref))
    .flatMap((p) => possible.find((n) => n.id === askedAs(p.ref, scale)) ?? []);
  return [...pairs, ...[...new Set(strongest)].slice(0, PICKS)];
}

/** Both halves of each of the build's pairs it has. */
export function pairNeeds(item: ParsedItem, scale: Scale): Need[] {
  const lines = statLines(item);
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
  // One build's link asks for dexterity by its total, another's by the modifier: on this item they are the same.
  const about = (id: string) => lines.flatMap((l, i) => (statValue([l], id) ? [i] : [])).join();
  const taken = new Set(inForce.map((n) => about(n.id)));
  const offer = (id: string | undefined, least = 0) => {
    const [need] = id && !taken.has(about(id)) ? needOf(lines, { id }) : [];
    if (!need || need.value < least) return;
    out.set(need.id, need);
    taken.add(about(need.id));
  };
  for (const ref of counted) offer(askedAs(ref, scale));
  // Buyers fix their resistances with any element: the total is what they search by, once it is worth having.
  if (others.some(isElemental)) offer(ELEMENTAL, LEAST_ELEMENTAL);
  for (const ref of others) if (!isElemental(ref)) offer(siteId(ref, scale));
  return [...out.values()];
}

/** Each by the one modifier it is about; those that add up several (all elements), and a lone implicit's, apart. */
export function placeNeeds(
  item: ParsedItem,
  needs: readonly Need[],
): { on: ReadonlyMap<ParsedModifier, Need[]>; across: Need[] } {
  const on = new Map<ParsedModifier, Need[]>();
  const across: Need[] = [];
  const mods = [...item.implicits, ...item.modifiers];
  for (const n of needs) {
    const [only, ...more] = mods.filter((m) => (statValue(modifierLines(m), n.id) ?? 0) !== 0);
    if (only && more.length === 0) on.set(only, [...(on.get(only) ?? []), n]);
    else across.push(n);
  }
  return { on, across };
}

const isElemental = (ref: string): boolean =>
  (statValue([{ ref, text: "", kind: "explicit", value: 1 }], ELEMENTAL) ?? 0) > 0;
/** Under one middling roll in all, nobody buys it for that. */
const LEAST_ELEMENTAL = 20;

export function meets(lines: StatLine[], needs: readonly Need[]): boolean {
  return needs.every((n) => {
    const value = statValue(lines, n.id) ?? 0;
    return value > 0 && value >= n.min;
  });
}

interface Compared {
  needs: readonly Need[];
  /** What its check asks for. */
  search: TradeQuery;
  build: Scale;
}

/**
 * What a search as it ran on the site asks for, to compare the item by the
 * same: a filter added, dropped or loosened there counts here too. The
 * build's pairs stay: a page without them is most likely another item's.
 * Undefined when the search asks for something the item hasn't got, so
 * wasn't made for it.
 */
export function needsOn(
  item: ParsedItem,
  { needs, search, build }: Compared,
  query: TradeQuery,
): Array<Required<MustHave>> | undefined {
  const asks = (q: TradeQuery) =>
    activeGroups(q)
      .filter((g) => g.type === "and")
      .flatMap((g) => g.filters);
  // Asked for by every check of this build, whether the item has it or not.
  const always = new Set(asks(search).map((f) => f.id));
  for (const n of needs) always.delete(n.id);
  const asked = asks(query)
    .filter((f) => !always.has(f.id))
    .map((f) => ({ id: f.id, min: f.value?.min ?? 0 }));
  const lines = statLines(item);
  const has = ({ id, min }: { id: string; min: number }) => {
    const value = statValue(lines, id) ?? 0;
    return value > 0 && value >= min;
  };
  if (!asked.every(has)) return undefined;
  const pairs = pairNeeds(item, build).filter((n) => !asked.some((a) => a.id === n.id));
  return [...pairs.map(({ id, min }) => ({ id, min })), ...asked];
}

/** The same, when it isn't what the item is compared by already. */
export function needsSearched(
  item: ParsedItem,
  compared: Compared,
  query: TradeQuery,
): MustHave[] | undefined {
  const next = needsOn(item, compared, query);
  const { needs } = compared;
  const same =
    next?.length === needs.length &&
    next.every((a) => needs.some((n) => n.id === a.id && n.min === a.min));
  return same ? undefined : next;
}
