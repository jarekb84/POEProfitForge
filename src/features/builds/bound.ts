/**
 * What a variant reads from the build it is bound to. Read live, never
 * copied: renaming the build, re-pointing its base search or re-checking its
 * price shows on the variant at once.
 */
import type { Build, Craft, OutcomeTier, RefLink, Variant } from "@/domain/entities";

/** The build `buildId` names, when it still exists. */
export function buildOf(craft: Craft, buildId: string | undefined): Build | undefined {
  return buildId ? craft.builds?.find((b) => b.id === buildId) : undefined;
}

/** The build's base searches (trade searches marked *base*), in order. */
export function baseSearchesOf(craft: Craft, buildId: string | undefined): OutcomeTier[] {
  if (!buildOf(craft, buildId)) return [];
  return craft.outcomeTiers.filter((t) => t.base && t.buildId === buildId);
}

export interface BaseLinks {
  links: RefLink[];
  from: "variant" | "build" | "craft";
}

/** Where bases are bought: the variant's own links, else its build's base searches, else the craft's. */
export function baseLinksFor(craft: Craft, variant: Variant): BaseLinks {
  const own = variant.baseLinks.filter((l) => l.kind === "base");
  if (own.length > 0) return { links: own, from: "variant" };
  const fromBuild = baseSearchesOf(craft, variant.buildId).flatMap((t): RefLink[] =>
    t.tradeUrl ? [{ id: t.id, kind: "base", label: t.name, url: t.tradeUrl }] : [],
  );
  if (fromBuild.length > 0) return { links: fromBuild, from: "build" };
  return { links: craft.links.filter((l) => l.kind === "base"), from: "craft" };
}

export interface BuildBase {
  divine: number;
  /** The base search the price was read from. */
  tier: OutcomeTier;
}

/**
 * What a base costs for this build: the first of its base searches with a
 * price seen in the league being priced (`sameLeague` of the price's snapshot).
 */
export function buildBasePrice(
  craft: Craft,
  buildId: string | undefined,
  sameLeague: (snapshotId: string) => boolean = () => true,
): BuildBase | undefined {
  for (const tier of baseSearchesOf(craft, buildId)) {
    const p = tier.observed?.price;
    if (p && p.divine > 0 && sameLeague(p.snapshotId)) return { divine: p.divine, tier };
  }
  return undefined;
}

/** Builds that some variant is bound to: they are priced by that variant, not the general ones. */
export function boundBuildIds(craft: Craft, variants: Variant[]): Set<string> {
  const out = new Set<string>();
  for (const v of variants) if (buildOf(craft, v.buildId) && v.buildId) out.add(v.buildId);
  return out;
}
