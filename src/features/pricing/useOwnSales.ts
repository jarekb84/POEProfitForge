// The user's own sales in the selected league that speak for a build, scored by its weights as they are now.
import { useMemo } from "react";
import type { Craft } from "@/domain/craft";
import { displayName, type ParsedItem } from "@/domain/item-text/types";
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
  item: ParsedItem;
}

const NONE: OwnSale[] = [];

export function useOwnSales(craft: Craft, build: WeightedBuild | undefined): OwnSale[] {
  const ready = useKnowledge();
  const league = useLeague();
  const items = useAllItems();
  const batches = useAllBatches();
  const variants = useAllVariants();
  return useMemo(() => {
    if (!ready || !build || !items || !batches || !variants) return NONE;
    const here = new Set(batches.filter((b) => b.league === league).map((b) => b.id));
    // Made for another build: another kind of item.
    const elsewhere = new Set(
      variants.filter((v) => v.buildId && v.buildId !== build.id).map((v) => v.id),
    );
    return items.flatMap(({ id, craftId, batchId, variantId, result, sale }): OwnSale[] =>
      craftId === craft.id && result && sale && here.has(batchId) && !elsewhere.has(variantId)
        ? [
            {
              id,
              name: displayName(result),
              score: scoreItem(result, build).score,
              divine: sale.price.divine,
              item: result,
            },
          ]
        : [],
    );
  }, [ready, league, items, batches, variants, craft.id, build]);
}
