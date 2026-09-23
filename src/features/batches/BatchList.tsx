import { href, navigate } from "@/app/router";
import type { Batch, Variant } from "@/domain/entities";
import type { ProfitLine } from "@/features/summary/profit";
import { IconTrash } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyText } from "@/ui/money";
import { ListRow, Pill } from "@/ui/primitives";
import { VirtualList } from "@/ui/VirtualList";
import { BatchTimes, VariantLabel } from "./BatchMeta";
import { deleteBatch } from "./batch.repo";

/**
 * One row per batch — number, stage, variant, items, cost, profit — the
 * same wherever batches are listed: the craft's Batches tab and, on
 * request, inside a variant's card.
 */
const batchKey = (b: Batch) => b.id;

export function BatchLists({
  batches,
  variantById,
  byBatch,
  showVariant = true,
}: {
  batches: Batch[];
  variantById: Map<string, Variant>;
  /** Profit line per batch id. */
  byBatch: Map<string, ProfitLine>;
  /** Off inside a variant's own card, where the name is already the heading. */
  showVariant?: boolean;
}) {
  const open = batches.filter((b) => b.stage !== "done");
  const done = batches.filter((b) => b.stage === "done");
  return (
    <>
      <BatchList
        batches={open}
        variantById={variantById}
        byBatch={byBatch}
        showVariant={showVariant}
      />
      {done.length > 0 && (
        <>
          <div className="label" style={{ margin: "14px 0 6px" }}>
            Closed
          </div>
          <BatchList
            batches={done}
            variantById={variantById}
            byBatch={byBatch}
            showVariant={showVariant}
          />
        </>
      )}
    </>
  );
}

function BatchList({
  batches,
  variantById,
  byBatch,
  showVariant,
}: {
  batches: Batch[];
  variantById: Map<string, Variant>;
  byBatch: Map<string, ProfitLine>;
  showVariant: boolean;
}) {
  if (batches.length === 0) return null;
  return (
    <VirtualList
      items={batches}
      getKey={batchKey}
      estimateSize={40}
      gap={4}
      renderItem={(b) => {
        const p = byBatch.get(b.id);
        const stageTone =
          b.stage === "acquisition" ? "prefix" : b.stage === "crafting" ? "gold" : "muted";
        return (
          <ListRow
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
            {showVariant && <VariantLabel name={variantById.get(b.variantId)?.name} />}
            <span className="lrow__meta">
              {p
                ? `${p.items} items · ${p.sold} sold${p.scrapped > 0 ? ` · ${p.scrapped} scrapped` : ""}`
                : "empty"}
            </span>
            <BatchTimes batch={b} />
            {p && p.cost > 0 && (
              <span className="lrow__meta">
                cost <MoneyText divine={p.cost} />
              </span>
            )}
            {p && (p.sold > 0 || p.scrapped > 0) && (
              <Pill tone={p.profit >= 0 ? "gain" : "loss"}>
                <MoneyText divine={p.profit} signed tone="none" />{" "}
                {p.profit >= 0 ? "Profit" : "Loss"}
              </Pill>
            )}
            {b.notes && (
              <span className="lrow__meta dim" title={b.notes}>
                notes
              </span>
            )}
          </ListRow>
        );
      }}
    />
  );
}
