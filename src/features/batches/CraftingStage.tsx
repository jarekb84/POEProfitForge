import { useCallback, useMemo, useState } from "react";
import { href } from "@/app/router";
import type { Batch, Craft, Item, Variant } from "@/domain/entities";
import { itemActive } from "@/domain/item";
import { displayName } from "@/domain/item-text/types";
import { addBaseItem, applyPlanToItems } from "@/features/items/item.repo";
import { listedMoney } from "@/features/items/listing";
import { refreshMarketSnapshot } from "@/features/prices/market";
import { AnchorPills, materialsOf, PriceChip } from "@/features/prices/PriceStrip";
import { RateEditor } from "@/features/prices/RateEditor";
import { useLatestSnapshot, useSnapshot } from "@/features/prices/snapshot.repo";
import { IconRefresh } from "@/ui/icons";
import { PasteBox } from "@/ui/paste";
import { Empty, Panel, Tabs } from "@/ui/primitives";
import { useGuarded, useToast } from "@/ui/toast";
import { VirtualList } from "@/ui/VirtualList";
import { setBatchStage, updateBatch } from "./batch.repo";
import { CraftRow } from "./CraftRow";
import { batchOneOffs } from "./materialSlots";
import { useResultPaste } from "./useResultPaste";

type ItemFilter = "active" | "sold" | "scrapped" | "all";

const itemKey = (it: Item) => it.id;

