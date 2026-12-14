import { beforeAll, describe, expect, it } from "vitest";
import { DIVINE } from "@/domain/money";
import { knowledge } from "@/knowledge";
import { mergeOverview, overviewTypes } from "./poeNinja";

beforeAll(() => knowledge.load());

/**
 * Every crafting-material family the user can pick in a variant must also be
 * priced. One representative per family: the knowledge seam must admit it as
 * a material, and the price source must fetch the poe.ninja type that lists it.
 */
const FAMILIES: Array<{ family: string; example: string; ninjaType: string }> = [
  { family: "currency", example: "Exalted Orb", ninjaType: "Currency" },
  { family: "essence", example: "Greater Essence of the Body", ninjaType: "Essences" },
  { family: "omen", example: "Omen of Abyssal Echoes", ninjaType: "Ritual" },
  { family: "catalyst", example: "Neural Catalyst", ninjaType: "Breach" },
  { family: "abyssal bone", example: "Preserved Jawbone", ninjaType: "Abyss" },
  { family: "liquid emotion", example: "Diluted Liquid Ire", ninjaType: "Delirium" },
  { family: "rune", example: "Greater Iron Rune", ninjaType: "Runes" },
  { family: "soul core", example: "Atziri's Soul Core of Alacrity", ninjaType: "SoulCores" },
  { family: "fragment", example: "Simulacrum", ninjaType: "Fragments" },
];

describe("material families are both selectable and priced", () => {
  for (const f of FAMILIES) {
    it(`${f.family}: ${f.example}`, () => {
      expect(knowledge.currencyNamed(f.example), "knowledge seam admits it").toBeDefined();
      expect(overviewTypes("Standard"), "poe.ninja type is fetched").toContain(f.ninjaType);
    });
  }
});

describe("a league-only family is selectable and priced in its league only", () => {
  it("Conquerors of Wraeclast: Incurable Hide, from poe.ninja's Forgemarks", () => {
    expect(knowledge.currencyNamed("Incurable Hide")?.league).toBe("Conquerors of Wraeclast");
    expect(overviewTypes("Conquerors of Wraeclast")).toContain("Forgemarks");
    expect(overviewTypes("HC SSF Conquerors of Wraeclast")).toContain("Forgemarks");
    expect(overviewTypes("Standard")).not.toContain("Forgemarks");
    expect(overviewTypes("Forbidden Rites")).not.toContain("Forgemarks");
  });
});

describe("mergeOverview", () => {
  it("folds lines into divine-denominated rates by item name, never overwriting divine", () => {
    const rates = { [DIVINE]: 1 };
    mergeOverview(rates, {
      lines: [
        { id: "ex", primaryValue: 0.0125 },
        { id: "omen", primaryValue: 0.056 },
        { id: "div", primaryValue: 0.5 },
        { id: "junk", primaryValue: 0 },
      ],
      items: [
        { id: "ex", name: "Exalted Orb" },
        { id: "omen", name: "Omen of Abyssal Echoes" },
        { id: "div", name: DIVINE },
        { id: "junk", name: "Scroll of Wisdom" },
      ],
    });
    expect(rates).toEqual({
      [DIVINE]: 1,
      "Exalted Orb": 0.0125,
      "Omen of Abyssal Echoes": 0.056,
    });
  });
});
