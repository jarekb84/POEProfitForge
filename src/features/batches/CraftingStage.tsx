// A batch's crafting stage: materials onto items, results pasted back, by one item or in bulk.
import { useCallback, useMemo, useState } from "react";
import { href } from "@/app/router";
import type { Batch, Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { itemActive } from "@/domain/item";
import { displayName, type ParsedItem } from "@/domain/item-text/types";
import { addBaseItem, applyPlanToItems } from "@/features/items/item.repo";
import { listedMoney } from "@/features/items/listing";
import { useLatestSnapshot, useSnapshot } from "@/features/prices/snapshot.repo";
import { IconArrowRight, IconPlus } from "@/ui/icons";
import { PasteBox } from "@/ui/paste";
import { Empty, Panel, Tabs } from "@/ui/primitives";
import { useGuarded, useToast } from "@/ui/toast";
import { VirtualList } from "@/ui/VirtualList";
import { setBatchStage } from "./batch.repo";
import { CraftColumns } from "./CraftColumns";
import { CraftRow } from "./CraftRow";
import { CraftTimePrices } from "./CraftTimePrices";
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
  // Where the cursor goes when a row opens: a new base's price, the next row's projection.
  const [focusOn, setFocusOn] = useState<{ id: string; field: "price" | "projected" }>();
  const clearFocus = useCallback(() => setFocusOn(undefined), []);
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

  // Priced one (Enter or Tab): open the next row that can take a projection, cursor in it.
  const priceNext = (id: string) => {
    const at = shownItems.findIndex((i) => i.id === id);
    const next = shownItems.slice(at + 1).find((i) => itemActive(i) && i.result);
    if (!next) return;
    setFocusOn({ id: next.id, field: "projected" });
    showRow(next.id);
  };

  const readOnly = batch.stage === "done";
  // A purchase, not a result: record it as a fresh base. Its price is edited
  // in the row that opens, same cell as the acquisition stage.
  const addBase = useCallback(
    async (parsed: ParsedItem) => {
      const item = await addBaseItem({
        batchId: batch.id,
        variantId: variant.id,
        craftId: craft.id,
        base: parsed,
        price: listedMoney(parsed),
        snapshot: purchaseSnapshot,
      });
      setFilter("active");
      setFocusOn({ id: item.id, field: "price" });
      showRow(item.id);
    },
    [batch.id, variant.id, craft.id, purchaseSnapshot, showRow],
  );
  const { armedId, armedNew, unmatched, pending, onPaste, pasteResultFor, addAnother, cancel } =
    useResultPaste({ items, craft, variant, readOnly, onCaptured: showRow, onNewBase: addBase });
  const armedItem = armedId ? items.find((i) => i.id === armedId) : undefined;
  const addUnmatchedAsBase = async () => {
    if (!unmatched) return;
    await addBase(unmatched.parsed);
    cancel();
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
      <CraftTimePrices
        batch={batch}
        variant={variant}
        snapshot={snapshot}
        materials={materials}
        oneOffs={oneOffs}
        readOnly={readOnly}
      />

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
            {batch.stage === "crafting" && active.some((i) => i.result) && (
              <button
                type="button"
                className="btn"
                onClick={() => setBatchStage(batch.id, "pricing")}
                title="Price the results one after another"
              >
                Start pricing <IconArrowRight />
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
              {armedNew ? (
                <span>
                  Paste the item you bought — it joins the batch as a new base… (Esc to cancel)
                </span>
              ) : armedId ? (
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
                <span className="row row--between" style={{ gap: 12, width: "100%" }}>
                  <span>
                    Paste a crafted result anywhere, again after each step — it lands on the item
                    with its base type, item level and implicit roll whose modifiers it mostly kept,
                    rolls and all.
                  </span>
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    style={{ flexShrink: 0 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      void addAnother();
                    }}
                    title="Bought another base for this batch? Copy it in-game, then click: it joins the batch (or press this, then Ctrl+V)"
                  >
                    <IconPlus /> Add another item
                  </button>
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
        {shownItems.length > 0 && (
          <CraftColumns variant={variant} ends={filter === "sold" ? "Sold" : "Projected"}>
            <VirtualList
              items={shownItems}
              getKey={itemKey}
              estimateSize={48}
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
                  focus={focusOn?.id === it.id ? focusOn.field : undefined}
                  onFocused={clearFocus}
                  onPriced={() => priceNext(it.id)}
                />
              )}
            />
          </CraftColumns>
        )}
      </Panel>
    </>
  );
}
