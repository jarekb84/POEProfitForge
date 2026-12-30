import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { DesiredModifier } from "@/domain/craft";
import type { GradeMatch } from "@/domain/grade";
import { parseItemText } from "@/domain/item-text/parse";
import type { ParsedModifier } from "@/domain/item-text/types";
import { looksLikeSiteData, parseSiteData } from "@/domain/site-data";
import type { TradeQuery } from "@/domain/trade-query";
import type { PremiumReading } from "@/domain/worth";
import { DEFAULT_WEIGHTS } from "@/features/grading/weights";
import type { Scale, WeightedBuild } from "@/features/pricing/score";
import { knowledge } from "@/knowledge";
import { modPool } from "@/knowledge/modpool";
import { decodeTradeLink } from "@/knowledge/trade-link";
import { affixesOf } from "./affixes";
import { estimateFor, pointsPerGrade } from "./estimate";
import { isSure, type Sample, weighAlike, weighEvidence } from "./evidence";
import { premiumOf } from "./premium";
import { guessUses } from "./uses";
import { topRolls, worthRows } from "./worthRows";

const LEVELS = "# to Level of all Projectile Skills";
const RARITY = "#% increased Rarity of Items found";

beforeAll(async () => {
  await Promise.all([knowledge.load(), modPool.load()]);
});

/** Bracers on 2026-12-23: [name, under the line, over it]. */
const BRACERS: PremiumReading = {
  at: "",
  url: "u",
  title: "Bracers",
  mods: [
    ["#% to Fire Resistance", 5963, 99],
    ["#% to Cold Resistance", 6156, 96],
    ["#% to Lightning Resistance", 6086, 94],
    [LEVELS, 51, 74],
    ["# to Level of all Melee Skills", 1121, 70],
    [RARITY, 2307, 65],
    ["# to Dexterity", 4119, 51],
    ["#% increased Area of Effect for Attacks", 2, 2],
  ].map(([text, below, above]) => ({ text, below, above })) as PremiumReading["mods"],
};

describe("what sits on dear items", () => {
  it("puts the jackpot first, not the long bars, and a handful of items below it", () => {
    const by = premiumOf([BRACERS]);
    const of = (ref: string) => by.get(ref)?.times ?? 0;
    expect([...by].sort((a, b) => b[1].times - a[1].times)[0]?.[0]).toBe(LEVELS);
    expect(of(LEVELS)).toBeGreaterThan(20);
    expect(of("#% to Fire Resistance")).toBeLessThan(1);
    expect(of("#% increased Area of Effect for Attacks")).toBeLessThan(5);
  });

  it("never takes a modifier too common to count for a jackpot, copied by the old script or the new", () => {
    // Prismatic Ring on 2026-12-29: the site says "10k+ items", which the old script kept as 10.
    const page = (common: Partial<PremiumReading["mods"][number]>): PremiumReading => ({
      at: "",
      url: "u",
      title: "Prismatic Ring",
      mods: [
        { text: "# to maximum Mana", below: 10, above: 895, ...common },
        { text: "#% to Fire Resistance", below: 0, above: 984 },
        { text: "# to all Attributes", below: 8160, above: 170 },
      ],
    });
    for (const common of [{}, { below: 10_000, orMore: true as const }]) {
      const by = premiumOf([page(common)]);
      expect(by.get("# to maximum Mana")).toMatchObject({ atMost: true });
      expect(by.get("# to maximum Mana")?.times).toBeCloseTo(0.81, 2);
      expect(by.get("# to all Attributes")?.times).toBeCloseTo(0.19, 2);
      expect(by.has("#% to Fire Resistance")).toBe(false);
    }
  });
});

