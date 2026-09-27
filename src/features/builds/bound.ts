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

/** The base search the variant starts from, when it names one that still exists. */
export function baseSearchOf(
  craft: Craft,
  variant: Pick<Variant, "baseSearchId">,
): OutcomeTier | undefined {
  const id = variant.baseSearchId;
  return id ? craft.outcomeTiers.find((t) => t.id === id && t.base) : undefined;
}

/**
 * The base searches a variant can start from: its build's, or — crafting
 * for every build — any of the craft's.
 */
export function baseChoicesFor(craft: Craft, variant: Pick<Variant, "buildId">): OutcomeTier[] {
  return buildOf(craft, variant.buildId)
    ? baseSearchesOf(craft, variant.buildId)
    : craft.outcomeTiers.filter((t) => t.base);
}

export interface BaseLinks {
  links: RefLink[];
  /** "variant": its own base search or links — the ones worth showing on its row. */
  from: "variant" | "build" | "craft";
}

/** Trade searches as base links (those with a trade URL). */
export const baseSearchLinks = (tiers: OutcomeTier[]): RefLink[] =>
  tiers.flatMap((t) =>
    t.tradeUrl ? [{ id: t.id, kind: "base", label: t.name, url: t.tradeUrl }] : [],
  );

/**
 * Where bases are bought: the variant's base search, else its own links,
 * else its build's base searches, else the craft's.
 */
export function baseLinksFor(craft: Craft, variant: Variant): BaseLinks {
  const search = baseSearchOf(craft, variant);
  const own = [
    ...baseSearchLinks(search ? [search] : []),
    ...variant.baseLinks.filter((l) => l.kind === "base"),
  ];
  if (own.length > 0) return { links: own, from: "variant" };
  const fromBuild = baseSearchLinks(baseSearchesOf(craft, variant.buildId));
  if (fromBuild.length > 0) return { links: fromBuild, from: "build" };
  return { links: craft.links.filter((l) => l.kind === "base"), from: "craft" };
}

export interface BuildBase {
  divine: number;
  /** The base search the price was read from: the variant's own, or its build's first priced one. */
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

/**
 * What a base costs this variant, pricing `buildId`'s section: its own base
 * search's price when it names one — never another base's, which may be a
 * different item altogether — else the build's.
 */
export function variantBasePrice(
  craft: Craft,
  variant: Pick<Variant, "baseSearchId">,
  buildId: string | undefined,
  sameLeague: (snapshotId: string) => boolean = () => true,
): BuildBase | undefined {
  const search = baseSearchOf(craft, variant);
  if (!search) return buildBasePrice(craft, buildId, sameLeague);
  const p = search.observed?.price;
  return p && p.divine > 0 && sameLeague(p.snapshotId)
    ? { divine: p.divine, tier: search }
    : undefined;
}

/** Builds that some variant is bound to: they are priced by that variant, not the general ones. */
export function boundBuildIds(craft: Craft, variants: Variant[]): Set<string> {
  const out = new Set<string>();
  for (const v of variants) if (buildOf(craft, v.buildId) && v.buildId) out.add(v.buildId);
  return out;
}
