import { beforeAll, describe, expect, it } from "vitest";
import { DIVINE } from "@/domain/money";
import { knowledge } from "@/knowledge";
import { mergeOverview } from "./poeNinja";
import { catalogueOf, parseDetails } from "./poeNinjaHistory";
import { overviewTypes } from "./poeNinjaOverview";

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

describe("pair histories from poe.ninja's details", () => {
  it("names each pair, keeps its rate, and orders its days oldest first", () => {
    const pairs = parseDetails({
      pairs: [
        {
          id: "chaos",
          rate: 1.93,
          history: [
            { timestamp: "2026-12-17T00:00:00Z", rate: 1.93 },
            { timestamp: "2026-12-15T00:00:00Z", rate: 2.5 },
            { timestamp: "2026-12-16T00:00:00Z", rate: 2.36 },
          ],
        },
        { id: "exalted", rate: 16.03 },
        { id: "mystery", rate: 3 },
        { id: "divine", rate: 0 },
      ],
      core: { items: [{ id: "chaos", name: "Chaos Orb" }] },
    });
    expect(pairs).toEqual([
      {
        currency: "Chaos Orb",
        rate: 1.93,
        history: [
          { at: "2026-12-15T00:00:00Z", rate: 2.5 },
          { at: "2026-12-16T00:00:00Z", rate: 2.36 },
          { at: "2026-12-17T00:00:00Z", rate: 1.93 },
        ],
      },
      { currency: "Exalted Orb", rate: 16.03, history: [] },
    ]);
  });

  it("tolerates a response with no pairs (an unknown id)", () => {
    expect(parseDetails({})).toEqual([]);
  });

  it("files each currency under the overview type that listed it, first listing wins", () => {
    const c = catalogueOf([
      {
        type: "Currency",
        overview: {
          lines: [],
          items: [
            { id: "divine", name: "Divine Orb", detailsId: "divine-orb" },
            { id: "x", name: "No Details" },
          ],
        },
      },
      {
        type: "Essences",
        overview: {
          lines: [],
          items: [
            {
              id: "pem",
              name: "Perfect Essence of the Mind",
              detailsId: "perfect-essence-of-the-mind",
            },
            { id: "divine", name: "Divine Orb", detailsId: "other" },
          ],
        },
      },
    ]);
    expect(c.get("Divine Orb")).toEqual({ type: "Currency", detailsId: "divine-orb" });
    expect(c.get("Perfect Essence of the Mind")?.type).toBe("Essences");
    expect(c.has("No Details")).toBe(false);
  });
});
