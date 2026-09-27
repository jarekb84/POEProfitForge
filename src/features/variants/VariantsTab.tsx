// The Variants tab: every way of executing the craft, one expandable row each.
import type { Batch, Craft, Variant } from "@/domain/entities";
import type { ProfitLine } from "@/features/summary/profit";
import { Empty, Panel } from "@/ui/primitives";
import { AddVariantButton, VariantCard } from "./VariantCard";
import { createVariant } from "./variant.repo";

export function VariantsTab({
  craft,
  variants,
  batches,
  byBatch,
  focus,
  onStartBatch,
}: {
  craft: Craft;
  variants: Variant[] | undefined;
  /** The viewed league's batches. */
  batches: Batch[];
  byBatch: Map<string, ProfitLine>;
  /** The variant a link pointed at: open and in view on arrival. */
  focus?: string;
  /** Absent while the lens is on another league. */
  onStartBatch: ((v: Variant) => void) | undefined;
}) {
  return (
    <Panel flourish title="Variants">
      <div className="stack">
        {(variants ?? []).map((v) => (
          <VariantCard
            key={v.id}
            craft={craft}
            variant={v}
            initiallyOpen={v.id === focus}
            onStartBatch={onStartBatch && (() => onStartBatch(v))}
            batches={batches.filter((b) => b.variantId === v.id)}
            byBatch={byBatch}
          />
        ))}
        {variants && variants.length === 0 && (
          <Empty title="No variants yet">
            A variant is one way of executing this craft: a material plan you apply per item.
          </Empty>
        )}
        <AddVariantButton onAdd={(name) => createVariant(craft.id, name)} />
      </div>
    </Panel>
  );
}
