// The crafting stage's price panel: the rates every material click freezes at, refreshed deliberately.
import { useState } from "react";
import type { Batch, PriceSnapshot } from "@/domain/entities";
import type { CurrencyName } from "@/domain/money";
import { refreshMarketSnapshot } from "@/features/prices/market";
import { AnchorPills, materialsOf, PriceChip } from "@/features/prices/PriceStrip";
import { RateEditor } from "@/features/prices/RateEditor";
import { IconRefresh } from "@/ui/icons";
import { Panel } from "@/ui/primitives";
import { useGuarded } from "@/ui/toast";
import { updateBatch } from "./batch.repo";

/**
 * "Craft-time prices": the anchors and the variant's materials at the
 * batch's craft-time snapshot. Refresh pulls the market into a new one;
 * applications already made keep the price they froze at.
 */
export function CraftTimePrices({
  batch,
  snapshot,
  materials,
}: {
  batch: Batch;
  snapshot: PriceSnapshot | undefined;
  /** The variant's planned materials, in plan order. */
  materials: CurrencyName[];
}) {
  const guarded = useGuarded();
  const [editingRates, setEditingRates] = useState(false);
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
      </div>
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
