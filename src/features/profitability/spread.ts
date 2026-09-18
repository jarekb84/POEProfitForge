/**
 * The "is this still profitable?" math: what a variant costs per item *right
 * now* against what its outcome tiers last sold for. Both sides carry their
 * observation dates because both rot independently.
 */
import type { Craft, Item, OutcomeTier, PriceSnapshot, Variant } from "@/domain/entities";
import { itemBaseCost } from "@/domain/entities";
import { ratio } from "@/domain/money";
import { projectVariantCost } from "@/features/variants/projectedCost";

export interface TierSpread {
  tier: OutcomeTier;
  /** Tier's last observed price in divines (frozen at observation). */
  priceDivine: number | undefined;
  observedAt: string | undefined;
  /** price / cost — the multiple the craft returns if the result lands in this tier. */
  multiple: number | undefined;
  marginDivine: number | undefined;
}

export interface VariantSpread {
  variant: Variant;
  costDivine: number;
  materialsDivine: number;
  baseDivine: number | undefined;
  /** Where the base figure came from. */
  baseSource: "estimate" | "recent batches" | "none";
  costObservedAt: string | undefined;
  missing: string[];
  tiers: TierSpread[];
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
  const tiers: TierSpread[] = craft.outcomeTiers.map((tier) => {
    const priceDivine = tier.observed?.price.divine;
    return {
      tier,
      priceDivine,
      observedAt: tier.observed?.at,
      multiple: priceDivine === undefined ? undefined : ratio(priceDivine, costDivine),
      marginDivine: priceDivine === undefined ? undefined : priceDivine - costDivine,
    };
  });
  return {
    variant,
    costDivine,
    materialsDivine: projected.materialsDivine,
    baseDivine,
    baseSource,
    costObservedAt: snapshot?.takenAt,
    missing: projected.missing,
    tiers,
  };
}
