// A build's weights and the market readings taken with them. Both live on the build, in the craft's record.
import { newId, now } from "@/db/ids";
import type { BuildWeights, Gate, LadderRung } from "@/domain/craft";
import type { TradeQuery } from "@/domain/trade-query";
import { updateBuild } from "@/features/builds/build.repo";
import { knowledge } from "@/knowledge";
import { statName } from "@/knowledge/trade-describe";
import { decodeTradeLink } from "@/knowledge/trade-link";
import { weightGroup } from "./score";

/** Why a pasted link gives no weights. */
export type WeightsProblem = "unreadable" | "no weights";

/**
 * Takes the weights out of a weighted trade link. The same weights again
 * (only conditions changed) keep their id, so readings taken with them still
 * count; new ones start a new ladder, since their scores are on another scale.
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
    const gate =
      old?.gate && weightGroup(query)?.filters.some((f) => f.id === old.gate?.statId)
        ? old.gate
        : defaultGate(query);
    return {
      ...b,
      weights: {
        id: same ? old.id : newId(),
        at: now(),
        url,
        query,
        gate,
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

/** Levels to a kind of skill split a market in two wherever they roll: the likeliest gate. */
function defaultGate(query: TradeQuery): Gate | undefined {
  const levels = (weightGroup(query)?.filters ?? [])
    .filter((f) => /to Level of all .+ Skills$/.test(statName(f.id)))
    .sort((a, b) => (b.value?.weight ?? 0) - (a.value?.weight ?? 0))[0];
  return levels && { statId: levels.id, steps: [1, 2, 3, 4] };
}

/** Changes the gate or a condition; the weights and their readings stay. */
export async function patchBuildWeights(
  craftId: string,
  buildId: string,
  patch: Partial<Pick<BuildWeights, "gate" | "conditions">>,
): Promise<void> {
  await updateBuild(craftId, buildId, (b) =>
    b.weights ? { ...b, weights: { ...b.weights, ...patch } } : b,
  );
}

/** The build stops being priced by weights; its readings stay with it. */
export async function removeBuildWeights(craftId: string, buildId: string): Promise<void> {
  await updateBuild(craftId, buildId, ({ weights: _, ...b }) => b);
}

export async function addRung(
  craftId: string,
  buildId: string,
  rung: Omit<LadderRung, "id" | "at">,
): Promise<string> {
  const added: LadderRung = { ...rung, id: newId(), at: now() };
  await updateBuild(craftId, buildId, (b) => ({ ...b, ladder: [...(b.ladder ?? []), added] }));
  return added.id;
}

/** Takes back a reading: a mistyped price, or results from the wrong search. */
export async function removeRung(craftId: string, buildId: string, rungId: string): Promise<void> {
  await updateBuild(craftId, buildId, (b) => ({
    ...b,
    ladder: (b.ladder ?? []).filter((r) => r.id !== rungId),
  }));
}
