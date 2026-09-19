import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/schema";
import { DIVINE, EXALTED } from "@/domain/money";
import { commitSnapshot, latestSnapshot } from "./snapshot.repo";

const LEAGUE = "Forbidden Rites";

describe("snapshots are scoped to their league", () => {
  beforeEach(async () => {
    await db.snapshots.clear();
  });

  it("never returns another league's prices as the latest for a league", async () => {
    await commitSnapshot({
      rates: { [DIVINE]: 1, [EXALTED]: 1 / 200 },
      source: "market",
      league: LEAGUE,
    });
    // A later Standard snapshot (e.g. fetched before the league setting loaded).
    await commitSnapshot({
      rates: { [DIVINE]: 1, [EXALTED]: 1 / 500 },
      source: "market",
      league: "Standard",
    });

    const latest = await latestSnapshot(LEAGUE);
    expect(latest?.league).toBe(LEAGUE);
    expect(latest?.rates[EXALTED]).toBeCloseTo(1 / 200);
    expect((await latestSnapshot("Standard"))?.rates[EXALTED]).toBeCloseTo(1 / 500);
    expect(await latestSnapshot("Hardcore")).toBeUndefined();
  });

  it("dedupes against the same league's latest, not the newest overall", async () => {
    const a = await commitSnapshot({
      rates: { [DIVINE]: 1, [EXALTED]: 0.005 },
      source: "market",
      league: LEAGUE,
    });
    await commitSnapshot({
      rates: { [DIVINE]: 1, [EXALTED]: 0.002 },
      source: "market",
      league: "Standard",
    });
    const again = await commitSnapshot({
      rates: { [DIVINE]: 1, [EXALTED]: 0.005 },
      source: "market",
      league: LEAGUE,
    });
    expect(again.id).toBe(a.id);
    expect(await db.snapshots.count()).toBe(2);
  });
});
