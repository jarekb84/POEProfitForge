import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import type { Craft, Variant } from "@/domain/entities";
import {
  addSituational,
  byVariantOrder,
  createVariantFor,
  duplicateVariant,
  updateHit,
} from "./variant.repo";

const general: Variant = {
  id: "gen",
  craftId: "c",
  name: "Scraps, rune, regal, exalt",
  baseLinks: [{ id: "l", kind: "base", label: "any base", url: "https://x" }],
  standard: [{ currency: "Regal Orb", qty: 1 }],
  situational: [{ currency: "Exalted Orb", qty: 1 }],
  baseEstimate: { amount: 30, currency: "Exalted Orb" },
  hit: { chance: 0.21, target: "2 good suffixes" },
  createdAt: "",
  updatedAt: "",
  archived: false,
};
const craft = (baseSearch: boolean): Craft => ({
  id: "c",
  name: "Gloves",
  links: [],
  desiredMods: [],
  builds: [{ id: "ae", name: "Armour/Evasion" }],
  outcomeTiers: baseSearch
    ? [
        {
          id: "b",
          name: "AR/EV base",
          buildId: "ae",
          base: true,
          tradeUrl: "https://trade/b",
          observed: {
            price: { amount: 1, currency: "Divine Orb", divine: 1, snapshotId: "s" },
            at: "",
          },
        },
      ]
    : [],
  createdAt: "",
  updatedAt: "",
  archived: false,
});
const build = { id: "ae", name: "Armour/Evasion" };

describe("a variant for a build", () => {
  beforeEach(async () => {
    await db.variants.clear();
  });

  it("copies the general plan and leaves the base to the build's search", async () => {
    const v = await createVariantFor(craft(true), { build }, general);
    expect(v).toMatchObject({
      buildId: "ae",
      name: "Scraps, rune, regal, exalt — Armour/Evasion",
      standard: general.standard,
      situational: general.situational,
      hit: general.hit,
      baseLinks: [],
    });
    expect(v.baseEstimate).toBeUndefined();
    expect(v.id).not.toBe(general.id);
    expect(await db.variants.get(v.id)).toEqual(v);
  });

  it("keeps the copied base links and estimate when the build has no base search", async () => {
    const v = await createVariantFor(craft(false), { build }, general);
    expect(v.baseEstimate).toEqual(general.baseEstimate);
    expect(v.baseLinks).toHaveLength(1);
    expect(v.baseLinks[0]?.id).not.toBe("l");
  });

  it("starts empty, named after the build, with nothing to copy", async () => {
    const v = await createVariantFor(craft(true), { build }, undefined);
    expect(v).toMatchObject({ name: "Armour/Evasion", buildId: "ae", standard: [] });
  });
});

describe("a variant from a base search", () => {
  beforeEach(async () => {
    await db.variants.clear();
  });

  it("is named for the base, bound to its build, and priced and linked by it", async () => {
    const c = craft(true);
    const base = c.outcomeTiers[0];
    if (!base) throw new Error("fixture");
    const v = await createVariantFor(c, { base }, general);
    expect(v).toMatchObject({
      name: "AR/EV base",
      buildId: "ae",
      baseSearchId: "b",
      standard: general.standard,
      baseLinks: [],
    });
    expect(v.baseEstimate).toBeUndefined();
  });
});

describe("variant order", () => {
  beforeEach(async () => {
    await db.variants.clear();
  });
  const at = (id: string, createdAt: string, order?: number): Variant => ({
    ...general,
    id,
    name: id,
    createdAt,
    order,
  });
  const names = async () => (await db.variants.toArray()).sort(byVariantOrder).map((v) => v.name);

  it("keeps creation order for variants never reordered, after the reordered ones", async () => {
    await db.variants.bulkAdd([at("old", "1"), at("new", "2"), at("moved", "3", 0)]);
    expect(await names()).toEqual(["moved", "old", "new"]);
  });

  it("puts a copy right under its source, not at the bottom", async () => {
    await db.variants.bulkAdd([at("a", "1"), at("b", "2"), at("c", "3")]);
    await duplicateVariant("a");
    expect(await names()).toEqual(["a", "a (copy)", "b", "c"]);
  });
});

describe("updateHit", () => {
  beforeEach(async () => {
    await db.variants.clear();
    await db.variants.add(general);
  });

  it("keeps what it wasn't given, and drops the estimate once nothing is left", async () => {
    await updateHit("gen", { simulation: "{}" });
    expect((await db.variants.get("gen"))?.hit).toEqual({ ...general.hit, simulation: "{}" });
    await updateHit("gen", { chance: undefined, target: "", simulation: undefined });
    expect(await db.variants.get("gen")).not.toHaveProperty("hit");
  });
});

describe("addSituational", () => {
  beforeEach(async () => {
    await db.variants.clear();
    await db.variants.add(general);
  });

  it("adds a one-off to the situational list once, after what is there", async () => {
    await addSituational("gen", "Divine Orb");
    await addSituational("gen", "Divine Orb");
    // Already planned (standard or situational): left as it is.
    await addSituational("gen", "Regal Orb");
    await addSituational("gen", "Exalted Orb");
    const v = await db.variants.get("gen");
    expect(v?.standard).toEqual([{ currency: "Regal Orb", qty: 1 }]);
    expect(v?.situational).toEqual([
      { currency: "Exalted Orb", qty: 1 },
      { currency: "Divine Orb", qty: 1 },
    ]);
  });
});
