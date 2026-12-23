// The crafting stage's price panel: the rates every material click freezes at, and the variant's materials.
import { useState } from "react";
import type { Batch } from "@/domain/batch";
import type { Variant } from "@/domain/craft";
import type { CurrencyName } from "@/domain/money";
import type { PriceSnapshot } from "@/domain/snapshot";
import { refreshMarketSnapshot } from "@/features/prices/market";
import { AnchorPills, materialsOf, PriceChip } from "@/features/prices/PriceStrip";
import { RateEditor } from "@/features/prices/RateEditor";
import { VariantPlans } from "@/features/variants/PlanEditor";
import { addSituational } from "@/features/variants/variant.repo";
import { IconPlus, IconRefresh } from "@/ui/icons";
import { Panel } from "@/ui/primitives";
import { useGuarded } from "@/ui/toast";
import { updateBatch } from "./batch.repo";

/**
 * "Craft-time prices": the anchors and the variant's materials at the
 * batch's craft-time snapshot. Refresh pulls the market into a new one;
 * applications already made keep the price they froze at.
 *
 * Also where the variant's plan changes without leaving the batch: the
 * one-offs its items took sit after the planned materials, each a click
 * from joining the variant's situational list, and "Materials" opens both
 * lists for editing. Either changes the variant, so every batch of it.
 */
export function CraftTimePrices({
  batch,
  variant,
  snapshot,
  materials,
  oneOffs,
  readOnly,
}: {
  batch: Batch;
  variant: Variant;
  snapshot: PriceSnapshot | undefined;
  /** The variant's planned materials, in plan order. */
  materials: CurrencyName[];
  /** What the batch's items took outside the plan, newest first. */
  oneOffs: CurrencyName[];
  readOnly: boolean;
}) {
  const guarded = useGuarded();
  const [editingRates, setEditingRates] = useState(false);
  const [editingPlan, setEditingPlan] = useState(false);
  const [busy, setBusy] = useState(false);
  const league = batch.league;

  const refreshCraftRates = async () => {
    setBusy(true);
    await guarded(async () => {
      const s = await refreshMarketSnapshot(league);
      await updateBatch(batch.id, { craftSnapshotId: s.id });
    }, "Craft-time prices refreshed. Existing applications keep their frozen cost.");
    setBusy(false);
  };

  return (
    <Panel
      title="Craft-time prices"
      right={
        <div className="row">
          <span className="kbd-hint">
            {snapshot
              ? `${snapshot.source} · ${new Date(snapshot.takenAt).toLocaleString()}`
              : "none"}
          </span>
          {!readOnly && (
            <button
              type="button"
              className={`btn btn--sm ${editingPlan ? "btn--primary" : "btn--ghost"}`}
              onClick={() => setEditingPlan((e) => !e)}
              title={`Edit ${variant.name}'s standard and situational materials — for every batch of it`}
            >
              Materials
            </button>
          )}
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={() => setEditingRates((e) => !e)}
          >
            Edit
          </button>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={refreshCraftRates}
            disabled={busy}
          >
            <IconRefresh /> Refresh
          </button>
        </div>
      }
    >
      <div className="row row--wrap" style={{ gap: 8 }}>
        <AnchorPills snapshot={snapshot} onClick={() => setEditingRates(true)} />
        {materialsOf(materials).map((c) => (
          <PriceChip
            key={c}
            currency={c}
            snapshot={snapshot}
            onClick={() => setEditingRates(true)}
          />
        ))}
        {oneOffs.length > 0 && (
          <span className="label" style={{ marginLeft: 6 }} title="Used on items here, not planned">
            one-offs
          </span>
        )}
        {oneOffs.map((c) => (
          <span key={c} className="row" style={{ gap: 0 }}>
            <PriceChip currency={c} snapshot={snapshot} onClick={() => setEditingRates(true)} />
            {!readOnly && (
              <button
                type="button"
                className="btn btn--sm btn--ghost btn--icon"
                title={`Add ${c} to ${variant.name}'s situational materials: a slot on every row of its batches`}
                aria-label={`Add ${c} to the variant`}
                onClick={() => guarded(() => addSituational(variant.id, c))}
              >
                <IconPlus />
              </button>
            )}
          </span>
        ))}
      </div>
      {editingPlan && !readOnly && (
        <div className="mt">
          <VariantPlans variant={variant} rates={snapshot?.rates} />
        </div>
      )}
      {editingRates && (
        <div className="mt">
          <RateEditor
            materials={materials}
            snapshot={snapshot}
            league={league}
            onClose={() => setEditingRates(false)}
            onCommitted={(s) => updateBatch(batch.id, { craftSnapshotId: s.id })}
          />
        </div>
      )}
    </Panel>
  );
}