describe("what prices say about a score", () => {
  /** Price doubles every 50 points; `lift` on top for those with rarity; a little spread. */
  const market = (lift: number, count = 60): Sample[] =>
    Array.from({ length: count }, (_, i) => {
      const score = 200 + ((i * 37) % 100);
      const rare = i % 3 === 0;
      const noise = 1 + (((i * 7) % 11) - 5) / 50;
      return {
        score,
        divine: 2 ** (score / 50) * noise * (rare ? lift : 1),
        has: new Map(rare ? [[RARITY, 15]] : []),
      };
    });

  it("finds a modifier the score undervalues, and the weight that would put it right", () => {
    const found = weighEvidence(market(1.5))?.([RARITY]);
    expect(found?.times).toBeCloseTo(1.5, 1);
    // 1.5 times is log2(1.5) × 50 points, over a roll of 15.
    expect(found?.extra).toBeCloseTo((Math.log2(1.5) * 50) / 15, 0);
  });

  it("ignores a modifier where the search asked for it: the cheapest of the few that have it are dear by selection", () => {
    const searched = market(1.5).map((s) =>
      s.has.size > 0 ? { ...s, askedFor: new Set([RARITY]) } : s,
    );
    expect(weighEvidence(searched)?.([RARITY])).toBeUndefined();
  });

  it("stays quiet when there is nothing to find, or too little to go on", () => {
    const none = weighEvidence(market(1))?.([RARITY]);
    expect(Math.abs(none?.sigmas ?? 9)).toBeLessThan(2.5);
    expect(none?.extra).toBeUndefined();
    expect(weighEvidence(market(1.5, 12))).toBeUndefined();
    expect(weighEvidence(market(1.5))?.(["# to Strength"])).toBeUndefined();
  });
});

describe("rings that sell to different people", () => {
  const MANA = "# to maximum Mana";
  const MORE = "#% increased maximum Mana";
  const FIRE = "#% increased Fire Damage";
  /** 60 with both manas, dearer the better; 20 with one, cheap whatever they score, and dearer than the line says. */
  const rings = (fire: (i: number, both: boolean) => boolean, lucky = 1): Sample[] =>
    Array.from({ length: 80 }, (_, i) => {
      const both = i < 60;
      const score = both ? 500 + ((i * 37) % 300) : 250 + ((i * 13) % 60);
      const noise = 1 + (((i * 7) % 11) - 5) / 20;
      const has = new Map([[MORE, 5], ...(both ? [[MANA, 170] as const] : [])]);
      if (fire(i, both)) has.set(FIRE, 33);
      const dear = i === 0 ? lucky : 1;
      return { score, divine: (both ? 2 ** ((score - 500) / 40) : 1) * noise * dear, has };
    });

  it("are judged apart: what the cheap kind happens to carry isn't worth a fortune", () => {
    const market = rings((i, both) => !both || i % 10 === 0);
    expect(isSure(weighEvidence(market)?.([FIRE]))).toBe(true);
    expect(isSure(weighAlike(market, [[MANA, MORE]])?.([FIRE]))).toBe(false);
    // The pair itself can only be judged by those without it.
    expect(weighAlike(market, [[MANA, MORE]])?.([MANA, MORE])?.without).toBe(20);
  });

  it("need more than one lucky sale to prove anything", () => {
    const one = weighAlike(
      rings((i, both) => both && i % 9 === 0, 400),
      [[MANA, MORE]],
    )?.([FIRE]);
    expect(one?.times).toBeGreaterThan(1.5);
    expect(isSure(one)).toBe(false);
  });
});

