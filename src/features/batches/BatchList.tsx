// Batch rows wherever batches are listed: number, stage, variant, items, cost, profit and what's projected.
import { useState } from "react";
import { href, navigate } from "@/app/router";
import type { Batch, Craft, Variant } from "@/domain/entities";
import { type ProfitLine, projectedProfit } from "@/features/summary/profit";
import { IconTrash } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyText } from "@/ui/money";
import { ListRow, Pill } from "@/ui/primitives";
import { VirtualList } from "@/ui/VirtualList";
import { BatchTimes, VariantLabel } from "./BatchMeta";
import { deleteBatch } from "./batch.repo";

/**
 * One row per batch — number, stage, variant, items, cost, profit — the
 * same wherever batches are listed: the Batches page, the craft's Batches
 * tab and inside a variant's card.
 */
const batchKey = (b: Batch) => b.id;

export function BatchLists({
  batches,
  variantById,
  byBatch,
  showVariant = true,
  foldClosed = false,
}: {
  batches: Batch[];
  variantById: Map<string, Variant>;
  /** Profit line per batch id. */
  byBatch: Map<string, ProfitLine>;
  /** Off inside a variant's own card, where the name is already the heading. */
  showVariant?: boolean;
  /** Open batches always; closed ones behind a "Show N closed" toggle. */
  foldClosed?: boolean;
}) {
  const [showClosed, setShowClosed] = useState(!foldClosed);
  const open = batches.filter((b) => b.stage !== "done");
  const done = batches.filter((b) => b.stage === "done");
  const list = { variantById, byBatch, showVariant };
  return (
    <>
      <BatchList batches={open} {...list} />
      {done.length > 0 &&
        (foldClosed ? (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            style={{ alignSelf: "flex-start", marginTop: open.length > 0 ? 6 : 0 }}
            onClick={() => setShowClosed((s) => !s)}
            aria-expanded={showClosed}
          >
            {showClosed ? "Hide closed" : `Show ${done.length} closed`}
          </button>
        ) : (
          <div className="label" style={{ margin: "14px 0 6px" }}>
            Closed
          </div>
        ))}
      {done.length > 0 && showClosed && <BatchList batches={done} {...list} />}
    </>
  );
}

export function BatchList({
  batches,
  variantById,
  byBatch,
  showVariant,
  craftById,
}: {
  batches: Batch[];
  variantById: Map<string, Variant>;
  byBatch: Map<string, ProfitLine>;
  showVariant: boolean;
  /** The craft's name on each row, where batches of several crafts share one list. */
  craftById?: Map<string, Craft>;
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
              {craftById && <span className="subtle">{craftById.get(b.craftId)?.name} · </span>}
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
            {p && <ProjectedPill line={p} />}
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

/**
 * Where the batch lands if its priced stock sells at the asking prices:
 * plain, not green, since none of it is earned yet.
 */
function ProjectedPill({ line }: { line: ProfitLine }) {
  const projected = projectedProfit(line);
  if (projected === undefined) return null;
  const unpriced = line.unsold - line.priced;
  return (
    <Pill
      tone="muted"
      title={`If the ${line.priced} unsold item${line.priced === 1 ? "" : "s"} with an asking price sell at it${unpriced > 0 ? `; the ${unpriced} without one count as nothing` : ""}. A ceiling: prices slide the longer stock waits.`}
    >
      <MoneyText divine={projected} signed tone="none" /> projected
    </Pill>
  );
}
