/**
 * The "is this still profitable?" math: what a variant costs per item *right
 * now* against what its trade searches last sold for. Both sides carry their
 * observation dates because both rot independently. With a hit chance on
 * the variant, a tier's price is what a *hit* fetches, so it is weighed
 * against the cost of one hit (cost per attempt ÷ chance), not one attempt.
 */
import type { Craft, Item, OutcomeTier, PriceSnapshot, Variant } from "@/domain/entities";
import { itemBaseCost } from "@/domain/entities";
import { ratio } from "@/domain/money";
import { costPerHit, projectVariantCost } from "@/features/variants/projectedCost";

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

export interface VariantSpread {
  variant: Variant;
  /** One attempt: materials + base. */
  costDivine: number;
  /** One hit on average: `costDivine / variant.hitChance`; absent without a chance. */
  costPerHitDivine: number | undefined;
  materialsDivine: number;
  baseDivine: number | undefined;
  /** Where the base figure came from. */
  baseSource: "estimate" | "recent batches" | "none";
  costObservedAt: string | undefined;
  missing: string[];
  tiers: TierSpread[];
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
): VariantSpread {
  const projected = projectVariantCost(variant, snapshot?.rates);
  let baseDivine = projected.baseDivine;
  let baseSource: VariantSpread["baseSource"] = baseDivine !== undefined ? "estimate" : "none";
  if (baseDivine === undefined) {
    const avg = recentAverageBaseCost(itemsOfVariant);
    if (avg !== undefined) {
      baseDivine = avg;
      baseSource = "recent batches";
    }
  }
  const costDivine = projected.materialsDivine + (baseDivine ?? 0);
  const costPerHitDivine = costPerHit(costDivine, variant.hitChance);
  const against = costPerHitDivine ?? costDivine;
  const tiers: TierSpread[] = resultTiers(craft).map((tier) => {
    const priceDivine = tier.observed?.price.divine;
    const observedLeague = tier.observed
      ? leagueOfSnapshot(tier.observed.price.snapshotId)
      : undefined;
    const foreign =
      observedLeague !== undefined && snapshot !== undefined && observedLeague !== snapshot.league;
    const comparable = priceDivine !== undefined && !foreign;
    return {
      tier,
      priceDivine,
      observedAt: tier.observed?.at,
      observedLeague: foreign ? observedLeague : undefined,
      multiple: comparable ? ratio(priceDivine, against) : undefined,
      marginDivine: comparable ? priceDivine - against : undefined,
    };
  });
  return {
    variant,
    costDivine,
    costPerHitDivine,
    materialsDivine: projected.materialsDivine,
    baseDivine,
    baseSource,
    costObservedAt: snapshot?.takenAt,
    missing: projected.missing,
    tiers,
  };
}
