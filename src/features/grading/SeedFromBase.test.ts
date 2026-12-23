import { beforeAll, describe, expect, it } from "vitest";
import type { Item } from "@/domain/batch";
import type { DesiredModifier } from "@/domain/craft";
import { parseItemText } from "@/domain/item-text/parse";
import { modPool } from "@/knowledge/modpool";
import { commonBase, seedRows } from "./SeedFromBase";

beforeAll(() => modPool.load());

describe("seeding the wish list from a base", () => {
  it("adds every ordinary family as filler, skipping what is listed and the desecrated pool", () => {
    const existing: DesiredModifier[] = [
      { id: "x", template: "# to maximum Life", affix: "prefix", class: "good", buildPct: 64 },
    ];
    const rows = seedRows("Elite Greathelm", existing);
    expect(rows.every((r) => r.class === "filler")).toBe(true);
    expect(rows.map((r) => r.template)).not.toContain("# to maximum Life");
    expect(rows.map((r) => r.template)).toContain("#% increased Armour");
    expect(rows.find((r) => r.template === "#% to Cold Resistance")?.affix).toBe("suffix");
    expect(rows.map((r) => r.template).some((t) => /Chaos Damage/.test(t))).toBe(false);
    // Seeding twice adds nothing.
    expect(seedRows("Elite Greathelm", [...existing, ...rows])).toEqual([]);
  });

  it("names the base the craft is mostly run on", () => {
    const item = (base: string) =>
      ({
        base: parseItemText(
          `Item Class: Helmets\nRarity: Normal\n${base}\n--------\nItem Level: 80\n`,
        ),
      }) as Item;
    expect(
      commonBase([item("Elite Greathelm"), item("Golden Wreath"), item("Elite Greathelm")]),
    ).toBe("Elite Greathelm");
    expect(commonBase([])).toBeUndefined();
  });
});
