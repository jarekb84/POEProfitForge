import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import { parseItemText } from "@/domain/item-text/parse";
import { createCraft, updateCraft } from "@/features/crafts/craft.repo";
import { addBaseItem, captureResult } from "@/features/items/item.repo";
import { tagModifier, wishFor } from "./tag.repo";
import { DEFAULT_WEIGHTS } from "./weights";

const RESULT = parseItemText(
  [
    "Item Class: Rings",
    "Rarity: Rare",
    "X",
    "Gold Ring",
    "--------",
    "Item Level: 82",
    "--------",
    '{ Prefix Modifier "Zaffre" (Tier: 1) — Mana }',
    "+170(165-179) to maximum Mana",
    '{ Suffix Modifier "of the Bear" (Tier: 6) — Attribute }',
    "+10(9-12) to Strength",
  ].join("\n"),
);

describe("tagging a modifier from an item", () => {
  beforeEach(async () => {
    await db.items.clear();
    await db.crafts.clear();
  });

  it("files the line as a wish with the class and re-grades the item on the spot", async () => {
    let craft = await createCraft("Rings");
    await updateCraft(craft.id, {
      desiredMods: [{ id: "m", template: "# to maximum Mana", affix: "prefix", class: "premium" }],
    });
    craft = (await db.crafts.get(craft.id)) as typeof craft;
    const item = await addBaseItem({
      batchId: "b",
      variantId: "v",
      craftId: craft.id,
      base: RESULT,
    });
    await captureResult(item.id, RESULT, undefined);
    const stored = (await db.items.get(item.id)) as typeof item;

    const strength = RESULT.modifiers[1] as NonNullable<(typeof RESULT.modifiers)[1]>;
    let n = 0;
    await tagModifier(
      craft,
      undefined,
      stored,
      strength,
      "filler",
      DEFAULT_WEIGHTS,
      () => `id${++n}`,
    );

    const after = await db.crafts.get(craft.id);
    expect(after?.desiredMods).toEqual([
      expect.objectContaining({ template: "# to maximum Mana" }),
      expect.objectContaining({
        id: "id1",
        template: "# to Strength",
        affix: "suffix",
        class: "filler",
      }),
    ]);
    const graded = await db.items.get(item.id);
    expect(graded?.grade?.counts).toMatchObject({ premium: 1, filler: 1, trash: 0 });

    // Tagging a listed template re-classes it instead of duplicating.
    await tagModifier(
      after as typeof craft,
      undefined,
      stored,
      strength,
      "trash",
      DEFAULT_WEIGHTS,
      () => "id2",
    );
    const again = await db.crafts.get(craft.id);
    expect(again?.desiredMods).toHaveLength(2);
    expect(again?.desiredMods[1]?.class).toBe("trash");
  });

  it("joins a hybrid's lines and files by the game's own affix", () => {
    const hybrid = parseItemText(
      'Item Class: Helmets\nRarity: Rare\nX\nElite Greathelm\n--------\nItem Level: 82\n--------\n{ Prefix Modifier "Girded" (Tier: 1) — Defences, Life }\n42(39-42)% increased Armour\n+49(42-49) to maximum Life\n',
    ).modifiers[0] as NonNullable<ReturnType<typeof parseItemText>["modifiers"][0]>;
    expect(wishFor(hybrid, "good", "x")).toMatchObject({
      template: "#% increased Armour / # to maximum Life",
      affix: "prefix",
      class: "good",
      statRef: undefined,
    });
  });
});
