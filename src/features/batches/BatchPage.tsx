// One batch: its header (stage, variant, cost, sales, profit, projection), notes, and the stage at hand.

import { useMemo } from "react";
import { href, navigate } from "@/app/router";
import type { Batch, Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { basesPaid } from "@/domain/item";
import { useCraft } from "@/features/crafts/craft.repo";
import { ImportSalesButton } from "@/features/inventory/ImportSalesButton";
import { useItemsInBatch } from "@/features/items/item.repo";
import { useLeagueView } from "@/features/league/lens";
import { batchSections, planQuantities } from "@/features/prices/conversion";
import { type ToolboxPage, useToolboxPage } from "@/features/prices/toolboxPage";
import { PricingStage } from "@/features/pricing/panels/PricingStage";
import { usePriceNow } from "@/features/repricing/useSlide";
import { summarize } from "@/features/summary/profit";
import { useAllVariants, useVariant } from "@/features/variants/variant.repo";
import { IconTrash } from "@/ui/icons";
import { ConfirmButton, InlineText, NotesField } from "@/ui/inputs";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { Empty, Pill } from "@/ui/primitives";
import { AcquisitionStage } from "./AcquisitionStage";
import { BatchTimes, StagePill } from "./BatchMeta";
import { deleteBatch, updateBatch, useBatch } from "./batch.repo";
import { CraftingStage } from "./CraftingStage";
import { batchOneOffs } from "./materialSlots";
import { ProjectedPill } from "./ProjectedPill";
import { VariantPicker } from "./VariantPicker";

export function BatchPage({ batchId }: { batchId: string }) {
  const batch = useBatch(batchId);
  const craft = useCraft(batch?.craftId);
  const variant = useVariant(batch?.variantId);
  const items = useItemsInBatch(batchId);
  useBatchToolbox(batch, variant, items);

  if (!batch || !craft || !variant || !items) return <Empty title="Loading…" />;

  return (
    <>
      <Header batch={batch} craft={craft} variant={variant} items={items} />
      <div className="mb" style={{ marginTop: -6 }}>
        <NotesField
          value={batch.notes}
          onCommit={(notes) => updateBatch(batch.id, { notes })}
          placeholder="How this run went — what hit, what it cost, what you'd do differently…"
        />
      </div>
      {batch.stage === "acquisition" ? (
        <AcquisitionStage batch={batch} craft={craft} variant={variant} items={items} />
      ) : batch.stage === "pricing" ? (
        <PricingStage batch={batch} craft={craft} items={items} />
      ) : (
        <CraftingStage batch={batch} craft={craft} variant={variant} items={items} />
      )}
    </>
  );
}

/**
 * The batch's own toolbox sections: its variant, its one-offs, the craft's
 * other variants, all at the batch's craft-time rates (the newest of its
 * league before crafting starts).
 */
function useBatchToolbox(
  batch: Batch | undefined,
  variant: Variant | undefined,
  items: Item[] | undefined,
): void {
  const variants = useAllVariants();
  const page = useMemo((): ToolboxPage | undefined => {
    if (!batch || !variant) return undefined;
    const planned = [...variant.standard, ...variant.situational].map((e) => e.currency);
    const others = (variants ?? []).filter(
      (v) => v.craftId === batch.craftId && v.id !== variant.id && !v.archived,
    );
    return {
      sections: batchSections(variant, batchOneOffs(items ?? [], planned), others),
      quantities: planQuantities([variant, ...others]),
      snapshotId: batch.craftSnapshotId,
      league: batch.league,
    };
  }, [batch, variant, variants, items]);
  useToolboxPage(page);
}

function Header({
  batch,
  craft,
  variant,
  items,
}: {
  batch: Batch;
  craft: Craft;
  variant: Variant;
  items: Item[];
}) {
  const priceNow = usePriceNow();
  const totals = useMemo(() => summarize(items, priceNow), [items, priceNow]);
  // All paid in one currency: their exact sum, as paid.
  const paid = useMemo(() => basesPaid(items), [items]);
  const view = useLeagueView();
  return (
    <div className="row row--between row--wrap" style={{ marginBottom: 14 }}>
      <div className="row" style={{ gap: 10 }}>
        <a href={href({ view: "craft", craftId: craft.id })} className="subtle">
          {craft.name}
        </a>
        <span className="dim">/</span>
        <h1 className="heading heading--xl" style={{ whiteSpace: "nowrap" }}>
          Batch #{batch.number}
        </h1>
        <InlineText
          value={batch.label ?? ""}
          placeholder="label"
          onCommit={(label) => updateBatch(batch.id, { label })}
          className="subtle"
        />
        <StagePill stage={batch.stage} />
        <VariantPicker batch={batch} craft={craft} variant={variant} />
        {view.selected !== undefined && batch.league !== view.selected && (
          <Pill
            tone="warn"
            title={`This batch belongs to ${batch.league}; its figures are in that league's divines. ${view.selected} is selected.`}
          >
            {batch.league}
          </Pill>
        )}
        <BatchTimes batch={batch} />
      </div>
      <div className="row" style={{ gap: 14 }}>
        <span className="subtle">
          {totals.items} item{totals.items === 1 ? "" : "s"}
          {totals.scrapped > 0 && (
            <span className="dim" title="Vendored for gold; their cost stays in the batch">
              {" "}
              · {totals.scrapped} scrapped
            </span>
          )}
        </span>
        <span className="subtle" title="Base spend (frozen at purchase)">
          bases{" "}
          {paid ? (
            <MoneyAsPaid money={{ ...paid, divine: totals.baseCost }} />
          ) : (
            <MoneyText divine={totals.baseCost} />
          )}
        </span>
        {batch.stage !== "acquisition" && (
          <span className="subtle" title="Materials (frozen at application)">
            materials <MoneyText divine={totals.craftCost} />
          </span>
        )}
        {batch.stage !== "acquisition" && (
          <span className="subtle" title="Total cost">
            total <MoneyText divine={totals.cost} size="lg" />
          </span>
        )}
        {totals.sold > 0 && (
          <span className="subtle" title="Sales (frozen at sale time)">
            sold <MoneyText divine={totals.revenue} />
          </span>
        )}
        {(totals.sold > 0 || totals.scrapped > 0) && (
          <Pill
            tone={totals.profit >= 0 ? "gain" : "loss"}
            title="Sales less every cost in the batch, sold or not"
          >
            <MoneyText divine={totals.profit} signed tone="none" />{" "}
            {totals.profit >= 0 ? "profit" : "loss"}
          </Pill>
        )}
        <ProjectedPill line={totals} />
        <ImportSalesButton />
        <ConfirmButton
          className="btn btn--ghost btn--sm btn--danger"
          title="Delete this batch and its items"
          confirmText="Delete batch?"
          onConfirm={async () => {
            await deleteBatch(batch.id);
            navigate({ view: "craft", craftId: craft.id });
          }}
        >
          <IconTrash />
        </ConfirmButton>
      </div>
    </div>
  );
}