/** Applying materials and capturing results; also where a closed batch is read back. */
export function CraftingStage({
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
  const craftSnap = useSnapshot(batch.craftSnapshotId);
  const league = batch.league;
  const latest = useLatestSnapshot(league);
  // Materials price at the batch's craft-time rates; a base bought mid-craft
  // is a purchase like any other, frozen at the newest rates there are.
  const snapshot = craftSnap ?? latest;
  const purchaseSnapshot = latest ?? craftSnap;
  const toast = useToast();
  const guarded = useGuarded();
  // One expanded row at a time; a fresh paste opens its own.
  const [openId, setOpenId] = useState<string>();
  const [focusPriceId, setFocusPriceId] = useState<string>();
  const [editingRates, setEditingRates] = useState(false);
  const [busy, setBusy] = useState(false);
  // Sold and scrapped rows step aside: the resting list is what is still being worked on.
  const [filter, setFilter] = useState<ItemFilter>("active");
  const counts = useMemo(
    () => ({
      active: items.filter(itemActive).length,
      sold: items.filter((i) => i.sale).length,
      scrapped: items.filter((i) => i.scrapped).length,
      all: items.length,
    }),
    [items],
  );
  const shownItems = useMemo(
    () =>
      items.filter((i) =>
        filter === "all"
          ? true
          : filter === "sold"
            ? !!i.sale
            : filter === "scrapped"
              ? !!i.scrapped
              : itemActive(i),
      ),
    [items, filter],
  );

  const materials = useMemo(
    () => [...new Set([...variant.standard, ...variant.situational].map((s) => s.currency))],
    [variant],
  );
  const oneOffs = useMemo(() => batchOneOffs(items, materials), [items, materials]);

  // Show what just landed: open only this row and bring it into view.
  const [reveal, setReveal] = useState<string>();
  const showRow = useCallback((id: string) => {
    setOpenId(id);
    setReveal(id);
  }, []);

  const readOnly = batch.stage === "done";
  const { armedId, unmatched, pending, onPaste, pasteResultFor, cancel } = useResultPaste({
    items,
    craft,
    variant,
    readOnly,
    onCaptured: showRow,
  });
  const armedItem = armedId ? items.find((i) => i.id === armedId) : undefined;

  // The unmatched paste was a purchase, not a result: record it as a fresh base.
  // Its price is edited in the row that opens, same cell as the acquisition stage.
  const addUnmatchedAsBase = async () => {
    if (!unmatched) return;
    const item = await addBaseItem({
      batchId: batch.id,
      variantId: variant.id,
      craftId: craft.id,
      base: unmatched.parsed,
      price: listedMoney(unmatched.parsed),
      snapshot: purchaseSnapshot,
    });
    cancel();
    setFilter("active");
    setFocusPriceId(item.id);
    showRow(item.id);
  };

  const refreshCraftRates = async () => {
    setBusy(true);
    await guarded(async () => {
      const s = await refreshMarketSnapshot(league);
      await updateBatch(batch.id, { craftSnapshotId: s.id });
    }, "Craft-time prices refreshed. Existing applications keep their frozen cost.");
    setBusy(false);
  };

  const applyAll = async (onlyUntouched: boolean) => {
    if (!snapshot) return toast.error("No craft-time prices.");
    const targets = items.filter(
      (i) => itemActive(i) && (!onlyUntouched || i.applications.length === 0),
    );
    await guarded(async () => {
      const n = await applyPlanToItems(
        targets.map((i) => i.id),
        variant.standard,
        snapshot,
      );
      toast.notify(`Applied the standard plan to ${n} item${n === 1 ? "" : "s"}.`);
    });
  };

  const active = items.filter(itemActive);
  const untouched = active.filter((i) => i.applications.length === 0).length;
  const allCaptured = active.length > 0 && active.every((i) => i.result);

  return (
    <>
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

      <Panel
        flourish
        title="Craft"
        right={
          <div className="row">
            {!readOnly && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => applyAll(false)}
                disabled={variant.standard.length === 0 || active.length === 0}
                title="Apply the variant's standard material plan to every item still in play"
              >
                Apply plan to all {active.length}
              </button>
            )}
            {!readOnly && untouched > 0 && untouched < active.length && (
              <button type="button" className="btn" onClick={() => applyAll(true)}>
                Apply to {untouched} untouched
              </button>
            )}
            {batch.stage === "crafting" && (
              <button
                type="button"
                className="btn"
                onClick={() => setBatchStage(batch.id, "done")}
                title={
                  allCaptured
                    ? "Close the batch; items stay in inventory until sold"
                    : "Some items have no result yet"
                }
              >
                Close batch
              </button>
            )}
            {batch.stage === "done" && (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setBatchStage(batch.id, "crafting")}
              >
                Reopen
              </button>
            )}
          </div>
        }
      >
        {readOnly && (
          <div className="subtle mb" style={{ fontSize: 12.5 }}>
            This batch is closed — read-only. Reopen it to paste results or apply materials.
          </div>
        )}
        {!readOnly && (
          <div className="mb" id="batch-paste">
            <PasteBox onItemText={onPaste} active={pending}>
              {armedId ? (
                <span>
                  Paste the crafted result for{" "}
                  <b>{armedItem ? displayName(armedItem.result ?? armedItem.base) : "?"}</b>… (Esc
                  to cancel)
                </span>
              ) : unmatched ? (
                <span className="row row--wrap" style={{ gap: 8 }}>
                  <span>
                    {unmatched.why} Click “Paste result” on the right row, or add{" "}
                    <b>{displayName(unmatched.parsed)}</b> as a new base.
                  </span>
                  <button
                    type="button"
                    className="btn btn--sm btn--primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      void addUnmatchedAsBase();
                    }}
                    title="Record it as a base bought for this batch; type what you paid in the row that opens"
                  >
                    Add as new base
                  </button>
                  <span className="dim">(Esc to cancel)</span>
                </span>
              ) : (
                <span>
                  Paste a crafted result anywhere — it is matched to its base by base type, item
                  level, implicit roll and the modifiers (with their rolls) it kept.
                </span>
              )}
            </PasteBox>
          </div>
        )}
        {!readOnly && variant.standard.length === 0 && (
          <div className="warn mb" style={{ fontSize: 12 }}>
            This variant has no standard material plan.{" "}
            <a href={href({ view: "craft", craftId: craft.id, tab: "variants" })}>Define one</a> to
            enable bulk apply.
          </div>
        )}
        {counts.all > counts.active && (
          <Tabs<ItemFilter>
            value={filter}
            onChange={setFilter}
            tabs={[
              { id: "active", label: "In play", count: counts.active },
              ...(counts.sold > 0
                ? [{ id: "sold" as const, label: "Sold", count: counts.sold }]
                : []),
              ...(counts.scrapped > 0
                ? [{ id: "scrapped" as const, label: "Scrapped", count: counts.scrapped }]
                : []),
              { id: "all", label: "All", count: counts.all },
            ]}
          />
        )}
        {shownItems.length === 0 && <Empty title="Nothing here" />}
        <VirtualList
          items={shownItems}
          getKey={itemKey}
          estimateSize={44}
          gap={4}
          reveal={reveal}
          onRevealed={() => setReveal(undefined)}
          renderItem={(it) => (
            <CraftRow
              item={it}
              variant={variant}
              snapshot={snapshot}
              purchaseSnapshot={purchaseSnapshot}
              oneOffs={oneOffs}
              armed={armedId === it.id}
              onArm={() => void pasteResultFor(it)}
              open={openId === it.id}
              onToggle={() => setOpenId((o) => (o === it.id ? undefined : it.id))}
              readOnly={readOnly}
              focusPrice={focusPriceId === it.id}
              onPriceFocused={() => setFocusPriceId(undefined)}
            />
          )}
        />
      </Panel>
    </>
  );
}
