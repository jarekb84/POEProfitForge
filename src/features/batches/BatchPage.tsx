import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { href, navigate } from "@/app/router";
import type { Batch, Craft, Item, PriceSnapshot, Variant } from "@/domain/entities";
import { itemBaseCost, itemCraftCost, itemTotalCost } from "@/domain/entities";
import { parseItemText } from "@/domain/item-text/parse";
import type { ParsedItem } from "@/domain/item-text/types";
import { type CurrencyName, EXALTED, type Money } from "@/domain/money";
import { useCraft } from "@/features/crafts/craft.repo";
import { BaseLinkButtons } from "@/features/crafts/LinksBar";
import { GradePill } from "@/features/grading/GradeView";
import { gradeItem } from "@/features/grading/grade";
import { AffixPills, ItemDetail, ItemTitle, TierQualityPill } from "@/features/items/ItemView";
import {
  addBaseItem,
  applyMaterial,
  applyPlanToItems,
  captureResult,
  deleteItem,
  removeApplication,
  setBasePrice,
  useItemsInBatch,
} from "@/features/items/item.repo";
import { matchResultToBases } from "@/features/items/match";
import { refreshMarketSnapshot } from "@/features/prices/market";
import { PriceStrip, RateChip, RateEditor } from "@/features/prices/PriceStrip";
import { latestSnapshot, useLatestSnapshot, useSnapshot } from "@/features/prices/snapshot.repo";
import { useLeague } from "@/features/settings/settings.repo";
import { summarize } from "@/features/summary/profit";
import { useVariant } from "@/features/variants/variant.repo";
import { knowledge } from "@/knowledge";
import { IconArrowRight, IconRefresh, IconTrash } from "@/ui/icons";
import { ConfirmButton, InlineText } from "@/ui/inputs";
import { MoneyInput, MoneyText } from "@/ui/money";
import { PasteBox, usePageItemPaste } from "@/ui/paste";
import {
  CurrencyIcon,
  Empty,
  ListRow,
  Panel,
  Pill,
  relativeTime,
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
        <BatchTimes batch={batch} />
      </div>
      <div className="row" style={{ gap: 14 }}>
        <span className="subtle">
          {totals.items} item{totals.items === 1 ? "" : "s"}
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
  const snapshot = useLatestSnapshot();
  const league = useLeague();
  const toast = useToast();
  const ready = useKnowledge();
  const [focusId, setFocusId] = useState<string>();
  const [starting, setStarting] = useState(false);

  const onPaste = useCallback(
    async (text: string) => {
      const parsed = parseItemText(text, {
        resolveMagicBase: ready ? (n, c) => knowledge.resolveMagicBase(n, c) : undefined,
      });
      const item = await addBaseItem({
        batchId: batch.id,
        variantId: variant.id,
        craftId: craft.id,
        base: parsed,
      });
      setFocusId(item.id);
      if (parsed.warnings.length > 0 && parsed.rarity === "Unknown")
        toast.error("That didn't look like an item; kept it anyway.");
    },
    [batch.id, variant.id, craft.id, ready, toast],
  );
  usePageItemPaste(onPaste);

  const startCrafting = async () => {
    setStarting(true);
    try {
      let snap: PriceSnapshot | undefined;
      try {
        snap = await refreshMarketSnapshot(league);
      } catch {
        snap = await latestSnapshot();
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
          <PriceStrip />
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
          type what you paid.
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

/** Inline purchase price: type, Enter. Frozen against the current snapshot on commit. */
function PriceCell({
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
  const toast = useToast();
  const [draft, setDraft] = useState<Money>(item.basePrice ?? { amount: 0, currency: EXALTED });
  const [dirty, setDirty] = useState(false);
  // Enter commits and then blurs; the ref stops the blur from committing again.
  const dirtyRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // The row may mount (via the live query) before the parent knows which
    // item to focus, so focus imperatively rather than relying on autoFocus.
    if (autoFocus) {
      inputRef.current?.focus();
      onFocused();
    }
  }, [autoFocus, onFocused]);

  const commit = async () => {
    if (!dirtyRef.current) return;
    dirtyRef.current = false;
    setDirty(false);
    if (!snapshot) {
      toast.error("No price snapshot — set rates first.");
      return;
    }
    try {
      await setBasePrice(item.id, draft, snapshot);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <span
      className="row"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) commit();
      }}
    >
      {item.basePrice && !dirty && (
        <span className="dim" style={{ fontSize: 11 }} title="Frozen divine value">
          = <MoneyText divine={item.basePrice.divine} />
        </span>
      )}
      <MoneyInput
        size="sm"
        value={draft}
        inputRef={inputRef}
        placeholder="paid"
        onChange={(m) => {
          setDraft(m);
          dirtyRef.current = true;
          setDirty(true);
        }}
        onSubmit={() => {
          commit();
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      />
    </span>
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
  const latest = useLatestSnapshot();
  const snapshot = craftSnap ?? latest;
  const league = useLeague();
  const toast = useToast();
  const ready = useKnowledge();
  const [armedId, setArmedId] = useState<string>();
  const [editingRates, setEditingRates] = useState(false);
  const [busy, setBusy] = useState(false);

  const materials = useMemo(
    () => [
      ...variant.standard.map((s) => s.currency),
      ...variant.situational.filter((c) => !variant.standard.some((s) => s.currency === c)),
    ],
    [variant],
  );

  const onPaste = useCallback(
    async (text: string) => {
      const parsed: ParsedItem = parseItemText(text, {
        resolveMagicBase: ready ? (n, c) => knowledge.resolveMagicBase(n, c) : undefined,
      });
      let target: Item | undefined;
      if (armedId) target = items.find((i) => i.id === armedId);
      if (!target) {
        const candidates = matchResultToBases(
          parsed,
          items.filter((i) => !i.result),
        );
        if (candidates.length === 1) target = candidates[0];
        else if (candidates.length > 1) {
          toast.error(
            `${candidates.length} bases match this result — click “Paste result” on the right row first.`,
          );
          return;
        } else {
          const any = matchResultToBases(parsed, items);
          toast.error(
            any.length > 0
              ? "That base already has a result. Click “Paste result” on a row to replace it."
              : "Couldn't match this result to a base in the batch. Click “Paste result” on the right row first.",
          );
          return;
        }
      }
      if (!target) return;
      const grade = gradeItem(craft, parsed);
      await captureResult(target.id, parsed, grade);
      setArmedId(undefined);
      if (!parsed.hasAdvancedInfo && parsed.modifiers.length > 0) {
        toast.error(
          "Result captured without tier data — enable Advanced Mod Descriptions for grading.",
        );
      }
    },
    [armedId, items, craft, ready, toast],
  );
  usePageItemPaste(onPaste);

  useEffect(() => {
    if (armedId === undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setArmedId(undefined);
    };
    // Capture phase: row action wrappers stop propagation of bubbling key events.
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [armedId]);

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
    const targets = items.filter((i) => !i.sale && (!onlyUntouched || i.applications.length === 0));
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

  const untouched = items.filter((i) => i.applications.length === 0).length;
  const allCaptured = items.length > 0 && items.every((i) => i.result);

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
          <span className="subtle" style={{ fontSize: 12 }}>
            1 <CurrencyIcon currency="Divine Orb" size={16} /> =
          </span>
          {[EXALTED, ...materials.filter((m) => m !== EXALTED)].map((c) => (
            <RateChip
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
              currencies={[EXALTED, ...materials.filter((m) => m !== EXALTED)]}
              snapshot={snapshot}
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
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => applyAll(false)}
              disabled={variant.standard.length === 0 || items.length === 0}
              title="Apply the variant's standard material plan to every item"
            >
              Apply plan to all {items.length}
            </button>
            {untouched > 0 && untouched < items.length && (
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
        <div className="mb">
          <PasteBox onItemText={onPaste} active={armedId !== undefined}>
            {armedId ? (
              <span>
                Paste the crafted result for <b>{itemLabel(items.find((i) => i.id === armedId))}</b>
                … (Esc to cancel)
              </span>
            ) : (
              <span>
                Paste a crafted result anywhere — it is matched to its base by base type, item
                level, implicit roll and the modifiers (with their rolls) it kept.
              </span>
            )}
          </PasteBox>
        </div>
        {variant.standard.length === 0 && (
          <div className="warn mb" style={{ fontSize: 12 }}>
            This variant has no standard material plan.{" "}
            <a href={href({ view: "craft", craftId: craft.id, tab: "variants" })}>Define one</a> to
            enable bulk apply.
          </div>
        )}
        <div className="list">
          {items.map((it) => (
            <CraftRow
              key={it.id}
              item={it}
              variant={variant}
              snapshot={snapshot}
              armed={armedId === it.id}
              onArm={() => setArmedId((a) => (a === it.id ? undefined : it.id))}
            />
          ))}
        </div>
      </Panel>
    </>
  );
}

const noop = () => {};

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
}: {
  item: Item;
  variant: Variant;
  snapshot: PriceSnapshot | undefined;
  armed: boolean;
  onArm: () => void;
}) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const shown = item.result ?? item.base;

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
      onToggle={() => setOpen((o) => !o)}
      detail={<CraftRowDetail item={item} />}
      actions={
        <button
          type="button"
          className={`btn btn--sm ${armed ? "btn--primary" : "btn--ghost"}`}
          onClick={onArm}
          title="Send the next paste to this item"
        >
          {item.result ? "Re-paste result" : "Paste result"}
        </button>
      }
      alwaysShowActions={!item.result || armed}
    >
      <ItemTitle item={shown} />
      {item.result ? <GradePill grade={item.grade} /> : <AffixPills item={item.base} />}
      {item.result && <TierQualityPill item={item.result} />}
      {item.sale && <Pill tone="gain">sold</Pill>}

      <span className="mat-icons" style={{ marginLeft: 8 }}>
        {grouped.map(([currency, g]) => (
          <span
            key={currency}
            className="mat-chip"
            title={`${g.qty}× ${currency} — ${g.divine.toFixed(3)} div frozen`}
          >
            <CurrencyIcon currency={currency} size={16} />
            <span className="mat-chip__qty">{g.qty}</span>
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
          </span>
        ))}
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
      </span>

      <span className="lrow__meta" style={{ marginLeft: "auto" }} title="Base cost + crafting cost">
        <MoneyText divine={itemBaseCost(item)} /> <span className="dim">+</span>{" "}
        <MoneyText divine={itemCraftCost(item)} /> <span className="dim">=</span>{" "}
        <MoneyText divine={itemTotalCost(item)} />
      </span>
    </ListRow>
  );
}

function CraftRowDetail({ item }: { item: Item }) {
  // Purchase price edits freeze against the current snapshot, as they do in acquisition.
  const latest = useLatestSnapshot();
  return (
    <div className="grid-2">
      <div>
        <div className="row row--between mb">
          <span className="label row" style={{ gap: 8 }}>
            Base as bought
            <PriceCell item={item} snapshot={latest} autoFocus={false} onFocused={noop} />
          </span>
          {!item.sale && (
            <ConfirmButton
              className="btn btn--ghost btn--sm btn--danger"
              title="Remove this item from the batch"
              confirmText="Remove item?"
              onConfirm={() => deleteItem(item.id)}
            >
              <IconTrash /> Remove
            </ConfirmButton>
          )}
        </div>
        <ItemDetail item={item.base} />
      </div>
      <div>
        <div className="label mb">Result</div>
        {item.result ? (
          <ItemDetail item={item.result} />
        ) : (
          <span className="dim">Not captured yet.</span>
        )}
        {item.applications.length > 0 && (
          <>
            <div className="label" style={{ margin: "10px 0 4px" }}>
              Materials applied
            </div>
            <table className="table table--compact">
              <tbody>
                {item.applications.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <CurrencyIcon currency={a.currency} size={16} /> {a.currency}
                    </td>
                    <td className="r">{a.qty}</td>
                    <td className="r">
                      <MoneyText divine={a.qty * a.divineEach} />
                    </td>
                    <td className="dim">{new Date(a.appliedAt).toLocaleString()}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm btn--icon"
                        title="Remove"
                        onClick={() => removeApplication(item.id, a.id)}
                      >
                        <IconTrash />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
