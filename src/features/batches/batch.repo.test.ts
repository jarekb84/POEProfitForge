import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import { createBatch } from "./batch.repo";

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
