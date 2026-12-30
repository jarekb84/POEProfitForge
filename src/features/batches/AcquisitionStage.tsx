// A batch's first stage: buying its bases, by paste, price and Enter.
import { useCallback, useState } from "react";
import type { Batch, Item } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { parseItemText } from "@/domain/item-text/parse";
import { displayName } from "@/domain/item-text/types";
import type { PriceSnapshot } from "@/domain/snapshot";
import { baseLinksFor } from "@/features/builds/bound";
import { BaseLinkButtons } from "@/features/crafts/LinksBar";
import { ItemDetail } from "@/features/items/ItemDetail";
import { AffixPills, ItemTitle } from "@/features/items/ItemView";
import { addBaseItem, deleteItem } from "@/features/items/item.repo";
import { listedMoney } from "@/features/items/listing";
import { craftedFromBases } from "@/features/items/match";
import { PriceCell } from "@/features/items/PriceCell";
import { refreshMarketSnapshot } from "@/features/prices/market";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { latestSnapshot, useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { knowledge } from "@/knowledge";
import { useKnowledge } from "@/knowledge/ready";
import { IconArrowRight, IconTrash } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { PasteBox, usePageItemPaste } from "@/ui/paste";
import { Empty, Island, ListRow, Panel, Pill } from "@/ui/primitives";
import { relativeTime } from "@/ui/time";
import { useToast } from "@/ui/toast";
import { useOpenRows, VirtualList } from "@/ui/VirtualList";
import { setBatchStage, updateBatch } from "./batch.repo";

/** Buying bases: paste + price + Enter, then "Start crafting" freezes the market. */
export function AcquisitionStage({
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
  // The batch's own league, not the selected one: its figures freeze in that unit.
  const league = batch.league;
  const snapshot = useLatestSnapshot(league);
  const toast = useToast();
  const ready = useKnowledge();
  const [focusId, setFocusId] = useState<string>();
  const rows = useOpenRows();
  const [starting, setStarting] = useState(false);

  const onPaste = useCallback(
    async (text: string) => {
      const parsed = parseItemText(text, {
        resolveMagicBase: ready ? (n, c) => knowledge.resolveMagicBase(n, c) : undefined,
      });
      // A base pasted again after its first orb is a result, not a purchase:
      // recording it as a second base would double the spend.
      const crafted = craftedFromBases(parsed, items)[0];
      if (crafted) {
        toast.error(
          `That looks like ${displayName(crafted.result ?? crafted.base)} after crafting, not a new base. Start crafting, then paste it again to record it as the result.`,
        );
        return;
      }
      // A merchant-tab paste carries its buyout in the note: that is what was paid.
      const item = await addBaseItem({
        batchId: batch.id,
        variantId: variant.id,
        craftId: craft.id,
        base: parsed,
        price: listedMoney(parsed),
        snapshot,
      });
      setFocusId(item.id);
      if (parsed.warnings.length > 0 && parsed.rarity === "Unknown")
        toast.error("That didn't look like an item; kept it anyway.");
    },
    [batch.id, variant.id, craft.id, items, ready, snapshot, toast],
  );
  usePageItemPaste(onPaste);

  const startCrafting = async () => {
    setStarting(true);
    try {
      let snap: PriceSnapshot | undefined;
      try {
        snap = await refreshMarketSnapshot(league);
      } catch {
        snap = await latestSnapshot(league);
        toast.error(
          "Market refresh failed — using the last known prices for this batch. Edit them if needed.",
        );
      }
      await updateBatch(batch.id, { craftSnapshotId: snap?.id });
      await setBatchStage(batch.id, "crafting");
    } finally {
      setStarting(false);
    }
  };

  return (
    <Panel
      flourish
      title="Acquire bases"
      right={
        <div className="row">
          <PriceStrip league={league} />
          <button
            type="button"
            className="btn btn--primary"
            onClick={startCrafting}
            disabled={starting || items.length === 0}
          >
            Start crafting <IconArrowRight />
          </button>
        </div>
      }
    >
      <div className="row mb" style={{ gap: 10, alignItems: "stretch" }}>
        <div className="grow">
          <PasteBox onItemText={onPaste} />
        </div>
        <BaseLinkButtons {...baseLinksFor(craft, variant)} />
      </div>
      {!snapshot && (
        <div className="warn mb" style={{ fontSize: 12 }}>
          No price snapshot yet — refresh or set rates above so purchase prices can be normalized to
          divine.
        </div>
      )}
      {items.length === 0 && (
        <Empty title="No bases yet">
          Buy a base, copy it in-game (Ctrl+C with Advanced Mod Descriptions on), paste it here,
          type what you paid. A merchant-tab copy brings its buyout note along as the price.
        </Empty>
      )}
      {/* A fresh paste scrolls its row into view; the row then takes the cursor for its price. */}
      <VirtualList
        items={items}
        getKey={itemKey}
        estimateSize={44}
        gap={4}
        reveal={focusId}
        renderItem={(it) => (
          <BaseRow
            item={it}
            snapshot={snapshot}
            open={rows.isOpen(it.id)}
            onToggle={() => rows.toggle(it.id)}
            autoFocus={it.id === focusId}
            onFocused={() => setFocusId(undefined)}
          />
        )}
      />
    </Panel>
  );
}

const itemKey = (it: Item) => it.id;

function BaseRow({
  item,
  snapshot,
  open,
  onToggle,
  autoFocus,
  onFocused,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  open: boolean;
  onToggle: () => void;
  autoFocus: boolean;
  onFocused: () => void;
}) {
  const implicit = item.base.implicits.map((m) => m.lines.map((l) => l.text).join(", ")).join("; ");
  return (
    <ListRow
      open={open}
      onToggle={onToggle}
      detail={<ItemDetail item={item.base} />}
      actions={
        <ConfirmButton
          className="btn btn--ghost btn--sm btn--icon btn--danger"
          title="Remove this base"
          confirmText="!"
          onConfirm={() => deleteItem(item.id)}
        >
          <IconTrash />
        </ConfirmButton>
      }
    >
      <ItemTitle item={item.base} />
      {implicit && (
        <span className="lrow__meta" title="Implicit" style={{ fontStyle: "italic" }}>
          {implicit}
        </span>
      )}
      <AffixPills item={item.base} />
      {item.base.warnings.length > 0 &&
        item.base.modifiers.length > 0 &&
        !item.base.hasAdvancedInfo && (
          <Pill tone="warn" title={item.base.warnings.join(" ")}>
            no tiers
          </Pill>
        )}
      <span className="lrow__meta" title={`Pasted ${new Date(item.acquiredAt).toLocaleString()}`}>
        {relativeTime(item.acquiredAt)}
      </span>
      <Island style={{ marginLeft: "auto" }}>
        <PriceCell item={item} snapshot={snapshot} autoFocus={autoFocus} onFocused={onFocused} />
      </Island>
    </ListRow>
  );
}
