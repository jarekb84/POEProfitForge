// Batches: league numbering, and moving one to the variant it should have had.
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import type { GradeResult } from "@/domain/grade";
import { parseItemText } from "@/domain/item-text/parse";
import { addBaseItem } from "@/features/items/item.repo";
import { createVariant } from "@/features/variants/variant.repo";
import { createBatch, setBatchVariant } from "./batch.repo";

describe("batches belong to a league", () => {
  beforeEach(async () => {
    await db.batches.clear();
  });

  it("stamps the league it was started in and numbers per league", async () => {
    const a1 = await createBatch("craft", "variant", "Forbidden Rites");
    const a2 = await createBatch("craft", "variant", "Forbidden Rites");
    const b1 = await createBatch("craft", "variant", "Runes of Aldur");
    expect(a1).toMatchObject({ league: "Forbidden Rites", number: 1 });
    expect(a2).toMatchObject({ league: "Forbidden Rites", number: 2 });
    // A new league starts again at #1, whatever the other league is up to.
    expect(b1).toMatchObject({ league: "Runes of Aldur", number: 1 });
    const a3 = await createBatch("craft", "variant", "Forbidden Rites");
    expect(a3.number).toBe(3);
  });

  it("refuses to start a batch with no league", async () => {
    await expect(createBatch("craft", "variant", "")).rejects.toThrow(/league/i);
    expect(await db.batches.count()).toBe(0);
  });
});

describe("moving a batch to another variant", () => {
  beforeEach(async () => {
    await Promise.all([db.batches.clear(), db.items.clear(), db.variants.clear()]);
  });

  const base = parseItemText("Item Class: Rings\nRarity: Normal\nTopaz Ring\n--------\n");
  const grade = { score: 7 } as unknown as GradeResult;

  it("takes its items along and re-grades only what the caller re-grades", async () => {
    const wrong = await createVariant("craft", "Wrong");
    const right = await createVariant("craft", "Right");
    const batch = await createBatch("craft", wrong.id, "Forbidden Rites");
    const add = () =>
      addBaseItem({ batchId: batch.id, variantId: wrong.id, craftId: "craft", base });
    const [plain, crafted] = [await add(), await add()];
    await db.items.update(crafted.id, { result: base });
    const other = await createBatch("craft", wrong.id, "Forbidden Rites");
    const elsewhere = await addBaseItem({
      batchId: other.id,
      variantId: wrong.id,
      craftId: "craft",
      base,
    });

    const n = await setBatchVariant(batch.id, right.id, (it) => (it.result ? grade : undefined));

    expect(n).toBe(1);
    expect((await db.batches.get(batch.id))?.variantId).toBe(right.id);
    expect((await db.items.get(plain.id))?.variantId).toBe(right.id);
    expect((await db.items.get(plain.id))?.grade).toBeUndefined();
    expect(await db.items.get(crafted.id)).toMatchObject({ variantId: right.id, grade });
    // Another batch of the old variant stays where it was.
    expect((await db.items.get(elsewhere.id))?.variantId).toBe(wrong.id);
  });

  it("refuses another craft's variant and changes nothing", async () => {
    const mine = await createVariant("craft", "Mine");
    const theirs = await createVariant("other craft", "Theirs");
    const batch = await createBatch("craft", mine.id, "Forbidden Rites");
    await expect(setBatchVariant(batch.id, theirs.id)).rejects.toThrow(/craft/);
    expect((await db.batches.get(batch.id))?.variantId).toBe(mine.id);
  });
});