describe("a build's modifiers", () => {
  it("reads a site total as its plain modifier, and total elemental as its parts", () => {
    const pseudo = (name: string) => ({
      id: `pseudo.pseudo_total_${name}_resistance`,
      value: { weight: 1 },
    });
    const query = {
      stats: [{ type: "weight", filters: [pseudo("elemental"), pseudo("chaos")] }],
    };
    const count = (text: string, below: number, above: number) => ({ text, below, above });
    const page: PremiumReading = {
      at: "",
      url: "u",
      title: "Rings",
      mods: [
        count("#% to Chaos Resistance", 12, 400),
        count("#% to Fire and Chaos Resistances", 5000, 100),
        count("#% to Cold Resistance", 5000, 500),
      ],
    };
    const rows = worthRows({
      build: { id: "b", name: "B", weights: { id: "w", at: "", url: "", query } },
      premium: [page],
      base: undefined,
      affixes: affixesOf("Topaz Ring", []),
      seen: [],
      usesOf: guessUses,
      asks: undefined,
      sales: undefined,
    });
    // Each part is counted by its total: weighing it too would count it twice.
    expect(rows).toHaveLength(2);
    const [elemental, chaos] = ["Elemental", "Chaos"].map((k) =>
      rows.find((r) => r.ref.includes(k)),
    );
    expect(chaos?.premium).toMatchObject({ above: 400, below: 12 });
    expect(elemental?.premium).toMatchObject({ above: 600, below: 10000 });
    expect([elemental, chaos].map((r) => r?.affixes)).toEqual([["suffix"], ["suffix"]]);
    // Rolls as either.
    expect(affixesOf("Topaz Ring", []).get(RARITY)).toEqual(["prefix", "suffix"]);
  });

  it("list the link's, the user's and what other sites know, set aside when of no use", async () => {
    const link = readFileSync("src/test/fixtures/weighted-link.txt", "utf8").trim();
    const query = (await decodeTradeLink(link)) as TradeQuery;
    const build: WeightedBuild = {
      id: "b",
      name: "Ice Shot",
      weights: { id: "w", at: "", url: link, query },
      worth: {
        mods: [
          { ref: RARITY, weight: 2 },
          // Left from an older link: this one has no such total, so it counts nothing.
          { ref: "#% total to Fire Resistance", weight: 1.5 },
        ],
        together: [],
      },
      focus: "attack",
      usage: {
        at: "",
        title: "Gloves Mods",
        mods: [{ text: "#% increased Cast Speed", pct: 12.5 }],
      },
    };
    const rows = worthRows({
      build,
      premium: [BRACERS],
      base: "Polished Bracers",
      affixes: affixesOf("Polished Bracers", []),
      // An influence's modifier: the base alone doesn't say how high it goes.
      seen: [
        {
          has: new Map([
            [LEVELS, 2],
            ["#% increased Exposure Effect", 0],
          ]),
        },
      ],
      usesOf: guessUses,
      asks: undefined,
      sales: undefined,
    });
    const row = (ref: string) => rows.find((r) => r.ref === ref);
    expect(rows[0]).toMatchObject({ ref: LEVELS, link: 105, weight: 105, top: 2 });
    // Never seen: no top roll, rather than one of 0.
    expect(row("#% increased Exposure Effect")?.top).toBeUndefined();
    expect(row(RARITY)).toMatchObject({ own: 2, weight: 2 });
    expect(row(RARITY)?.link).toBeUndefined();
    expect(row("#% total to Fire Resistance")).toBeUndefined();
    expect(row("#% increased Cast Speed")).toMatchObject({ usage: 12.5, useful: false });
  });

  it("know the best roll on the base", () => {
    expect(topRolls("Topaz Ring").get("#% to Fire Resistance")).toBe(45);
    expect(topRolls("No such base").size).toBe(0);
  });

  it("are guessed to help who they name, else everyone", () => {
    expect(guessUses("Adds # to # Physical Damage to Attacks")).toEqual(["attack"]);
    expect(guessUses("#% increased Critical Hit Chance for Spells")).toEqual(["spell"]);
    expect(guessUses("Minions deal #% increased Damage")).toEqual(["minion"]);
    expect(guessUses("#% to Fire Resistance")).toHaveLength(3);
  });
});

