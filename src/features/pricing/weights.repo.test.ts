import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import type { Build, Craft } from "@/domain/craft";
import type { TradeQuery } from "@/domain/trade-query";
import { decodeTradeLink, encodeTradeLink } from "@/knowledge/trade-link";
import { addRung, patchBuildWeights, removeRung, setBuildWeights } from "./weights.repo";

const link = readFileSync("src/test/fixtures/weighted-link.txt", "utf8").trim();
const price = { amount: 19, currency: "Divine Orb", divine: 19, snapshotId: "s" };

const build = async () => (await db.crafts.get("c"))?.builds?.[0] as Build;

beforeEach(async () => {
  await db.crafts.clear();
  const craft: Craft = {
    id: "c",
    name: "Gloves",
    links: [],
    desiredMods: [],
    outcomeTiers: [],
    builds: [{ id: "b", name: "Ice Shot" }],
    createdAt: "",
    updatedAt: "",
    archived: false,
  };
  await db.crafts.add(craft);
});

describe("a build's weights", () => {
  it("come from the link alone", async () => {
    expect(await setBuildWeights("c", "b", link)).toBeUndefined();
    expect((await build()).weights).toMatchObject({
      url: link,
      query: { stats: [{ type: "weight" }, {}] },
    });
  });

  it("keep their readings when only conditions change, and start a new ladder otherwise", async () => {
    await setBuildWeights("c", "b", link);
    await patchBuildWeights("c", "b", { conditions: { "equipment_filters.ev": true } });
    const first = (await build()).weights;
    const query = (await decodeTradeLink(link)) as TradeQuery;

    await setBuildWeights("c", "b", (await encodeTradeLink(link, { ...query, filters: {} })) ?? "");
    expect((await build()).weights?.id).toBe(first?.id);
    expect((await build()).weights?.conditions).toEqual({ "equipment_filters.ev": true });

    const heavier = structuredClone(query);
    const levels = heavier.stats[0]?.filters[0];
    if (levels) levels.value = { weight: 50 };
    await setBuildWeights("c", "b", (await encodeTradeLink(link, heavier)) ?? "");
    expect((await build()).weights?.id).not.toBe(first?.id);
  });

  it("stay as they were when a link has none", async () => {
    await setBuildWeights("c", "b", link);
    const query = (await decodeTradeLink(link)) as TradeQuery;
    const plain = await encodeTradeLink(link, { ...query, stats: query.stats.slice(1) });
    expect(await setBuildWeights("c", "b", plain ?? "")).toBe("no weights");
    expect(await setBuildWeights("c", "b", "https://example.com")).toBe("unreadable");
    expect((await build()).weights?.url).toBe(link);
  });
});

describe("market readings", () => {
  it("only ever add up, and one can be taken back", async () => {
    const rung = { weightsId: "w", league: "L", score: 250, price };
    await addRung("c", "b", rung);
    await addRung("c", "b", { ...rung, score: 270 });
    const [first] = (await build()).ladder ?? [];
    await removeRung("c", "b", first?.id ?? "");
    expect((await build()).ladder?.map((r) => r.score)).toEqual([270]);
  });
});
