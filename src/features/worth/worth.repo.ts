// The user's own weights and pairs, and what other sites said: on the build, or the craft for what any build can use.
import { newId, now } from "@/db/ids";
import { db } from "@/db/schema";
import type { Build } from "@/domain/craft";
import type { SiteData } from "@/domain/site-data";
import type { BuildWorth, Together, Use } from "@/domain/worth";
import { updateBuild } from "@/features/builds/build.repo";

const EMPTY: BuildWorth = { mods: [], together: [] };

const updateWorth = (craftId: string, buildId: string, patch: (w: BuildWorth) => BuildWorth) =>
  updateBuild(craftId, buildId, (b) => ({ ...b, worth: patch(b.worth ?? EMPTY) }));

/** `undefined` goes back to the link's own weight. */
export function setOwnWeight(
  craftId: string,
  buildId: string,
  ref: string,
  weight: number | undefined,
): Promise<void> {
  return setOwnWeights(craftId, buildId, [{ ref, weight }]);
}

/** Several in one step. */
export function setOwnWeights(
  craftId: string,
  buildId: string,
  weights: ReadonlyArray<{ ref: string; weight: number | undefined }>,
): Promise<void> {
  const set = new Set(weights.map((w) => w.ref));
  return updateWorth(craftId, buildId, (w) => ({
    ...w,
    mods: [
      ...w.mods.filter((m) => !set.has(m.ref)),
      ...weights.flatMap(({ ref, weight }) => (weight === undefined ? [] : [{ ref, weight }])),
    ],
  }));
}

export function addTogether(
  craftId: string,
  buildId: string,
  pair: Omit<Together, "id">,
): Promise<void> {
  return updateWorth(craftId, buildId, (w) => ({
    ...w,
    together: [...w.together, { ...pair, id: newId() }],
  }));
}

/** `times` undefined takes the pair out. */
export function setTogether(
  craftId: string,
  buildId: string,
  id: string,
  times: number | undefined,
): Promise<void> {
  return updateWorth(craftId, buildId, (w) => ({
    ...w,
    together: w.together.flatMap((t) =>
      t.id !== id ? [t] : times === undefined ? [] : [{ ...t, times }],
    ),
  }));
}

export function setBuildFocus(
  craftId: string,
  buildId: string,
  focus: Use | undefined,
): Promise<void> {
  return updateBuild(craftId, buildId, (b): Build => ({ ...b, focus }));
}

/** A newer copy replaces the last: usage of the build, a page's counts of the craft. */
export async function saveSiteData(
  craftId: string,
  buildId: string,
  data: Exclude<SiteData, { problem: string }>,
): Promise<void> {
  if ("usage" in data)
    return updateBuild(craftId, buildId, (b) => ({ ...b, usage: { ...data.usage, at: now() } }));
  const reading = { ...data.premium, at: now() };
  await db.transaction("rw", db.crafts, async () => {
    const craft = await db.crafts.get(craftId);
    if (!craft) return;
    const others = (craft.premium ?? []).filter((p) => p.url !== reading.url);
    await db.crafts.update(craftId, { premium: [...others, reading], updatedAt: now() });
  });
}

export async function removePremium(craftId: string, url: string): Promise<void> {
  await db.transaction("rw", db.crafts, async () => {
    const craft = await db.crafts.get(craftId);
    if (!craft) return;
    await db.crafts.update(craftId, {
      premium: (craft.premium ?? []).filter((p) => p.url !== url),
      updatedAt: now(),
    });
  });
}
