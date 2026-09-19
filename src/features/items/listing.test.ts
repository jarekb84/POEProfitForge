import { describe, expect, it } from "vitest";
import { parseItemText } from "@/domain/item-text/parse";
import { listedMoney } from "./listing";

const ring = (note: string) =>
  parseItemText(
    `Item Class: Rings\nRarity: Magic\nZaffre Amethyst Ring\n--------\nItem Level: 82\n--------\n+177(165-179) to maximum Mana\n--------\nNote: ${note}\n`,
  );

describe("listed price from the note", () => {
  it("reads a merchant-tab buyout in each anchor currency", () => {
    expect(listedMoney(ring("~b/o 60 exalted"))).toEqual({ amount: 60, currency: "Exalted Orb" });
    expect(listedMoney(ring("~b/o 5 chaos"))).toEqual({ amount: 5, currency: "Chaos Orb" });
    expect(listedMoney(ring("~price 1.5 divine"))).toEqual({
      amount: 1.5,
      currency: "Divine Orb",
    });
  });

  it("keeps the raw tag when the currency is unknown, and yields no money for it", () => {
    const item = ring("~b/o 3 sacred-water");
    expect(item.listedPrice).toEqual({ amount: 3, tag: "sacred-water" });
    expect(listedMoney(item)).toBeUndefined();
  });

  it("ignores notes that are not prices", () => {
    expect(ring("mine, do not sell").listedPrice).toBeUndefined();
    expect(ring("~b/o 0 divine").listedPrice).toBeUndefined();
  });
});
