import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { BuildWeights } from "@/domain/craft";
import { parseItemText } from "@/domain/item-text/parse";
import { parseTradeResults } from "@/domain/item-text/trade-results";
import type { ParsedItem } from "@/domain/item-text/types";
import { activeGroups, type TradeQuery } from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import { decodeTradeLink } from "@/knowledge/trade-link";
import { checkSearch, conditionsOf } from "./conditions";
import { statLines } from "./itemStats";
import { matchSearch } from "./match";
import { pointsOf } from "./points";
import { scoreItem, siteScore } from "./score";

const LEVELS = "explicit.stat_1202301673";
const PIERCE = "explicit.stat_2321178454";
const link = readFileSync("src/test/fixtures/weighted-link.txt", "utf8").trim();
const page = parseTradeResults(readFileSync("src/test/fixtures/trade-results.txt", "utf8"));

let weights: BuildWeights;
beforeAll(async () => {
  await knowledge.load();
  const query = (await decodeTradeLink(link)) as TradeQuery;
  weights = { id: "w", at: "", url: link, query };
});

/** Lines as an in-game copy marks them; the site's page doesn't say which are runes. */
const item = (lines: string[], extra = ""): ParsedItem =>
  parseItemText(
    `Item Class: Gloves\nRarity: Rare\nX\nPolished Bracers\n--------\n${extra}Item Level: 81\n--------\n${lines
      .map((l) => (/^(Bonded|Can roll)/.test(l) ? `${l} (rune)` : l))
      .join("\n")}`,
  );

describe("an item's score", () => {
  it("is the sum the trade site shows, on every listing of a real page", () => {
    for (const l of page.listings) {
      // Its first line is a corruption's or an implicit's, which the page can't tell us.
      const lines = (l.name === "Doom Nails" ? l.modifiers.slice(1) : l.modifiers).map(
        (m) => m.text,
      );
      expect(scoreItem(item(lines), { weights }).score, l.name).toBeCloseTo(l.sum as number, 0);
    }
  });

  it("counts fractured and desecrated lines, never runes, enchants or implicits", () => {
    const score = (line: string) => scoreItem(item([line]), { weights }).score;
    expect(score("10% increased Attack Speed")).toBe(48);
    expect(score("10% increased Attack Speed (fractured)")).toBe(48);
    expect(score("10% increased Attack Speed (desecrated)")).toBe(48);
    expect(score("10% increased Attack Speed (rune)")).toBe(0);
    expect(score("10% increased Attack Speed (enchant)")).toBe(0);
    expect(score("10% increased Attack Speed (implicit)")).toBe(0);
    expect(score("10% reduced Attack Speed")).toBe(-48);
  });

  it("explains itself", () => {
    const own = page.listings.find((l) => l.name === "Fate Talons");
    const s = scoreItem(item((own?.modifiers ?? []).map((m) => m.text)), { weights });
    expect(s.parts[0]).toEqual({
      ref: "# to Level of all Projectile Skills",
      value: 1,
      weight: 105,
      times: 1,
      points: 105,
    });
  });

  it("is its modifiers' points added up", () => {
    const own = item([
      "+2 to Level of all Projectile Skills",
      "Adds 13 to 23 Fire damage to Attacks",
      "+155 to Accuracy Rating",
    ]);
    const { score, of } = pointsOf(own, { weights });
    expect([...of.values()].map((p) => p.points)).toEqual([210, 30.8, 0]);
    expect(score).toBe(240.8);
  });
});

describe("the user's own weights", () => {
  const LEVEL = "# to Level of all Projectile Skills";
  const SPEED = "#% increased Attack Speed";
  const RARITY = "#% increased Rarity of Items found";
  const lines = [
    "+2 to Level of all Projectile Skills",
    "10% increased Attack Speed",
    "17% increased Rarity of Items found",
  ];
  const mods = [
    { ref: SPEED, weight: 2 },
    { ref: RARITY, weight: 3 },
  ];

  it("replace the link's, and count what the link leaves out; the site's sum stays", () => {
    const own = item(lines);
    expect(scoreItem(own, { weights }).score).toBe(258);
    expect(scoreItem(own, { weights, worth: { mods, together: [] } }).score).toBe(210 + 20 + 51);
    expect(siteScore(statLines(own), weights.query)).toBe(258);
  });

  it("value a site total as the site does, whoever set its weight", () => {
    const id = "pseudo.pseudo_total_fire_resistance";
    const query: TradeQuery = {
      stats: [{ type: "weight", filters: [{ id, value: { weight: 2.95 } }] }],
    };
    const totals = { ...weights, query };
    const own = item(["20% to Fire Resistance", "10% to all Elemental Resistances"]);
    const [part] = scoreItem(own, { weights: totals }).parts;
    expect(part?.points).toBeCloseTo(88.5);
    const worth = { mods: [{ ref: part?.ref ?? "", weight: 1 }], together: [] };
    expect(scoreItem(own, { weights: totals, worth }).score).toBe(30);
  });

  it("keep a base's own cast speed apart from the modifier when the link does", () => {
    const query: TradeQuery = {
      stats: [
        {
          type: "weight",
          filters: [
            { id: "explicit.stat_2891184298", value: { weight: 7 } },
            { id: "implicit.stat_2891184298", value: { weight: 5 } },
          ],
        },
      ],
    };
    const scale = { weights: { ...weights, query } };
    const own = item(["10% increased Cast Speed (implicit)", "20% increased Cast Speed"]);
    expect(scoreItem(own, scale).score).toBe(190);
    const mods = [{ ref: "#% increased Cast Speed", weight: 1 }];
    expect(scoreItem(own, { ...scale, worth: { mods, together: [] } }).score).toBe(70);
  });

  it("count a pair over, only with both there, and line by line as in the sum", () => {
    const together = [{ id: "t", refs: [LEVEL, RARITY], times: 1.5 }];
    const worth = { mods, together };
    const { score, of } = pointsOf(item(lines), { weights, worth });
    expect(score).toBe((210 + 51) * 1.5 + 20);
    expect([...of.values()].reduce((n, p) => n + p.points, 0)).toBe(score);
    expect(scoreItem(item(lines.slice(0, 2)), { weights, worth }).score).toBe(230);
  });
});

