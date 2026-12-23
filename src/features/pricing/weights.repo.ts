// A build's weights, taken from a weighted trade link. They live on the build, in the craft's record.
import { newId, now } from "@/db/ids";
import type { BuildWeights } from "@/domain/craft";
import type { TradeQuery } from "@/domain/trade-query";
import { updateBuild } from "@/features/builds/build.repo";
import { knowledge } from "@/knowledge";
import { decodeTradeLink } from "@/knowledge/trade-link";
import { weightGroup } from "./score";

/** Why a pasted link gives no weights. */
export type WeightsProblem = "unreadable" | "no weights";

/**
 * Takes the weights out of a weighted trade link. The same weights again
 * (only conditions changed) keep their id, so pages read with them still
 * speak for its items; new ones start afresh, since their sums are on another scale.
 */
export async function setBuildWeights(
  craftId: string,
  buildId: string,
  link: string,
): Promise<WeightsProblem | undefined> {
  const url = link.trim();
  const [query] = await Promise.all([decodeTradeLink(url), knowledge.load()]);
  if (!query) return "unreadable";
  if (!weightGroup(query)) return "no weights";
  await updateBuild(craftId, buildId, (b) => {
    const old = b.weights;
    const same = old !== undefined && weightsKey(old.query) === weightsKey(query);
    return {
      ...b,
      weights: {
        id: same ? old.id : newId(),
        at: now(),
        url,
        query,
        conditions: old?.conditions,
      },
    };
  });
  return undefined;
}

function weightsKey(query: TradeQuery): string {
  return (weightGroup(query)?.filters ?? [])
    .map((f) => `${f.id}=${f.value?.weight ?? 0}`)
    .sort()
    .join("|");
}

/** Switches a condition; the weights and the pages read with them stay. */
export async function patchBuildWeights(
  craftId: string,
  buildId: string,
  patch: Pick<BuildWeights, "conditions">,
): Promise<void> {
  await updateBuild(craftId, buildId, (b) =>
    b.weights ? { ...b, weights: { ...b.weights, ...patch } } : b,
  );
}

/** The build stops being priced by weights; its pages stay. */
export async function removeBuildWeights(craftId: string, buildId: string): Promise<void> {
  await updateBuild(craftId, buildId, ({ weights: _, ...b }) => b);
}
