import { describe, expect, it } from "vitest";
import type { Item } from "@/domain/batch";
import type { Craft, DesiredModifier, Variant } from "@/domain/craft";
import type { GradeResult } from "@/domain/grade";
import type { ParsedItem } from "@/domain/item-text/types";
import { rulesFor, toRegrade, wishListFor, wishLists } from "./rules";

const mod = (id: string, template: string): DesiredModifier => ({
  id,
  template,
  affix: "prefix",
  class: "good",
});
const craft: Craft = {
  id: "c",
  name: "Gloves",
  links: [],
  desiredMods: [mod("a", "# to Armour")],
  builds: [
    { id: "ev", name: "Evasion", desiredMods: [mod("e", "# to Evasion Rating")] },
    { id: "ar", name: "Armour" },
  ],
  outcomeTiers: [
    { id: "t0", name: "any" },
    { id: "t1", name: "ev 2 good", buildId: "ev" },
  ],
  createdAt: "",
  updatedAt: "",
  archived: false,
};
const variant = (buildId?: string): Variant => ({
  id: "v",
  craftId: "c",
  name: "v",
  buildId,
  baseLinks: [],
  standard: [],
  situational: [],
  createdAt: "",
  updatedAt: "",
  archived: false,
});

describe("a re-grade", () => {
  const graded = (over = {}) => ({ rulesVersion: "old", counts: {}, ...over }) as GradeResult;
  const item = (over: Partial<Item>) => ({ result: {} as ParsedItem, ...over });
  const changes = (over: Partial<Item>) => toRegrade(craft, variant(), item(over));

  it("leaves a sold item the grade it sold with", () => {
    const sale = {} as Item["sale"];
    expect(changes({ grade: graded() })).toBe(true);
    expect(changes({ grade: graded(), sale })).toBe(false);
    // From before classes, or none: nothing to keep.
    expect(changes({ grade: graded({ counts: undefined }), sale })).toBe(true);
    expect(changes({ sale })).toBe(true);
    expect(changes({ result: undefined })).toBe(false);
  });
});

describe("which wish list grades an item", () => {
  it("is the build's own when the variant is bound to a build that has one", () => {
    const list = wishListFor(craft, variant("ev"));
    expect(list.buildId).toBe("ev");
    expect(list.desiredMods.map((m) => m.id)).toEqual(["e"]);
    expect(rulesFor(craft, variant("ev")).outcomeTiers?.map((t) => t.id)).toEqual(["t1"]);
  });

  it("is the craft's for a build without one, an unbound variant, or a removed build", () => {
    for (const v of [variant("ar"), variant(), variant("gone"), undefined]) {
      const list = wishListFor(craft, v);
      expect(list.buildId).toBeUndefined();
      expect(list.desiredMods.map((m) => m.id)).toEqual(["a"]);
    }
    expect(rulesFor(craft, variant()).outcomeTiers).toHaveLength(2);
  });

  it("lists the craft's list first, then only builds with their own", () => {
    expect(wishLists(craft).map((l) => l.buildId)).toEqual([undefined, "ev"]);
  });
});