describe("the search a check opens", () => {
  it("asks for the score and what the link requires, without the character's own needs", () => {
    const labels = conditionsOf(weights).map((c) => [c.key, c.on]);
    expect(labels).toEqual([
      ["type_filters.category", true],
      ["type_filters.rarity", true],
      ["equipment_filters.ev", false],
      ["own.defences", true],
      [`stat:1:${PIERCE}`, true],
      [`stat:1:${LEVELS}`, true],
    ]);
    const q = checkSearch(weights, 250);
    const groups = activeGroups(q);
    expect(groups[0]).toMatchObject({ type: "weight", value: { min: 250 } });
    expect(groups[0]?.value).not.toHaveProperty("max");
    expect(groups.slice(1).flatMap((g) => g.filters)).toEqual([
      expect.objectContaining({ id: PIERCE }),
      expect.objectContaining({ id: LEVELS }),
    ]);
    expect(Object.keys(q.filters ?? {})).toEqual(["type_filters"]);
  });

  it("asks for defences near the item's, keeping one asked for by hand", () => {
    const ev = (w: BuildWeights) =>
      checkSearch(w, 100, { ev: 120 }).filters?.equipment_filters?.filters;
    expect(ev(weights)).toEqual({ ev: { min: 120 } });
    expect(ev({ ...weights, conditions: { "equipment_filters.ev": true } })).toEqual({
      ev: { min: 150 },
    });
  });

  it("puts back a condition switched on by hand", () => {
    const q = checkSearch({ ...weights, conditions: { "equipment_filters.ev": true } }, 100);
    expect(q.filters?.equipment_filters?.filters).toEqual({ ev: { min: 150 } });
  });

  it("drops a missing resistance the character's link asks for", () => {
    const query: TradeQuery = {
      stats: [
        ...weights.query.stats.slice(0, 1),
        { type: "and", filters: [{ id: "explicit.stat_3372524247", value: { min: 11 } }] },
      ],
    };
    const character = { ...weights, query };
    expect(conditionsOf(character)).toEqual([
      { key: "stat:1:explicit.stat_3372524247", label: "11+% to Fire Resistance", on: false },
    ]);
    expect(checkSearch(character, 100).stats).toHaveLength(1);
  });
});

describe("which saved searches an item turns up in", () => {
  const gloves = () =>
    item(
      ["Adds 11 to 17 Physical Damage to Attacks", "+2 to Level of all Projectile Skills"],
      "Evasion Rating: 170\n--------\n",
    );
  const search = (min: number, ev: number, extra: TradeQuery["stats"] = []): TradeQuery => ({
    stats: [{ type: "and", filters: [{ id: LEVELS, value: { min } }] }, ...extra],
    filters: { equipment_filters: { filters: { ev: { min: ev } } } },
  });

  it("checks modifiers and defences the way the site does", () => {
    expect(matchSearch(gloves(), search(2, 200))).toBe("yes"); // 170 is 204 at 20% quality
    expect(matchSearch(gloves(), search(2, 205))).toBe("no");
    expect(matchSearch(gloves(), search(3, 0))).toBe("no");
  });

  it("holds a weighted search to both its ends", () => {
    // The sample asks for 240 to 280; +2 and 14 physical come to 234.
    const [weighted] = weights.query.stats;
    const between = (min: number, max: number): TradeQuery => ({
      stats: weighted ? [{ ...weighted, value: { min, max } }] : [],
    });
    expect(matchSearch(gloves(), between(230, 240))).toBe("yes");
    expect(matchSearch(gloves(), between(200, 230))).toBe("no");
  });

  it("counts, and says maybe when the site knows something the app can't", () => {
    const count = (min: number) => [
      {
        type: "count",
        value: { min },
        filters: [{ id: "explicit.stat_3032590688" }, { id: "explicit.stat_681332047" }],
      },
    ];
    expect(matchSearch(gloves(), search(1, 0, count(1)))).toBe("yes");
    expect(matchSearch(gloves(), search(1, 0, count(2)))).toBe("no");
    const unknown = [
      { type: "and", filters: [{ id: "pseudo.pseudo_number_of_empty_affix_mods" }] },
    ];
    expect(matchSearch(gloves(), search(1, 0, unknown))).toBe("maybe");
  });
});
