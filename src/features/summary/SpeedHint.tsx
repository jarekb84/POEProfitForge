// The quiet mark on an item that sold far quicker or slower than its craft usually does, or waits too long; the flags behind it.
import { useMemo } from "react";
import type { Batch, Item } from "@/domain/entities";
import { useAllBatches } from "@/features/batches/batch.repo";
import { useAllItems } from "@/features/items/item.repo";
import { IconBolt, IconHourglass } from "@/ui/icons";
import { durationText } from "@/ui/time";
import { type SpeedFlag, type SpeedKind, saleSpeedFlags } from "./saleSpeed";

const NONE = new Map<string, SpeedFlag>();
let cache: { items: Item[]; batches: Batch[]; flags: Map<string, SpeedFlag> } | undefined;

/**
 * Every flagged item in every league, by id. Worked out once per change to
 * the items or batches and shared: each row that asks gets the same map.
 */
export function useSaleSpeed(): Map<string, SpeedFlag> {
  const items = useAllItems();
  const batches = useAllBatches();
  return useMemo(() => {
    if (!items || !batches) return NONE;
    if (cache?.items === items && cache.batches === batches) return cache.flags;
    const league = new Map(batches.map((b) => [b.id, b.league]));
    const flags = saleSpeedFlags(items, (it) => league.get(it.batchId));
    cache = { items, batches, flags };
    return flags;
  }, [items, batches]);
}

/** What the flag means, and what to do about it. */
function speedHintText(f: SpeedFlag): string {
  const took = durationText(f.days);
  const usual =
    f.usual !== undefined
      ? `this craft's usual ${durationText(f.usual)} (median of ${f.sales} sales)`
      : undefined;
  if (f.kind === "quick") {
    return `Sold in ${took}, ${usual ? `a quarter or less of ${usual}` : "within the hour"}. Worth a second look: priced too low, or a combination some build wants more than it was priced for?`;
  }
  if (f.kind === "stale") {
    const against = usual ? `three times or more ${usual}` : "three days or more";
    return `Unsold for ${took}, ${against}. The small daily cuts aren't reaching the market: worth a bigger one.`;
  }
  return `Took ${took} to sell, three times or more ${usual}. Was it priced above where the market is?`;
}

/** Each kind's mark: a bolt for a quick sale, an hourglass for a slow one or stale stock. */
export const SPEED_ICON: Record<SpeedKind, typeof IconBolt> = {
  quick: IconBolt,
  slow: IconHourglass,
  stale: IconHourglass,
};

/** The kind's mark beside the item; the hover explains. Nothing otherwise. */
export function SpeedHint({ item }: { item: Item }) {
  const flag = useSaleSpeed().get(item.id);
  if (!flag) return null;
  const Icon = SPEED_ICON[flag.kind];
  return (
    <span className={`speed-hint speed-hint--${flag.kind}`} title={speedHintText(flag)}>
      <Icon width={14} height={14} />
    </span>
  );
}
