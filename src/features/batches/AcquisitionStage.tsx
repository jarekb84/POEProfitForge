import { useCallback, useState } from "react";
import type { Batch, Craft, Item, PriceSnapshot, Variant } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import { displayName } from "@/domain/item-text/types";
import { BaseLinkButtons } from "@/features/crafts/LinksBar";
import { AffixPills, ItemDetail, ItemTitle } from "@/features/items/ItemView";
import { addBaseItem, deleteItem } from "@/features/items/item.repo";
import { listedMoney } from "@/features/items/listing";
import { craftedFromBases } from "@/features/items/match";
import { PriceCell } from "@/features/items/PriceCell";
import { refreshMarketSnapshot } from "@/features/prices/market";
import { PriceStrip } from "@/features/prices/PriceStrip";
import { latestSnapshot, useLatestSnapshot } from "@/features/prices/snapshot.repo";
import { knowledge } from "@/knowledge";
import { IconArrowRight, IconTrash } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { PasteBox, usePageItemPaste } from "@/ui/paste";
import { Empty, ListRow, Panel, Pill, relativeTime, useKnowledge } from "@/ui/primitives";
import { useToast } from "@/ui/toast";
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
        <BaseLinkButtons variantLinks={variant.baseLinks} craftLinks={craft.links} />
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
      <div className="list">
        {items.map((it) => (
          <BaseRow
            key={it.id}
            item={it}
            snapshot={snapshot}
            autoFocus={it.id === focusId}
            onFocused={() => setFocusId(undefined)}
          />
        ))}
      </div>
    </Panel>
  );
}

function BaseRow({
  item,
  snapshot,
  autoFocus,
  onFocused,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  autoFocus: boolean;
  onFocused: () => void;
}) {
  const [open, setOpen] = useState(false);
  const implicit = item.base.implicits.map((m) => m.lines.map((l) => l.text).join(", ")).join("; ");
  return (
    <ListRow
      open={open}
      onToggle={() => setOpen((o) => !o)}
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
      <span
        style={{ marginLeft: "auto" }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        role="presentation"
      >
        <PriceCell item={item} snapshot={snapshot} autoFocus={autoFocus} onFocused={onFocused} />
      </span>
    </ListRow>
  );
}
