import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { activeGroups, type TradeQuery } from "@/domain/trade-query";
import { knowledge } from "./index";
import { describeSearch, shortStat } from "./trade-describe";
import { decodeTradeLink, encodeTradeLink } from "./trade-link";

const url = readFileSync("src/test/fixtures/weighted-link.txt", "utf8").trim();
const link = (json: unknown) =>
  `https://www.pathofexile.com/trade2/search/poe2/Standard/${gzipSync(JSON.stringify(json)).toString("base64url")}`;

beforeAll(() => knowledge.load());

describe("trade links", () => {
  it("reads a weighted search, leaving out what is switched off", async () => {
    const query = (await decodeTradeLink(url)) as TradeQuery;
    const [weights, required] = activeGroups(query);
    expect(weights?.type).toBe("weight");
    expect(weights?.filters).toHaveLength(24);
    expect(weights?.filters[0]).toMatchObject({
      id: "explicit.stat_1202301673",
      value: { weight: 105 },
    });
    // Four in the link; two of them are disabled on the site.
    expect(query.stats[1]?.filters).toHaveLength(4);
    expect(required?.filters).toHaveLength(2);
    expect(weights?.filters.every((f) => knowledge.statByTradeStatId(f.id))).toBe(true);
  });

  it("writes a changed search back into the same league's link", async () => {
    const query = (await decodeTradeLink(url)) as TradeQuery;
    const next = { ...query, stats: query.stats.slice(0, 1) };
    const written = await encodeTradeLink(url, next);
    expect(written).toMatch(/\/poe2\/Conquerors%20of%20Wraeclast\/H4sI[\w-]+$/);
    expect(await decodeTradeLink(written as string)).toEqual(next);
  });

  it("leaves a link it can't read alone", async () => {
    const base = "https://www.pathofexile.com/trade2/search/poe2/Standard";
    expect(await decodeTradeLink(`${base}/r80XyZ`)).toBeUndefined();
    expect(await decodeTradeLink(`${base}/H4sIAAAA-broken`)).toBeUndefined();
    expect(
      await decodeTradeLink(url.replace("www.pathofexile.com", "example.com")),
    ).toBeUndefined();
    expect(await decodeTradeLink(link({ hello: 1 }))).toBeUndefined();
    // A small link that unpacks to megabytes is not a search.
    expect(
      await decodeTradeLink(link({ stats: [], filters: {}, pad: "x".repeat(4e6) })),
    ).toBeUndefined();
  });
});

describe("describing a search", () => {
  it("names a count search by what it needs", async () => {
    const query = (await decodeTradeLink(
      link({
        stats: [
          { type: "and", filters: [{ id: "explicit.stat_1202301673", value: { min: 2 } }] },
          {
            type: "count",
            value: { min: 1 },
            filters: [
              { id: "explicit.stat_681332047" },
              { id: "explicit.stat_3032590688" },
              { id: "explicit.stat_1573130764", disabled: true },
            ],
          },
        ],
        filters: {
          type_filters: { filters: { category: { option: "armour.gloves" } } },
          equipment_filters: { filters: { ev: { min: 150 } } },
          req_filters: { disabled: true, filters: { lvl: { max: 60 } } },
        },
      }),
    )) as TradeQuery;
    const d = describeSearch(query);
    expect(d.text).toBe("2+ projectile levels · 1 of 2 · evasion gloves");
    expect(d.lines).toContain("  #% increased Attack Speed");
    expect(d.lines.join()).not.toContain("level requirement");
  });

  it("shortens a modifier to what tells it apart", () => {
    expect(shortStat("Adds # to # Fire damage to Attacks")).toBe("flat fire");
    expect(shortStat("#% to Cold Resistance")).toBe("cold res");
    expect(shortStat("#% increased Attack Speed")).toBe("attack speed");
    expect(shortStat("# to maximum Life")).toBe("life");
  });
});
