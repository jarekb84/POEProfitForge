import { describe, expect, it } from "vitest";
import { derivedNinjaSlug, groupLeagues, leagueInfo, leagueVersion } from "./catalogue";
import { retargetLeague } from "./links";

// poe.ninja's index-state, 2026-12-06: name (the trade site's id) → page slug.
const NINJA: ReadonlyArray<[string, string]> = [
  ["Forbidden Rites", "forbiddenrites"],
  ["Runes of Aldur", "runesofaldur"],
  ["HC Forbidden Rites", "forbiddenriteshc"],
  ["HC Runes of Aldur", "runesofaldurhc"],
  ["Standard", "standard"],
  ["Hardcore", "hardcore"],
  ["SSF Forbidden Rites", "forbiddenritesssf"],
  ["HC SSF Runes of Aldur", "runesofaldurhcssf"],
  ["PoEasy Eve of Exile Full Release (PL88735)", "pl88735"],
];

describe("league slugs", () => {
  it("derives poe.ninja's slug for every league it lists", () => {
    for (const [name, slug] of NINJA) expect(derivedNinjaSlug(name), name).toBe(slug);
  });

  it("derives the next league's slug before poe.ninja lists it", () => {
    expect(derivedNinjaSlug("Conquerors of Wraeclast")).toBe("conquerorsofwraeclast");
    expect(derivedNinjaSlug("HC Conquerors of Wraeclast")).toBe("conquerorsofwraeclasthc");
  });

  it("prefers the listed slug, which can differ from any derivation", () => {
    const listed = [
      {
        name: "Exilecon 2026 PoE2 Qualifier #4",
        slug: "exilecon2026poe2qualifier4ssf",
        hardcore: false,
      },
    ];
    expect(leagueInfo("Exilecon 2026 PoE2 Qualifier #4", listed).slug).toBe(
      "exilecon2026poe2qualifier4ssf",
    );
  });
});

describe("league groups", () => {
  it("puts each league's variants together under its version, permanent leagues last", () => {
    const groups = groupLeagues([
      "Forbidden Rites",
      "Standard",
      "Runes of Aldur",
      "HC Forbidden Rites",
      "HC Runes of Aldur",
      "Hardcore",
      "Some Event",
    ]);
    expect(groups).toEqual([
      { label: "0.5.5 · Forbidden Rites", leagues: ["Forbidden Rites", "HC Forbidden Rites"] },
      { label: "0.5.0 · Runes of Aldur", leagues: ["Runes of Aldur", "HC Runes of Aldur"] },
      { label: "Some Event", leagues: ["Some Event"] },
      { label: "Standard", leagues: ["Standard", "Hardcore"] },
    ]);
  });

  it("knows the 1.0 league and nothing for Standard", () => {
    expect(leagueVersion("HC Conquerors of Wraeclast")).toBe("1.0.0");
    expect(leagueVersion("Standard")).toBeUndefined();
  });
});

describe("links that follow the league", () => {
  const next = leagueInfo("HC Conquerors of Wraeclast");

  it("swaps the league in a trade search, keeping the search id", () => {
    const saved =
      "https://www.pathofexile.com/trade2/search/poe2/Forbidden%20Rites/H4sIAAAAAAAACrVU7Yr";
    expect(retargetLeague(saved, next)).toBe(
      "https://www.pathofexile.com/trade2/search/poe2/HC%20Conquerors%20of%20Wraeclast/H4sIAAAAAAAACrVU7Yr",
    );
  });

  it("swaps the league in a trade search built from a query", () => {
    expect(
      retargetLeague("https://www.pathofexile.com/trade2/search/poe2/Standard?q=%7B%7D", next),
    ).toBe(
      "https://www.pathofexile.com/trade2/search/poe2/HC%20Conquerors%20of%20Wraeclast?q=%7B%7D",
    );
  });

  it("swaps the slug in a poe.ninja builds page, keeping its filters", () => {
    const saved =
      "https://poe.ninja/poe2/builds/runesofaldur?class=Gemling+Legionnaire&skills=Arc&items=Rare+Ring";
    expect(retargetLeague(saved, leagueInfo("Forbidden Rites"))).toBe(
      "https://poe.ninja/poe2/builds/forbiddenrites?class=Gemling+Legionnaire&skills=Arc&items=Rare+Ring",
    );
    expect(retargetLeague("https://poe.ninja/poe2/builds/forbiddenrites", next)).toBe(
      "https://poe.ninja/poe2/builds/conquerorsofwraeclasthc",
    );
  });

  it("swaps the league in a bulk exchange link", () => {
    expect(
      retargetLeague(
        "https://www.pathofexile.com/trade2/exchange/poe2/Forbidden%20Rites/Ab3x",
        next,
      ),
    ).toBe(
      "https://www.pathofexile.com/trade2/exchange/poe2/HC%20Conquerors%20of%20Wraeclast/Ab3x",
    );
    expect(retargetLeague("https://www.pathofexile.com/trade2/exchange/poe2/Standard", next)).toBe(
      "https://www.pathofexile.com/trade2/exchange/poe2/HC%20Conquerors%20of%20Wraeclast",
    );
  });

  it("swaps the slug in a poe.ninja economy page, keeping the page and item", () => {
    expect(
      retargetLeague("https://poe.ninja/poe2/economy/runesofaldur/currency/divine-orb", next),
    ).toBe("https://poe.ninja/poe2/economy/conquerorsofwraeclasthc/currency/divine-orb");
  });

  it("leaves every other link exactly as saved", () => {
    const untouched = [
      "https://poe.ninja/poe2/builds?class=Gemling+Legionnaire", // no league in the path
      "https://poe.ninja/poe2/economy/currency", // an economy page without a league
      "https://poe.ninja/poe2/economy/runesofaldur", // nothing after it: can't tell it's a league
      "https://poe.ninja/builds/settlers?class=Witch", // PoE 1
      "https://www.pathofexile.com/trade/search/Settlers/abc", // PoE 1 trade
      "https://www.pathofexile.com/trade/exchange/Settlers", // PoE 1 bulk exchange
      "https://evil.example/https://www.pathofexile.com/trade2/search/poe2/Standard/x",
      "https://www.craftofexile.com/?game=poe2",
    ];
    for (const url of untouched) expect(retargetLeague(url, next), url).toBe(url);
  });
});
