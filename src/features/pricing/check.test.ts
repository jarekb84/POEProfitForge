import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { BuildWeights } from "@/domain/craft";
import { parseItemText } from "@/domain/item-text/parse";
import type { ParsedItem } from "@/domain/item-text/types";
import { activeGroups, type TradeQuery } from "@/domain/trade-query";
import type { BuildWorth } from "@/domain/worth";
import { knowledge } from "@/knowledge";
import { decodeTradeLink } from "@/knowledge/trade-link";
import { checkScore, searchFor } from "./check";
import { conditionsOf } from "./conditions";
import { statLines } from "./itemStats";
import {
  chosenFor,
  needsOf,
  needsSearched,
  pairNeeds,
  placeNeeds,
  possibleNeeds,
} from "./mustHaves";
import { type Scale, scoreItem, siteScore } from "./score";

const LEVELS = "explicit.stat_1202301673";
const PIERCE = "explicit.stat_2321178454";
const MANA = "explicit.stat_1050105434";
const MORE_MANA = "explicit.stat_2748665614";
const RARITY = "explicit.stat_3917489142";
const REF = { mana: "# to maximum Mana", more: "#% increased maximum Mana" };
const link = readFileSync("src/test/fixtures/weighted-link.txt", "utf8").trim();

let gloves: BuildWeights;
beforeAll(async () => {
  await knowledge.load();
  gloves = { id: "w", at: "", url: link, query: (await decodeTradeLink(link)) as TradeQuery };
});

const item = (kind: string, base: string, lines: string[]): ParsedItem =>
  parseItemText(
    `Item Class: ${kind}\nRarity: Rare\nX\n${base}\n--------\nItem Level: 81\n--------\n${lines.join("\n")}`,
  );
const pair = () => item("Gloves", "Polished Bracers", ["+2 to Level of all Projectile Skills"]);

describe("the search a check opens", () => {
  it("asks for the score and what the link requires, without the character's own needs", () => {
    expect(conditionsOf(gloves).map((c) => [c.key, c.on])).toEqual([
      ["type_filters.category", true],
      ["type_filters.rarity", true],
      ["equipment_filters.ev", false],
      ["own.defences", true],
      [`stat:1:${PIERCE}`, true],
      [`stat:1:${LEVELS}`, true],
    ]);
    const { query, least } = searchFor(pair(), { weights: gloves });
    const groups = activeGroups(query);
    expect(least).toBe(210);
    expect(groups[0]).toMatchObject({ type: "weight", value: { min: 210 } });
    expect(groups[0]?.value).not.toHaveProperty("max");
    expect(groups.slice(1).flatMap((g) => g.filters.map((f) => f.id))).toEqual([PIERCE, LEVELS]);
    expect(Object.keys(query.filters ?? {})).toEqual(["type_filters"]);
  });

  it("asks for defences near the item's, keeping one asked for by hand", () => {
    const ev = (weights: BuildWeights, own = {}) =>
      searchFor(pair(), { weights }, [], own).query.filters?.equipment_filters?.filters;
    const byHand = { ...gloves, conditions: { "equipment_filters.ev": true } };
    expect(ev(gloves, { ev: 120 })).toEqual({ ev: { min: 120 } });
    expect(ev(byHand, { ev: 120 })).toEqual({ ev: { min: 150 } });
    expect(ev(byHand)).toEqual({ ev: { min: 150 } });
  });

  it("drops a missing resistance the character's link asks for", () => {
    const query: TradeQuery = {
      stats: [
        ...gloves.query.stats.slice(0, 1),
        { type: "and", filters: [{ id: "explicit.stat_3372524247", value: { min: 11 } }] },
      ],
    };
    const weights = { ...gloves, query };
    expect(conditionsOf(weights)).toEqual([
      { key: "stat:1:explicit.stat_3372524247", label: "11+% to Fire Resistance", on: false },
    ]);
    expect(searchFor(pair(), { weights }).query.stats).toHaveLength(1);
  });

  it("looks among the item's own kind, whatever was selected when the link was made", () => {
    const ring = item("Rings", "Topaz Ring", ["+169 to maximum Mana"]);
    const { filters } = searchFor(ring, { weights: gloves }).query;
    expect(filters?.type_filters?.filters.category).toEqual({ option: "accessory.ring" });
  });

  it("checks at a round score so items alike share the page", () => {
    expect([255, 276, 88, 612, 0].map(checkScore)).toEqual([250, 270, 88, 600, 0]);
  });
});

