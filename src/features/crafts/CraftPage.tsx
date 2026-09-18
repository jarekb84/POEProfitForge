import { useMemo } from "react";
import { href, navigate } from "@/app/router";
import type { Batch, Variant } from "@/domain/entities";
import { BatchTimes, VariantLabel } from "@/features/batches/BatchMeta";
import { createBatch, deleteBatch, useBatchesForCraft } from "@/features/batches/batch.repo";
import { ResearchTab } from "@/features/grading/ResearchTab";
import { useItemsForCraft } from "@/features/items/item.repo";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { ProfitabilityTab } from "@/features/profitability/ProfitabilityTab";
import { groupBy } from "@/features/summary/profit";
import { AddVariantButton, VariantCard } from "@/features/variants/VariantCard";
import { createVariant, useVariants } from "@/features/variants/variant.repo";
import { IconTrash } from "@/ui/icons";
import { ConfirmButton, InlineText } from "@/ui/inputs";
import { MoneyText } from "@/ui/money";
import { Empty, ListRow, Panel, Pill, Tabs } from "@/ui/primitives";
import { deleteCraft, updateCraft, useCraft } from "./craft.repo";
import { LinksBar } from "./LinksBar";

type Tab = "batches" | "variants" | "research" | "profit";
const TABS: Tab[] = ["batches", "variants", "research", "profit"];

export function CraftPage({ craftId, tab }: { craftId: string; tab?: string }) {
  const craft = useCraft(craftId);
  const variants = useVariants(craftId);
  const batches = useBatchesForCraft(craftId);
  const items = useItemsForCraft(craftId);
  const active: Tab = TABS.includes(tab as Tab) ? (tab as Tab) : "batches";

  const byBatch = useMemo(() => groupBy(items ?? [], (i) => i.batchId), [items]);
  const variantById = useMemo(() => new Map((variants ?? []).map((v) => [v.id, v])), [variants]);

  if (!craft) return <Empty title="Craft not found" />;

  const startBatch = async (variant: Variant) => {
    const b = await createBatch(craft.id, variant.id);
    navigate({ view: "batch", batchId: b.id });
  };

  const openBatches = (batches ?? []).filter((b) => b.stage !== "done");
  const doneBatches = (batches ?? []).filter((b) => b.stage === "done");

  return (
    <>
      <div className="row row--between" style={{ marginBottom: 6 }}>
        <div className="row" style={{ gap: 10 }}>
          <a href={href({ view: "crafts" })} className="subtle">
            Crafts
          </a>
          <span className="dim">/</span>
          <InlineText
            as="h1"
            value={craft.name}
            onCommit={(name) => updateCraft(craft.id, { name })}
            className="heading heading--xl"
          />
        </div>
        <div className="row">
          <PriceStrip />
          <ConfirmButton
            className="btn btn--ghost btn--sm btn--danger"
            title="Delete this craft and everything in it"
            onConfirm={async () => {
              await deleteCraft(craft.id);
              navigate({ view: "crafts" });
            }}
            confirmText="Delete everything?"
          >
            <IconTrash />
          </ConfirmButton>
        </div>
      </div>
      <div className="stack mb" style={{ gap: 4 }}>
        <LinksBar
          kind="base"
          links={craft.links}
          onChange={(links) => updateCraft(craft.id, { links })}
        />
        <LinksBar
          kind="research"
          links={craft.links}
          onChange={(links) => updateCraft(craft.id, { links })}
        />
      </div>

      <Tabs<Tab>
        value={active}
        onChange={(t) => navigate({ view: "craft", craftId, tab: t })}
        tabs={[
          { id: "batches", label: "Batches", count: openBatches.length },
          { id: "variants", label: "Variants", count: variants?.length },
          { id: "research", label: "Research & grading", count: craft.desiredMods.length },
          { id: "profit", label: "Still profitable?", count: craft.outcomeTiers.length },
        ]}
      />

      {active === "research" && <ResearchTab craft={craft} items={items ?? []} />}
      {active === "profit" && (
        <ProfitabilityTab craft={craft} variants={variants ?? []} items={items ?? []} />
      )}

      {active === "variants" && (
        <Panel flourish title="Variants">
          <div className="stack">
            {(variants ?? []).map((v) => (
              <VariantCard
                key={v.id}
                variant={v}
                onStartBatch={() => startBatch(v)}
                batchCount={(batches ?? []).filter((b) => b.variantId === v.id).length}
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
      )}

      {active === "batches" && (
        <Panel flourish title="Batches">
          {variants && variants.length === 0 && (
            <Empty title="Define a variant first">
              <a href={href({ view: "craft", craftId, tab: "variants" })}>Add a variant</a> with a
              material plan, then start a batch against it.
            </Empty>
          )}
          {variants && variants.length > 0 && (
            <div className="row row--wrap mb" style={{ gap: 6 }}>
              <span className="label">Start a batch:</span>
              {variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className="btn btn--sm"
                  onClick={() => startBatch(v)}
                >
                  {v.name}
                </button>
              ))}
            </div>
          )}
          <BatchList batches={openBatches} variantById={variantById} byBatch={byBatch} />
          {doneBatches.length > 0 && (
            <>
              <div className="label" style={{ margin: "14px 0 6px" }}>
                Closed
              </div>
              <BatchList batches={doneBatches} variantById={variantById} byBatch={byBatch} />
            </>
          )}
        </Panel>
      )}
    </>
  );
}

function BatchList({
  batches,
  variantById,
  byBatch,
}: {
  batches: Batch[];
  variantById: Map<string, Variant>;
  byBatch: ReturnType<typeof groupBy<string>>;
}) {
  if (batches.length === 0) return null;
  return (
    <div className="list">
      {batches.map((b) => {
        const p = byBatch.get(b.id);
        const stageTone =
          b.stage === "acquisition" ? "prefix" : b.stage === "crafting" ? "gold" : "muted";
        return (
          <ListRow
            key={b.id}
            onActivate={() => navigate({ view: "batch", batchId: b.id })}
            actions={
              <ConfirmButton
                className="btn btn--ghost btn--sm btn--icon btn--danger"
                title="Delete this batch and its items"
                confirmText="!"
                onConfirm={() => deleteBatch(b.id)}
              >
                <IconTrash />
              </ConfirmButton>
            }
          >
            <a
              className="lrow__title"
              href={href({ view: "batch", batchId: b.id })}
              style={{ color: "inherit" }}
            >
              Batch #{b.number}
              {b.label ? ` — ${b.label}` : ""}
            </a>
            <Pill tone={stageTone}>{b.stage}</Pill>
            <VariantLabel name={variantById.get(b.variantId)?.name} />
            <span className="lrow__meta">{p ? `${p.items} items · ${p.sold} sold` : "empty"}</span>
            <BatchTimes batch={b} />
            {p && p.cost > 0 && (
              <span className="lrow__meta">
                cost <MoneyText divine={p.cost} />
              </span>
            )}
            {p && p.sold > 0 && (
              <Pill tone={p.profit >= 0 ? "gain" : "loss"}>
                <MoneyText divine={p.profit} signed tone="none" />{" "}
                {p.profit >= 0 ? "Profit" : "Loss"}
              </Pill>
            )}
          </ListRow>
        );
      })}
    </div>
  );
}
