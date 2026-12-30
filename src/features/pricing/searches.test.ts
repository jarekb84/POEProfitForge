import { beforeAll, describe, expect, it } from "vitest";
import type { Craft } from "@/domain/craft";
import { parseItemText } from "@/domain/item-text/parse";
import type { MarketPage } from "@/domain/market";
import type { TradeQuery } from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import type { Need } from "./mustHaves";
import { offersOf } from "./offers";
import { buildOfPage } from "./readPage";
import { askedFrom, type SearchRow, searchLabels, searchRows } from "./searches";
import { type BuildGuide, basisOf, buildGuides, guideWith, inView, leadOf } from "./usePriceGuide";

const SPEED = "explicit.stat_681332047";
const COLD = "explicit.stat_4067062424";
const FIRE = "explicit.stat_1573130764";
const DEX = "explicit.stat_3261801346";
const now = Date.parse("2026-12-30T12:00:00Z");
const rates = { "Divine Orb": 1, "Chaos Orb": 0.02 };

const query = (weights: Record<string, number>, asks: Record<string, number> = {}): TradeQuery => ({
  stats: [
    {
      type: "weight",
      value: { min: 50 },
      filters: Object.entries(weights).map(([id, weight]) => ({ id, value: { weight } })),
    },
    { type: "and", filters: Object.entries(asks).map(([id, min]) => ({ id, value: { min } })) },
  ],
});
const build = (id: string, weights: Record<string, number>) => ({
  id,
  name: id,
  weights: { id: `w-${id}`, at: "", url: "", query: query(weights) },
});
const craft = {
  builds: [
    build("fire", { [SPEED]: 5, [FIRE]: 2.2, [COLD]: 1.9 }),
    build("cold", { [SPEED]: 5.4, [FIRE]: 1.5, [COLD]: 2.4 }),
  ],
} as unknown as Craft;
const parsed = () =>
  parseItemText(
    "Item Class: Gloves\nRarity: Rare\nX\nPolished Bracers\n--------\nItem Level: 81\n--------\n10% increased Attack Speed\nAdds 10 to 20 Cold damage to Attacks\n+30 to Dexterity",
  );

const page = (
  id: string,
  buildId: string,
  hour: number,
  asks: Record<string, number>,
  prices: number[],
): MarketPage => ({
  id,
  at: new Date(Date.parse("2026-12-30T00:00:00Z") + hour * 3_600_000).toISOString(),
  craftId: "c",
  buildId,
  itemId: "i",
  league: "L",
  total: 200,
  asked: 50,
  cheapest: true,
  query: query({ [SPEED]: buildId === "fire" ? 5 : 5.4 }, asks),
  listings: prices.map((amount, i) => ({
    name: `Pair ${id} ${i}`,
    base: "Polished Bracers",
    modifiers: [
      { text: "16% increased Attack Speed", kind: "explicit" as const },
      { text: "Adds 20 to 30 Cold damage to Attacks", kind: "explicit" as const },
      { text: "+36 to Dexterity", kind: "explicit" as const },
    ],
    price: { amount, currency: "Divine Orb" },
    divine: amount,
    corrupted: false,
    listed: "2 hours ago",
  })),
});

const guidesFor = (pages: MarketPage[], chosen = {}): BuildGuide[] => {
  const markets = new Map(
    (craft.builds ?? []).map((b) => {
      const its = pages.filter((p) => p.buildId === b.id);
      return [
        b.id,
        { pages: its, offers: offersOf(its, b as never, { league: "L", rates, now }) },
      ] as const;
    }),
  );
  return buildGuides(craft, parsed(), markets, [], rates, now, chosen);
};

beforeAll(() => knowledge.load());