describe("a build that pays for both manas together", () => {
  const worth: BuildWorth = {
    mods: [{ ref: "#% increased Rarity of Items found", weight: 2 }],
    together: [{ id: "t", refs: [REF.mana, REF.more], times: 1.5 }],
  };
  const scale = (): Scale => ({
    weights: {
      ...gloves,
      query: {
        stats: [
          {
            type: "weight",
            filters: [
              { id: MANA, value: { weight: 1.26 } },
              { id: MORE_MANA, value: { weight: 3.31 } },
            ],
          },
        ],
      },
    },
    worth,
  });
  const both = ["+200 to maximum Mana", "7% increased maximum Mana"];
  const rarity = "16% increased Rarity of Items found";
  const ring = (lines: string[]) => item("Rings", "Topaz Ring", lines);

  it("compares a ring with both only to rings with both, near its own", () => {
    const needs = pairNeeds(ring([...both, rarity]), scale());
    // Four fifths of a big roll; a small one step for step.
    expect(needs.map((n) => [n.id, n.min])).toEqual([
      [MANA, 160],
      [MORE_MANA, 7],
    ]);
    // Half a pair doesn't sell it.
    expect(needsOf(ring(both.slice(0, 1)), scale(), undefined)).toEqual([]);
  });

  it("asks for its two strongest others as well, until the user says otherwise", () => {
    const { mods, together } = worth;
    const chaos = { ref: "#% to Chaos Resistance", weight: 3 };
    const dexterity = { ref: "# to Dexterity", weight: 1 };
    const strength = { ref: "# to Strength", weight: 0.1 };
    const build = { ...scale(), worth: { mods: [...mods, chaos, dexterity, strength], together } };
    const picked = (lines: string[], chosen?: { id: string }[]) =>
      needsOf(ring([...both, ...lines]), build, chosen).map((n) => n.ref);
    // 60, 32 and 20 points: the two strongest.
    const three = ["+20% to Chaos Resistance", rarity, "+20 to Dexterity"];
    expect(picked(three)).toEqual([REF.mana, REF.more, chaos.ref, mods[0]?.ref]);
    // 3 points of 440 sell nothing.
    expect(picked(["+30 to Strength"])).toEqual([REF.mana, REF.more]);
    expect(picked(three, [{ id: MANA }])).toEqual([REF.mana]);
  });

  it("shows each on the modifier it is about, and a total over several apart", () => {
    const own = ring([...both, "+30% to Lightning Resistance", "+20% to Cold Resistance"]);
    const { on, across } = placeNeeds(own, possibleNeeds(own, scale(), []));
    expect(own.modifiers.map((m) => on.get(m)?.map((n) => n.id))).toEqual([
      [MANA],
      [MORE_MANA],
      undefined,
      undefined,
    ]);
    expect(across.map((n) => n.value)).toEqual([50]);
  });

  it("asks the site for our score: own weights and the pair's extra included", () => {
    const own = ring([...both, rarity]);
    const { score } = scoreItem(own, scale());
    const { query, least } = searchFor(own, scale(), pairNeeds(own, scale()));
    expect(score).toBeCloseTo((200 * 1.26 + 7 * 3.31) * 1.5 + 32, 0);
    expect(siteScore(statLines(own), query)).toBeCloseTo(score, 0);
    expect(least).toBe(checkScore(score));
    expect(query.stats[1]).toEqual({
      type: "and",
      filters: [
        { id: MANA, value: { min: 160 } },
        { id: MORE_MANA, value: { min: 7 } },
      ],
    });
    // Without the pair required some results would lack it: its extra can't be in the sum.
    const plain = searchFor(ring(both.slice(0, 1)), scale()).query;
    expect(plain.stats[0]?.filters.map((f) => f.value?.weight)).toEqual([1.26, 3.31, 2]);
  });

  it("goes by the search as it ran on the site", () => {
    const own = ring([...both, rarity]);
    const usual = pairNeeds(own, scale());
    const mana = { id: MANA, min: 160 };
    const more = { id: MORE_MANA, min: 7 };
    const rare = { id: RARITY, min: 12 };
    type Asked = { id: string; min: number };
    const following = (asked: Asked[], needs = usual) =>
      needsSearched(
        own,
        { needs, search: searchFor(own, scale(), needs).query, build: scale() },
        { stats: [{ type: "and", filters: asked.map(({ id, min }) => ({ id, value: { min } })) }] },
      );
    expect(following([mana, more])).toBeUndefined(); // compared by already
    expect(following([mana, more, rare])).toEqual([mana, more, rare]); // added there
    expect(following([{ id: MANA, min: 150 }, more])).toEqual([{ id: MANA, min: 150 }, more]); // loosened
    const chosen = needsOf(own, scale(), [mana, more, rare]);
    expect(following([mana, more], chosen)).toEqual([mana, more]); // taken out
    // Another item's page: it asks for more than this one has, or for none of its pair.
    expect(following([mana, more, { id: RARITY, min: 18 }])).toBeUndefined();
    expect(following([rare])).toEqual([mana, more, rare]);
  });

  it("offers one total for the elements, and none when it is hardly any", () => {
    const offered = (lines: string[]) =>
      possibleNeeds(ring(lines), scale(), []).map((n) => [n.id, n.min]);
    const TOTAL = "pseudo.pseudo_total_elemental_resistance";
    expect(offered(["+30% to Lightning Resistance", "+20% to Cold Resistance"])).toEqual([
      [TOTAL, 40],
    ]);
    expect(offered(["+9% to Lightning Resistance"])).toEqual([]);
  });
});

