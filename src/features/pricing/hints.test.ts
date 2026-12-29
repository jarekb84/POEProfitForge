// What to do with a result next: only when the user's own sales say it clearly.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { parseItemText } from "@/domain/item-text/parse";
import type { TradeQuery } from "@/domain/trade-query";
import { knowledge } from "@/knowledge";
import { decodeTradeLink } from "@/knowledge/trade-link";
import { hintFor } from "./hints";
import { type Scale, scoreItem } from "./score";

let scale: Scale;
beforeAll(async () => {
  await knowledge.load();
  const url = readFileSync("src/test/fixtures/weighted-link.txt", "utf8").trim();
  const query = { ...((await decodeTradeLink(url)) as TradeQuery), stats: [] };
  // One point for each point of life.
  const worth = { mods: [{ ref: "# to maximum Life", weight: 1 }], together: [] };
  scale = { weights: { id: "w", at: "", url, query }, worth };
});

const ring = (life: number, range = "(90-110)") =>
  parseItemText(
    `Item Class: Rings\nRarity: Rare\nX\nTopaz Ring\n--------\nItem Level: 82\n--------\n{ Prefix Modifier "Rotund" (Tier: 2) — Life }\n+${life}${range} to maximum Life\n`,
  );
/** Price doubles every 10 life, and 100 life is 1 div. */
const sales = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const item = ring(70 + 3 * i);
    return { item, score: scoreItem(item, scale).score, divine: 2 ** ((70 + 3 * i - 100) / 10) };
  });
const hint = (life: number, over: Partial<Parameters<typeof hintFor>[0]> = {}) =>
  hintFor({ item: ring(life), scale, sales: sales(25), cost: 0.5, ...over });

describe("a hint on a result", () => {
  it("is a catalyst when what it adds is worth it, for modifiers of its own kind", () => {
    const catalyst = { tag: "Life", divine: 0.5 };
    // 20 more life: four times the price, less what buyers take off.
    expect(hint(100, { catalyst })).toMatchObject({ is: "catalyst", points: 20 });
    expect(hint(100, { catalyst })?.then).toBeCloseTo(3, 1);
    expect(hint(100, { catalyst: { ...catalyst, divine: 1.5 } })).toBeUndefined();
    expect(hint(100, { catalyst: { ...catalyst, tag: "Mana" } })).toBeUndefined();
    expect(
      hint(100, {
        catalyst,
        item: { ...ring(100), catalyst: { scope: "Life Modifiers", pct: 20 } },
      }),
    ).toBeUndefined();
  });

  it("is a divine only for low rolls that matter", () => {
    const wide = (life: number) => ({ item: ring(life, "(100-160)") });
    expect(hint(110, wide(110))).toMatchObject({ is: "divine", points: 20 });
    expect(hint(150, wide(150))).toBeUndefined();
  });

  it("is weak when such items go for less than it cost, and nothing without enough sales", () => {
    expect(hint(80)).toMatchObject({ is: "weak", sales: 25 });
    expect(hint(80, { cost: 0.1 })).toBeUndefined();
    expect(hint(80, { sales: sales(19) })).toBeUndefined();
  });
});
