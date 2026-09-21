import { useCallback, useEffect, useMemo, useState } from "react";
import { href, navigate } from "@/app/router";
import type { Batch, Craft, Item, PriceSnapshot, Variant } from "@/domain/entities";
import { itemActive, itemBaseCost, itemCraftCost, itemTotalCost } from "@/domain/entities";
import { looksLikeItemText, parseItemText } from "@/domain/item-text/parse";
import type { ParsedItem } from "@/domain/item-text/types";
import type { CurrencyName } from "@/domain/money";
import { useCraft } from "@/features/crafts/craft.repo";
import { BaseLinkButtons } from "@/features/crafts/LinksBar";
import { GradePill } from "@/features/grading/GradeView";
import { gradeItem } from "@/features/grading/grade";
import { ItemDossier, ScrapButton } from "@/features/items/ItemDossier";
import { AffixPills, ItemDetail, ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import {
  addBaseItem,
  applyMaterial,
  applyPlanToItems,
  captureResult,
  deleteItem,
  removeApplication,
  unscrapItem,
  useItemsInBatch,
} from "@/features/items/item.repo";
import { listedMoney } from "@/features/items/listing";
import {
  craftedFromBases,
  indistinguishableBases,
  matchResultToBases,
} from "@/features/items/match";
import { PriceCell } from "@/features/items/PriceCell";
import { useLeagueView } from "@/features/league/lens";
import { refreshMarketSnapshot } from "@/features/prices/market";
import {
  AnchorPills,
  materialsOf,
  PriceChip,
  PriceStrip,
  RateEditor,
} from "@/features/prices/PriceStrip";
import { latestSnapshot, useLatestSnapshot, useSnapshot } from "@/features/prices/snapshot.repo";
import { summarize } from "@/features/summary/profit";
import { useVariant } from "@/features/variants/variant.repo";
import { knowledge } from "@/knowledge";
import { IconArrowRight, IconRefresh, IconTrash } from "@/ui/icons";
import { ConfirmButton, InlineText, NotesField } from "@/ui/inputs";
import { MoneyAsPaid, MoneyText } from "@/ui/money";
import { PasteBox, usePageItemPaste } from "@/ui/paste";
import {
  CurrencyIcon,
  Empty,
  ListRow,
  Panel,
  Pill,
  relativeTime,
  Tabs,
  useKnowledge,
} from "@/ui/primitives";
import { useToast } from "@/ui/toast";
import { BatchTimes, VariantLabel } from "./BatchMeta";
import { deleteBatch, setBatchStage, updateBatch, useBatch } from "./batch.repo";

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
      {batch.stage === "acquisition" ? (
        <AcquisitionStage batch={batch} craft={craft} variant={variant} items={items} />
      ) : (
        <CraftingStage batch={batch} craft={craft} variant={variant} items={items} />
      )}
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
          bases <MoneyText divine={totals.baseCost} />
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

/* ------------------------------------------------------------------------- */
/* Acquisition                                                                */
/* ------------------------------------------------------------------------- */

function AcquisitionStage({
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
      const crafted = craftedFromBases(parsed, items);
      if (crafted.length > 0) {
        toast.error(
          `That looks like ${itemLabel(crafted[0])} after crafting, not a new base. Start crafting, then paste it again to record it as the result.`,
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

/* ------------------------------------------------------------------------- */
/* Crafting                                                                   */
/* ------------------------------------------------------------------------- */

function CraftingStage({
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
  const snapshot = craftSnap ?? latest;
  const toast = useToast();
  const ready = useKnowledge();
  const [armedId, setArmedId] = useState<string>();
  // A paste that matched no base waits here so it can be added as one instead:
  // a batch that buys rares over time keeps taking bases while it crafts.
  const [unmatched, setUnmatched] = useState<{ parsed: ParsedItem; why: string }>();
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
    () => [
      ...variant.standard.map((s) => s.currency),
      ...variant.situational.filter((c) => !variant.standard.some((s) => s.currency === c)),
    ],
    [variant],
  );

  // Show what just landed: open only this row and bring it into view.
  const showRow = useCallback((id: string) => {
    setOpenId(id);
    requestAnimationFrame(() =>
      document
        .getElementById(`item-${id}`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" }),
    );
  }, []);

  // `forced` is the row whose button was clicked; otherwise the armed row, otherwise matching.
  const onPaste = useCallback(
    async (text: string, forced?: Item) => {
      const parsed: ParsedItem = parseItemText(text, {
        resolveMagicBase: ready ? (n, c) => knowledge.resolveMagicBase(n, c) : undefined,
      });
      let target: Item | undefined = forced;
      if (!target && armedId) target = items.find((i) => i.id === armedId);
      if (!target) {
        const candidates = matchResultToBases(
          parsed,
          items.filter((i) => !i.result && itemActive(i)),
        );
        if (candidates.length === 1) target = candidates[0];
        else if (candidates.length > 1 && indistinguishableBases(candidates)) {
          // Identical bases (white quarterstaffs bought in bulk): the oldest
          // takes the result — nothing on the item could tell them apart.
          target = candidates[0];
          toast.notify(
            `${candidates.length} identical bases — recorded on the oldest. Use “Paste result” on a row to pick another.`,
          );
        } else if (candidates.length > 1) {
          toast.error(
            `${candidates.length} bases match this result — click “Paste result” on the right row first.`,
          );
          return;
        } else {
          const any = matchResultToBases(parsed, items);
          setUnmatched({
            parsed,
            why:
              any.length > 0
                ? "That base already has a result."
                : "Couldn't match this to a base in the batch.",
          });
          requestAnimationFrame(() =>
            document
              .getElementById("batch-paste")
              ?.scrollIntoView({ block: "center", behavior: "smooth" }),
          );
          return;
        }
      }
      if (!target) return;
      const grade = gradeItem(craft, parsed);
      await captureResult(target.id, parsed, grade);
      setArmedId(undefined);
      setUnmatched(undefined);
      showRow(target.id);
      if (!parsed.hasAdvancedInfo && parsed.modifiers.length > 0) {
        toast.error(
          "Result captured without tier data — enable Advanced Mod Descriptions for grading.",
        );
      }
    },
    [armedId, items, craft, ready, toast, showRow],
  );
  const readOnly = batch.stage === "done";
  usePageItemPaste(readOnly ? undefined : onPaste);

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
      snapshot,
    });
    setUnmatched(undefined);
    setFilter("active");
    setFocusPriceId(item.id);
    showRow(item.id);
  };

  // "Paste result" on a row: take the item straight off the clipboard so the
  // click is the whole action. When the browser withholds the clipboard or it
  // holds no item, arm the row and let the next Ctrl+V land on it as before.
  const pasteResultFor = useCallback(
    async (item: Item) => {
      let text = "";
      try {
        text = await navigator.clipboard.readText();
      } catch {
        // Permission denied or unsupported — fall through to arming.
      }
      if (looksLikeItemText(text)) {
        await onPaste(text, item);
        return;
      }
      setArmedId((a) => (a === item.id ? undefined : item.id));
    },
    [onPaste],
  );

  const pending = armedId !== undefined || unmatched !== undefined;
  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setArmedId(undefined);
        setUnmatched(undefined);
      }
    };
    // Capture phase: row action wrappers stop propagation of bubbling key events.
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [pending]);

  const refreshCraftRates = async () => {
    setBusy(true);
    try {
      const s = await refreshMarketSnapshot(league);
      await updateBatch(batch.id, { craftSnapshotId: s.id });
      toast.notify("Craft-time prices refreshed. Existing applications keep their frozen cost.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const applyAll = async (onlyUntouched: boolean) => {
    if (!snapshot) return toast.error("No craft-time prices.");
    const targets = items.filter(
      (i) => itemActive(i) && (!onlyUntouched || i.applications.length === 0),
    );
    try {
      const n = await applyPlanToItems(
        targets.map((i) => i.id),
        variant.standard,
        snapshot,
      );
      toast.notify(`Applied the standard plan to ${n} item${n === 1 ? "" : "s"}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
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
                  <b>{itemLabel(items.find((i) => i.id === armedId))}</b>… (Esc to cancel)
                </span>
              ) : unmatched ? (
                <span className="row row--wrap" style={{ gap: 8 }}>
                  <span>
                    {unmatched.why} Click “Paste result” on the right row, or add{" "}
                    <b>{unmatched.parsed.name ?? unmatched.parsed.fullName}</b> as a new base.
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
        <div className="list">
          {shownItems.map((it) => (
            <CraftRow
              key={it.id}
              item={it}
              variant={variant}
              snapshot={snapshot}
              armed={armedId === it.id}
              onArm={() => void pasteResultFor(it)}
              open={openId === it.id}
              onToggle={() => setOpenId((o) => (o === it.id ? undefined : it.id))}
              readOnly={readOnly}
              focusPrice={focusPriceId === it.id}
              onPriceFocused={() => setFocusPriceId(undefined)}
            />
          ))}
        </div>
      </Panel>
    </>
  );
}

type ItemFilter = "active" | "sold" | "scrapped" | "all";

function itemLabel(item: Item | undefined): string {
  if (!item) return "?";
  const p = item.result ?? item.base;
  return p.name ?? p.fullName;
}

function CraftRow({
  item,
  variant,
  snapshot,
  armed,
  onArm,
  open,
  onToggle,
  readOnly,
  focusPrice,
  onPriceFocused,
}: {
  item: Item;
  variant: Variant;
  snapshot: PriceSnapshot | undefined;
  armed: boolean;
  onArm: () => void;
  open: boolean;
  onToggle: () => void;
  /** Closed batch: no material buttons, no removal, no pasting. */
  readOnly: boolean;
  /** A base just added mid-craft: land the cursor in its purchase price. */
  focusPrice: boolean;
  onPriceFocused: () => void;
}) {
  const toast = useToast();
  const shown = item.result ?? item.base;
  // A scrapped or sold item takes no more materials and no more pastes.
  const inert = readOnly || !itemActive(item);

  const add = async (currency: CurrencyName) => {
    if (!snapshot) return toast.error("No craft-time prices.");
    try {
      await applyMaterial(item.id, currency, 1, snapshot);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  // Group applications by currency for a compact chip row; removal targets the newest of that currency.
  const grouped = useMemo(() => {
    const m = new Map<CurrencyName, { qty: number; divine: number; lastId: string }>();
    for (const a of item.applications) {
      const g = m.get(a.currency) ?? { qty: 0, divine: 0, lastId: a.id };
      g.qty += a.qty;
      g.divine += a.qty * a.divineEach;
      g.lastId = a.id;
      m.set(a.currency, g);
    }
    return [...m.entries()];
  }, [item.applications]);

  return (
    <ListRow
      open={open}
      onToggle={onToggle}
      detail={
        <CraftRowDetail
          item={item}
          snapshot={snapshot}
          readOnly={readOnly}
          focusPrice={focusPrice}
          onPriceFocused={onPriceFocused}
        />
      }
      id={`item-${item.id}`}
      className={item.scrapped ? "lrow--scrapped" : undefined}
    >
      <ItemTitle item={shown} />
      {item.result ? <GradePill grade={item.grade} /> : <AffixPills item={item.base} />}
      {item.result && <TierQualityPill item={item.result} />}
      {item.scrapped && (
        <Pill tone="muted" title={`Scrapped ${new Date(item.scrapped.at).toLocaleString()}`}>
          scrapped
        </Pill>
      )}
      {item.sale && (
        <Pill tone="gain" title={`Sold ${new Date(item.sale.soldAt).toLocaleString()}`}>
          sold <MoneyAsPaid money={item.sale.price} divine={item.sale.price.divine} />
        </Pill>
      )}

      <span className="mat-icons" style={{ marginLeft: 8 }}>
        {grouped.map(([currency, g]) => (
          <span
            key={currency}
            className="mat-chip"
            title={`${g.qty}× ${currency} — ${g.divine.toFixed(3)} div frozen`}
          >
            <CurrencyIcon currency={currency} size={16} />
            <span className="mat-chip__qty">{g.qty}</span>
            {!inert && (
              <button
                type="button"
                className="mat-chip__x"
                title={`Remove one ${currency}`}
                onClick={(e) => {
                  e.stopPropagation();
                  removeApplication(item.id, g.lastId);
                }}
              >
                ×
              </button>
            )}
          </span>
        ))}
        {!inert && (
          <span
            className="mat-add"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            role="presentation"
          >
            {variant.standard.map((s) => (
              <button
                key={s.currency}
                type="button"
                className="mat-add__btn"
                title={`+1 ${s.currency}`}
                onClick={() => add(s.currency)}
              >
                <CurrencyIcon currency={s.currency} size={16} />
              </button>
            ))}
            {variant.situational.map((c) => (
              <button
                key={c}
                type="button"
                className="mat-add__btn mat-add__btn--situational"
                title={`+1 ${c} (situational)`}
                onClick={() => add(c)}
              >
                <CurrencyIcon currency={c} size={16} />
              </button>
            ))}
          </span>
        )}
      </span>

      <span className="lrow__meta craft-cost" title="Base cost + crafting cost">
        <MoneyText divine={itemBaseCost(item)} /> <span className="dim">+</span>{" "}
        <MoneyText divine={itemCraftCost(item)} /> <span className="dim">=</span>{" "}
        <MoneyText divine={itemTotalCost(item)} />
        {!readOnly && !item.sale && (
          <span
            className={`lrow__actions craft-actions ${(!item.result && !item.scrapped) || armed ? "lrow__actions--always" : ""}`}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            role="presentation"
          >
            {item.scrapped ? (
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                onClick={() => unscrapItem(item.id)}
                title="Put it back in play"
              >
                Unscrap
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={`btn btn--sm ${armed ? "btn--primary" : "btn--ghost"}`}
                  onClick={onArm}
                  title="Record the item on the clipboard as this base's result"
                >
                  {item.result ? "Re-paste result" : "Paste result"}
                </button>
                <ScrapButton itemId={item.id} />
              </>
            )}
          </span>
        )}
      </span>
    </ListRow>
  );
}

function CraftRowDetail({
  item,
  snapshot,
  readOnly,
  focusPrice,
  onPriceFocused,
}: {
  item: Item;
  snapshot: PriceSnapshot | undefined;
  readOnly: boolean;
  focusPrice: boolean;
  onPriceFocused: () => void;
}) {
  return (
    <ItemDossier
      item={item}
      mode={readOnly ? "readonly" : "crafting"}
      snapshot={snapshot}
      focusPrice={focusPrice}
      onPriceFocused={onPriceFocused}
      actions={
        !readOnly &&
        !item.sale && (
          <>
            {item.scrapped ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => unscrapItem(item.id)}
              >
                Unscrap
              </button>
            ) : (
              <ScrapButton itemId={item.id} />
            )}
            <ConfirmButton
              className="btn btn--ghost btn--sm btn--danger"
              title="Delete this item and its costs from the batch"
              confirmText="Remove item?"
              onConfirm={() => deleteItem(item.id)}
            >
              <IconTrash /> Remove
            </ConfirmButton>
          </>
        )
      }
    />
  );
}
