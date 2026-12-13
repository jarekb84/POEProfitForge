import { useMemo } from "react";
import { href, navigate } from "@/app/router";
import type { Batch, Craft, Item, Variant } from "@/domain/entities";
import { basesPaid } from "@/domain/item";
import { useCraft } from "@/features/crafts/craft.repo";
import { useItemsInBatch } from "@/features/items/item.repo";
import { useLeagueView } from "@/features/league/lens";
import { summarize } from "@/features/summary/profit";
import { useVariant } from "@/features/variants/variant.repo";
import { IconTrash } from "@/ui/icons";
import { ConfirmButton, InlineText, NotesField } from "@/ui/inputs";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { Empty, Pill } from "@/ui/primitives";
import { AcquisitionStage } from "./AcquisitionStage";
import { BatchTimes, VariantLabel } from "./BatchMeta";
import { BatchToolbox } from "./BatchToolbox";
import { deleteBatch, updateBatch, useBatch } from "./batch.repo";
import { CraftingStage } from "./CraftingStage";

export function BatchPage({ batchId }: { batchId: string }) {
  const batch = useBatch(batchId);
  const craft = useCraft(batch?.craftId);
  const variant = useVariant(batch?.variantId);
  const items = useItemsInBatch(batchId);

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
      <div className="with-toolbox">
        <div className="with-toolbox__main">
          {batch.stage === "acquisition" ? (
            <AcquisitionStage batch={batch} craft={craft} variant={variant} items={items} />
          ) : (
            <CraftingStage batch={batch} craft={craft} variant={variant} items={items} />
          )}
        </div>
        <BatchToolbox batch={batch} variant={variant} items={items} />
      </div>
    </>
  );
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
  const totals = useMemo(() => summarize(items), [items]);
  // All paid in one currency: their exact sum, as paid.
  const paid = useMemo(() => basesPaid(items), [items]);
  const view = useLeagueView();
  const stageTone =
    batch.stage === "acquisition" ? "prefix" : batch.stage === "crafting" ? "gold" : "muted";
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
        <Pill tone={stageTone}>{batch.stage}</Pill>
        <VariantLabel name={variant.name} />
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