describe("an item several builds would buy", () => {
  const names = (guides: BuildGuide[]) => guides.map((g) => g.build.id);

  it("keeps its builds in the order of their scores, whatever a page says", () => {
    // 5.4 × 10 + 2.4 × 15 against 5 × 10 + 1.9 × 15.
    expect(names(guidesFor([]))).toEqual(["cold", "fire"]);
    const read = guidesFor([page("p", "fire", 11, {}, [10, 11, 12])]);
    expect(names(read)).toEqual(["cold", "fire"]);
    expect(leadOf(read)?.build.id).toBe("fire");
    // Picked by hand, else the one it was priced for, else the one that pays.
    expect(inView(read, undefined, undefined)?.build.id).toBe("fire");
    expect(inView(read, "cold", { buildId: "fire" } as never)?.build.id).toBe("cold");
    expect(inView(read, undefined, { buildId: "cold" } as never)?.build.id).toBe("cold");
  });

  it("takes a page to the build whose weights it carries", () => {
    const guides = guidesFor([]);
    const [cold, fire] = guides;
    const changed = (g: BuildGuide | undefined): TradeQuery => ({
      stats: [
        ...(g?.search.stats.slice(0, 1) ?? []),
        { type: "and", filters: [{ id: DEX, value: { min: 20 } }] },
      ],
    });
    expect(buildOfPage(changed(fire), guides)).toBe(fire);
    expect(buildOfPage(changed(cold), guides)).toBe(cold);
    expect(buildOfPage(query({ [DEX]: 1 }), guides)).toBeUndefined();
    expect(buildOfPage({ stats: [] }, guides)).toBeUndefined();
  });

  const rowsFor = (pages: MarketPage[], chosen = {}, shownId = "cold") => {
    const item = parsed();
    const builds = guidesFor(pages, chosen);
    const shown = builds.find((b) => b.build.id === shownId) as BuildGuide;
    const by = { item, own: [], rates, now };
    const withNeeds = (g: BuildGuide, needs: Need[], only?: MarketPage) =>
      guideWith(
        g.build,
        needs,
        only ? { pages: [only], offers: offersOf([only], g.build, { league: "L", ...by }) } : g,
        by,
        only?.query,
      );
    return searchRows({ item: { id: "i" }, parsed: item, builds, shown, withNeeds });
  };
  const dex = [{ id: DEX, min: 24 }];
  const chosen = { mustHaves: { cold: dex, fire: dex } };
  const said = (rows: SearchRow[]) =>
    rows.map((r) => [r.page?.id, r.guide.suggestion?.divine, r.on]);

  it("keeps each search it was checked with, in its place, and what that one says", () => {
    const pages = [
      page("first", "cold", 8, { [DEX]: 24 }, [30, 31, 32]),
      page("wide", "cold", 9, {}, [10, 11, 12]),
      page("again", "cold", 10, { [DEX]: 24 }, [20, 21, 22]),
      page("fire", "fire", 11, {}, [5, 6, 7]),
      { ...page("other", "cold", 1, {}, [90, 91, 92]), itemId: "another" },
    ];
    const rows = rowsFor(pages, chosen);
    expect(rows.map((r) => [r.page?.id, r.on])).toEqual([
      ["fire", false],
      ["wide", false],
      ["again", true],
    ]);
    expect(searchLabels(rows).get(rows[2]?.key ?? "")).toBe("dexterity");
    expect(searchLabels(rows).get(rows[1]?.key ?? "")).toBe("the score alone");
    // Lit or not, a search says the same: what every page that covers it says.
    const lit = rowsFor(pages, { mustHaves: { cold: [], fire: [] } });
    const price = (some: SearchRow[]) => some.find((r) => r.page?.id === "wide")?.guide.suggestion;
    expect(price(lit)?.divine).toBe(price(rows)?.divine);
  });

  it("says when the one in force wasn't checked, and what another page already tells", () => {
    expect(rowsFor([])).toEqual([]);
    // All three on the wide page have the dexterity: it prices that search too.
    const wide = page("wide", "cold", 9, {}, [10, 11, 12]);
    const [borrowed, ...rest] = rowsFor([wide], chosen);
    expect(borrowed).toMatchObject({ on: true, borrowed: true, page: { id: "wide" } });
    expect(said(rest)).toEqual([["wide", 11, false]]);
    // One asking for more says nothing of a wider search but the most it can be.
    const narrow = page("narrow", "cold", 9, { [DEX]: 24 }, [10, 11, 12]);
    const [open] = rowsFor([narrow], { mustHaves: { cold: [], fire: [] } });
    expect(open).toMatchObject({ on: true, borrowed: false, page: undefined });
    expect(open?.guide.view.atMost?.divine).toBe(12);
  });

  it("keeps a search narrowed by a property apart: it speaks for nothing wider", () => {
    const narrowed = page("sockets", "cold", 10, { [DEX]: 24 }, [20, 21, 22]);
    const sockets = { equipment_filters: { filters: { total_augment_sockets: { min: 3 } } } };
    narrowed.query = { ...(narrowed.query as TradeQuery), filters: sockets };
    const [only] = rowsFor([narrowed], chosen);
    expect(only).toMatchObject({ extras: ["sockets 3+"], on: true });
    expect(only?.guide.suggestion?.divine).toBe(20);
    // Without the sockets there are cheaper ones, and its price is theirs.
    const plain = page("plain", "cold", 11, { [DEX]: 24 }, [1, 2, 3]);
    const rows = rowsFor([narrowed, plain], chosen);
    expect(said(rows)).toEqual([
      ["plain", 2.5, true],
      ["sockets", 20, false],
    ]);
    expect([...searchLabels(rows).values()]).toEqual(["dexterity", "dexterity, sockets 3+"]);
  });

  it("names what tells the searches apart, and counts what they share", () => {
    const row = (key: string, needs: Array<[string, number]>) =>
      ({
        key,
        extras: [],
        guide: { needs: needs.map(([ref, min]) => ({ id: ref, ref, value: 99, min })) },
      }) as unknown as SearchRow;
    const both: Array<[string, number]> = [
      ["# to maximum Mana", 160],
      ["#% increased maximum Mana", 7],
    ];
    const labels = (rows: SearchRow[]) => [...searchLabels(rows).values()];
    expect(
      labels([
        row("a", [...both, ["# to Dexterity", 24]]),
        row("b", [...both, ["# to Dexterity", 20]]),
        row("c", both),
      ]),
    ).toEqual(["2 must-haves + dexterity 24+", "2 must-haves + dexterity 20+", "2 must-haves"]);
    expect(labels([row("a", both)])).toEqual(["mana, mana %"]);
  });

  it("knows the search a price was taken from", () => {
    const [row] = rowsFor([page("dex", "cold", 10, { [DEX]: 24 }, [20, 21, 22])], chosen);
    const basis = basisOf(row?.guide, 20);
    expect(basis).toMatchObject({ accepted: true, buildId: "cold", mustHaves: dex });
    expect(row && askedFrom(basis, row)).toBe(true);
    expect(row && askedFrom({ ...basis, mustHaves: [] } as never, row)).toBe(false);
  });
});
