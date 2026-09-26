// Writes a wish list back to where it lives: the craft's own list.
import type { DesiredModifier } from "@/domain/entities";
import { updateCraft } from "@/features/crafts/craft.repo";

export async function saveWishList(
  craftId: string,
  _buildId: string | undefined,
  desiredMods: DesiredModifier[],
): Promise<void> {
  await updateCraft(craftId, { desiredMods });
}
