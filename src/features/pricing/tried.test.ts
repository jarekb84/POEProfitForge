import { beforeAll, describe, expect, it } from "vitest";
import type { Craft } from "@/domain/craft";
import { parseItemText } from "@/domain/item-text/parse";
import type { MarketPage } from "@/domain/market";
import type { TradeQuery } from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import { offersOf } from "./offers";
import { buildOfPage } from "./readPage";
import { triedFor } from "./tried";
import { type BuildGuide, buildGuides, inView, leadOf } from "./usePriceGuide";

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

  it("keeps each search it was checked with, and what that one says", () => {
    const pages = [
      page("old", "cold", 8, { [DEX]: 24 }, [30, 31, 32]),
      page("wide", "cold", 9, {}, [10, 11, 12]),
      page("dex", "cold", 10, { [DEX]: 24 }, [20, 21, 22]),
      page("fire", "fire", 11, {}, [5, 6, 7]),
      { ...page("other", "cold", 11, {}, [1, 1, 1]), itemId: "another" },
    ];
    const chosen = [{ id: DEX, min: 24 }];
    const builds = guidesFor(pages, { mustHaves: { cold: chosen, fire: chosen } });
    const tried = triedFor({
      item: { id: "i" },
      parsed: parsed(),
      builds,
      shownId: "cold",
      also: [],
      own: [],
      league: "L",
      rates,
      now,
    });
    // The same search again takes the older one's place; another item's isn't here.
    expect(tried.map((t) => [t.page.id, t.suggestion?.divine, t.on])).toEqual([
      ["fire", 6, false],
      ["dex", 20, true],
      ["wide", 11, false],
    ]);
  });
});
