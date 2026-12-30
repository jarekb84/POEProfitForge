// The user's own sales that speak for a build, scored by its weights as they are now: this league's, or every league's.
import { useMemo } from "react";
import type { Batch, Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { displayName, type ParsedItem } from "@/domain/item-text/types";
import { kept } from "@/domain/kept";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useAllItems } from "@/features/items/item.repo";
import { useLeague } from "@/features/settings/settings.repo";
import { useAllVariants } from "@/features/variants/variant.repo";
import { useKnowledge } from "@/knowledge/ready";
import { scoreItem, type WeightedBuild } from "./score";

export interface OwnSale {
  id: string;
  name: string;
  score: number;
  divine: number;
  batchId: string;
  league: string;
  item: ParsedItem;
}

const NONE: OwnSale[] = [];

/** In the selected league. */
export function useOwnSales(craft: Craft, build: WeightedBuild | undefined): OwnSale[] {
  const league = useLeague();
  const all = useEverySale(craft, build);
  return useMemo(() => all.filter((s) => s.league === league), [all, league]);
}

export function useEverySale(craft: Craft, build: WeightedBuild | undefined): OwnSale[] {
  const ready = useKnowledge();
  const items = useAllItems();
  const batches = useAllBatches();
  const variants = useAllVariants();
  if (!ready || !build || !items || !batches || !variants) return NONE;
  return salesOf(items, batches, variants, craft.id, build);
}

const salesOf = kept(
  (
    items: readonly Item[],
    batches: readonly Batch[],
    variants: readonly Variant[],
    ofCraft: string,
    build: WeightedBuild,
  ): OwnSale[] => {
    const leagues = new Map(batches.map((b) => [b.id, b.league]));
    // Made for another build: another kind of item.
    const elsewhere = new Set(
      variants.filter((v) => v.buildId && v.buildId !== build.id).map((v) => v.id),
    );
    return items.flatMap(({ id, craftId, batchId, variantId, result, sale }): OwnSale[] => {
      const league = leagues.get(batchId);
      if (craftId !== ofCraft || !result || !sale || !league || elsewhere.has(variantId)) return [];
      return [
        {
          id,
          name: displayName(result),
          score: scoreItem(result, build).score,
          divine: sale.price.divine,
          batchId,
          league,
          item: result,
        },
      ];
    });
  },
);
