/**
 * The "is this still profitable?" math: what a variant costs per item *right
 * now* against what its trade searches last sold for. Both sides carry their
 * observation dates because both rot independently. With a hit chance on
 * the variant, a search's price is what a *hit* fetches, so it is weighed
 * against the cost of one hit (cost per attempt ÷ chance), not one attempt.
 *
 * Builds split the spread into sections. A variant bound to a build is
 * priced against that build's searches only; an unbound one against the
 * craft's own searches and every build no variant is bound to. Each section
 * has its own base cost: the variant's estimate, else its own base search
 * (the same for every section), else the build's base search, else what
 * recent batches paid.
 */
import type { Item } from "@/domain/batch";
import type { Build, Craft, OutcomeTier, Variant } from "@/domain/craft";
import { itemBaseCost } from "@/domain/item";
import { ratio } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { costPerHit, projectVariantCost } from "@/features/variants/projectedCost";
import { boundBuildIds, buildOf, variantBasePrice } from "./bound";
import { buildSections } from "./buildSections";

export interface TierSpread {
  tier: OutcomeTier;
  /** Tier's last observed price in divines (frozen at observation). */
  priceDivine: number | undefined;
  observedAt: string | undefined;
  /**
   * Set when the observation was frozen in another league than the cost
   * side: the price is shown with this name and never compared (a divine
   * there is not a divine here).
   */
  observedLeague?: string;
  /** price / cost (per hit when the variant has a hit chance). */
  multiple: number | undefined;
  marginDivine: number | undefined;
}

/** One attempt's cost and where its base figure came from. */
export interface CostLine {
  /** One attempt: materials + base. */
  costDivine: number;
  /** One hit on average: `costDivine / variant.hit.chance`; absent without a chance. */
  costPerHitDivine: number | undefined;
  baseDivine: number | undefined;
  /** "base search": the variant's own; "build base search": its build's first priced one. */
  baseSource: "estimate" | "base search" | "build base search" | "recent batches" | "none";
  /** The search a "base search" or "build base search" figure was read from. */
  baseSearch?: OutcomeTier;
}

export interface SpreadSection extends CostLine {
  /** Absent: the craft's own searches. */
  build?: Build;
  tiers: TierSpread[];
}

export interface VariantSpread extends CostLine {
  variant: Variant;
  /** The build the variant is bound to, when it still exists. */
  build?: Build;
  materialsDivine: number;
  costObservedAt: string | undefined;
  missing: string[];
  sections: SpreadSection[];
  /** Every section's searches, in order. */
  tiers: TierSpread[];
  /** Builds left out because a variant of their own prices them. */
  elsewhere: Build[];
}

/** The tiers a result can land in: base searches are tracked, never priced against. */
export function resultTiers(craft: Craft): OutcomeTier[] {
  return craft.outcomeTiers.filter((t) => !t.base);
}

/** Average frozen base cost over the variant's most recent items (up to `limit`). */
export function recentAverageBaseCost(items: Item[], limit = 24): number | undefined {
  const priced = items
    .filter((i) => i.basePrice)
    .sort((a, b) => b.acquiredAt.localeCompare(a.acquiredAt))
    .slice(0, limit);
  if (priced.length === 0) return undefined;
  return priced.reduce((s, i) => s + itemBaseCost(i), 0) / priced.length;
}

export function variantSpread(
  craft: Craft,
  variant: Variant,
  itemsOfVariant: Item[],
  snapshot: PriceSnapshot | undefined,
  /** League of the snapshot an observation was frozen against; unknown ids pass as same-league. */
  leagueOfSnapshot: (id: string) => string | undefined = () => undefined,
  /** Every variant of the craft, to know which builds have one of their own. */
  variants: Variant[] = [variant],
): VariantSpread {
  const foreignLeague = (snapshotId: string) => {
    const l = leagueOfSnapshot(snapshotId);
    return l !== undefined && snapshot !== undefined && l !== snapshot.league ? l : undefined;
  };
  const sameLeague = (id: string) => foreignLeague(id) === undefined;
  const recent = recentAverageBaseCost(itemsOfVariant);

  const costFor = (build: Build | undefined): CostLine => {
    const fromSearch = variantBasePrice(craft, variant, build?.id, sameLeague);
    const projected = projectVariantCost(variant, snapshot?.rates, fromSearch?.divine);
    let baseDivine = projected.baseDivine;
    const searched = projected.baseSource === "build" ? fromSearch?.tier : undefined;
    let baseSource: CostLine["baseSource"] =
      projected.baseSource === "estimate"
        ? "estimate"
        : searched
          ? searched.id === variant.baseSearchId
            ? "base search"
            : "build base search"
          : "none";
    if (baseDivine === undefined && recent !== undefined) {
      baseDivine = recent;
      baseSource = "recent batches";
    }
    const costDivine = projected.materialsDivine + (baseDivine ?? 0);
    return {
      costDivine,
      costPerHitDivine: costPerHit(costDivine, variant.hit?.chance),
      baseDivine,
      baseSource,
      baseSearch: searched,
    };
  };

  const tierSpread = (tier: OutcomeTier, cost: CostLine): TierSpread => {
    const priceDivine = tier.observed?.price.divine;
    const observedLeague = tier.observed
      ? foreignLeague(tier.observed.price.snapshotId)
      : undefined;
    const comparable = priceDivine !== undefined && observedLeague === undefined;
    const against = cost.costPerHitDivine ?? cost.costDivine;
    return {
      tier,
      priceDivine,
      observedAt: tier.observed?.at,
      observedLeague,
      multiple: comparable ? ratio(priceDivine, against) : undefined,
      marginDivine: comparable ? priceDivine - against : undefined,
    };
  };

  const own = buildOf(craft, variant.buildId);
  const bound = boundBuildIds(craft, variants);
  const all = buildSections(resultTiers(craft), craft.builds);
  const kept = own
    ? all.filter((s) => s.build?.id === own.id)
    : all.filter((s) => !s.build || !bound.has(s.build.id));
  const sections = kept.map(({ build, rows }): SpreadSection => {
    const cost = costFor(build);
    return { build, ...cost, tiers: rows.map((t) => tierSpread(t, cost)) };
  });
  const projected = projectVariantCost(variant, snapshot?.rates);
  return {
    variant,
    build: own,
    ...costFor(own),
    materialsDivine: projected.materialsDivine,
    costObservedAt: snapshot?.takenAt,
    missing: projected.missing,
    sections,
    tiers: sections.flatMap((s) => s.tiers),
    elsewhere: own ? [] : all.flatMap((s) => (s.build && bound.has(s.build.id) ? [s.build] : [])),
  };
}
