// Builds live on the craft record; removing one also lets go of what pointed at it.
import { now } from "@/db/ids";
import { db } from "@/db/schema";

/**
 * Drops the build. Its searches stay, as the craft's own; its variants go
 * back to crafting for every build (and grading with the craft's wish list).
 */
export async function removeBuild(craftId: string, buildId: string): Promise<void> {
  await db.transaction("rw", [db.crafts, db.variants], async () => {
    const craft = await db.crafts.get(craftId);
    if (!craft) return;
    await db.crafts.update(craftId, {
      builds: (craft.builds ?? []).filter((b) => b.id !== buildId),
      outcomeTiers: craft.outcomeTiers.map((t) =>
        t.buildId === buildId ? { ...t, buildId: undefined } : t,
      ),
      updatedAt: now(),
    });
    await db.variants
      .where("craftId")
      .equals(craftId)
      .filter((v) => v.buildId === buildId)
      .modify((v) => {
        delete v.buildId;
      });
  });
}