describe("one item, several builds", () => {
  const TOTAL = "pseudo.pseudo_total_dexterity";
  const scaleOf = (id: string, weight: number): Scale => ({
    weights: {
      ...gloves,
      query: { stats: [{ type: "weight", filters: [{ id, value: { weight } }] }] },
    },
  });
  const own = () =>
    item("Gloves", "Polished Bracers", ["+30 to Dexterity", "+40% to Cold Resistance"]);
  const cold = { id: "pseudo.pseudo_total_elemental_resistance" };

  it("asks for what was chosen on the item whichever build is checked", () => {
    const chosen = { mustHaves: { deadeye: [cold] } };
    for (const build of ["deadeye", "infiltrator"]) {
      const scale = scaleOf(TOTAL, 1.57);
      const needs = needsOf(own(), scale, chosenFor(chosen, build));
      const { query } = searchFor(own(), scale, needs);
      expect(query.stats[1]).toEqual({ type: "and", filters: [{ ...cold, value: { min: 32 } }] });
    }
    expect(chosenFor({}, "deadeye")).toBeUndefined();
    // Checked before with the build's own pick: that stays what it was compared by.
    expect(chosenFor({ ...chosen, checked: { infiltrator: "p" } }, "infiltrator")).toBeUndefined();
  });

  it("offers a modifier once, though the builds' links name it differently", () => {
    const plain = scaleOf("explicit.stat_3261801346", 1);
    const chosen = needsOf(own(), scaleOf(TOTAL, 1.57), [{ id: TOTAL }]);
    const offered = possibleNeeds(own(), plain, chosen).map((n) => n.id);
    expect(offered).toEqual([TOTAL, cold.id]);
  });
});

describe("elemental resistances in the search", () => {
  const [FIRE, COLD, LIGHTNING] = [
    "explicit.stat_3372524247",
    "explicit.stat_4220027924",
    "explicit.stat_1671376347",
  ] as const;
  const TOTAL = "pseudo.pseudo_total_elemental_resistance";
  const SPEED = "explicit.stat_681332047";
  const scale = (fire: number, cold: number, lightning: number): Scale => ({
    weights: {
      ...gloves,
      query: {
        stats: [
          {
            type: "weight",
            filters: [
              { id: SPEED, value: { weight: 5 } },
              { id: FIRE, value: { weight: fire } },
              { id: COLD, value: { weight: cold } },
              { id: LIGHTNING, value: { weight: lightning } },
            ],
          },
        ],
      },
    },
  });
  const own = () => item("Gloves", "Polished Bracers", ["+40% to Cold Resistance"]);
  const weighed = (s: Scale, i = own()) =>
    searchFor(i, s).query.stats[0]?.filters.map((f) => [f.id, f.value?.weight]);

  it("become the site's total when the build pays the same for each", () => {
    const alike = scale(0.47, 0.47, 0.468);
    expect(weighed(alike)).toEqual([
      [SPEED, 5],
      [TOTAL, 0.4693],
    ]);
    expect(needsOf(own(), alike, undefined).map((n) => [n.id, n.min])).toEqual([[TOTAL, 32]]);
    // The item's own score is what it was.
    expect(scoreItem(own(), alike).score).toBeCloseTo(18.8, 1);
  });

  it("stay apart when one matters more, or less", () => {
    const apart = scale(0.47, 0.47, -0.8);
    expect(weighed(apart)?.map(([id]) => id)).toEqual([SPEED, FIRE, COLD, LIGHTNING]);
    expect(needsOf(own(), apart, undefined).map((n) => n.id)).toEqual([COLD]);
  });

  it("start no higher than a rival without the implicit scores", () => {
    const text = `Item Class: Rings\nRarity: Rare\nX\nTopaz Ring\n--------\nItem Level: 81\n--------\n+30% to Lightning Resistance (implicit)\n--------\n+40% to Cold Resistance`;
    const ring = parseItemText(text);
    const alike = scale(1, 1, 1);
    expect(scoreItem(ring, alike).score).toBe(40);
    expect(searchFor(ring, alike).least).toBe(checkScore(40));
  });
});