describe("what the site scripts copy", () => {
  const list = (over: object) =>
    JSON.stringify({
      profitForge: "ninja-list",
      dimension: "itemmods-Ring",
      title: "Ring Mods",
      ...over,
    });

  it("is taken field by field, and a list of something else is turned down", () => {
    const text = list({
      characters: 5686,
      mods: [{ text: "# to Strength", pct: 14.3 }, { pct: 3 }, null],
    });
    expect(looksLikeSiteData(text)).toBe(true);
    expect(parseSiteData(text)).toEqual({
      usage: {
        title: "Ring Mods",
        url: undefined,
        characters: 5686,
        mods: [{ text: "# to Strength", pct: 14.3 }],
      },
    });
    expect(parseSiteData(list({ dimension: "skills", mods: [] }))).toHaveProperty("problem");
    expect(parseSiteData(text.slice(0, -4))).toHaveProperty("problem");
    const counts = [
      { text: "A", below: -1, above: 2 },
      { text: "B", below: 4, above: 2 },
    ];
    expect(
      parseSiteData(JSON.stringify({ profitForge: "premium-page", url: "u", mods: counts })),
    ).toMatchObject({ premium: { url: "u", mods: [{ text: "B" }] } });
  });
});

describe("a modifier no weight covers", () => {
  const BASE = "Polished Bracers";
  const weigh = (weights: Record<string, number>) =>
    ({
      weights: {
        id: "w",
        at: "",
        url: "",
        query: {
          stats: [
            {
              type: "weight",
              filters: Object.entries(weights).map(([id, weight]) => ({ id, value: { weight } })),
            },
          ],
        },
      },
    }) as Scale;
  const wish = (statRef: string, cls: DesiredModifier["class"]): DesiredModifier => ({
    id: statRef,
    template: statRef,
    statRef,
    affix: "suffix",
    class: cls,
  });
  const FOUR = {
    "explicit.stat_4220027924": 1, // cold resistance
    "explicit.stat_3372524247": 1, // fire
    "explicit.stat_1671376347": 1, // lightning
    "explicit.stat_3556824919": 1, // critical damage
  };
  const wishes = [
    wish("#% to Cold Resistance", "filler"),
    wish("#% to Fire Resistance", "filler"),
    wish("#% to Lightning Resistance", "filler"),
    wish("#% increased Critical Damage Bonus", "good"),
  ];
  const item = parseItemText(
    `Item Class: Gloves\nRarity: Rare\nX\n${BASE}\n--------\nItem Level: 81\n--------\n+40% to Cold Resistance\n+20 to Strength`,
  );
  const [cold, strength] = item.modifiers as [ParsedModifier, ParsedModifier];
  const credited = (credit: number) => ({ credit, landedAffix: "suffix" }) as GradeMatch;

  it("is guessed at half of what its grade is worth on the ones with both", () => {
    const scale = weigh(FOUR);
    const each = pointsPerGrade(scale, wishes, BASE, DEFAULT_WEIGHTS) ?? 0;
    // Three resistances of up to 45 points for a filler's 10: the middle one.
    expect(each).toBeCloseTo((topRolls(BASE).get("#% to Cold Resistance") ?? 0) / 10, 5);
    expect(estimateFor(strength, credited(10), scale, each)).toBeCloseTo(each * 5, 0);
  });

  it("goes by the modifiers a site total counts as well", () => {
    const critical = { "explicit.stat_3556824919": 1 };
    const total = weigh({ ...critical, "pseudo.pseudo_total_elemental_resistance": 1 });
    expect(pointsPerGrade(total, wishes, BASE, DEFAULT_WEIGHTS)).toBe(
      pointsPerGrade(weigh(FOUR), wishes, BASE, DEFAULT_WEIGHTS),
    );
  });

  it("is left alone when a weight says, nothing included, or too few do", () => {
    const scale = weigh(FOUR);
    expect(estimateFor(cold, credited(10), scale, 4)).toBeUndefined();
    const total = weigh({ "pseudo.pseudo_total_elemental_resistance": 1 });
    expect(estimateFor(cold, credited(10), total, 4)).toBeUndefined();
    const nothing = {
      ...scale,
      worth: { mods: [{ ref: "# to Strength", weight: 0 }], together: [] },
    };
    expect(estimateFor(strength, credited(10), nothing, 4)).toBeUndefined();
    expect(estimateFor(strength, undefined, scale, 4)).toBeUndefined();
    expect(pointsPerGrade(scale, wishes.slice(0, 3), BASE, DEFAULT_WEIGHTS)).toBeUndefined();
  });
});
