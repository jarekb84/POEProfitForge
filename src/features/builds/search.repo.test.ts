// A base search added on a variant lands on its build, where it is priced, and becomes the variant's base.
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import { createCraft, updateCraft } from "@/features/crafts/craft.repo";
import { createVariant, updateVariant } from "@/features/variants/variant.repo";
import { addVariantBaseSearch, patchSearch } from "./search.repo";

describe("a base search added on a variant", () => {
  beforeEach(async () => {
    await Promise.all([db.crafts.clear(), db.variants.clear()]);
  });

  const url = "https://www.pathofexile.com/trade2/search/poe2/Standard/abc";

  it("joins the variant's build as a base search and becomes its base", async () => {
    const craft = await createCraft("Boots");
    const old = { id: "t1", name: "30% MS", base: true, buildId: "es" };
    await updateCraft(craft.id, {
      builds: [{ id: "es", name: "Energy Shield" }],
      outcomeTiers: [old],
    });
    const v = await createVariant(craft.id, "Rare base cleanup");
    await updateVariant(v.id, { buildId: "es" });

    const id = await addVariantBaseSearch(v.id, { name: "r80+", tradeUrl: url });

    const saved = await db.crafts.get(craft.id);
    expect(saved?.outcomeTiers).toEqual([
      old,
      { id, name: "r80+", tradeUrl: url, base: true, buildId: "es" },
    ]);
    expect((await db.variants.get(v.id))?.baseSearchId).toBe(id);
  });

  it("is the craft's own for a variant crafting for every build", async () => {
    const craft = await createCraft("Boots");
    const v = await createVariant(craft.id, "General");
    await updateVariant(v.id, { buildId: "removed-build" });

    await addVariantBaseSearch(v.id, { name: "r80+", tradeUrl: url });

    const [tier] = (await db.crafts.get(craft.id))?.outcomeTiers ?? [];
    expect(tier).toMatchObject({ base: true, buildId: undefined });
  });

  it("edits one search in place, leaving its price and the others alone", async () => {
    const craft = await createCraft("Boots");
    const observed = {
      price: { amount: 1, currency: "Divine Orb", divine: 1, snapshotId: "s" },
      at: "",
    };
    const other = { id: "t2", name: "2x T1", base: true };
    await updateCraft(craft.id, {
      outcomeTiers: [{ id: "t1", name: "30% MS", base: true, observed }, other],
    });

    await patchSearch(craft.id, "t1", { name: "35% MS", tradeUrl: url });

    expect((await db.crafts.get(craft.id))?.outcomeTiers).toEqual([
      { id: "t1", name: "35% MS", tradeUrl: url, base: true, observed },
      other,
    ]);
  });
});
