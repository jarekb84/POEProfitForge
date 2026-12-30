// A variant at rest: its plan as icons, its base searches, cost, and Start batch.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Batch } from "@/domain/batch";
import type { Craft, Variant } from "@/domain/craft";
import { baseLinksFor, buildOf } from "@/features/builds/bound";
import { useVariantBase } from "@/features/builds/useVariantBase";
import { BaseLinkButtons } from "@/features/crafts/LinksBar";
import { SwitchBackButton } from "@/features/league/LeagueLens";
import { useRates } from "@/features/prices/snapshot.repo";
import type { ProfitLine } from "@/features/summary/profit";
import { DragGrip } from "@/ui/dragOrder";
import { IconCopy, IconNote, IconPlus, IconTrash } from "@/ui/icons";
import { ConfirmButton } from "@/ui/inputs";
import { MoneyText } from "@/ui/money";
import { CurrencyIcon, Island, ListRow, Pill } from "@/ui/primitives";
import { costPerHit, hitSentence, projectVariantCost } from "./projectedCost";
import { VariantDetail } from "./VariantDetail";
import { deleteVariant, duplicateVariant } from "./variant.repo";

export function VariantCard({
  craft,
  variant,
  onStartBatch,
  batches,
  byBatch,
  initiallyOpen = false,
  working = false,
  grip,
}: {
  craft: Craft;
  variant: Variant;
  /** Absent while the lens is on another league: batches start only in the selected one. */
  onStartBatch: (() => void) | undefined;
  /** This variant's batches in the viewed league, for the count and the list on request. */
  batches: Batch[];
  byBatch: Map<string, ProfitLine>;
  /** Open on arrival, and in view — the variant a link from another tab pointed at. */
  initiallyOpen?: boolean;
  /** Holds the newest open batch: opens once it is known, and is marked. */
  working?: boolean;
  /** The drag handle, when the list it sits in can be reordered. */
  grip?: Parameters<typeof DragGrip>[0];
}) {
  const batchCount = batches.length;
  // A fresh variant (no plan, no batches yet) opens so its plan gets defined.
  const [open, setOpen] = useState(
    initiallyOpen || (variant.standard.length === 0 && batchCount === 0),
  );
  // The batches may arrive after the card: open the working one when they do, once.
  const seeded = useRef(false);
  useEffect(() => {
    if (!working || seeded.current) return;
    seeded.current = true;
    setOpen(true);
  }, [working]);
  const openBatches = batches.filter((b) => b.stage !== "done");
  const newestOpen = openBatches.reduce<Batch | undefined>(
    (n, b) => (!n || b.createdAt > n.createdAt ? b : n),
    undefined,
  );
  const [addingNotes, setAddingNotes] = useState(false);
  const rates = useRates();
  const build = buildOf(craft, variant.buildId);
  const buildBase = useVariantBase(craft, variant);
  const cost = useMemo(
    () => projectVariantCost(variant, rates, buildBase?.divine),
    [variant, rates, buildBase],
  );
  const links = baseLinksFor(craft, variant);
  const rowId = `variant-${variant.id}`;
  useEffect(() => {
    if (initiallyOpen) document.getElementById(rowId)?.scrollIntoView({ block: "start" });
  }, [initiallyOpen, rowId]);

  return (
    <ListRow
      id={rowId}
      open={open}
      onToggle={() => setOpen((o) => !o)}
      actions={
        <>
          {onStartBatch ? (
            <button type="button" className="btn btn--sm btn--primary" onClick={onStartBatch}>
              Start batch
            </button>
          ) : (
            <SwitchBackButton />
          )}
          {!variant.notes && (
            <button
              type="button"
              className="btn btn--ghost btn--sm btn--icon"
              title="Add notes: why this variant, what it taught you"
              aria-label="Add notes"
              onClick={() => {
                setOpen(true);
                setAddingNotes(true);
              }}
            >
              <IconNote />
            </button>
          )}
          <button
            type="button"
            className="btn btn--ghost btn--sm btn--icon"
            title="Duplicate variant"
            onClick={() => duplicateVariant(variant.id)}
          >
            <IconCopy />
          </button>
          <ConfirmButton
            className="btn btn--ghost btn--sm btn--icon btn--danger"
            title="Delete variant and its batches"
            onConfirm={() => deleteVariant(variant.id)}
            confirmText="!"
          >
            <IconTrash />
          </ConfirmButton>
        </>
      }
      alwaysShowActions
      detail={
        <VariantDetail
          craft={craft}
          variant={variant}
          batches={batches}
          byBatch={byBatch}
          cost={cost}
          buildBase={buildBase}
          addingNotes={addingNotes}
          onNotesDone={() => setAddingNotes(false)}
        />
      }
    >
      {grip && <DragGrip {...grip} />}
      <span className="lrow__title">{variant.name}</span>
      {build && <BuildPill name={build.name} />}
      <span className="mat-icons" title="Standard material plan">
        {variant.standard.map((m) => (
          <span key={m.currency} className="mat-chip" title={`${m.qty}× ${m.currency}`}>
            <CurrencyIcon currency={m.currency} size={16} />
            <span className="mat-chip__qty">{m.qty}</span>
          </span>
        ))}
        {variant.standard.length === 0 && <span className="dim">no material plan</span>}
      </span>
      {links.from === "variant" && (
        <Island className="row" style={{ gap: 4 }}>
          <BaseLinkButtons {...links} />
        </Island>
      )}
      {working && newestOpen ? (
        <Pill tone="gold" size="xs" title="Your newest open batch is in this variant">
          batch {newestOpen.number} open
        </Pill>
      ) : (
        openBatches.length > 0 && (
          <Pill tone="muted" size="xs" title="Batches still open in this variant">
            {openBatches.length} open
          </Pill>
        )
      )}
      <span className="lrow__meta">
        {batchCount} batch{batchCount === 1 ? "" : "es"}
      </span>
      {variant.notes && (
        <span className="lrow__meta dim" title={variant.notes}>
          notes
        </span>
      )}
      <span
        className="lrow__meta"
        title="Projected per-item cost at current prices (materials + base estimate)"
      >
        ≈ <MoneyText divine={cost.totalDivine} /> / item
        {variant.hit?.chance !== undefined && (
          <span title={hitSentence(variant.hit)}>
            {" "}
            · <MoneyText divine={costPerHit(cost.totalDivine, variant.hit.chance) ?? 0} /> / hit
          </span>
        )}
        {cost.missing.length > 0 && (
          <span className="warn"> (unpriced: {cost.missing.length})</span>
        )}
      </span>
    </ListRow>
  );
}

/** "for Armour/Evasion gloves" — the build a variant crafts for. */
export function BuildPill({ name }: { name: string }) {
  return (
    <Pill tone="gold" size="xs" title="The build this variant crafts for">
      <span className="dim" style={{ fontWeight: 400 }}>
        for
      </span>
      {name}
    </Pill>
  );
}

export function AddVariantButton({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <div className="row">
      <input
        className="input grow"
        placeholder="New variant — e.g. “Perfect regal + 3 greater exalts”"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && name.trim()) {
            onAdd(name.trim());
            setName("");
          }
        }}
      />
      <button
        type="button"
        className="btn btn--primary"
        disabled={!name.trim()}
        onClick={() => {
          onAdd(name.trim());
          setName("");
        }}
      >
        <IconPlus /> Variant
      </button>
    </div>
  );
}
