// Writes a wish list back to where it lives: the craft's own, or a build's.
import { newId } from "@/db/ids";
import { db } from "@/db/schema";
import type { DesiredModifier } from "@/domain/entities";
import { updateBuild } from "@/features/builds/build.repo";
import { updateCraft } from "@/features/crafts/craft.repo";

export async function saveWishList(
  craftId: string,
  buildId: string | undefined,
  desiredMods: DesiredModifier[],
): Promise<void> {
  if (buildId) await updateBuild(craftId, buildId, (b) => ({ ...b, desiredMods }));
  else await updateCraft(craftId, { desiredMods });
}

/**
 * Gives a build a wish list of its own, starting as a copy of the craft's —
 * most of a sibling build's wishes carry over; the rest is editing. Items of
 * variants bound to it go stale until re-graded.
 */
export async function createBuildWishList(craftId: string, buildId: string): Promise<void> {
  const craft = await db.crafts.get(craftId);
  if (!craft) return;
  const desiredMods = craft.desiredMods.map((m) => ({ ...m, id: newId() }));
  await updateBuild(craftId, buildId, (b) => (b.desiredMods ? b : { ...b, desiredMods }));
}

/** Back to the craft's list. The build's own is gone; its items go stale. */
export async function dropBuildWishList(craftId: string, buildId: string): Promise<void> {
  await updateBuild(craftId, buildId, ({ desiredMods: _, ...rest }) => rest);
}
