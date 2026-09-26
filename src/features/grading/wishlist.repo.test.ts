import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import type { Craft } from "@/domain/entities";
import { removeBuild } from "@/features/builds/build.repo";
import { createBuildWishList, dropBuildWishList, saveWishList } from "./wishlist.repo";

const craft: Craft = {
  id: "c",
  name: "Gloves",
  links: [],
  desiredMods: [{ id: "m", template: "# to Armour", affix: "prefix", class: "good" }],
  builds: [
    { id: "ae", name: "Armour/Evasion" },
    { id: "ev", name: "Evasion" },
  ],
  outcomeTiers: [{ id: "t", name: "t", buildId: "ae" }],
  createdAt: "",
  updatedAt: "",
  archived: false,
};

describe("a build's own wish list", () => {
  beforeEach(async () => {
    await db.crafts.clear();
    await db.variants.clear();
    await db.crafts.add(structuredClone(craft));
  });

  it("starts as a copy of the craft's and is edited apart from it", async () => {
    await createBuildWishList("c", "ae");
    let c = await db.crafts.get("c");
    const own = c?.builds?.[0]?.desiredMods ?? [];
    expect(own.map((m) => m.template)).toEqual(["# to Armour"]);
    expect(own[0]?.id).not.toBe("m");

    await saveWishList("c", "ae", [
      ...own,
      { ...own[0], id: "x", template: "# to Evasion" } as never,
    ]);
    c = await db.crafts.get("c");
    expect(c?.builds?.[0]?.desiredMods).toHaveLength(2);
    expect(c?.desiredMods).toHaveLength(1);
    expect(c?.builds?.[1]?.desiredMods).toBeUndefined();

    // Creating again never overwrites what was edited.
    await createBuildWishList("c", "ae");
    expect((await db.crafts.get("c"))?.builds?.[0]?.desiredMods).toHaveLength(2);
  });

  it("drops back to the craft's list, keeping the build", async () => {
    await createBuildWishList("c", "ae");
    await dropBuildWishList("c", "ae");
    const c = await db.crafts.get("c");
    expect(c?.builds?.[0]).toEqual({ id: "ae", name: "Armour/Evasion" });
  });

  it("removing a build keeps its searches and lets its variants go", async () => {
    await db.variants.add({
      id: "v",
      craftId: "c",
      name: "v",
      buildId: "ae",
      baseLinks: [],
      standard: [],
      situational: [],
      createdAt: "",
      updatedAt: "",
      archived: false,
    });
    await removeBuild("c", "ae");
    const c = await db.crafts.get("c");
    expect(c?.builds?.map((b) => b.id)).toEqual(["ev"]);
    expect(c?.outcomeTiers).toEqual([{ id: "t", name: "t", buildId: undefined }]);
    expect((await db.variants.get("v"))?.buildId).toBeUndefined();
  });
});
